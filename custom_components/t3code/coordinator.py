"""Live state for a T3 Code environment.

The thread list is pushed by ``orchestration.subscribeShell`` over the RPC
socket, so session counts update instantly. Host resources, provider health and
usage are polled on ``scan_interval``.
"""

from __future__ import annotations

import asyncio
from calendar import monthrange
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
import logging
from typing import TYPE_CHECKING, Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .api import T3CodeAuthError, T3CodeClient, T3CodeError, scrub
from .statistics import async_import_daily_cost, bucket_tokens
from .const import (
    ACTIVE_STATUSES,
    APPROVAL_KINDS,
    CONF_INCLUDE_SUBAGENTS,
    CONF_SCAN_INTERVAL,
    CONF_USAGE,
    CONFIG_REFRESH_INTERVAL,
    COST_HISTORY_DAYS,
    DEFAULT_INCLUDE_SUBAGENTS,
    DEFAULT_SCAN_INTERVAL,
    DEFAULT_USAGE,
    DOMAIN,
    EVENT_REQUEST_PENDING,
    EVENT_REQUEST_RESOLVED,
    EVENT_THREAD_FINISHED,
    EVENT_THREAD_STARTED,
    EVENT_THREAD_STATUS_CHANGED,
    EVENT_TYPE_COMPLETED,
    EVENT_TYPE_FAILED,
    EVENT_TYPE_INTERRUPTED,
    EVENT_TYPE_REQUEST,
    EVENT_TYPE_STARTED,
    SIGNAL_THREAD_EVENT,
    STATUS_CANCELLED,
    STATUS_COMPLETED,
    STATUS_FAILED,
    STATUS_INTERRUPTED,
    STATUS_ROLLED_BACK,
    STATUS_WAITING,
    USAGE_REFRESH_INTERVAL,
)

if TYPE_CHECKING:
    from . import T3CodeConfigEntry

_LOGGER = logging.getLogger(__name__)

RECONNECT_MIN = 5
RECONNECT_MAX = 120
# A connection must stay up this long before the backoff resets; otherwise a
# server that accepts and immediately drops the socket would be hammered.
STABLE_CONNECTION = timedelta(seconds=60)
PUSH_DEBOUNCE = 0.5


def parse_time(value: Any) -> datetime | None:
    """Parse an ISO timestamp from the server."""
    if not value or not isinstance(value, str):
        return None
    parsed = dt_util.parse_datetime(value)
    if parsed is None:
        return None
    # The server sends UTC with "Z"; never hand a naive datetime to a comparison.
    return parsed if parsed.tzinfo is not None else parsed.replace(tzinfo=dt_util.UTC)


def is_subagent(thread: dict[str, Any]) -> bool:
    """Subagents and side chats live inside their parent thread."""
    lineage = thread.get("lineage") or {}
    return lineage.get("relationshipToParent") == "subagent" or bool(lineage.get("sideChat"))


def is_settled(thread: dict[str, Any]) -> bool:
    """Whether the thread was moved out of the inbox."""
    if thread.get("settledOverride") == "active":
        return False
    return thread.get("settledOverride") == "settled" or thread.get("settledAt") is not None


def is_snoozed(thread: dict[str, Any], now: datetime) -> bool:
    """Whether the thread is snoozed right now."""
    until = parse_time(thread.get("snoozedUntil"))
    return until is not None and until > now


def needs_input(thread: dict[str, Any]) -> bool:
    """A run is blocked on an answer from the user."""
    request = thread.get("pendingRuntimeRequest")
    if request and request.get("blocking", True):
        return True
    return thread.get("status") == STATUS_WAITING and not thread.get("blockedOnThreadWait")


@dataclass
class T3CodeData:
    """Everything the entities read."""

    connected: bool = False
    synced: bool = False
    sequence: int | None = None
    threads: dict[str, dict[str, Any]] = field(default_factory=dict)
    archived: dict[str, dict[str, Any]] = field(default_factory=dict)
    projects: dict[str, dict[str, Any]] = field(default_factory=dict)
    older_settled: dict[str, int] = field(default_factory=dict)
    scheduled_tasks: dict[str, dict[str, Any]] = field(default_factory=dict)
    tasks_loaded: bool = False
    time_zone: str | None = None
    environment: dict[str, Any] = field(default_factory=dict)
    providers: dict[str, dict[str, Any]] = field(default_factory=dict)
    providers_loaded: bool = False
    host: dict[str, Any] = field(default_factory=dict)
    database: dict[str, Any] = field(default_factory=dict)
    usage_today: dict[str, Any] = field(default_factory=dict)
    usage_month: dict[str, Any] = field(default_factory=dict)
    # Last COST_HISTORY_DAYS days: {"YYYY-MM-DD": {"cost": float, "tokens": int}}.
    daily_history: dict[str, dict[str, float]] = field(default_factory=dict)
    session: dict[str, Any] = field(default_factory=dict)
    last_event: datetime | None = None
    disconnect_reason: str | None = None


@dataclass
class ThreadStats:
    """Aggregated counters for a set of threads."""

    total: int = 0
    running: int = 0
    waiting_input: int = 0
    stopped: int = 0
    idle: int = 0
    completed: int = 0
    failed: int = 0
    interrupted: int = 0
    queued: int = 0
    inbox: int = 0
    settled: int = 0
    pinned: int = 0
    snoozed: int = 0
    pending_requests: int = 0
    pending_approvals: int = 0
    pending_questions: int = 0
    background_tasks: int = 0
    subagents_running: int = 0
    usage_limited: int = 0
    guest_messages: int = 0
    proposed_plans: int = 0
    by_status: Counter[str] = field(default_factory=Counter)
    by_provider: Counter[str] = field(default_factory=Counter)
    running_by_provider: Counter[str] = field(default_factory=Counter)


def compute_stats(
    threads: list[dict[str, Any]], *, include_subagents: bool
) -> ThreadStats:
    """Count threads by state."""
    stats = ThreadStats()
    now = dt_util.utcnow()
    for thread in threads:
        status = thread.get("status") or "idle"
        sub = is_subagent(thread)
        if sub and status in ACTIVE_STATUSES:
            stats.subagents_running += 1
        if sub and not include_subagents:
            continue
        stats.total += 1
        stats.by_status[status] += 1
        provider = thread.get("providerInstanceId") or "unknown"
        stats.by_provider[provider] += 1
        if status in ACTIVE_STATUSES:
            stats.running += 1
            stats.running_by_provider[provider] += 1
        else:
            stats.stopped += 1
        if status == "idle":
            stats.idle += 1
        elif status == STATUS_COMPLETED:
            stats.completed += 1
        elif status in (STATUS_FAILED, STATUS_ROLLED_BACK):
            stats.failed += 1
        elif status in (STATUS_INTERRUPTED, STATUS_CANCELLED):
            stats.interrupted += 1
        elif status == "queued":
            stats.queued += 1
        if needs_input(thread):
            stats.waiting_input += 1
        request = thread.get("pendingRuntimeRequest")
        if request:
            stats.pending_requests += 1
            if request.get("kind") in APPROVAL_KINDS:
                stats.pending_approvals += 1
            else:
                stats.pending_questions += 1
        if is_settled(thread):
            stats.settled += 1
        elif not sub:
            stats.inbox += 1
        if thread.get("pinnedAt"):
            stats.pinned += 1
        if is_snoozed(thread, now):
            stats.snoozed += 1
        stats.background_tasks += len(thread.get("pendingBackgroundTasks") or [])
        if thread.get("lastErrorClass") == "usage_limit" or thread.get("usageLimitResetAt"):
            stats.usage_limited += 1
        stats.guest_messages += int(thread.get("pendingGuestMessageCount") or 0)
        if thread.get("hasActionableProposedPlan"):
            stats.proposed_plans += 1
    return stats


def summarize_usage(summary: dict[str, Any] | None) -> dict[str, Any]:
    """Collapse usage buckets into totals."""
    if not summary:
        return {}
    cost = 0.0
    savings = 0.0
    input_tokens = 0
    output_tokens = 0
    cache_read = 0
    cache_write = 0
    sessions = 0
    by_model: Counter[str] = Counter()
    by_provider: Counter[str] = Counter()
    by_day: Counter[str] = Counter()
    tokens_by_day: Counter[str] = Counter()
    tokens_by_model: Counter[str] = Counter()
    tokens_by_provider: Counter[str] = Counter()
    for bucket in summary.get("buckets") or []:
        totals = bucket.get("totals") or {}
        bucket_cost = float(bucket.get("costUsd") or 0)
        cost += bucket_cost
        savings += float(bucket.get("cacheSavingsUsd") or 0)
        bucket_tokens = 0
        for key in (
            "uncachedInputTokens",
            "cachedInputTokens",
            "cacheCreationTokens",
            "outputTokens",
        ):
            bucket_tokens += int(totals.get(key) or 0)
        input_tokens += int(totals.get("uncachedInputTokens") or 0)
        cache_read += int(totals.get("cachedInputTokens") or 0)
        cache_write += int(totals.get("cacheCreationTokens") or 0)
        output_tokens += int(totals.get("outputTokens") or 0)
        sessions += int(bucket.get("sessions") or 0)
        by_model[str(bucket.get("model"))] += bucket_cost
        by_provider[str(bucket.get("provider"))] += bucket_cost
        tokens_by_model[str(bucket.get("model"))] += bucket_tokens
        tokens_by_provider[str(bucket.get("provider"))] += bucket_tokens
        if day := bucket.get("day"):
            by_day[day] += bucket_cost
            tokens_by_day[day] += bucket_tokens
    sources = summary.get("sources") or []
    prompt_tokens = input_tokens + cache_read + cache_write
    average = projected = None
    since, until = summary.get("sinceDay"), summary.get("untilDay")
    try:
        first = date.fromisoformat(since)
        last = date.fromisoformat(until)
    except (TypeError, ValueError):
        first = last = None
    if first and last and last >= first:
        elapsed = (last - first).days + 1
        average = round(cost / elapsed, 2)
        if first.day == 1:
            month_days = monthrange(first.year, first.month)[1]
            projected = round(average * month_days, 2)
    return {
        "cost_usd": round(cost, 4),
        "cache_savings_usd": round(savings, 4),
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "cache_read_tokens": cache_read,
        "cache_write_tokens": cache_write,
        "total_tokens": input_tokens + output_tokens + cache_read + cache_write,
        "sessions": sum(int(s.get("distinctSessions") or 0) for s in sources) or sessions,
        "cost_by_model": {k: round(v, 4) for k, v in by_model.most_common()},
        "cost_by_provider": {k: round(v, 4) for k, v in by_provider.most_common()},
        "cost_by_day": {k: round(by_day[k], 2) for k in sorted(by_day)},
        "tokens_by_day": {k: tokens_by_day[k] for k in sorted(tokens_by_day)},
        "tokens_by_model": dict(tokens_by_model.most_common()),
        "tokens_by_provider": dict(tokens_by_provider.most_common()),
        "average_daily_usd": average,
        "projected_usd": projected,
        "cache_hit_ratio": round(cache_read / prompt_tokens, 3) if prompt_tokens else None,
        "since": summary.get("sinceDay"),
        "until": summary.get("untilDay"),
        "pricing": (summary.get("pricing") or {}).get("status"),
        "read_at": summary.get("readAt"),
    }


class T3CodeCoordinator(DataUpdateCoordinator[T3CodeData]):
    """Keeps the socket open and owns the T3 Code state."""

    config_entry: T3CodeConfigEntry

    def __init__(
        self, hass: HomeAssistant, entry: T3CodeConfigEntry, client: T3CodeClient
    ) -> None:
        """Initialize."""
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=DOMAIN,
            update_interval=timedelta(
                seconds=entry.options.get(CONF_SCAN_INTERVAL, DEFAULT_SCAN_INTERVAL)
            ),
        )
        self.client = client
        self.data = T3CodeData()
        self._conn_task: asyncio.Task[None] | None = None
        self._stopping = False
        self._push_handle: asyncio.TimerHandle | None = None
        self._config_fetched_at: datetime | None = None
        self._usage_fetched_at: datetime | None = None
        self._cost_history_imported = False
        self._has_snapshot = False
        self._first_sync = asyncio.Event()
        # Set to cut a reconnect backoff short (the Reconnect button).
        self._wake = asyncio.Event()
        self._stats_cache: dict[str | None, ThreadStats] = {}
        # Values derived from the thread list, recomputed once per push.
        self._memo: dict[str, Any] = {}
        self._last_cost_import: Any = None
        self._usage_tz: Any = None
        # Last state seen by async_cleanup_devices (skips unchanged runs).
        self.cleanup_signature: Any = None

    # ----------------------------------------------------------- options

    @property
    def include_subagents(self) -> bool:
        """Whether subagent threads count as sessions."""
        return self.config_entry.options.get(
            CONF_INCLUDE_SUBAGENTS, DEFAULT_INCLUDE_SUBAGENTS
        )

    @property
    def environment_id(self) -> str | None:
        """The environment id, used in thread links."""
        return self.data.environment.get("environmentId")

    def thread_url(self, thread_id: str) -> str:
        """Link that opens the thread in the T3 Code web UI."""
        env = self.environment_id
        if env:
            return f"{self.client.base_url}/{env}/{thread_id}"
        return self.client.base_url

    def stats(self, project_id: str | None = None) -> ThreadStats:
        """Thread counters, optionally for one project (cached per update)."""
        if (cached := self._stats_cache.get(project_id)) is not None:
            return cached
        if project_id is None:
            stats = compute_stats(
                list(self.data.threads.values()), include_subagents=self.include_subagents
            )
            self._stats_cache[None] = stats
            return stats
        # Bucket every thread by project once, then count all projects together.
        by_project: dict[str, list[dict[str, Any]]] = {pid: [] for pid in self.data.projects}
        by_project.setdefault(project_id, [])
        for thread in self.data.threads.values():
            if (pid := thread.get("projectId")) is not None:
                by_project.setdefault(pid, []).append(thread)
        for pid, threads in by_project.items():
            if pid not in self._stats_cache:
                self._stats_cache[pid] = compute_stats(
                    threads, include_subagents=self.include_subagents
                )
        return self._stats_cache[project_id]

    def memo(self, key: str, compute: Callable[[], Any]) -> Any:
        """Cache a value derived from the current data until the next update."""
        if key not in self._memo:
            self._memo[key] = compute()
        return self._memo[key]

    @callback
    def async_update_listeners(self) -> None:
        """Drop cached counters before entities read them."""
        self._stats_cache.clear()
        self._memo.clear()
        super().async_update_listeners()

    def project_name(self, project_id: str | None) -> str | None:
        """Project title."""
        project = self.data.projects.get(project_id or "")
        return project.get("title") if project else None

    # --------------------------------------------------------- lifecycle

    async def async_start(self) -> None:
        """Connect and wait (briefly) for the first snapshot."""
        await self.client.async_get_auth_session()
        self._start_connection_loop()
        try:
            async with asyncio.timeout(60):
                await self._first_sync.wait()
        except TimeoutError:
            _LOGGER.warning("T3 Code did not send its first snapshot within 60s")

    async def async_stop(self) -> None:
        """Close the connection and cancel any scheduled refresh."""
        self._stopping = True
        await self.async_shutdown()
        if self._push_handle:
            self._push_handle.cancel()
        if self._conn_task:
            self._conn_task.cancel()
            try:
                await self._conn_task
            except (asyncio.CancelledError, Exception):  # noqa: BLE001
                pass
            self._conn_task = None
        await self.client.async_disconnect()

    def _start_connection_loop(self) -> None:
        self._conn_task = self.config_entry.async_create_background_task(
            self.hass, self._connection_loop(), name=f"{DOMAIN} connection"
        )

    async def async_reconnect(self) -> None:
        """Reconnect now: drop the socket, skip any backoff, restart a stopped loop."""
        if self._stopping:
            return
        self._wake.set()
        if self._conn_task is None or self._conn_task.done():
            # The loop ends after the server rejected the token; try again.
            self._start_connection_loop()
            return
        await self.client.async_disconnect()

    async def _sleep(self, seconds: float) -> None:
        """Wait before reconnecting, unless a reconnect is requested."""
        try:
            async with asyncio.timeout(seconds):
                await self._wake.wait()
        except TimeoutError:
            pass

    def _on_stream_end(self, reason: str) -> None:
        """The server ended a subscription but kept the socket: resubscribe."""
        if self._stopping or not self.client.connected:
            return
        _LOGGER.warning("T3 Code ended a subscription (%s); reconnecting", reason)
        self.client.disconnect_reason = reason
        self.hass.async_create_task(self.client.async_disconnect())

    async def _connection_loop(self) -> None:
        delay = RECONNECT_MIN
        while not self._stopping:
            self._wake.clear()
            connected_at: datetime | None = None
            try:
                await self.client.async_connect()
                await self._subscribe()
                connected_at = dt_util.utcnow()
                self.data.connected = True
                self.data.disconnect_reason = None
                self._schedule_push(immediate=True)
                await self.client.async_wait_closed()
                self.data.disconnect_reason = scrub(self.client.disconnect_reason)
            except asyncio.CancelledError:
                raise
            except T3CodeAuthError as err:
                if await self._token_still_valid():
                    # A refused socket ticket (e.g. it expired during a slow start)
                    # is not a revoked token: retry instead of asking the user.
                    _LOGGER.warning(
                        "T3 Code refused the socket (%s) but the token is valid; retrying",
                        err,
                    )
                    self.data.disconnect_reason = scrub(str(err))
                else:
                    _LOGGER.error("T3 Code rejected the token: %s", err)
                    self.data.connected = False
                    self.data.disconnect_reason = scrub(str(err))
                    self._schedule_push(immediate=True)
                    self._first_sync.set()
                    self.config_entry.async_start_reauth(self.hass)
                    return
            except T3CodeError as err:
                self.data.disconnect_reason = scrub(str(err))
                _LOGGER.debug("T3 Code connection failed: %s", err)
            except Exception:  # noqa: BLE001
                _LOGGER.exception("Unexpected error in the T3 Code connection")
            if self._stopping:
                return
            was_connected = self.data.connected
            stable = (
                connected_at is not None
                and dt_util.utcnow() - connected_at >= STABLE_CONNECTION
            )
            if was_connected:
                _LOGGER.info(
                    "Lost connection to T3 Code (%s); reconnecting",
                    self.data.disconnect_reason,
                )
            self.data.connected = False
            self.data.synced = False
            self._schedule_push(immediate=True)
            self._first_sync.set()
            if self._wake.is_set():
                # Reconnect requested by the user: no backoff.
                delay = RECONNECT_MIN
                continue
            if stable:
                # A drop after a good session: retry right away once.
                delay = RECONNECT_MIN
                await self._sleep(1)
                continue
            await self._sleep(delay)
            delay = min(delay * 2, RECONNECT_MAX)

    async def _token_still_valid(self) -> bool:
        """Ask the server whether the token works; unreachable counts as valid.

        Only a definite answer from ``/api/auth/session`` (401/403 or
        ``authenticated: false``) should send the user to reauthentication.
        """
        try:
            await self.client.async_get_auth_session()
        except T3CodeAuthError:
            return False
        except T3CodeError:
            return True
        return True

    async def _subscribe(self) -> None:
        await self.client.async_subscribe(
            "orchestration.subscribeShell",
            {"omitOlderSettled": True, "requestCompletionMarker": True},
            self._on_shell_items,
            on_end=self._on_stream_end,
        )
        await self.client.async_subscribe(
            "scheduledTasks.subscribe",
            {},
            self._on_scheduled_tasks,
            on_end=self._on_stream_end,
        )
        # Static info and polled data right away on (re)connect.
        self._config_fetched_at = None
        self.hass.async_create_task(self.async_request_refresh())

    # ------------------------------------------------------------- push

    @callback
    def _schedule_push(self, *, immediate: bool = False) -> None:
        if immediate:
            if self._push_handle:
                self._push_handle.cancel()
                self._push_handle = None
            self.async_update_listeners()
            return
        if self._push_handle is None:
            self._push_handle = self.hass.loop.call_later(PUSH_DEBOUNCE, self._flush_push)

    @callback
    def _flush_push(self) -> None:
        self._push_handle = None
        self.async_update_listeners()

    async def _on_shell_items(self, items: list[Any]) -> None:
        for item in items:
            kind = item.get("kind")
            if kind == "snapshot":
                self._apply_snapshot(item)
            elif kind == "thread.updated":
                self._apply_thread(item)
            elif kind == "thread.removed":
                bucket = self.data.archived if item.get("location") == "archive" else self.data.threads
                bucket.pop(item.get("threadId"), None)
                self._bump(item)
            elif kind == "project.updated":
                project = item.get("project") or {}
                if project.get("id"):
                    self.data.projects[project["id"]] = project
                self._bump(item)
            elif kind == "project.removed":
                self.data.projects.pop(item.get("projectId"), None)
                self._bump(item)
            elif kind == "synchronized":
                self.data.synced = True
                self._first_sync.set()
            elif kind == "snapshot-required":
                _LOGGER.debug("Server asked for a fresh snapshot; reconnecting")
                self.hass.async_create_task(self.client.async_disconnect())
                return
        self.data.last_event = dt_util.utcnow()
        self._schedule_push()

    def _bump(self, item: dict[str, Any]) -> None:
        seq = item.get("sequence")
        if isinstance(seq, int):
            self.data.sequence = seq

    def _apply_snapshot(self, item: dict[str, Any]) -> None:
        snapshot = item.get("snapshot") or {}
        projects = {p["id"]: p for p in snapshot.get("projects") or [] if p.get("id")}
        if "resolvedRepositoryIdentityRoots" in item and self._has_snapshot:
            # A partial snapshot that only resolves repository identities. Like
            # the T3 Code web client: keep every thread and project, and copy
            # just the identity onto projects with the same workspace root.
            for pid, patch in projects.items():
                current = self.data.projects.get(pid)
                if (
                    current is not None
                    and current.get("workspaceRoot") == patch.get("workspaceRoot")
                    and patch.get("repositoryIdentity") is not None
                ):
                    self.data.projects[pid] = {
                        **current,
                        "repositoryIdentity": patch["repositoryIdentity"],
                    }
            return
        old_threads = self.data.threads
        new_threads = {t["id"]: t for t in snapshot.get("threads") or [] if t.get("id")}
        new_archived = {
            t["id"]: t for t in snapshot.get("archivedThreads") or [] if t.get("id")
        }
        self.data.threads = new_threads
        self.data.archived = new_archived
        self.data.projects = projects
        older = snapshot.get("olderSettled") or {}
        self.data.older_settled = {
            c["projectId"]: int(c.get("count") or 0)
            for c in older.get("counts") or []
            if c.get("projectId")
        }
        self.data.sequence = snapshot.get("snapshotSequence")
        if self._has_snapshot:
            # Report what changed while we were away.
            for thread_id, thread in new_threads.items():
                self._emit_transitions(old_threads.get(thread_id), thread)
            # Threads that finished and were archived while we were away.
            for thread_id, old in old_threads.items():
                if thread_id not in new_threads and thread_id in new_archived:
                    self._emit_transitions(old, new_archived[thread_id])
        self._has_snapshot = True
        self.data.synced = True
        self._first_sync.set()

    def _apply_thread(self, item: dict[str, Any]) -> None:
        thread = item.get("thread") or {}
        thread_id = thread.get("id")
        if not thread_id:
            return
        self._bump(item)
        if item.get("location") == "archive" or thread.get("archivedAt"):
            old = self.data.threads.pop(thread_id, None)
            self.data.archived[thread_id] = thread
        else:
            old = self.data.threads.get(thread_id)
            self.data.archived.pop(thread_id, None)
            self.data.threads[thread_id] = thread
        if self._has_snapshot:
            self._emit_transitions(old, thread)

    # ----------------------------------------------------------- events

    def _event_data(self, thread: dict[str, Any]) -> dict[str, Any]:
        latest = thread.get("latestVisibleMessage") or {}
        return {
            "entry_id": self.config_entry.entry_id,
            "thread_id": thread.get("id"),
            "title": thread.get("title"),
            "project_id": thread.get("projectId"),
            "project": self.project_name(thread.get("projectId")),
            "provider": thread.get("providerInstanceId"),
            "model": (thread.get("modelSelection") or {}).get("model"),
            "status": thread.get("status"),
            "subagent": is_subagent(thread),
            "last_message": (latest.get("text") or "")[:500] or None,
            "error": thread.get("lastError"),
            "url": self.thread_url(thread["id"]),
        }

    def _emit_transitions(
        self, old: dict[str, Any] | None, new: dict[str, Any]
    ) -> None:
        old_status = (old or {}).get("status")
        new_status = new.get("status")
        bus = self.hass.bus
        base = self._event_data(new)
        signal = SIGNAL_THREAD_EVENT.format(entry_id=self.config_entry.entry_id)

        if old is not None and old_status != new_status:
            bus.async_fire(
                EVENT_THREAD_STATUS_CHANGED,
                {**base, "old_status": old_status, "new_status": new_status},
            )
            was_active = old_status in ACTIVE_STATUSES
            is_active = new_status in ACTIVE_STATUSES
            if is_active and not was_active:
                bus.async_fire(EVENT_THREAD_STARTED, base)
                async_dispatcher_send(self.hass, signal, EVENT_TYPE_STARTED, base)
            elif was_active and not is_active:
                bus.async_fire(EVENT_THREAD_FINISHED, base)
                event_type = {
                    STATUS_COMPLETED: EVENT_TYPE_COMPLETED,
                    STATUS_FAILED: EVENT_TYPE_FAILED,
                    STATUS_ROLLED_BACK: EVENT_TYPE_FAILED,
                    STATUS_INTERRUPTED: EVENT_TYPE_INTERRUPTED,
                    STATUS_CANCELLED: EVENT_TYPE_INTERRUPTED,
                }.get(new_status or "", EVENT_TYPE_INTERRUPTED)
                async_dispatcher_send(self.hass, signal, event_type, base)
        elif old is None and new_status in ACTIVE_STATUSES:
            bus.async_fire(EVENT_THREAD_STARTED, base)
            async_dispatcher_send(self.hass, signal, EVENT_TYPE_STARTED, base)

        old_req = (old or {}).get("pendingRuntimeRequest")
        new_req = new.get("pendingRuntimeRequest")
        old_req_id = old_req.get("id") if old_req else None
        new_req_id = new_req.get("id") if new_req else None
        if new_req_id and new_req_id != old_req_id:
            data = {
                **base,
                "request_id": new_req_id,
                "kind": new_req.get("kind"),
                "blocking": new_req.get("blocking", True),
                "user_only": new_req.get("userOnly", False),
            }
            bus.async_fire(EVENT_REQUEST_PENDING, data)
            async_dispatcher_send(self.hass, signal, EVENT_TYPE_REQUEST, data)
        if old_req_id and old_req_id != new_req_id:
            bus.async_fire(EVENT_REQUEST_RESOLVED, {**base, "request_id": old_req_id})

    async def _on_scheduled_tasks(self, values: list[Any]) -> None:
        for value in values:
            if not isinstance(value, dict):
                continue
            self.data.scheduled_tasks = {
                t["id"]: t for t in value.get("tasks") or [] if t.get("id")
            }
            self.data.time_zone = value.get("timeZone") or self.data.time_zone
            self.data.tasks_loaded = True
        self._schedule_push()

    # ------------------------------------------------------------- poll

    @callback
    def force_full_refresh(self) -> None:
        """Make the next poll re-read config and usage too."""
        self._config_fetched_at = None
        self._usage_fetched_at = None

    async def _async_update_data(self) -> T3CodeData:
        """Poll the data that has no push stream."""
        data = self.data
        if not self.client.connected:
            if self._conn_task is None:
                return data
            # The socket is reconnecting; check the token so a revoked one triggers reauth.
            try:
                data.session = await self.client.async_get_auth_session()
            except T3CodeAuthError as err:
                raise ConfigEntryAuthFailed(str(err)) from err
            except T3CodeError as err:
                raise UpdateFailed(f"T3 Code is unreachable: {err}") from err
            return data

        now = dt_util.utcnow()
        results = await asyncio.gather(
            self.client.async_call("server.getHostResources"),
            self.client.async_call("server.getDatabaseStorage"),
            return_exceptions=True,
        )
        if isinstance(results[0], dict):
            data.host = results[0]
        if isinstance(results[1], dict):
            data.database = results[1]

        if (
            self._config_fetched_at is None
            or now - self._config_fetched_at > CONFIG_REFRESH_INTERVAL
        ):
            if await self._refresh_config():
                self._config_fetched_at = now

        if self.config_entry.options.get(CONF_USAGE, DEFAULT_USAGE) and (
            self._usage_fetched_at is None
            or now - self._usage_fetched_at > USAGE_REFRESH_INTERVAL
        ):
            if await self._refresh_usage():
                self._usage_fetched_at = now
        return data

    async def _refresh_config(self) -> bool:
        """Read config and providers. Returns False when it should be retried."""
        try:
            config = await self.client.async_call("server.getConfig", timeout=60)
            session = await self.client.async_get_auth_session()
        except T3CodeAuthError as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except T3CodeError as err:
            _LOGGER.debug("Could not read the server config: %s", err)
            return False
        self.data.session = session
        self.data.environment = dict(config.get("environment") or {})
        self.data.environment.pop("capabilities", None)
        self.data.environment["serverTime"] = config.get("serverTime")
        providers: dict[str, dict[str, Any]] = {}
        for provider in config.get("providers") or []:
            instance = provider.get("instanceId")
            if not instance:
                continue
            providers[instance] = {
                key: provider.get(key)
                for key in (
                    "instanceId",
                    "driver",
                    "displayName",
                    "enabled",
                    "installed",
                    "version",
                    "status",
                    "message",
                    "checkedAt",
                )
            }
            auth = provider.get("auth")
            if isinstance(auth, dict):
                providers[instance]["auth"] = auth.get("status")
            providers[instance]["models"] = len(provider.get("models") or [])
        self.data.providers = providers
        self.data.providers_loaded = True
        return True

    def _usage_today(self) -> date:
        """Today in the time zone the server groups usage by."""
        return dt_util.now(self._usage_tz or dt_util.get_default_time_zone()).date()

    def usage_day(self) -> str:
        """Today as the usage history labels it (the server's day)."""
        return self._usage_today().isoformat()

    async def _refresh_usage(self) -> bool:
        """Read usage. Returns False when it should be retried."""
        tz_name = self.data.time_zone or str(self.hass.config.time_zone)
        # Loading a zone can touch the disk, so use the async helper.
        self._usage_tz = await dt_util.async_get_time_zone(tz_name)
        today = self._usage_today()
        month_start = today.replace(day=1)

        async def _summary(since: str) -> dict[str, Any] | None:
            try:
                return await self.client.async_call(
                    "server.getUsageSummary",
                    {
                        "sinceDay": since,
                        "untilDay": today.isoformat(),
                        "timeZone": tz_name,
                        "provisional": True,
                    },
                    timeout=120,
                )
            except T3CodeError as err:
                _LOGGER.debug("Usage summary unavailable: %s", err)
                return None

        today_summary, month_summary = await asyncio.gather(
            _summary(today.isoformat()), _summary(month_start.isoformat())
        )
        if today_summary is not None:
            self.data.usage_today = summarize_usage(today_summary)
        if month_summary is not None:
            self.data.usage_month = summarize_usage(month_summary)
        # Daily cost statistics: once per start fill the last COST_HISTORY_DAYS,
        # afterwards the month summary keeps the current days up to date.
        history = month_summary
        if not self._cost_history_imported:
            history = await _summary((today - timedelta(days=COST_HISTORY_DAYS - 1)).isoformat())
        elif today.day == 1:
            # The last minutes of the previous month only show up after
            # midnight; on the 1st keep rewriting yesterday too.
            history = await _summary((today - timedelta(days=1)).isoformat())
        if history is not None and history is not month_summary:
            self._merge_history(summarize_usage(history))
        if self.data.usage_month:
            self._merge_history(self.data.usage_month)
        if history is not None:
            # Only rewrite the statistics when a day's cost or tokens changed.
            signature = (
                history.get("sinceDay"),
                history.get("untilDay"),
                tuple(
                    sorted(
                        (
                            str(b.get("day")),
                            str(b.get("model")),
                            str(b.get("costUsd")),
                            bucket_tokens(b),
                        )
                        for b in history.get("buckets") or []
                    )
                ),
            )
            if signature != self._last_cost_import:
                try:
                    await async_import_daily_cost(self.hass, self.config_entry, history)
                    self._cost_history_imported = True
                    self._last_cost_import = signature
                except Exception:  # noqa: BLE001 - charts are a bonus, never break polling
                    _LOGGER.exception("Could not store the daily cost statistics")
        return today_summary is not None and month_summary is not None

    def _merge_history(self, summary: dict[str, Any]) -> None:
        """Fold a summary's per-day cost and tokens into the rolling history."""
        history = self.data.daily_history
        cost_by_day = summary.get("cost_by_day") or {}
        tokens_by_day = summary.get("tokens_by_day") or {}
        for day in set(cost_by_day) | set(tokens_by_day):
            history[day] = {
                "cost": round(float(cost_by_day.get(day) or 0), 2),
                "tokens": int(tokens_by_day.get(day) or 0),
            }
        cutoff = (self._usage_today() - timedelta(days=COST_HISTORY_DAYS - 1)).isoformat()
        self.data.daily_history = {d: history[d] for d in sorted(history) if d >= cutoff}

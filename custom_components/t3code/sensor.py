"""Sensors for T3 Code."""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
import logging
from typing import TYPE_CHECKING, Any

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.const import PERCENTAGE, EntityCategory, UnitOfInformation
from homeassistant.core import HomeAssistant
try:
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
except ImportError:  # Home Assistant < 2025.3
    from homeassistant.helpers.entity_platform import (
        AddEntitiesCallback as AddConfigEntryEntitiesCallback,
    )

from .const import (
    ACTIVE_STATUSES,
    CONF_USAGE,
    DEFAULT_USAGE,
    PROVIDER_STATUSES,
    SCHEDULED_TASK_RUN_STATUSES,
    THREAD_STATUSES,
)
from .coordinator import T3CodeCoordinator, is_settled, is_subagent, needs_input, parse_time
from .entity import (
    T3CodeEntity,
    T3CodeProjectEntity,
    T3CodeThreadEntity,
    async_add_dynamic,
    enabled_provider_ids,
    scheduled_task_ids,
    tracked_project_ids,
    tracked_thread_ids,
)
from .statistics import cost_statistic_id, tokens_statistic_id

_LOGGER = logging.getLogger(__name__)
_UNKNOWN_LOGGED: set[tuple[str, str]] = set()


def _enum_state(entity: SensorEntity, value: Any, options: list[str]) -> str | None:
    """Return ``value`` if it is a known option; log unknown values once."""
    if value is None or value in options:
        return value
    key = (type(entity).__name__, str(value))
    if key not in _UNKNOWN_LOGGED:
        _UNKNOWN_LOGGED.add(key)
        _LOGGER.warning(
            "%s reported an unknown status %r; showing it as unknown. "
            "A newer T3 Code server may need an integration update",
            entity.entity_id,
            value,
        )
    return None


if TYPE_CHECKING:
    from . import T3CodeConfigEntry

PARALLEL_UPDATES = 0
MAX_LIST = 25
MAX_PROJECTS = 60
ACTIVITY_STATES = ["waiting_input", "running", "idle"]


def _open_prs(thread: dict[str, Any]) -> list[dict[str, Any]]:
    return [
        pr
        for pr in thread.get("pullRequests") or []
        if ((pr.get("snapshot") or {}).get("state") or "").lower() == "open"
    ]


def _thread_summary(coordinator: T3CodeCoordinator, thread: dict[str, Any]) -> dict[str, Any]:
    request = thread.get("pendingRuntimeRequest") or {}
    selection = thread.get("modelSelection") or {}
    options = {o.get("id"): o.get("value") for o in selection.get("options") or []}
    active = thread.get("status") in ACTIVE_STATUSES
    goal = thread.get("goal") or {}
    return {
        "thread_id": thread.get("id"),
        "title": (thread.get("title") or "")[:200] or None,
        "project": coordinator.project_name(thread.get("projectId")),
        "status": thread.get("status"),
        "provider": thread.get("providerInstanceId"),
        "model": selection.get("model"),
        "effort": options.get("effort") or options.get("thought_level"),
        "branch": thread.get("branch"),
        "request": request.get("kind"),
        "run_started_at": (
            thread.get("activityRunStartedAt") or thread.get("latestRunStartedAt")
            if active
            else None
        ),
        "updated_at": thread.get("updatedAt"),
        "goal": (goal.get("objective") or "")[:300] or None if goal.get("status") == "active" else None,
        "open_prs": len(_open_prs(thread)),
        "settled": is_settled(thread),
        "url": coordinator.thread_url(thread["id"]),
    }


def _project_summary(coordinator: T3CodeCoordinator) -> list[dict[str, Any]]:
    """Projects that have sessions, most recently active first."""
    return coordinator.memo("project_summary", lambda: _compute_project_summary(coordinator))


def _compute_project_summary(coordinator: T3CodeCoordinator) -> list[dict[str, Any]]:
    last: dict[str, str] = {}
    failed: Counter[str] = Counter()
    for thread in coordinator.data.threads.values():
        pid = thread.get("projectId")
        if not pid:
            continue
        if (thread.get("updatedAt") or "") > last.get(pid, ""):
            last[pid] = thread["updatedAt"]
        if thread.get("status") in ("failed", "rolled_back") and not is_settled(thread):
            failed[pid] += 1
    rows = []
    for pid, project in coordinator.data.projects.items():
        if project.get("archivedAt") or pid not in last:
            continue
        stats = coordinator.stats(pid)
        failed_open = failed[pid]
        rows.append(
            {
                "project": project.get("title"),
                "running": stats.running,
                "waiting": stats.waiting_input,
                "inbox": stats.inbox,
                "failed": failed_open,
                "total": stats.total,
                "last_activity": last[pid],
            }
        )
    rows.sort(key=lambda r: r["last_activity"], reverse=True)
    return rows[:MAX_PROJECTS]


def _pull_requests(coordinator: T3CodeCoordinator) -> list[dict[str, Any]]:
    return coordinator.memo("pull_requests", lambda: _compute_pull_requests(coordinator))


def _compute_pull_requests(coordinator: T3CodeCoordinator) -> list[dict[str, Any]]:
    seen: dict[str, dict[str, Any]] = {}
    for thread in coordinator.data.threads.values():
        for pr in _open_prs(thread):
            snap = pr.get("snapshot") or {}
            url = pr.get("url") or f"{pr.get('repository')}#{pr.get('number')}"
            seen[url] = {
                "title": snap.get("title"),
                "repository": pr.get("repository"),
                "number": pr.get("number"),
                "url": pr.get("url"),
                "draft": snap.get("isDraft", False),
                "additions": snap.get("additions"),
                "deletions": snap.get("deletions"),
                "updated_at": snap.get("updatedAt"),
                "thread": thread.get("title"),
                "project": coordinator.project_name(thread.get("projectId")),
            }
    return sorted(seen.values(), key=lambda p: p.get("updated_at") or "", reverse=True)


def _thread_list(
    coordinator: T3CodeCoordinator, predicate: Callable[[dict[str, Any]], bool]
) -> list[dict[str, Any]]:
    threads = [
        t
        for t in coordinator.data.threads.values()
        if predicate(t) and (coordinator.include_subagents or not is_subagent(t))
    ]
    threads.sort(key=lambda t: t.get("updatedAt") or "", reverse=True)
    return [_thread_summary(coordinator, t) for t in threads[:MAX_LIST]]


def _activity(coordinator: T3CodeCoordinator) -> str:
    stats = coordinator.stats()
    if stats.waiting_input:
        return "waiting_input"
    if stats.running:
        return "running"
    return "idle"


def _latest_thread(coordinator: T3CodeCoordinator) -> dict[str, Any] | None:
    def _compute() -> dict[str, Any] | None:
        threads = [t for t in coordinator.data.threads.values() if not is_subagent(t)]
        if not threads:
            return None
        return max(threads, key=lambda t: t.get("updatedAt") or "")

    return coordinator.memo("latest_thread", _compute)


def _pending_requests(coordinator: T3CodeCoordinator) -> list[dict[str, Any]]:
    """Threads with a pending request, counted like ``pending_requests``."""
    threads = [
        t
        for t in coordinator.data.threads.values()
        if t.get("pendingRuntimeRequest")
        and (coordinator.include_subagents or not is_subagent(t))
    ]
    threads.sort(
        key=lambda t: t["pendingRuntimeRequest"].get("createdAt") or "", reverse=True
    )
    return [
        {
            **_thread_summary(coordinator, t),
            "request_id": t["pendingRuntimeRequest"].get("id"),
            "kind": t["pendingRuntimeRequest"].get("kind"),
            "blocking": t["pendingRuntimeRequest"].get("blocking", True),
            "created_at": t["pendingRuntimeRequest"].get("createdAt"),
        }
        for t in threads[:MAX_LIST]
    ]


def _next_task_run(coordinator: T3CodeCoordinator) -> datetime | None:
    runs = [
        parse_time(task.get("nextRunAt"))
        for task in coordinator.data.scheduled_tasks.values()
        if task.get("enabled")
    ]
    runs = [r for r in runs if r is not None]
    return min(runs) if runs else None


def _memory_used_pct(host: dict[str, Any]) -> float | None:
    total = host.get("totalMemoryBytes")
    avail = host.get("availableMemoryBytes")
    if not total or avail is None:
        return None
    return round((1 - avail / total) * 100, 1)


@dataclass(frozen=True, kw_only=True)
class T3SensorDescription(SensorEntityDescription):
    """Describes a hub sensor."""

    value_fn: Callable[[T3CodeCoordinator], Any]
    attrs_fn: Callable[[T3CodeCoordinator], dict[str, Any]] | None = None
    usage: bool = False


HUB_SENSORS: tuple[T3SensorDescription, ...] = (
    T3SensorDescription(
        key="activity",
        translation_key="activity",
        device_class=SensorDeviceClass.ENUM,
        options=ACTIVITY_STATES,
        value_fn=_activity,
    ),
    T3SensorDescription(
        key="running_sessions",
        translation_key="running_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().running,
        attrs_fn=lambda c: {
            "threads": _thread_list(c, lambda t: t.get("status") in ACTIVE_STATUSES),
            "by_provider": dict(c.stats().running_by_provider),
        },
    ),
    T3SensorDescription(
        key="waiting_sessions",
        translation_key="waiting_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().waiting_input,
        attrs_fn=lambda c: {"threads": _thread_list(c, needs_input)},
    ),
    T3SensorDescription(
        key="stopped_sessions",
        translation_key="stopped_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().stopped,
        attrs_fn=lambda c: {
            k: v
            for k, v in c.stats().by_status.items()
            if k not in ACTIVE_STATUSES
        },
    ),
    T3SensorDescription(
        key="total_sessions",
        translation_key="total_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().total,
        attrs_fn=lambda c: {
            "by_status": dict(c.stats().by_status),
            "by_provider": dict(c.stats().by_provider),
            "older_settled": sum(c.data.older_settled.values()),
        },
    ),
    T3SensorDescription(
        key="inbox_sessions",
        translation_key="inbox_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().inbox,
        attrs_fn=lambda c: {"threads": _thread_list(c, lambda t: not is_settled(t))},
    ),
    T3SensorDescription(
        key="failed_sessions",
        translation_key="failed_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().failed,
        attrs_fn=lambda c: {
            "threads": _thread_list(c, lambda t: t.get("status") in ("failed", "rolled_back"))
        },
    ),
    T3SensorDescription(
        key="interrupted_sessions",
        translation_key="interrupted_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().interrupted,
        entity_registry_enabled_default=False,
    ),
    T3SensorDescription(
        key="completed_sessions",
        translation_key="completed_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().completed,
        entity_registry_enabled_default=False,
    ),
    T3SensorDescription(
        key="queued_sessions",
        translation_key="queued_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().queued,
        entity_registry_enabled_default=False,
    ),
    T3SensorDescription(
        key="pending_requests",
        translation_key="pending_requests",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().pending_requests,
        attrs_fn=lambda c: {"requests": _pending_requests(c)},
    ),
    T3SensorDescription(
        key="pending_approvals",
        translation_key="pending_approvals",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().pending_approvals,
    ),
    T3SensorDescription(
        key="pending_questions",
        translation_key="pending_questions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().pending_questions,
    ),
    T3SensorDescription(
        key="background_tasks",
        translation_key="background_tasks",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().background_tasks,
    ),
    T3SensorDescription(
        key="subagents_running",
        translation_key="subagents_running",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().subagents_running,
    ),
    T3SensorDescription(
        key="pinned_sessions",
        translation_key="pinned_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().pinned,
        entity_registry_enabled_default=False,
    ),
    T3SensorDescription(
        key="snoozed_sessions",
        translation_key="snoozed_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().snoozed,
        entity_registry_enabled_default=False,
    ),
    T3SensorDescription(
        key="usage_limited_sessions",
        translation_key="usage_limited_sessions",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().usage_limited,
        entity_registry_enabled_default=False,
    ),
    T3SensorDescription(
        key="guest_messages",
        translation_key="guest_messages",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.stats().guest_messages,
        entity_registry_enabled_default=False,
    ),
    T3SensorDescription(
        key="projects",
        translation_key="projects",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: sum(
            1 for p in c.data.projects.values() if not p.get("archivedAt")
        ),
        attrs_fn=lambda c: {
            "projects": {
                pid: p.get("title") for pid, p in c.data.projects.items() if not p.get("archivedAt")
            },
            "summary": _project_summary(c),
        },
    ),
    T3SensorDescription(
        key="open_pull_requests",
        translation_key="open_pull_requests",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: len(_pull_requests(c)),
        attrs_fn=lambda c: {"pull_requests": _pull_requests(c)[:MAX_LIST]},
    ),
    T3SensorDescription(
        key="last_activity",
        translation_key="last_activity",
        device_class=SensorDeviceClass.TIMESTAMP,
        value_fn=lambda c: parse_time((_latest_thread(c) or {}).get("updatedAt")),
    ),
    T3SensorDescription(
        key="latest_thread",
        translation_key="latest_thread",
        value_fn=lambda c: ((_latest_thread(c) or {}).get("title") or "")[:255] or None,
        attrs_fn=lambda c: (
            _thread_summary(c, t)
            | {
                "last_message": (
                    (t.get("latestVisibleMessage") or {}).get("text") or ""
                )[:1000]
                or None
            }
            if (t := _latest_thread(c))
            else {}
        ),
    ),
    T3SensorDescription(
        key="scheduled_tasks",
        translation_key="scheduled_tasks",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: len(c.data.scheduled_tasks),
        attrs_fn=lambda c: {
            "enabled": sum(1 for t in c.data.scheduled_tasks.values() if t.get("enabled")),
            "time_zone": c.data.time_zone,
        },
    ),
    T3SensorDescription(
        key="next_scheduled_run",
        translation_key="next_scheduled_run",
        device_class=SensorDeviceClass.TIMESTAMP,
        value_fn=_next_task_run,
    ),
    T3SensorDescription(
        key="providers_ready",
        translation_key="providers_ready",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: sum(
            1 for p in c.data.providers.values() if p.get("status") == "ready"
        )
        if c.data.providers
        else None,
        attrs_fn=lambda c: {
            pid: p.get("status") for pid, p in c.data.providers.items() if p.get("enabled")
        },
    ),
    # Host
    T3SensorDescription(
        key="cpu",
        translation_key="cpu",
        native_unit_of_measurement=PERCENTAGE,
        state_class=SensorStateClass.MEASUREMENT,
        suggested_display_precision=1,
        value_fn=lambda c: round(c.data.host["cpuUtilization"] * 100, 1)
        if c.data.host.get("cpuUtilization") is not None
        else None,
        attrs_fn=lambda c: {"cpu_count": c.data.host.get("cpuCount")},
    ),
    T3SensorDescription(
        key="memory_used",
        translation_key="memory_used",
        native_unit_of_measurement=PERCENTAGE,
        state_class=SensorStateClass.MEASUREMENT,
        suggested_display_precision=1,
        value_fn=lambda c: _memory_used_pct(c.data.host),
    ),
    T3SensorDescription(
        key="memory_available",
        translation_key="memory_available",
        device_class=SensorDeviceClass.DATA_SIZE,
        native_unit_of_measurement=UnitOfInformation.BYTES,
        suggested_unit_of_measurement=UnitOfInformation.GIBIBYTES,
        suggested_display_precision=2,
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.data.host.get("availableMemoryBytes"),
        entity_registry_enabled_default=False,
    ),
    T3SensorDescription(
        key="database_size",
        translation_key="database_size",
        device_class=SensorDeviceClass.DATA_SIZE,
        native_unit_of_measurement=UnitOfInformation.BYTES,
        suggested_unit_of_measurement=UnitOfInformation.MEBIBYTES,
        suggested_display_precision=0,
        state_class=SensorStateClass.MEASUREMENT,
        entity_category=EntityCategory.DIAGNOSTIC,
        value_fn=lambda c: c.data.database.get("databaseBytes"),
        attrs_fn=lambda c: {"reclaimable_bytes": c.data.database.get("reclaimableBytes")},
    ),
    T3SensorDescription(
        key="server_version",
        translation_key="server_version",
        entity_category=EntityCategory.DIAGNOSTIC,
        value_fn=lambda c: c.data.environment.get("serverVersion"),
        attrs_fn=lambda c: {
            "environment_id": c.data.environment.get("environmentId"),
            "label": c.data.environment.get("label"),
            "platform": c.data.environment.get("platform"),
            "orchestration_protocol": c.data.environment.get("orchestrationProtocolVersion"),
        },
    ),
    T3SensorDescription(
        key="token_expires",
        translation_key="token_expires",
        device_class=SensorDeviceClass.TIMESTAMP,
        entity_category=EntityCategory.DIAGNOSTIC,
        value_fn=lambda c: parse_time(c.data.session.get("expiresAt")),
        attrs_fn=lambda c: {
            "scopes": c.data.session.get("scopes"),
            "permissions": c.data.session.get("permissions"),
        },
    ),
    # Usage
    T3SensorDescription(
        key="cost_today",
        translation_key="cost_today",
        device_class=SensorDeviceClass.MONETARY,
        native_unit_of_measurement="USD",
        suggested_display_precision=2,
        usage=True,
        value_fn=lambda c: c.data.usage_today.get("cost_usd"),
        attrs_fn=lambda c: {
            k: c.data.usage_today.get(k)
            for k in (
                "cost_by_model",
                "cost_by_provider",
                "cache_savings_usd",
                "cache_hit_ratio",
                "pricing",
            )
        },
    ),
    T3SensorDescription(
        key="tokens_today",
        translation_key="tokens_today",
        state_class=SensorStateClass.MEASUREMENT,
        native_unit_of_measurement="tokens",
        usage=True,
        value_fn=lambda c: c.data.usage_today.get("total_tokens"),
        attrs_fn=lambda c: {
            k: c.data.usage_today.get(k)
            for k in (
                "input_tokens",
                "output_tokens",
                "cache_read_tokens",
                "cache_write_tokens",
                "tokens_by_model",
                "tokens_by_provider",
                "cache_hit_ratio",
                "sessions",
            )
        },
    ),
    T3SensorDescription(
        key="cost_month",
        translation_key="cost_month",
        device_class=SensorDeviceClass.MONETARY,
        native_unit_of_measurement="USD",
        suggested_display_precision=2,
        usage=True,
        value_fn=lambda c: c.data.usage_month.get("cost_usd"),
        attrs_fn=lambda c: {
            k: c.data.usage_month.get(k)
            for k in (
                "cost_by_model",
                "cost_by_provider",
                "cost_by_day",
                "average_daily_usd",
                "projected_usd",
                "cache_savings_usd",
                "cache_hit_ratio",
                "since",
            )
        }
        | {
            "statistic_id": cost_statistic_id(c.config_entry),
            "usage_day": c.usage_day(),
            "cost_history": {d: v["cost"] for d, v in c.data.daily_history.items()},
        },
    ),
    T3SensorDescription(
        key="cost_month_projected",
        translation_key="cost_month_projected",
        device_class=SensorDeviceClass.MONETARY,
        native_unit_of_measurement="USD",
        suggested_display_precision=2,
        usage=True,
        value_fn=lambda c: c.data.usage_month.get("projected_usd"),
    ),
    T3SensorDescription(
        key="cost_daily_average",
        translation_key="cost_daily_average",
        device_class=SensorDeviceClass.MONETARY,
        native_unit_of_measurement="USD",
        suggested_display_precision=2,
        usage=True,
        value_fn=lambda c: c.data.usage_month.get("average_daily_usd"),
    ),
    T3SensorDescription(
        key="tokens_month",
        translation_key="tokens_month",
        state_class=SensorStateClass.MEASUREMENT,
        native_unit_of_measurement="tokens",
        usage=True,
        value_fn=lambda c: c.data.usage_month.get("total_tokens"),
        attrs_fn=lambda c: {
            k: c.data.usage_month.get(k)
            for k in (
                "input_tokens",
                "output_tokens",
                "cache_read_tokens",
                "cache_write_tokens",
                "tokens_by_day",
                "tokens_by_model",
                "tokens_by_provider",
                "cache_hit_ratio",
                "sessions",
            )
        }
        | {
            "statistic_id": tokens_statistic_id(c.config_entry),
            "usage_day": c.usage_day(),
            "tokens_history": {d: v["tokens"] for d, v in c.data.daily_history.items()},
        },
    ),
)


class T3HubSensor(T3CodeEntity, SensorEntity):
    """Environment-wide sensor."""

    entity_description: T3SensorDescription
    # Bulky attributes (chart data and lists for the cards) are live-only: keeping
    # them out of the recorder saves database space and avoids its 16 KB limit.
    _unrecorded_attributes = frozenset(
        {
            "cost_history",
            "tokens_history",
            "cost_by_day",
            "tokens_by_day",
            "threads",
            "requests",
            "projects",
            "summary",
            "pull_requests",
        }
    )

    def __init__(self, coordinator: T3CodeCoordinator, description: T3SensorDescription) -> None:
        """Initialize."""
        super().__init__(coordinator, description.key)
        self.entity_description = description

    @property
    def native_value(self) -> Any:
        """State."""
        return self.entity_description.value_fn(self.coordinator)

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        """Attributes."""
        if self.entity_description.attrs_fn is None:
            return None
        return self.entity_description.attrs_fn(self.coordinator)


class T3ProjectSessionsSensor(T3CodeProjectEntity, SensorEntity):
    """Running sessions in one project."""

    _attr_translation_key = "project_running"
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator: T3CodeCoordinator, project_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, project_id, "running")

    @property
    def native_value(self) -> int:
        """Running sessions."""
        return self.coordinator.stats(self.project_id).running

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Breakdown."""
        stats = self.coordinator.stats(self.project_id)
        project = self.project or {}
        return {
            "total": stats.total,
            "waiting_input": stats.waiting_input,
            "stopped": stats.stopped,
            "inbox": stats.inbox,
            "failed": stats.failed,
            "pending_requests": stats.pending_requests,
            "older_settled": self.coordinator.data.older_settled.get(self.project_id, 0),
            "by_status": dict(stats.by_status),
            "workspace_root": project.get("workspaceRoot"),
            "project_id": self.project_id,
        }


class T3ProjectCountSensor(T3CodeProjectEntity, SensorEntity):
    """Total, waiting, or inbox sessions in one project."""

    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator: T3CodeCoordinator, project_id: str, field: str) -> None:
        """Initialize."""
        super().__init__(coordinator, project_id, field)
        self._field = field
        self._attr_translation_key = f"project_{field}"

    @property
    def native_value(self) -> int:
        """Count."""
        return getattr(self.coordinator.stats(self.project_id), self._field)


class T3ThreadStatusSensor(T3CodeThreadEntity, SensorEntity):
    """Run status of a thread."""

    _attr_translation_key = "thread_status"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = THREAD_STATUSES

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, "status")

    @property
    def native_value(self) -> str | None:
        """Status."""
        status = (self.thread or {}).get("status")
        return _enum_state(self, status, THREAD_STATUSES)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Thread details."""
        thread = self.thread or {}
        selection = thread.get("modelSelection") or {}
        request = thread.get("pendingRuntimeRequest")
        return {
            "thread_id": self.thread_id,
            "title": thread.get("title"),
            "project": self.coordinator.project_name(thread.get("projectId")),
            "project_id": thread.get("projectId"),
            "provider": thread.get("providerInstanceId"),
            "model": selection.get("model"),
            "runtime_mode": thread.get("runtimeMode"),
            "interaction_mode": thread.get("interactionMode"),
            "branch": thread.get("branch"),
            "worktree": thread.get("worktreePath"),
            "activity": thread.get("activityRunStatus"),
            "pending_request": request,
            "background_tasks": len(thread.get("pendingBackgroundTasks") or []),
            "pinned": bool(thread.get("pinnedAt")),
            "settled": is_settled(thread),
            "snoozed_until": thread.get("snoozedUntil"),
            "last_error": thread.get("lastError"),
            "error_class": thread.get("lastErrorClass"),
            "usage_limit_reset": thread.get("usageLimitResetAt"),
            "run_started": thread.get("latestRunStartedAt"),
            "run_completed": thread.get("latestRunCompletedAt"),
            "messages": thread.get("visibleItemCount"),
            "pull_requests": [
                pr.get("url") for pr in thread.get("pullRequests") or [] if isinstance(pr, dict)
            ],
            "url": self.coordinator.thread_url(self.thread_id),
        }


class T3ThreadLastMessageSensor(T3CodeThreadEntity, SensorEntity):
    """Latest visible message in a thread.

    Disabled by default: T3 Code 0.1.x always sends ``latestVisibleMessage: null``
    in the shell stream, so the sensor stays unknown until the server fills it.
    """

    _attr_translation_key = "thread_last_message"
    _attr_entity_registry_enabled_default = False

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, "last_message")

    @property
    def native_value(self) -> str | None:
        """First 255 characters of the message."""
        latest = (self.thread or {}).get("latestVisibleMessage") or {}
        text = (latest.get("text") or "").strip()
        return text[:255] or None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Full text."""
        latest = (self.thread or {}).get("latestVisibleMessage") or {}
        return {
            "role": latest.get("role"),
            "text": (latest.get("text") or "")[:4000],
            "updated_at": latest.get("updatedAt"),
        }


class T3ThreadUpdatedSensor(T3CodeThreadEntity, SensorEntity):
    """Last update of a thread."""

    _attr_translation_key = "thread_updated"
    _attr_device_class = SensorDeviceClass.TIMESTAMP

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, "updated")

    @property
    def native_value(self) -> datetime | None:
        """Timestamp."""
        return parse_time((self.thread or {}).get("updatedAt"))


class T3ProviderSensor(T3CodeEntity, SensorEntity):
    """Health of a provider instance."""

    _attr_translation_key = "provider_status"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = PROVIDER_STATUSES

    def __init__(self, coordinator: T3CodeCoordinator, provider_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, f"provider_{provider_id}")
        self.provider_id = provider_id
        provider = coordinator.data.providers.get(provider_id) or {}
        self._attr_translation_placeholders = {
            "provider": provider.get("displayName") or provider_id
        }

    @property
    def native_value(self) -> str | None:
        """Status."""
        status = (self.coordinator.data.providers.get(self.provider_id) or {}).get("status")
        return _enum_state(self, status, PROVIDER_STATUSES)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Details."""
        provider = self.coordinator.data.providers.get(self.provider_id) or {}
        stats = self.coordinator.stats()
        return {
            **{k: v for k, v in provider.items() if k != "status"},
            "running_sessions": stats.running_by_provider.get(self.provider_id, 0),
            "sessions": stats.by_provider.get(self.provider_id, 0),
        }


class T3TaskSensor(T3CodeEntity, SensorEntity):
    """Last run of a scheduled task."""

    _attr_translation_key = "task_last_run"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = SCHEDULED_TASK_RUN_STATUSES

    def __init__(self, coordinator: T3CodeCoordinator, task_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, f"task_{task_id}_last_run")
        self.task_id = task_id
        task = coordinator.data.scheduled_tasks.get(task_id) or {}
        self._attr_translation_placeholders = {"task": task.get("title") or task_id}

    @property
    def available(self) -> bool:
        """Available while the task exists."""
        return super().available and self.task_id in self.coordinator.data.scheduled_tasks

    @property
    def native_value(self) -> str | None:
        """Status."""
        task = self.coordinator.data.scheduled_tasks.get(self.task_id) or {}
        status = task.get("lastRunStatus")
        return _enum_state(self, status, SCHEDULED_TASK_RUN_STATUSES)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Details."""
        task = self.coordinator.data.scheduled_tasks.get(self.task_id) or {}
        return {
            "task_id": self.task_id,
            "title": task.get("title"),
            "enabled": task.get("enabled"),
            "schedule": task.get("schedule"),
            "next_run": task.get("nextRunAt"),
            "last_run": task.get("lastRunAt"),
            "last_error": task.get("lastRunError"),
            "run_count": task.get("runCount"),
            "project": self.coordinator.project_name(task.get("projectId")),
            "thread_id": task.get("threadId"),
            "blocked_by_policy": task.get("blockedByPolicy"),
        }


async def async_setup_entry(
    hass: HomeAssistant,
    entry: T3CodeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up sensors."""
    coordinator = entry.runtime_data
    usage = entry.options.get(CONF_USAGE, DEFAULT_USAGE)
    async_add_entities(
        T3HubSensor(coordinator, description)
        for description in HUB_SENSORS
        if usage or not description.usage
    )
    async_add_dynamic(
        coordinator,
        async_add_entities,
        tracked_project_ids,
        lambda pid: [
            T3ProjectSessionsSensor(coordinator, pid),
            T3ProjectCountSensor(coordinator, pid, "total"),
            T3ProjectCountSensor(coordinator, pid, "waiting_input"),
            T3ProjectCountSensor(coordinator, pid, "inbox"),
        ],
    )
    async_add_dynamic(
        coordinator,
        async_add_entities,
        tracked_thread_ids,
        lambda tid: [
            T3ThreadStatusSensor(coordinator, tid),
            T3ThreadLastMessageSensor(coordinator, tid),
            T3ThreadUpdatedSensor(coordinator, tid),
        ],
    )
    async_add_dynamic(
        coordinator,
        async_add_entities,
        enabled_provider_ids,
        lambda pid: [T3ProviderSensor(coordinator, pid)],
    )
    async_add_dynamic(
        coordinator,
        async_add_entities,
        scheduled_task_ids,
        lambda tid: [T3TaskSensor(coordinator, tid)],
    )

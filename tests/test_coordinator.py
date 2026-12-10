"""Connection loop, stream handling, events and per-project stats."""

from __future__ import annotations

import asyncio
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_capture_events

from custom_components.t3code import coordinator as coord_mod
from custom_components.t3code.api import T3CodeAuthError, T3CodeClient, T3CodeConnectionError, scrub
from custom_components.t3code.const import DOMAIN, EVENT_THREAD_FINISHED, SIGNAL_THREAD_EVENT
from custom_components.t3code.coordinator import (
    T3CodeCoordinator,
    compute_stats,
    parse_time,
)
from homeassistant.helpers.dispatcher import async_dispatcher_connect


class FakeClient:
    """Just enough of T3CodeClient for the connection loop."""

    def __init__(self) -> None:
        self.base_url = "http://t3.local:3773"
        self.disconnect_reason: str | None = None
        self.connect_errors: list[Exception] = []
        self.session_error: Exception | None = None
        self.connects = 0
        self.connected = False
        self._closed = asyncio.Event()
        self.subscriptions: list[tuple[str, Any]] = []

    async def async_get_auth_session(self) -> dict[str, Any]:
        if self.session_error:
            raise self.session_error
        return {"authenticated": True, "auth": {}}

    async def async_connect(self) -> None:
        self.connects += 1
        if self.connect_errors:
            raise self.connect_errors.pop(0)
        self.connected = True
        self._closed.clear()

    async def async_subscribe(self, tag, payload, callback, *, on_end=None) -> str:
        self.subscriptions.append((tag, on_end))
        return tag

    async def async_wait_closed(self) -> None:
        await self._closed.wait()

    async def async_disconnect(self) -> None:
        self.connected = False
        self._closed.set()

    async def async_call(self, tag: str, payload: Any = None, **kwargs: Any) -> Any:
        return {}


@pytest.fixture
def fast_backoff(monkeypatch):
    monkeypatch.setattr(coord_mod, "RECONNECT_MIN", 0.01)
    monkeypatch.setattr(coord_mod, "RECONNECT_MAX", 0.02)


def _coordinator(hass, client=None) -> T3CodeCoordinator:
    entry = MockConfigEntry(domain=DOMAIN, title="T3 Code", data={"url": "u", "token": "t"})
    entry.add_to_hass(hass)
    return T3CodeCoordinator(hass, entry, client or FakeClient())


async def _until(predicate, timeout: float = 2) -> None:
    async with asyncio.timeout(timeout):
        while not predicate():
            await asyncio.sleep(0.01)


# --------------------------------------------------------------- connection


async def test_refused_ticket_with_valid_token_retries_without_reauth(hass, fast_backoff):
    client = FakeClient()
    client.connect_errors = [T3CodeAuthError("WebSocket refused: 401")]
    coordinator = _coordinator(hass, client)
    with patch.object(coordinator.config_entry, "async_start_reauth") as reauth:
        coordinator._start_connection_loop()
        await _until(lambda: client.connects >= 2 and coordinator.data.connected)
        reauth.assert_not_called()
    await coordinator.async_stop()


async def test_rejected_token_starts_reauth_once_and_stops(hass, fast_backoff):
    client = FakeClient()
    client.connect_errors = [T3CodeAuthError("WebSocket refused: 401")]
    client.session_error = T3CodeAuthError("HTTP 401")
    coordinator = _coordinator(hass, client)
    with patch.object(coordinator.config_entry, "async_start_reauth") as reauth:
        coordinator._start_connection_loop()
        await _until(lambda: coordinator._conn_task.done())
        assert reauth.call_count == 1
        assert client.connects == 1
        # The Reconnect button restarts the loop that ended.
        client.session_error = None
        await coordinator.async_reconnect()
        await _until(lambda: coordinator.data.connected)
    await coordinator.async_stop()


async def test_unreachable_session_counts_as_valid_token(hass, fast_backoff):
    client = FakeClient()
    client.connect_errors = [T3CodeAuthError("WebSocket refused: 403")]
    client.session_error = T3CodeConnectionError("unreachable")
    coordinator = _coordinator(hass, client)
    with patch.object(coordinator.config_entry, "async_start_reauth") as reauth:
        coordinator._start_connection_loop()
        await _until(lambda: client.connects >= 2)
        reauth.assert_not_called()
    await coordinator.async_stop()


async def test_reconnect_skips_the_backoff(hass, monkeypatch):
    monkeypatch.setattr(coord_mod, "RECONNECT_MIN", 60)
    client = FakeClient()
    client.connect_errors = [T3CodeConnectionError("down")]
    coordinator = _coordinator(hass, client)
    coordinator._start_connection_loop()
    await _until(lambda: client.connects == 1)
    await asyncio.sleep(0.05)
    assert not coordinator.data.connected  # sleeping 60 s
    await coordinator.async_reconnect()
    await _until(lambda: coordinator.data.connected)
    await coordinator.async_stop()


async def test_ended_subscription_forces_a_reconnect(hass, fast_backoff):
    client = FakeClient()
    coordinator = _coordinator(hass, client)
    coordinator._start_connection_loop()
    await _until(lambda: coordinator.data.connected)
    tag, on_end = client.subscriptions[0]
    assert tag == "orchestration.subscribeShell" and on_end is not None
    on_end("orchestration.subscribeShell: boom")
    await _until(lambda: client.connects >= 2 and coordinator.data.connected)
    await coordinator.async_stop()


# ---------------------------------------------------------------- client


async def test_client_reports_server_ended_stream(hass):
    client = T3CodeClient(AsyncMock(), "http://t3.local", "tok")
    client._send = AsyncMock()
    ended: list[str] = []
    request_id = await client.async_subscribe("orchestration.subscribeShell", {}, lambda v: None, on_end=ended.append)
    await client._handle(
        {
            "_tag": "Exit",
            "requestId": request_id,
            "exit": {"_tag": "Failure", "cause": {"_tag": "Fail", "error": {"message": "gone"}}},
        }
    )
    assert ended == ["orchestration.subscribeShell: gone"]
    assert not client._streams and not client._stream_ends and not client._request_tags


async def test_unsubscribe_does_not_report_an_end(hass):
    client = T3CodeClient(AsyncMock(), "http://t3.local", "tok")
    client._send = AsyncMock()
    ended: list[str] = []
    request_id = await client.async_subscribe("x", {}, lambda v: None, on_end=ended.append)
    await client.async_unsubscribe(request_id)
    await client._handle({"_tag": "Exit", "requestId": request_id, "exit": {"_tag": "Success"}})
    assert ended == []


def test_scrub_removes_ws_ticket():
    text = "400, message='Invalid', url='ws://h/ws?orchestrationProtocol=2&wsTicket=abc.def-123'"
    assert "abc.def-123" not in scrub(text)
    assert "wsTicket=***" in scrub(text)


def test_naive_timestamps_become_utc():
    assert parse_time("2026-12-09T20:00:00").tzinfo is not None
    assert parse_time("2026-12-09T20:00:00Z").tzinfo is not None
    assert parse_time("nonsense") is None


# ----------------------------------------------------------------- events


def _thread(tid: str, status: str, **extra: Any) -> dict[str, Any]:
    return {"id": tid, "status": status, "projectId": "p1", **extra}


async def test_finish_and_unknown_end_status_events(hass):
    coordinator = _coordinator(hass)
    finished = async_capture_events(hass, EVENT_THREAD_FINISHED)
    typed: list[str] = []
    async_dispatcher_connect(
        hass,
        SIGNAL_THREAD_EVENT.format(entry_id=coordinator.config_entry.entry_id),
        lambda event_type, data: typed.append(event_type),
    )
    coordinator._apply_snapshot({"snapshot": {"threads": [_thread("a", "running"), _thread("b", "running")]}})
    coordinator._apply_thread({"thread": _thread("a", "completed")})
    coordinator._apply_thread({"thread": _thread("b", "idle")})
    await hass.async_block_till_done()
    assert len(finished) == 2
    # Only "completed" may be reported as a completion.
    assert sorted(typed) == ["thread_completed", "thread_interrupted"]


async def test_snapshot_reports_threads_archived_while_away(hass):
    coordinator = _coordinator(hass)
    finished = async_capture_events(hass, EVENT_THREAD_FINISHED)
    coordinator._apply_snapshot({"snapshot": {"threads": [_thread("a", "running")]}})
    coordinator._apply_snapshot(
        {"snapshot": {"threads": [], "archivedThreads": [_thread("a", "completed")]}}
    )
    await hass.async_block_till_done()
    assert len(finished) == 1
    assert coordinator.data.threads == {}


async def test_identity_patch_keeps_threads_and_projects(hass):
    """Identity patches are partial: the web client keeps the previous snapshot."""
    coordinator = _coordinator(hass)
    projects = [
        {"id": "p1", "title": "one", "workspaceRoot": "/r1"},
        {"id": "p2", "title": "two", "workspaceRoot": "/r2"},
    ]
    coordinator._apply_snapshot(
        {"snapshot": {"threads": [_thread("a", "running"), _thread("b", "completed")], "projects": projects}}
    )
    coordinator._apply_snapshot(
        {
            "snapshot": {
                "threads": [_thread("b", "completed")],
                "projects": [{"id": "p1", "workspaceRoot": "/r1", "repositoryIdentity": {"name": "repo"}}],
            },
            "resolvedRepositoryIdentityRoots": ["/r1"],
        }
    )
    assert set(coordinator.data.threads) == {"a", "b"}
    assert set(coordinator.data.projects) == {"p1", "p2"}
    assert coordinator.data.projects["p1"]["repositoryIdentity"] == {"name": "repo"}
    assert coordinator.data.projects["p1"]["title"] == "one"


async def test_full_snapshot_with_no_threads_clears_threads(hass):
    coordinator = _coordinator(hass)
    coordinator._apply_snapshot({"snapshot": {"threads": [_thread("a", "completed")]}})
    coordinator._apply_snapshot({"snapshot": {"threads": [], "projects": []}})
    assert coordinator.data.threads == {}


# ------------------------------------------------------------------ stats


async def test_project_stats_match_a_filtered_count(hass):
    coordinator = _coordinator(hass)
    threads = [
        _thread("a", "running"),
        _thread("b", "completed"),
        {"id": "c", "status": "running", "projectId": "p2"},
        {"id": "d", "status": "failed", "projectId": "p2", "pendingRuntimeRequest": {"id": "r"}},
    ]
    coordinator._apply_snapshot(
        {"snapshot": {"threads": threads, "projects": [{"id": "p1"}, {"id": "p2"}, {"id": "p3"}]}}
    )
    for pid in ("p1", "p2", "p3"):
        expected = compute_stats(
            [t for t in threads if t["projectId"] == pid], include_subagents=False
        )
        assert coordinator.stats(pid) == expected
    assert coordinator.stats() == compute_stats(threads, include_subagents=False)


# -------------------------------------------------------------------- usage


class UsageClient(FakeClient):
    """Answers server.getUsageSummary and records the requested days."""

    def __init__(self) -> None:
        super().__init__()
        self.since: list[str] = []
        self.output_tokens = 10

    async def async_call(self, tag: str, payload: Any = None, **kwargs: Any) -> Any:
        if tag != "server.getUsageSummary":
            return {}
        self.since.append(payload["sinceDay"])
        return {
            "sinceDay": payload["sinceDay"],
            "untilDay": payload["untilDay"],
            "buckets": [
                {
                    "day": payload["untilDay"],
                    "model": "m",
                    "costUsd": 1.5,
                    "totals": {"outputTokens": self.output_tokens},
                }
            ],
        }


async def test_usage_history_window_and_tokens_reimport(hass, freezer):
    await hass.config.async_set_time_zone("UTC")
    freezer.move_to("2026-12-01 12:00:00+00:00")
    client = UsageClient()
    coordinator = _coordinator(hass, client)
    with patch.object(coord_mod, "async_import_daily_cost", AsyncMock()) as imported:
        assert await coordinator._refresh_usage()
        # First poll: today, this month and the 60-day backfill.
        assert "2026-10-03" in client.since
        assert imported.await_count == 1

        # On the 1st, later polls also rewrite yesterday (end of last month).
        client.since.clear()
        assert await coordinator._refresh_usage()
        assert "2026-11-30" in client.since
        assert imported.await_count == 2  # a new window (since yesterday)
        assert await coordinator._refresh_usage()
        assert imported.await_count == 2  # nothing changed

        # Same cost, more tokens: the statistics are rewritten.
        client.output_tokens = 20
        assert await coordinator._refresh_usage()
        assert imported.await_count == 3

        # Mid-month only the month summary is used.
        freezer.move_to("2026-12-15 12:00:00+00:00")
        client.since.clear()
        assert await coordinator._refresh_usage()
        assert sorted(set(client.since)) == ["2026-12-01", "2026-12-15"]
    assert coordinator.usage_day() == "2026-12-15"

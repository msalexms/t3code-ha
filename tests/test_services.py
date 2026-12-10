"""Service validation and routing."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock

import pytest
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import Context
from homeassistant.exceptions import ServiceValidationError
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.t3code.const import DOMAIN
from custom_components.t3code.coordinator import T3CodeData
from custom_components.t3code.diagnostics import async_get_config_entry_diagnostics
from custom_components.t3code.services import async_setup_services

MODEL = {"instanceId": "claudeAgent", "model": "sonnet"}


def _server(hass, title: str, projects: list[dict[str, Any]], threads=(), tasks=()):
    entry = MockConfigEntry(domain=DOMAIN, title=title, state=ConfigEntryState.LOADED)
    entry.add_to_hass(hass)
    client = SimpleNamespace(
        async_call=AsyncMock(return_value={"threadId": "new"}),
        async_dispatch=AsyncMock(return_value={"sequence": 1}),
    )
    entry.runtime_data = SimpleNamespace(
        config_entry=entry,
        client=client,
        data=T3CodeData(
            connected=True,
            synced=True,
            projects={p["id"]: p for p in projects},
            threads={t["id"]: t for t in threads},
            scheduled_tasks={t: {"id": t} for t in tasks},
        ),
        thread_url=lambda tid: f"http://t3/{tid}",
        project_name=lambda pid: pid,
    )
    return entry.runtime_data


@pytest.fixture
def servers(hass):
    async_setup_services(hass)
    a = _server(hass, "A", [{"id": "pa", "title": "alpha", "defaultModelSelection": MODEL}], tasks=["ta"])
    b = _server(
        hass,
        "B",
        [{"id": "pb", "title": "beta", "defaultModelSelection": MODEL}],
        threads=[
            {"id": "sub", "projectId": "pb", "status": "completed", "updatedAt": "2026-12-09",
             "runtimeMode": "auto", "lineage": {"relationshipToParent": "subagent"}},
            {"id": "t1", "projectId": "pb", "status": "waiting", "updatedAt": "2026-12-01",
             "runtimeMode": "auto-accept-edits", "pendingRuntimeRequest": {"id": "r1", "kind": "command"}},
        ],
        tasks=["tb"],
    )
    return a, b


async def _call(hass, service: str, data: dict[str, Any], response: bool = False):
    return await hass.services.async_call(
        DOMAIN, service, data, blocking=True, return_response=response
    )


async def test_start_thread_goes_to_the_server_with_the_project(hass, servers):
    a, b = servers
    await _call(hass, "start_thread", {"project": "beta", "message": "hi"}, response=True)
    a.client.async_call.assert_not_called()
    payload = b.client.async_call.call_args.args[1]
    assert payload["projectId"] == "pb"
    # Copies the latest real session, not the newer subagent.
    assert payload["runtimeMode"] == "auto-accept-edits"


async def test_start_thread_without_reference_is_not_full_access(hass, servers):
    a, _ = servers
    await _call(hass, "start_thread", {"project": "alpha", "message": "hi"}, response=True)
    assert a.client.async_call.call_args.args[1]["runtimeMode"] == "approval-required"


@pytest.mark.parametrize(
    "extra",
    [{"provider": "codex"}, {"branch": "fix/x"}],
)
async def test_start_thread_rejects_ignored_fields(hass, servers, extra):
    with pytest.raises(ServiceValidationError):
        await _call(hass, "start_thread", {"project": "beta", "message": "hi", **extra}, response=True)


async def test_tasks_are_routed_and_validated(hass, servers):
    a, b = servers
    await _call(hass, "run_scheduled_task", {"task_id": "tb"})
    b.client.async_call.assert_called_once_with("scheduledTasks.runNow", {"id": "tb"})
    a.client.async_call.assert_not_called()
    with pytest.raises(ServiceValidationError):
        await _call(hass, "run_scheduled_task", {"task_id": "nope"})


async def test_respond_request_needs_a_decision_or_answers(hass, servers):
    _, b = servers
    with pytest.raises(ServiceValidationError):
        await _call(hass, "respond_request", {"thread_id": "t1", "feedback": "why"})
    await _call(hass, "respond_request", {"thread_id": "t1", "decision": "accept"})
    command = b.client.async_dispatch.call_args.args[0]
    assert command["requestId"] == "r1" and command["decision"] == "accept"


async def test_get_threads_can_include_archived(hass, servers):
    _, b = servers
    b.data.archived = {"old": {"id": "old", "projectId": "pb", "status": "completed"}}
    result = await _call(hass, "get_threads", {"config_entry_id": b.config_entry.entry_id}, response=True)
    assert {t["thread_id"] for t in result["threads"]} == {"sub", "t1"}
    result = await _call(
        hass,
        "get_threads",
        {"config_entry_id": b.config_entry.entry_id, "include_archived": True},
        response=True,
    )
    archived = [t for t in result["threads"] if t["archived"]]
    assert [t["thread_id"] for t in archived] == ["old"]


async def test_diagnostics_of_an_entry_that_failed_to_load(hass):
    entry = MockConfigEntry(domain=DOMAIN, data={"url": "http://x", "token": "secret"})
    entry.add_to_hass(hass)
    result = await async_get_config_entry_diagnostics(hass, entry)
    assert result["entry"]["data"]["token"] == "**REDACTED**"
    assert "note" in result


ADMIN_ONLY = [
    ("start_thread", {"project": "beta", "message": "hi"}),
    ("send_message", {"thread_id": "t1", "message": "hi"}),
    ("respond_request", {"thread_id": "t1", "decision": "accept"}),
    ("run_scheduled_task", {"task_id": "tb"}),
    ("set_scheduled_task_enabled", {"task_id": "tb", "enabled": False}),
]


@pytest.mark.parametrize(("service", "data"), ADMIN_ONLY)
async def test_non_admin_users_cannot_make_agents_act(hass, servers, hass_read_only_user, service, data):
    _, b = servers
    with pytest.raises(ServiceValidationError) as err:
        await hass.services.async_call(
            DOMAIN, service, data, blocking=True,
            context=Context(user_id=hass_read_only_user.id),
        )
    assert err.value.translation_key == "admin_only"
    b.client.async_call.assert_not_called()
    b.client.async_dispatch.assert_not_called()


@pytest.mark.parametrize(("service", "data"), ADMIN_ONLY)
async def test_admins_and_automations_can_make_agents_act(hass, servers, hass_admin_user, service, data):
    _, b = servers
    for context in (Context(user_id=hass_admin_user.id), Context()):
        await hass.services.async_call(DOMAIN, service, data, blocking=True, context=context)
    assert b.client.async_call.call_count + b.client.async_dispatch.call_count >= 2


async def test_non_admin_users_can_still_stop_and_settle(hass, servers, hass_read_only_user):
    _, b = servers
    context = Context(user_id=hass_read_only_user.id)
    await hass.services.async_call(DOMAIN, "stop_thread", {"thread_id": "t1"}, blocking=True, context=context)
    await hass.services.async_call(DOMAIN, "settle_thread", {"thread_id": "t1"}, blocking=True, context=context)
    assert b.client.async_dispatch.call_count == 2

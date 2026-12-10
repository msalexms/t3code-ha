"""Diagnostics must be JSON serializable and must not leak the token."""

import json
from types import SimpleNamespace

from homeassistant.helpers.json import JSONEncoder
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.t3code.coordinator import T3CodeData, compute_stats
from custom_components.t3code.diagnostics import async_get_config_entry_diagnostics

TOKEN = "secret-token-value"


async def test_diagnostics_serializable(hass):
    entry = MockConfigEntry(
        domain="t3code",
        data={"url": "http://t3.local:3773", "token": TOKEN, "verify_ssl": True},
    )
    threads = {
        "a": {"id": "a", "status": "running", "providerInstanceId": "claudeAgent"},
        "b": {"id": "b", "status": "completed", "providerInstanceId": "codex"},
        "c": {"id": "c", "status": "completed", "providerInstanceId": "codex"},
    }
    data = T3CodeData(connected=True, synced=True, threads=threads)
    entry.runtime_data = SimpleNamespace(
        data=data,
        client=SimpleNamespace(base_url="http://t3.local:3773"),
        stats=lambda: compute_stats(list(threads.values()), include_subagents=False),
    )

    result = await async_get_config_entry_diagnostics(hass, entry)
    text = json.dumps(result, cls=JSONEncoder)

    assert TOKEN not in text
    assert result["stats"]["by_status"] == {"running": 1, "completed": 2}
    assert result["stats"]["by_provider"] == {"claudeAgent": 1, "codex": 2}
    assert result["stats"]["running"] == 1


async def test_diagnostics_keep_only_the_kind_of_a_pending_request(hass):
    entry = MockConfigEntry(domain="t3code", data={"url": "http://t3.local:3773", "token": TOKEN})
    threads = {
        "a": {
            "id": "a",
            "status": "waiting",
            "pendingRuntimeRequest": {
                "id": "r1", "kind": "command", "blocking": True,
                "detail": {"command": "curl -H 'Authorization: hunter2' …"},
            },
        },
    }
    entry.runtime_data = SimpleNamespace(
        data=T3CodeData(connected=True, synced=True, threads=threads),
        client=SimpleNamespace(base_url="http://t3.local:3773"),
        stats=lambda: compute_stats(list(threads.values()), include_subagents=False),
    )
    result = await async_get_config_entry_diagnostics(hass, entry)
    assert "hunter2" not in json.dumps(result, cls=JSONEncoder)
    assert result["threads_sample"][0]["pendingRuntimeRequest"]["kind"] == "command"

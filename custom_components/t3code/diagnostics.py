"""Diagnostics for T3 Code."""

from __future__ import annotations

from collections import Counter
from dataclasses import fields
from typing import TYPE_CHECKING, Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.core import HomeAssistant

from .api import scrub
from .const import CONF_TOKEN

if TYPE_CHECKING:
    from . import T3CodeConfigEntry

TO_REDACT = {CONF_TOKEN, "workspaceRoot", "worktreePath", "text", "lastError", "message"}


def _request_summary(request: dict[str, Any] | None) -> dict[str, Any] | None:
    """Only the kind of a pending request: its details can hold commands, paths or secrets."""
    if not isinstance(request, dict):
        return None
    return {k: request.get(k) for k in ("kind", "blocking", "createdAt")}


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: T3CodeConfigEntry
) -> dict[str, Any]:
    """Return diagnostics for a config entry."""
    entry_info = async_redact_data(
        {
            "data": dict(entry.data),
            "options": dict(entry.options),
            "state": str(entry.state),
            "reason": entry.reason,
        },
        TO_REDACT,
    )
    # Not set when the setup failed (e.g. a revoked token), which is exactly
    # when someone downloads diagnostics.
    coordinator = getattr(entry, "runtime_data", None)
    if coordinator is None:
        return {"entry": entry_info, "note": "The entry is not loaded."}
    data = coordinator.data
    stats = coordinator.stats()
    return {
        "entry": entry_info,
        "connection": {
            "url": coordinator.client.base_url,
            "connected": data.connected,
            "synced": data.synced,
            "sequence": data.sequence,
            "disconnect_reason": scrub(data.disconnect_reason),
        },
        "session": async_redact_data(data.session, TO_REDACT),
        "environment": data.environment,
        # Not dataclasses.asdict(): it rebuilds Counter fields from (key, value)
        # tuples, which turns them into tuple-keyed counters JSON cannot encode.
        "stats": {
            f.name: dict(value) if isinstance(value := getattr(stats, f.name), Counter) else value
            for f in fields(stats)
        },
        "providers": async_redact_data(data.providers, TO_REDACT),
        "host": data.host,
        "database": data.database,
        "usage_today": data.usage_today,
        "projects": len(data.projects),
        "scheduled_tasks": len(data.scheduled_tasks),
        "threads_sample": async_redact_data(
            [
                {
                    **{
                        k: t.get(k)
                        for k in (
                            "status",
                            "activityRunStatus",
                            "providerInstanceId",
                            "settledAt",
                            "pinnedAt",
                            "lineage",
                            "lastErrorClass",
                        )
                    },
                    "pendingRuntimeRequest": _request_summary(t.get("pendingRuntimeRequest")),
                }
                for t in list(data.threads.values())[:20]
            ],
            TO_REDACT,
        ),
    }

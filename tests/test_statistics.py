"""Long-term daily cost statistics tests."""

from datetime import datetime
from zoneinfo import ZoneInfo

import pytest
from homeassistant.components.recorder import get_instance
from homeassistant.components.recorder.statistics import statistics_during_period
from pytest_homeassistant_custom_component.components.recorder.common import (
    async_wait_recording_done,
)

from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.t3code.const import DOMAIN
from custom_components.t3code.statistics import (
    async_ensure_statistic_id,
    async_import_daily_cost,
    cost_statistic_id,
    tokens_statistic_id,
)

TITLE = "T3 Code Mi-PC"
SID = "t3code:t3_code_mi_pc_daily_cost"
TZ = ZoneInfo("Europe/Madrid")


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(recorder_mock, enable_custom_integrations):
    """The recorder has to start before hass; override the conftest fixture."""
    yield


def b(day, cost):
    return {"day": day, "costUsd": cost}


async def _rows(hass, sid=SID):
    res = await get_instance(hass).async_add_executor_job(
        statistics_during_period,
        hass,
        datetime(2026, 10, 1, tzinfo=TZ),
        None,
        {sid},
        "day",
        None,
        {"state", "sum", "change"},
    )
    return [
        (
            datetime.fromtimestamp(r["start"], TZ).date().isoformat(),
            round(r["change"], 2),
            round(r["sum"], 2),
        )
        for r in res.get(sid, [])
    ]


def _entry(hass, title=TITLE):
    entry = MockConfigEntry(domain=DOMAIN, title=title, data={"url": "http://x", "token": "t"})
    entry.add_to_hass(hass)
    async_ensure_statistic_id(hass, entry)
    return entry


async def test_statistic_id_is_frozen_and_unique(hass):
    entry = _entry(hass)
    assert cost_statistic_id(entry) == SID
    # Renaming the entry keeps the id (and with it the history and dashboards).
    hass.config_entries.async_update_entry(entry, title="Renamed")
    assert cost_statistic_id(entry) == SID
    # A second server with the same name gets its own id.
    other = _entry(hass)
    assert cost_statistic_id(other) != SID
    assert cost_statistic_id(other).endswith("_daily_cost")


async def test_daily_cost_and_month_continuity(hass):
    entry = _entry(hass)
    await hass.config.async_set_time_zone("Europe/Madrid")
    await async_import_daily_cost(
        hass,
        entry,
        {
            "sinceDay": "2026-11-29",
            "untilDay": "2026-12-02",
            "buckets": [
                b("2026-11-29", 10),
                b("2026-11-30", 5),
                b("2026-11-30", 1),
                b("2026-12-02", 3),
            ],
        },
    )
    await async_wait_recording_done(hass)
    assert await _rows(hass) == [
        ("2026-11-29", 10.0, 10.0),
        ("2026-11-30", 6.0, 16.0),
        ("2026-12-01", 0.0, 16.0),
        ("2026-12-02", 3.0, 19.0),
    ]
    await async_import_daily_cost(
        hass,
        entry,
        {
            "sinceDay": "2026-12-01",
            "untilDay": "2026-12-02",
            "buckets": [b("2026-12-01", 2), b("2026-12-02", 7)],
        },
    )
    await async_wait_recording_done(hass)
    assert await _rows(hass) == [
        ("2026-11-29", 10.0, 10.0),
        ("2026-11-30", 6.0, 16.0),
        ("2026-12-01", 2.0, 18.0),
        ("2026-12-02", 7.0, 25.0),
    ]


async def test_running_total_survives_a_long_gap(hass):
    """More than 62 days without rows must not restart the total at 0."""
    entry = _entry(hass)
    await hass.config.async_set_time_zone("Europe/Madrid")
    await async_import_daily_cost(
        hass,
        entry,
        {"sinceDay": "2026-01-10", "untilDay": "2026-01-10", "buckets": [b("2026-01-10", 4)]},
    )
    await async_wait_recording_done(hass)
    await async_import_daily_cost(
        hass,
        entry,
        {"sinceDay": "2026-11-29", "untilDay": "2026-11-29", "buckets": [b("2026-11-29", 1)]},
    )
    await async_wait_recording_done(hass)
    assert (await _rows(hass))[-1] == ("2026-11-29", 1.0, 5.0)


async def test_daily_tokens_statistic(hass):
    entry = _entry(hass)
    await hass.config.async_set_time_zone("Europe/Madrid")
    tid = tokens_statistic_id(entry)
    assert tid == "t3code:t3_code_mi_pc_daily_tokens"
    tokens = {"uncachedInputTokens": 100, "cachedInputTokens": 50, "outputTokens": 25}
    await async_import_daily_cost(
        hass,
        entry,
        {
            "sinceDay": "2026-11-30",
            "untilDay": "2026-12-01",
            "buckets": [
                {"day": "2026-11-30", "costUsd": 1, "totals": tokens},
                {"day": "2026-11-30", "costUsd": 1, "totals": {"cacheCreationTokens": 5}},
            ],
        },
    )
    await async_wait_recording_done(hass)
    assert await _rows(hass, tid) == [
        ("2026-11-30", 180.0, 180.0),
        ("2026-12-01", 0.0, 180.0),
    ]
    assert (await _rows(hass))[0] == ("2026-11-30", 2.0, 2.0)

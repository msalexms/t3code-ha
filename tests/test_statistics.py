"""Long-term daily cost statistics tests."""

from datetime import datetime
from zoneinfo import ZoneInfo

import pytest
from homeassistant.components.recorder import get_instance
from homeassistant.components.recorder.statistics import statistics_during_period
from pytest_homeassistant_custom_component.components.recorder.common import (
    async_wait_recording_done,
)

from custom_components.t3code.statistics import async_import_daily_cost, cost_statistic_id

TITLE = "T3 Code Mi-PC"
SID = "t3code:t3_code_mi_pc_daily_cost"
TZ = ZoneInfo("Europe/Madrid")


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(recorder_mock, enable_custom_integrations):
    """The recorder has to start before hass; override the conftest fixture."""
    yield


def b(day, cost):
    return {"day": day, "costUsd": cost}


async def _rows(hass):
    res = await get_instance(hass).async_add_executor_job(
        statistics_during_period,
        hass,
        datetime(2026, 10, 1, tzinfo=TZ),
        None,
        {SID},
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
        for r in res.get(SID, [])
    ]


async def test_daily_cost_and_month_continuity(hass):
    assert cost_statistic_id(TITLE) == SID
    await hass.config.async_set_time_zone("Europe/Madrid")
    await async_import_daily_cost(
        hass,
        TITLE,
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
        TITLE,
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

"""Daily cost as long-term statistics, so dashboards can chart it natively.

The usage summary gives one cost per day. Each day becomes an hourly row at
local midnight (``state`` = that day's cost, ``sum`` = running total), so a
statistics graph with ``period: day`` and ``stat_types: change`` shows one bar
per day. Re-importing a day overwrites its row, which keeps today's bar live.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
import logging
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util, slugify

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)


def cost_statistic_id(title: str) -> str:
    """Statistic id of the daily cost, e.g. ``t3code:t3_code_mi_pc_daily_cost``.

    Built from the entry title like the entity ids, so a dashboard only needs
    the same prefix for both.
    """
    return f"{DOMAIN}:{slugify(title)}_daily_cost"


def _day_start(day: date, tz: Any) -> datetime:
    return datetime(day.year, day.month, day.day, tzinfo=tz)


async def async_import_daily_cost(
    hass: HomeAssistant,
    title: str,
    summary: dict[str, Any],
) -> None:
    """Write one statistics row per day of the summary range."""
    if "recorder" not in hass.config.components:
        return
    # Imported lazily: the recorder is optional for this integration.
    from homeassistant.components.recorder import get_instance  # noqa: PLC0415
    from homeassistant.components.recorder.models import (  # noqa: PLC0415
        StatisticData,
        StatisticMetaData,
    )
    from homeassistant.components.recorder.statistics import (  # noqa: PLC0415
        async_add_external_statistics,
        statistics_during_period,
    )

    try:
        first = date.fromisoformat(summary["sinceDay"])
        last = date.fromisoformat(summary["untilDay"])
    except (KeyError, TypeError, ValueError):
        return
    # Rows go at midnight in Home Assistant's time zone: that is how the
    # statistics graph groups days.
    tz = dt_util.get_default_time_zone()
    by_day: dict[str, float] = {}
    for bucket in summary.get("buckets") or []:
        if day := bucket.get("day"):
            by_day[day] = by_day.get(day, 0.0) + float(bucket.get("costUsd") or 0)

    statistic_id = cost_statistic_id(title)
    start = _day_start(first, tz)
    # Continue the running total from the last row before this range.
    previous = await get_instance(hass).async_add_executor_job(
        statistics_during_period,
        hass,
        start - timedelta(days=62),
        start,
        {statistic_id},
        "hour",
        None,
        {"sum"},
    )
    rows = previous.get(statistic_id) or []
    total = float(rows[-1].get("sum") or 0) if rows else 0.0

    stats: list[StatisticData] = []
    day = first
    while day <= last:
        cost = round(by_day.get(day.isoformat(), 0.0), 4)
        total += cost
        stats.append(StatisticData(start=_day_start(day, tz), state=cost, sum=round(total, 4)))
        day += timedelta(days=1)

    metadata: dict[str, Any] = {
        "has_mean": False,
        "has_sum": True,
        "name": f"{title} · coste diario",
        "source": DOMAIN,
        "statistic_id": statistic_id,
        "unit_class": None,
        "unit_of_measurement": "USD",
    }
    try:
        from homeassistant.components.recorder.models import (  # noqa: PLC0415
            StatisticMeanType,
        )
    except ImportError:  # Home Assistant < 2025.4
        pass
    else:
        metadata["mean_type"] = StatisticMeanType.NONE
        metadata.pop("has_mean")
    async_add_external_statistics(hass, StatisticMetaData(**metadata), stats)
    _LOGGER.debug("Imported %s daily cost rows into %s", len(stats), statistic_id)

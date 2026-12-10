"""Daily cost and tokens as long-term statistics, so dashboards can chart them.

The usage summary gives one cost and one token total per day. Each day becomes an hourly row at
local midnight (``state`` = that day's cost, ``sum`` = running total), so a
statistics graph with ``period: day`` and ``stat_types: change`` shows one bar
per day. Re-importing a day overwrites its row, which keeps today's bar live.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
import logging
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util, slugify

from .const import CONF_STATISTIC_ID, DOMAIN

_LOGGER = logging.getLogger(__name__)


def legacy_cost_statistic_id(title: str) -> str:
    """Statistic id derived from a title, e.g. ``t3code:t3_code_mi_pc_daily_cost``."""
    return f"{DOMAIN}:{slugify(title)}_daily_cost"


def cost_statistic_id(entry: ConfigEntry) -> str:
    """Statistic id of the daily cost.

    Frozen in the entry data the first time (see ``async_ensure_statistic_id``),
    so renaming the integration does not start a new, empty history.
    """
    return entry.data.get(CONF_STATISTIC_ID) or legacy_cost_statistic_id(entry.title)


@callback
def async_ensure_statistic_id(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Store the entry's statistic id, unique across the T3 Code entries."""
    if entry.data.get(CONF_STATISTIC_ID):
        return
    statistic_id = legacy_cost_statistic_id(entry.title)
    taken = {
        other.data.get(CONF_STATISTIC_ID)
        for other in hass.config_entries.async_entries(DOMAIN)
        if other.entry_id != entry.entry_id
    }
    if statistic_id in taken:
        # Two servers with the same name must not share one history.
        statistic_id = statistic_id.replace(
            "_daily_cost", f"_{slugify(entry.entry_id)[-6:]}_daily_cost"
        )
    hass.config_entries.async_update_entry(
        entry, data={**entry.data, CONF_STATISTIC_ID: statistic_id}
    )


def tokens_statistic_id(entry: ConfigEntry) -> str:
    """Statistic id of the daily tokens, a sibling of the cost statistic."""
    cost_id = cost_statistic_id(entry)
    if cost_id.endswith("_daily_cost"):
        return cost_id[: -len("_daily_cost")] + "_daily_tokens"
    return f"{cost_id}_tokens"


TOKEN_KEYS = (
    "uncachedInputTokens",
    "cachedInputTokens",
    "cacheCreationTokens",
    "outputTokens",
)


def bucket_tokens(bucket: dict[str, Any]) -> int:
    """All the tokens of one usage bucket."""
    totals = bucket.get("totals") or {}
    return sum(int(totals.get(key) or 0) for key in TOKEN_KEYS)


def _day_start(day: date, tz: Any) -> datetime:
    return datetime(day.year, day.month, day.day, tzinfo=tz)


async def async_import_daily_cost(
    hass: HomeAssistant,
    entry: ConfigEntry,
    summary: dict[str, Any],
) -> None:
    """Write one cost row and one tokens row per day of the summary range."""
    if "recorder" not in hass.config.components:
        return
    try:
        first = date.fromisoformat(summary["sinceDay"])
        last = date.fromisoformat(summary["untilDay"])
    except (KeyError, TypeError, ValueError):
        return
    cost: dict[str, float] = {}
    tokens: dict[str, float] = {}
    for bucket in summary.get("buckets") or []:
        if day := bucket.get("day"):
            cost[day] = cost.get(day, 0.0) + float(bucket.get("costUsd") or 0)
            tokens[day] = tokens.get(day, 0.0) + bucket_tokens(bucket)
    await _async_import_series(
        hass, cost_statistic_id(entry), f"{entry.title} daily cost", "USD", first, last, cost, 4
    )
    await _async_import_series(
        hass,
        tokens_statistic_id(entry),
        f"{entry.title} daily tokens",
        "tokens",
        first,
        last,
        tokens,
        0,
    )


async def _async_import_series(
    hass: HomeAssistant,
    statistic_id: str,
    name: str,
    unit: str,
    first: date,
    last: date,
    by_day: dict[str, float],
    digits: int,
) -> None:
    """Write one row per day of ``first``..``last`` for a summed statistic."""
    # Imported lazily: the recorder is optional for this integration.
    from homeassistant.components.recorder import get_instance  # noqa: PLC0415
    from homeassistant.components.recorder.models import (  # noqa: PLC0415
        StatisticData,
        StatisticMetaData,
    )
    from homeassistant.components.recorder.statistics import (  # noqa: PLC0415
        async_add_external_statistics,
        get_last_statistics,
        statistics_during_period,
    )

    # Rows go at midnight in Home Assistant's time zone: that is how the
    # statistics graph groups days.
    tz = dt_util.get_default_time_zone()
    start = _day_start(first, tz)
    instance = get_instance(hass)
    # Continue the running total from the last row before this range.
    previous = await instance.async_add_executor_job(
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
    if rows:
        total = float(rows[-1].get("sum") or 0)
    else:
        # Nothing in the last 62 days (e.g. Home Assistant was off for months):
        # continue from the newest row, if it is older than this range.
        newest = await instance.async_add_executor_job(
            get_last_statistics, hass, 1, statistic_id, False, {"sum"}
        )
        last_rows = newest.get(statistic_id) or []
        total = (
            float(last_rows[0].get("sum") or 0)
            if last_rows and last_rows[0]["start"] < start.timestamp()
            else 0.0
        )

    stats: list[StatisticData] = []
    day = first
    while day <= last:
        value = round(by_day.get(day.isoformat(), 0.0), digits)
        total += value
        stats.append(StatisticData(start=_day_start(day, tz), state=value, sum=round(total, digits)))
        day += timedelta(days=1)

    metadata: dict[str, Any] = {
        "has_mean": False,
        "has_sum": True,
        "name": name,
        "source": DOMAIN,
        "statistic_id": statistic_id,
        "unit_class": None,
        "unit_of_measurement": unit,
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
    if "unit_class" not in StatisticMetaData.__annotations__:  # older Home Assistant
        metadata.pop("unit_class")
    async_add_external_statistics(hass, StatisticMetaData(**metadata), stats)
    _LOGGER.debug("Imported %s daily rows into %s", len(stats), statistic_id)

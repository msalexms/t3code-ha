"""Ready-made "T3 Code" sidebar dashboards, one per server.

The dashboard content comes from the ``custom:t3code`` Lovelace strategy shipped
in ``frontend/t3code-cards.js``, so it always matches the user's entities. It is
stored like any storage-mode dashboard: when the user takes control and edits
it, the edited config is saved and replaces the generated one. Deleting the
saved config brings the generated dashboard back.

The first server keeps ``/t3-code``; each further server gets its own path
(``/t3-code-<name>``). The path is frozen in the entry data, so a dashboard
always shows the same server.

Home Assistant has no public API for integrations to add dashboards, so this
uses the same building blocks the core map dashboard uses. Any failure only
logs a warning; the cards and the strategy keep working without the panel.
"""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.components import frontend
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import slugify

from .const import CONF_PANEL_URL, DOMAIN

_LOGGER = logging.getLogger(__name__)

PANEL_URL = "t3-code"
PANEL_TITLE = "T3 Code"
PANEL_ICON = "mdi:robot-outline"
DATA_PANEL_ENTRIES = f"{DOMAIN}_panel_entries"


def default_config(entry_id: str, url_path: str) -> dict[str, Any]:
    """Generated dashboard config: the strategy pinned to one server."""
    return {
        "strategy": {"type": f"custom:{DOMAIN}", "entry_id": entry_id, "url_path": url_path}
    }


@callback
def async_ensure_panel_url(hass: HomeAssistant, entry: ConfigEntry) -> str:
    """Return the entry's dashboard path, choosing and storing it the first time."""
    if url := entry.data.get(CONF_PANEL_URL):
        return url
    taken = {
        other.data.get(CONF_PANEL_URL)
        for other in hass.config_entries.async_entries(DOMAIN)
        if other.entry_id != entry.entry_id
    }
    url = PANEL_URL
    if url in taken:
        # "T3 Code Laptop" -> "t3-code-laptop", not "t3-code-t3-code-laptop".
        name = slugify(entry.title).removeprefix("t3_code").strip("_").replace("_", "-")
        url = f"{PANEL_URL}-{name}" if name else PANEL_URL
        if url in taken or url == PANEL_URL:
            url = f"{url}-{slugify(entry.entry_id)[-6:].replace('_', '-')}"
    hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_PANEL_URL: url})
    return url


def _make_dashboard(hass: HomeAssistant, entry: ConfigEntry, url_path: str) -> Any:
    from homeassistant.components.lovelace.dashboard import LovelaceStorage  # noqa: PLC0415

    generated = default_config(entry.entry_id, url_path)

    class T3CodeDashboard(LovelaceStorage):
        """Storage dashboard that falls back to the T3 Code strategy."""

        async def _load(self) -> dict[str, Any]:
            data = await super()._load()
            if data.get("config") is None:
                data["config"] = dict(generated)
            return data

    # The first dashboard keeps its original storage key, so edits made before
    # multi-server support are kept.
    storage_id = f"{DOMAIN}_panel" if url_path == PANEL_URL else f"{DOMAIN}_panel_{entry.entry_id}"
    return T3CodeDashboard(
        hass,
        {
            "id": storage_id,
            "url_path": url_path,
            "title": _title(entry, url_path),
            "icon": PANEL_ICON,
            "show_in_sidebar": True,
            "require_admin": False,
            "mode": "storage",
        },
    )


def _title(entry: ConfigEntry, url_path: str) -> str:
    return PANEL_TITLE if url_path == PANEL_URL else entry.title


def async_register_panel(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Add the sidebar dashboard of one server."""
    entries: dict[str, str] = hass.data.setdefault(DATA_PANEL_ENTRIES, {})
    if entry.entry_id in entries:
        return
    lovelace = None
    url_path = async_ensure_panel_url(hass, entry)
    try:
        from homeassistant.components.lovelace.const import LOVELACE_DATA  # noqa: PLC0415

        lovelace = hass.data.get(LOVELACE_DATA)
        if lovelace is None:
            _LOGGER.debug("Lovelace is not loaded; skipping the T3 Code dashboard")
            return
        # Any panel at that path (a dashboard, panel_custom, another integration).
        if url_path in lovelace.dashboards or url_path in hass.data.get("frontend_panels", {}):
            _LOGGER.info(
                "Something already uses /%s; not adding the T3 Code dashboard", url_path
            )
            return
        lovelace.dashboards[url_path] = _make_dashboard(hass, entry, url_path)
        frontend.async_register_built_in_panel(
            hass,
            "lovelace",
            sidebar_title=_title(entry, url_path),
            sidebar_icon=PANEL_ICON,
            frontend_url_path=url_path,
            config={"mode": "storage"},
            require_admin=False,
        )
    except Exception:  # noqa: BLE001 - the panel is optional
        _LOGGER.warning("Could not add the T3 Code dashboard", exc_info=True)
        # Leave nothing half registered, so a later reload can try again.
        if lovelace is not None:
            lovelace.dashboards.pop(url_path, None)
        return
    entries[entry.entry_id] = url_path


def async_unregister_panel(hass: HomeAssistant, entry_id: str) -> None:
    """Remove the sidebar dashboard of one server."""
    entries: dict[str, str] = hass.data.get(DATA_PANEL_ENTRIES, {})
    url_path = entries.pop(entry_id, None)
    if url_path is None:
        return
    try:
        from homeassistant.components.lovelace.const import LOVELACE_DATA  # noqa: PLC0415

        frontend.async_remove_panel(hass, url_path)
        lovelace = hass.data.get(LOVELACE_DATA)
        if lovelace is not None:
            lovelace.dashboards.pop(url_path, None)
    except Exception:  # noqa: BLE001
        _LOGGER.debug("Could not remove the T3 Code dashboard", exc_info=True)

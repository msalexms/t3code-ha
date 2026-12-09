"""Ready-made "T3 Code" sidebar dashboard.

The dashboard content comes from the ``custom:t3code`` Lovelace strategy shipped
in ``frontend/t3code-cards.js``, so it always matches the user's entities. It is
stored like any storage-mode dashboard: when the user takes control and edits
it, the edited config is saved and replaces the generated one. Deleting the
saved config brings the generated dashboard back.

Home Assistant has no public API for integrations to add dashboards, so this
uses the same building blocks the core map dashboard uses. Any failure only
logs a warning; the cards and the strategy keep working without the panel.
"""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.components import frontend
from homeassistant.core import HomeAssistant

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

PANEL_URL = "t3-code"
PANEL_TITLE = "T3 Code"
PANEL_ICON = "mdi:robot-outline"
DEFAULT_CONFIG: dict[str, Any] = {"strategy": {"type": f"custom:{DOMAIN}"}}
DATA_PANEL_ENTRIES = f"{DOMAIN}_panel_entries"


def _make_dashboard(hass: HomeAssistant) -> Any:
    from homeassistant.components.lovelace.dashboard import LovelaceStorage  # noqa: PLC0415

    class T3CodeDashboard(LovelaceStorage):
        """Storage dashboard that falls back to the T3 Code strategy."""

        async def _load(self) -> dict[str, Any]:
            data = await super()._load()
            if data.get("config") is None:
                data["config"] = dict(DEFAULT_CONFIG)
            return data

    return T3CodeDashboard(
        hass,
        {
            "id": f"{DOMAIN}_panel",
            "url_path": PANEL_URL,
            "title": PANEL_TITLE,
            "icon": PANEL_ICON,
            "show_in_sidebar": True,
            "require_admin": False,
            "mode": "storage",
        },
    )


def async_register_panel(hass: HomeAssistant, entry_id: str) -> None:
    """Add the sidebar dashboard (once, shared by all config entries)."""
    entries: set[str] = hass.data.setdefault(DATA_PANEL_ENTRIES, set())
    if entries:
        entries.add(entry_id)
        return
    lovelace = None
    try:
        from homeassistant.components.lovelace.const import LOVELACE_DATA  # noqa: PLC0415

        lovelace = hass.data.get(LOVELACE_DATA)
        if lovelace is None:
            _LOGGER.debug("Lovelace is not loaded; skipping the T3 Code dashboard")
            return
        # Any panel at that path (a dashboard, panel_custom, another integration).
        if PANEL_URL in lovelace.dashboards or PANEL_URL in hass.data.get(
            "frontend_panels", {}
        ):
            _LOGGER.info(
                "Something already uses /%s; not adding the T3 Code dashboard",
                PANEL_URL,
            )
            return
        lovelace.dashboards[PANEL_URL] = _make_dashboard(hass)
        frontend.async_register_built_in_panel(
            hass,
            "lovelace",
            sidebar_title=PANEL_TITLE,
            sidebar_icon=PANEL_ICON,
            frontend_url_path=PANEL_URL,
            config={"mode": "storage"},
            require_admin=False,
        )
    except Exception:  # noqa: BLE001 - the panel is optional
        _LOGGER.warning("Could not add the T3 Code dashboard", exc_info=True)
        # Leave nothing half registered, so a later reload can try again.
        if lovelace is not None:
            lovelace.dashboards.pop(PANEL_URL, None)
        return
    entries.add(entry_id)


def async_unregister_panel(hass: HomeAssistant, entry_id: str) -> None:
    """Remove the sidebar dashboard when no entry wants it any more."""
    entries: set[str] = hass.data.get(DATA_PANEL_ENTRIES, set())
    if entry_id not in entries:
        return
    entries.discard(entry_id)
    if entries:
        return
    try:
        from homeassistant.components.lovelace.const import LOVELACE_DATA  # noqa: PLC0415

        frontend.async_remove_panel(hass, PANEL_URL)
        lovelace = hass.data.get(LOVELACE_DATA)
        if lovelace is not None:
            lovelace.dashboards.pop(PANEL_URL, None)
    except Exception:  # noqa: BLE001
        _LOGGER.debug("Could not remove the T3 Code dashboard", exc_info=True)

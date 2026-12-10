"""Sidebar dashboard tests: one dashboard per server."""

from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.t3code.const import CONF_PANEL_URL, DOMAIN
from custom_components.t3code.panel import (
    DATA_PANEL_ENTRIES,
    async_ensure_panel_url,
    async_register_panel,
    async_unregister_panel,
)


def _entry(hass, title):
    entry = MockConfigEntry(domain=DOMAIN, title=title, data={"url": "http://x", "token": "t"})
    entry.add_to_hass(hass)
    return entry


async def test_panel_urls_are_unique_and_frozen(hass):
    first = _entry(hass, "T3 Code Desktop")
    second = _entry(hass, "T3 Code Laptop")
    third = _entry(hass, "T3 Code Laptop")
    assert async_ensure_panel_url(hass, first) == "t3-code"
    assert async_ensure_panel_url(hass, second) == "t3-code-laptop"
    url = async_ensure_panel_url(hass, third)
    assert url.startswith("t3-code-laptop-") and url != "t3-code-laptop"
    # Frozen: a rename keeps the path.
    hass.config_entries.async_update_entry(second, title="Renamed")
    assert async_ensure_panel_url(hass, second) == "t3-code-laptop"
    assert second.data[CONF_PANEL_URL] == "t3-code-laptop"


async def test_one_dashboard_per_server(hass):
    assert await async_setup_component(hass, "lovelace", {})
    from homeassistant.components.lovelace.const import LOVELACE_DATA

    first = _entry(hass, "T3 Code Desktop")
    second = _entry(hass, "T3 Code Laptop")
    async_register_panel(hass, first)
    async_register_panel(hass, second)
    dashboards = hass.data[LOVELACE_DATA].dashboards
    assert {"t3-code", "t3-code-laptop"} <= set(dashboards)
    config = await dashboards["t3-code-laptop"].async_load(False)
    assert config["strategy"]["entry_id"] == second.entry_id
    # The first dashboard keeps its pre-multi-server storage key.
    assert dashboards["t3-code"].config["id"] == f"{DOMAIN}_panel"

    async_unregister_panel(hass, second.entry_id)
    assert "t3-code-laptop" not in dashboards
    assert "t3-code" in dashboards
    assert hass.data[DATA_PANEL_ENTRIES] == {first.entry_id: "t3-code"}

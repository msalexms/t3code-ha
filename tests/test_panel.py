"""Sidebar dashboard tests: one dashboard per server."""

from homeassistant.config_entries import ConfigEntryDisabler, ConfigEntryState
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.t3code.const import CONF_PANEL_URL, DOMAIN
from custom_components.t3code import async_remove_entry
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


async def test_sidebar_panels_and_removal(hass, hass_storage):
    assert await async_setup_component(hass, "lovelace", {})
    from homeassistant.components.lovelace.const import LOVELACE_DATA

    first = _entry(hass, "T3 Code Desktop")
    second = _entry(hass, "T3 Code Laptop")
    async_register_panel(hass, first)
    async_register_panel(hass, second)
    async_register_panel(hass, second)  # a setup retry registers again
    panels = hass.data["frontend_panels"]
    assert panels["t3-code"].sidebar_title == "T3 Code"
    assert panels["t3-code-laptop"].sidebar_title == "T3 Code Laptop"

    # Removing the first server frees /t3-code and deletes its saved dashboard,
    # so a server added later doesn't inherit it.
    hass_storage["lovelace.t3code_panel"] = {"version": 1, "data": {"config": {"views": []}}}
    async_unregister_panel(hass, first.entry_id)
    await async_remove_entry(hass, first)
    await hass.async_block_till_done()
    assert "t3-code" not in panels
    assert "t3-code" not in hass.data[LOVELACE_DATA].dashboards
    assert "lovelace.t3code_panel" not in hass_storage
    assert "t3-code-laptop" in panels


async def test_user_dashboard_at_the_path_is_skipped(hass):
    """A path already used by another dashboard isn't frozen for a server."""
    assert await async_setup_component(hass, "lovelace", {})
    from homeassistant.components.lovelace.const import LOVELACE_DATA

    hass.data[LOVELACE_DATA].dashboards["t3-code"] = object()
    entry = _entry(hass, "T3 Code Laptop")
    async_register_panel(hass, entry)
    assert entry.data[CONF_PANEL_URL] == "t3-code-laptop"
    assert "t3-code-laptop" in hass.data["frontend_panels"]


async def test_panel_follows_rename_option_and_disable(hass):
    assert await async_setup_component(hass, "t3code", {})
    assert await async_setup_component(hass, "lovelace", {})
    entry = _entry(hass, "T3 Code Desktop")
    other = _entry(hass, "T3 Code Laptop")
    async_register_panel(hass, entry)
    async_register_panel(hass, other)
    panels = hass.data["frontend_panels"]

    hass.config_entries.async_update_entry(other, title="T3 Code Studio")
    await hass.async_block_till_done()
    assert panels["t3-code-laptop"].sidebar_title == "T3 Code Studio"

    # The option turned off while the entry isn't loaded (server down).
    hass.config_entries.async_update_entry(other, options={"sidebar_panel": False})
    await hass.async_block_till_done()
    assert "t3-code-laptop" not in panels

    # Disabled while retrying setup (server down): never unloaded by HA.
    entry.mock_state(hass, ConfigEntryState.SETUP_RETRY)
    await hass.config_entries.async_set_disabled_by(
        entry.entry_id, ConfigEntryDisabler.USER
    )
    await hass.async_block_till_done()
    assert "t3-code" not in panels


async def test_saved_dashboard_of_a_missing_server_is_regenerated(hass, hass_storage):
    assert await async_setup_component(hass, "lovelace", {})
    from homeassistant.components.lovelace.const import LOVELACE_DATA

    hass_storage["lovelace.t3code_panel"] = {
        "version": 1,
        "data": {"config": {"strategy": {"type": "custom:t3code", "entry_id": "gone"}}},
    }
    entry = _entry(hass, "T3 Code Desktop")
    async_register_panel(hass, entry)
    config = await hass.data[LOVELACE_DATA].dashboards["t3-code"].async_load(False)
    assert config["strategy"]["entry_id"] == entry.entry_id

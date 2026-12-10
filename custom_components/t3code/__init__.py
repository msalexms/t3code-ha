"""The T3 Code integration."""

from __future__ import annotations

import logging

from homeassistant.config_entries import (
    SIGNAL_CONFIG_ENTRY_CHANGED,
    ConfigEntry,
    ConfigEntryChange,
)
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryAuthFailed, ConfigEntryNotReady
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.typing import ConfigType

from .api import T3CodeAuthError, T3CodeClient, T3CodeError
from .const import (
    CONF_SIDEBAR_PANEL,
    CONF_TOKEN,
    CONF_URL,
    CONF_VERIFY_SSL,
    DEFAULT_SIDEBAR_PANEL,
    DOMAIN,
)
from .coordinator import T3CodeCoordinator
from .entity import async_cleanup_devices
from .frontend import async_register_frontend
from .panel import (
    async_register_panel,
    async_remove_panel_storage,
    async_unregister_panel,
    async_update_panel_title,
)
from .services import async_setup_services
from .statistics import async_ensure_statistic_id

_LOGGER = logging.getLogger(__name__)

PLATFORMS: list[Platform] = [
    Platform.BINARY_SENSOR,
    Platform.BUTTON,
    Platform.EVENT,
    Platform.SENSOR,
    Platform.SWITCH,
]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type T3CodeConfigEntry = ConfigEntry[T3CodeCoordinator]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the integration's services and frontend cards."""
    async_setup_services(hass)
    await async_register_frontend(hass)

    @callback
    def _entry_changed(change: ConfigEntryChange, entry: ConfigEntry) -> None:
        # The dashboard is added before connecting, so it must also go away
        # when an entry that never finished setting up is disabled or has the
        # option turned off (Home Assistant doesn't unload such entries).
        if entry.domain != DOMAIN:
            return
        if (
            change is ConfigEntryChange.REMOVED
            or entry.disabled_by
            or not entry.options.get(CONF_SIDEBAR_PANEL, DEFAULT_SIDEBAR_PANEL)
        ):
            async_unregister_panel(hass, entry.entry_id)
        else:
            async_update_panel_title(hass, entry)

    async_dispatcher_connect(hass, SIGNAL_CONFIG_ENTRY_CHANGED, _entry_changed)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: T3CodeConfigEntry) -> bool:
    """Set up T3 Code from a config entry."""
    await async_register_frontend(hass)
    async_ensure_statistic_id(hass, entry)
    # Before connecting: with the server down the dashboard still opens and
    # shows the saved statistics. A setup retry re-registers it (idempotent).
    if entry.options.get(CONF_SIDEBAR_PANEL, DEFAULT_SIDEBAR_PANEL):
        async_register_panel(hass, entry)
    else:
        async_unregister_panel(hass, entry.entry_id)
    verify_ssl = entry.data.get(CONF_VERIFY_SSL, True)
    client = T3CodeClient(
        async_get_clientsession(hass, verify_ssl=verify_ssl),
        entry.data[CONF_URL],
        entry.data[CONF_TOKEN],
        verify_ssl=verify_ssl,
    )
    coordinator = T3CodeCoordinator(hass, entry, client)
    try:
        await coordinator.async_start()
    except T3CodeAuthError as err:
        await coordinator.async_stop()
        raise ConfigEntryAuthFailed(str(err)) from err
    except T3CodeError as err:
        await coordinator.async_stop()
        raise ConfigEntryNotReady(str(err)) from err

    try:
        await coordinator.async_config_entry_first_refresh()
    except Exception:
        await coordinator.async_stop()
        raise
    entry.runtime_data = coordinator
    # Runs on unload and also if a platform below fails to set up.
    entry.async_on_unload(coordinator.async_stop)

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    @callback
    def _cleanup() -> None:
        async_cleanup_devices(hass, coordinator)

    _cleanup()
    entry.async_on_unload(coordinator.async_add_listener(_cleanup))
    options_at_setup = dict(entry.options)

    async def _async_reload_on_options(hass: HomeAssistant, entry: T3CodeConfigEntry) -> None:
        # Reauth and reconfigure reload the entry themselves; only react to options.
        if dict(entry.options) != options_at_setup:
            await hass.config_entries.async_reload(entry.entry_id)

    entry.async_on_unload(entry.add_update_listener(_async_reload_on_options))
    return True


async def async_remove_entry(hass: HomeAssistant, entry: T3CodeConfigEntry) -> None:
    """Drop the removed server's dashboard, so a later server starts clean."""
    async_unregister_panel(hass, entry.entry_id)
    await async_remove_panel_storage(hass, entry)


async def async_unload_entry(hass: HomeAssistant, entry: T3CodeConfigEntry) -> bool:
    """Unload a config entry."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        async_unregister_panel(hass, entry.entry_id)
    return unloaded

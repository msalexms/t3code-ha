"""Event entity for T3 Code thread activity."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from homeassistant.components.event import EventEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
try:
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
except ImportError:  # Home Assistant < 2025.3
    from homeassistant.helpers.entity_platform import (
        AddEntitiesCallback as AddConfigEntryEntitiesCallback,
    )

from .const import EVENT_TYPES, SIGNAL_THREAD_EVENT
from .coordinator import T3CodeCoordinator
from .entity import T3CodeEntity

if TYPE_CHECKING:
    from . import T3CodeConfigEntry

PARALLEL_UPDATES = 0


class T3ActivityEvent(T3CodeEntity, EventEntity):
    """Fires when a session starts, finishes, fails or asks for input."""

    _attr_translation_key = "activity"
    _attr_event_types = EVENT_TYPES

    def __init__(self, coordinator: T3CodeCoordinator) -> None:
        """Initialize."""
        super().__init__(coordinator, "activity_event")

    async def async_added_to_hass(self) -> None:
        """Listen for thread events."""
        await super().async_added_to_hass()
        self.async_on_remove(
            async_dispatcher_connect(
                self.hass,
                SIGNAL_THREAD_EVENT.format(entry_id=self.coordinator.config_entry.entry_id),
                self._on_event,
            )
        )

    @callback
    def _on_event(self, event_type: str, data: dict[str, Any]) -> None:
        attrs = {k: v for k, v in data.items() if k != "entry_id"}
        self._trigger_event(event_type, attrs)
        self.async_write_ha_state()


async def async_setup_entry(
    hass: HomeAssistant,
    entry: T3CodeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the event entity."""
    async_add_entities([T3ActivityEvent(entry.runtime_data)])

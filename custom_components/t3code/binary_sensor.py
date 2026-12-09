"""Binary sensors for T3 Code."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntity,
    BinarySensorEntityDescription,
)
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
try:
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
except ImportError:  # Home Assistant < 2025.3
    from homeassistant.helpers.entity_platform import (
        AddEntitiesCallback as AddConfigEntryEntitiesCallback,
    )

from .const import ACTIVE_STATUSES, SCOPE_OPERATE
from .coordinator import T3CodeCoordinator, is_settled, needs_input
from .entity import (
    T3CodeEntity,
    T3CodeProjectEntity,
    T3CodeThreadEntity,
    async_add_dynamic,
    tracked_project_ids,
    tracked_thread_ids,
)

if TYPE_CHECKING:
    from . import T3CodeConfigEntry

PARALLEL_UPDATES = 0


def _failed_in_inbox(coordinator: T3CodeCoordinator) -> bool:
    return any(
        t.get("status") in ("failed", "rolled_back") and not is_settled(t)
        for t in coordinator.data.threads.values()
    )


@dataclass(frozen=True, kw_only=True)
class T3BinaryDescription(BinarySensorEntityDescription):
    """Describes a hub binary sensor."""

    value_fn: Callable[[T3CodeCoordinator], bool | None]
    attrs_fn: Callable[[T3CodeCoordinator], dict[str, Any]] | None = None


HUB_BINARY_SENSORS: tuple[T3BinaryDescription, ...] = (
    T3BinaryDescription(
        key="running",
        translation_key="running",
        device_class=BinarySensorDeviceClass.RUNNING,
        value_fn=lambda c: c.stats().running > 0,
    ),
    T3BinaryDescription(
        key="needs_attention",
        translation_key="needs_attention",
        device_class=BinarySensorDeviceClass.PROBLEM,
        value_fn=lambda c: c.stats().waiting_input > 0 or c.stats().pending_requests > 0,
    ),
    T3BinaryDescription(
        key="failed",
        translation_key="failed",
        device_class=BinarySensorDeviceClass.PROBLEM,
        value_fn=_failed_in_inbox,
    ),
    T3BinaryDescription(
        key="usage_limited",
        translation_key="usage_limited",
        device_class=BinarySensorDeviceClass.PROBLEM,
        value_fn=lambda c: c.stats().usage_limited > 0,
        entity_registry_enabled_default=False,
    ),
    T3BinaryDescription(
        key="providers_problem",
        translation_key="providers_problem",
        device_class=BinarySensorDeviceClass.PROBLEM,
        entity_category=EntityCategory.DIAGNOSTIC,
        value_fn=lambda c: any(
            p.get("enabled") and p.get("status") in ("error", "warning")
            for p in c.data.providers.values()
        )
        if c.data.providers
        else None,
        attrs_fn=lambda c: {
            pid: p.get("message")
            for pid, p in c.data.providers.items()
            if p.get("enabled") and p.get("status") in ("error", "warning")
        },
    ),
)


class T3ConnectedSensor(T3CodeEntity, BinarySensorEntity):
    """Socket connectivity; always available."""

    _attr_translation_key = "connected"
    _attr_device_class = BinarySensorDeviceClass.CONNECTIVITY
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinator: T3CodeCoordinator) -> None:
        """Initialize."""
        super().__init__(coordinator, "connected")

    @property
    def available(self) -> bool:
        """Always available."""
        return True

    @property
    def is_on(self) -> bool:
        """Connected."""
        return self.coordinator.data.connected

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Connection details."""
        data = self.coordinator.data
        return {
            "url": self.coordinator.client.base_url,
            "synced": data.synced,
            "sequence": data.sequence,
            "last_event": data.last_event.isoformat() if data.last_event else None,
            "disconnect_reason": data.disconnect_reason,
            # Lets the cards hide action buttons for a read-only token, even
            # when the (diagnostic) token sensor is disabled.
            "can_operate": (
                SCOPE_OPERATE in scopes if (scopes := _scopes(data.session)) else None
            ),
        }


def _scopes(session: dict[str, Any]) -> set[str]:
    return set(session.get("scopes") or []) | set(session.get("permissions") or [])


class T3HubBinarySensor(T3CodeEntity, BinarySensorEntity):
    """Environment-wide binary sensor."""

    entity_description: T3BinaryDescription

    def __init__(self, coordinator: T3CodeCoordinator, description: T3BinaryDescription) -> None:
        """Initialize."""
        super().__init__(coordinator, description.key)
        self.entity_description = description

    @property
    def is_on(self) -> bool | None:
        """State."""
        return self.entity_description.value_fn(self.coordinator)

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        """Attributes."""
        if self.entity_description.attrs_fn is None:
            return None
        return self.entity_description.attrs_fn(self.coordinator)


class T3ProjectRunningSensor(T3CodeProjectEntity, BinarySensorEntity):
    """A project has running sessions."""

    _attr_translation_key = "project_active"
    _attr_device_class = BinarySensorDeviceClass.RUNNING

    def __init__(self, coordinator: T3CodeCoordinator, project_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, project_id, "active")

    @property
    def is_on(self) -> bool:
        """Running."""
        return self.coordinator.stats(self.project_id).running > 0


class T3ThreadRunningSensor(T3CodeThreadEntity, BinarySensorEntity):
    """A thread is running."""

    _attr_translation_key = "thread_running"
    _attr_device_class = BinarySensorDeviceClass.RUNNING

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, "running")

    @property
    def is_on(self) -> bool:
        """Running."""
        return (self.thread or {}).get("status") in ACTIVE_STATUSES


class T3ThreadNeedsInputSensor(T3CodeThreadEntity, BinarySensorEntity):
    """A thread waits for the user."""

    _attr_translation_key = "thread_needs_input"
    _attr_device_class = BinarySensorDeviceClass.PROBLEM

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, "needs_input")

    @property
    def is_on(self) -> bool:
        """Waiting on an answer."""
        return needs_input(self.thread or {})

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """The pending request."""
        request = (self.thread or {}).get("pendingRuntimeRequest") or {}
        return {
            "request_id": request.get("id"),
            "kind": request.get("kind"),
            "blocking": request.get("blocking"),
            "created_at": request.get("createdAt"),
        }


async def async_setup_entry(
    hass: HomeAssistant,
    entry: T3CodeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up binary sensors."""
    coordinator = entry.runtime_data
    async_add_entities(
        [
            T3ConnectedSensor(coordinator),
            *(T3HubBinarySensor(coordinator, d) for d in HUB_BINARY_SENSORS),
        ]
    )
    async_add_dynamic(
        coordinator,
        async_add_entities,
        tracked_project_ids,
        lambda pid: [T3ProjectRunningSensor(coordinator, pid)],
    )
    async_add_dynamic(
        coordinator,
        async_add_entities,
        tracked_thread_ids,
        lambda tid: [
            T3ThreadRunningSensor(coordinator, tid),
            T3ThreadNeedsInputSensor(coordinator, tid),
        ],
    )

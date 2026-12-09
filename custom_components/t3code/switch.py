"""Switches for T3 Code."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .api import T3CodeError
from .const import DOMAIN
from .coordinator import T3CodeCoordinator, is_settled
from .entity import (
    T3CodeEntity,
    T3CodeThreadEntity,
    async_add_dynamic,
    scheduled_task_ids,
    tracked_thread_ids,
)

if TYPE_CHECKING:
    from . import T3CodeConfigEntry

PARALLEL_UPDATES = 1


async def _guard(coro: Any) -> Any:
    try:
        return await coro
    except T3CodeError as err:
        raise HomeAssistantError(
            translation_domain=DOMAIN,
            translation_key="command_failed",
            translation_placeholders={"error": str(err)},
        ) from err


class T3ThreadSwitch(T3CodeThreadEntity, SwitchEntity):
    """Base for thread switches with optimistic state until the server echoes."""

    _on_command: dict[str, Any]
    _off_command: dict[str, Any]

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str, key: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, key)
        self._attr_translation_key = f"thread_{key}"

    async def _send(self, command: dict[str, Any]) -> None:
        await _guard(
            self.coordinator.client.async_dispatch({"threadId": self.thread_id, **command})
        )

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Turn on."""
        await self._send(self._on_command)

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn off."""
        await self._send(self._off_command)


class T3ThreadPinnedSwitch(T3ThreadSwitch):
    """Pin a thread."""

    _on_command = {"type": "thread.pin"}
    _off_command = {"type": "thread.unpin"}

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, "pinned")

    @property
    def is_on(self) -> bool:
        """Pinned."""
        return bool((self.thread or {}).get("pinnedAt"))


class T3ThreadSettledSwitch(T3ThreadSwitch):
    """Settle a thread (move it out of the inbox)."""

    _on_command = {"type": "thread.settle"}
    _off_command = {"type": "thread.unsettle", "reason": "user"}

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, "settled")

    @property
    def is_on(self) -> bool:
        """Settled."""
        return is_settled(self.thread or {})


class T3TaskEnabledSwitch(T3CodeEntity, SwitchEntity):
    """Enable or disable a scheduled task."""

    _attr_translation_key = "task_enabled"

    def __init__(self, coordinator: T3CodeCoordinator, task_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, f"task_{task_id}_enabled")
        self.task_id = task_id
        task = coordinator.data.scheduled_tasks.get(task_id) or {}
        self._attr_translation_placeholders = {"task": task.get("title") or task_id}

    @property
    def available(self) -> bool:
        """Available while the task exists."""
        return super().available and self.task_id in self.coordinator.data.scheduled_tasks

    @property
    def is_on(self) -> bool:
        """Enabled."""
        return bool((self.coordinator.data.scheduled_tasks.get(self.task_id) or {}).get("enabled"))

    async def _set(self, enabled: bool) -> None:
        await _guard(
            self.coordinator.client.async_call(
                "scheduledTasks.setEnabled", {"id": self.task_id, "enabled": enabled}
            )
        )

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Enable."""
        await self._set(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Disable."""
        await self._set(False)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: T3CodeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up switches."""
    coordinator = entry.runtime_data
    async_add_dynamic(
        coordinator,
        async_add_entities,
        tracked_thread_ids,
        lambda tid: [
            T3ThreadPinnedSwitch(coordinator, tid),
            T3ThreadSettledSwitch(coordinator, tid),
        ],
    )
    async_add_dynamic(
        coordinator,
        async_add_entities,
        scheduled_task_ids,
        lambda tid: [T3TaskEnabledSwitch(coordinator, tid)],
    )

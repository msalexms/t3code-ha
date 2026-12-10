"""Switches for T3 Code."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
import time
from typing import TYPE_CHECKING, Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
try:
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
except ImportError:  # Home Assistant < 2025.3
    from homeassistant.helpers.entity_platform import (
        AddEntitiesCallback as AddConfigEntryEntitiesCallback,
    )

from .api import T3CodeError
from .const import DOMAIN
from .coordinator import T3CodeCoordinator, is_settled
from .entity import (
    async_require_admin,
    T3CodeEntity,
    T3CodeThreadEntity,
    async_add_dynamic,
    scheduled_task_ids,
    tracked_thread_ids,
)

if TYPE_CHECKING:
    from . import T3CodeConfigEntry

PARALLEL_UPDATES = 1
# How long a toggle shows the requested state without a confirmation.
OPTIMISTIC_TIMEOUT = 15


async def _guard(coro: Any) -> Any:
    try:
        return await coro
    except T3CodeError as err:
        raise HomeAssistantError(
            translation_domain=DOMAIN,
            translation_key="command_failed",
            translation_placeholders={"error": str(err)},
        ) from err


class _OptimisticSwitch(SwitchEntity):
    """Show the requested state right away, until the server confirms it.

    Without this the toggle snaps back for the half second (or more) the push
    takes. If the server never confirms, the real state wins after a timeout.
    """

    _optimistic: bool | None = None
    _optimistic_until: float = 0.0

    @property
    def actual_is_on(self) -> bool:
        """The state reported by the server."""
        raise NotImplementedError

    @property
    def is_on(self) -> bool:
        """Requested state while pending, then the server's state."""
        actual = self.actual_is_on
        if self._optimistic is not None:
            if actual != self._optimistic and time.monotonic() < self._optimistic_until:
                return self._optimistic
            self._optimistic = None
        return actual

    async def _apply(self, value: bool, send: Callable[[], Awaitable[Any]]) -> None:
        self._optimistic = value
        self._optimistic_until = time.monotonic() + OPTIMISTIC_TIMEOUT
        self.async_write_ha_state()
        try:
            await send()
        except Exception:
            self._optimistic = None
            self.async_write_ha_state()
            raise


class T3ThreadSwitch(T3CodeThreadEntity, _OptimisticSwitch):
    """Base for thread switches."""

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
        await self._apply(True, lambda: self._send(self._on_command))

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn off."""
        await self._apply(False, lambda: self._send(self._off_command))


class T3ThreadPinnedSwitch(T3ThreadSwitch):
    """Pin a thread."""

    _on_command = {"type": "thread.pin"}
    _off_command = {"type": "thread.unpin"}

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, "pinned")

    @property
    def actual_is_on(self) -> bool:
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
    def actual_is_on(self) -> bool:
        """Settled."""
        return is_settled(self.thread or {})


class T3TaskEnabledSwitch(T3CodeEntity, _OptimisticSwitch):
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
    def actual_is_on(self) -> bool:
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
        await async_require_admin(self.hass, self._context)
        await self._apply(True, lambda: self._set(True))

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Disable."""
        await async_require_admin(self.hass, self._context)
        await self._apply(False, lambda: self._set(False))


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

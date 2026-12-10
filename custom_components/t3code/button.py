"""Buttons for T3 Code."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from homeassistant.components.button import ButtonEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
try:
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
except ImportError:  # Home Assistant < 2025.3
    from homeassistant.helpers.entity_platform import (
        AddEntitiesCallback as AddConfigEntryEntitiesCallback,
    )

from .api import T3CodeError
from .const import ACTIVE_STATUSES, APPROVAL_KINDS, DOMAIN
from .coordinator import T3CodeCoordinator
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


async def _guard(coro: Any) -> Any:
    try:
        return await coro
    except T3CodeError as err:
        raise HomeAssistantError(
            translation_domain=DOMAIN,
            translation_key="command_failed",
            translation_placeholders={"error": str(err)},
        ) from err


class T3RefreshButton(T3CodeEntity, ButtonEntity):
    """Poll host, providers and usage now."""

    _attr_translation_key = "refresh"
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinator: T3CodeCoordinator) -> None:
        """Initialize."""
        super().__init__(coordinator, "refresh")

    async def async_press(self) -> None:
        """Refresh."""
        self.coordinator.force_full_refresh()
        await self.coordinator.async_request_refresh()


class T3ReconnectButton(T3CodeEntity, ButtonEntity):
    """Reopen the socket and reload the snapshot."""

    _attr_translation_key = "reconnect"
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinator: T3CodeCoordinator) -> None:
        """Initialize."""
        super().__init__(coordinator, "reconnect")

    @property
    def available(self) -> bool:
        """Always available."""
        return True

    async def async_press(self) -> None:
        """Reconnect now, skipping any backoff (also after a rejected token)."""
        await self.coordinator.async_reconnect()


class T3ThreadStopButton(T3CodeThreadEntity, ButtonEntity):
    """Stop a running thread."""

    _attr_translation_key = "thread_stop"

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, "stop")

    @property
    def available(self) -> bool:
        """Only while running."""
        return super().available and (self.thread or {}).get("status") in ACTIVE_STATUSES

    async def async_press(self) -> None:
        """Stop."""
        await _guard(
            self.coordinator.client.async_dispatch(
                {"type": "thread.stop", "threadId": self.thread_id, "reason": "Home Assistant"}
            )
        )


class T3ThreadArchiveButton(T3CodeThreadEntity, ButtonEntity):
    """Archive a thread."""

    _attr_translation_key = "thread_archive"

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, "archive")

    async def async_press(self) -> None:
        """Archive."""
        await _guard(
            self.coordinator.client.async_dispatch(
                {"type": "thread.archive", "threadId": self.thread_id}
            )
        )


class T3ThreadDecisionButton(T3CodeThreadEntity, ButtonEntity):
    """Answer the thread's pending approval."""

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str, decision: str) -> None:
        """Initialize."""
        super().__init__(coordinator, thread_id, f"request_{decision}")
        self._decision = decision
        self._attr_translation_key = f"thread_{decision}"

    @property
    def _request(self) -> dict[str, Any] | None:
        request = (self.thread or {}).get("pendingRuntimeRequest")
        if request and request.get("kind") in APPROVAL_KINDS:
            return request
        return None

    @property
    def available(self) -> bool:
        """Only while an approval is pending."""
        return super().available and self._request is not None

    async def async_press(self) -> None:
        """Respond."""
        await async_require_admin(self.hass, self._context)
        request = self._request
        if request is None:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="no_pending_request",
                translation_placeholders={"thread_id": self.thread_id},
            )
        await _guard(
            self.coordinator.client.async_dispatch(
                {
                    "type": "runtime-request.respond",
                    "threadId": self.thread_id,
                    "requestId": request["id"],
                    "decision": self._decision,
                }
            )
        )


class T3TaskRunButton(T3CodeEntity, ButtonEntity):
    """Run a scheduled task now."""

    _attr_translation_key = "task_run"

    def __init__(self, coordinator: T3CodeCoordinator, task_id: str) -> None:
        """Initialize."""
        super().__init__(coordinator, f"task_{task_id}_run")
        self.task_id = task_id
        task = coordinator.data.scheduled_tasks.get(task_id) or {}
        self._attr_translation_placeholders = {"task": task.get("title") or task_id}

    @property
    def available(self) -> bool:
        """Available while the task exists."""
        return super().available and self.task_id in self.coordinator.data.scheduled_tasks

    async def async_press(self) -> None:
        """Run."""
        await async_require_admin(self.hass, self._context)
        await _guard(
            self.coordinator.client.async_call("scheduledTasks.runNow", {"id": self.task_id})
        )


async def async_setup_entry(
    hass: HomeAssistant,
    entry: T3CodeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up buttons."""
    coordinator = entry.runtime_data
    async_add_entities([T3RefreshButton(coordinator), T3ReconnectButton(coordinator)])
    async_add_dynamic(
        coordinator,
        async_add_entities,
        tracked_thread_ids,
        lambda tid: [
            T3ThreadStopButton(coordinator, tid),
            T3ThreadArchiveButton(coordinator, tid),
            T3ThreadDecisionButton(coordinator, tid, "accept"),
            T3ThreadDecisionButton(coordinator, tid, "decline"),
        ],
    )
    async_add_dynamic(
        coordinator,
        async_add_entities,
        scheduled_task_ids,
        lambda tid: [T3TaskRunButton(coordinator, tid)],
    )

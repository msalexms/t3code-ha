"""Base entities for T3 Code."""

from __future__ import annotations

from collections.abc import Callable, Iterable
from typing import Any

from homeassistant.core import Context, HomeAssistant, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity import Entity
try:
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
except ImportError:  # Home Assistant < 2025.3
    from homeassistant.helpers.entity_platform import (
        AddEntitiesCallback as AddConfigEntryEntitiesCallback,
    )
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import (
    CONF_PROJECT_DEVICES,
    CONF_THREAD_ENTITIES,
    DEFAULT_PROJECT_DEVICES,
    DEFAULT_THREAD_ENTITIES,
    DOMAIN,
    MANUFACTURER,
    THREAD_ENTITIES_ALL,
    THREAD_ENTITIES_INBOX,
    THREAD_ENTITIES_PINNED,
)


async def async_require_admin(hass: HomeAssistant, context: Context | None) -> None:
    """Reject non-admin users for actions that make an agent act on the T3 Code machine.

    Starting sessions, sending messages, approving or declining requests and
    running scheduled tasks can run code there. Calls without a user, such as
    automations, are allowed.
    """
    if context is None or context.user_id is None:
        return
    user = await hass.auth.async_get_user(context.user_id)
    if user is not None and user.is_admin:
        return
    raise ServiceValidationError(translation_domain=DOMAIN, translation_key="admin_only")
from .coordinator import T3CodeCoordinator, is_settled, is_subagent


def hub_identifier(coordinator: T3CodeCoordinator) -> tuple[str, str]:
    """Device identifier of the environment."""
    return (DOMAIN, coordinator.config_entry.entry_id)


def project_identifier(coordinator: T3CodeCoordinator, project_id: str) -> tuple[str, str]:
    """Device identifier of a project."""
    return (DOMAIN, f"{coordinator.config_entry.entry_id}_project_{project_id}")


def thread_identifier(coordinator: T3CodeCoordinator, thread_id: str) -> tuple[str, str]:
    """Device identifier of a thread."""
    return (DOMAIN, f"{coordinator.config_entry.entry_id}_thread_{thread_id}")


def tracked_thread_ids(coordinator: T3CodeCoordinator) -> set[str]:
    """Threads that get their own device, per the options."""
    mode = coordinator.config_entry.options.get(CONF_THREAD_ENTITIES, DEFAULT_THREAD_ENTITIES)
    result: set[str] = set()
    for thread_id, thread in coordinator.data.threads.items():
        if is_subagent(thread):
            continue
        if mode == THREAD_ENTITIES_ALL:
            result.add(thread_id)
        elif mode == THREAD_ENTITIES_PINNED and thread.get("pinnedAt"):
            result.add(thread_id)
        elif mode == THREAD_ENTITIES_INBOX and (
            not is_settled(thread) or thread.get("pinnedAt")
        ):
            result.add(thread_id)
    return result


def tracked_project_ids(coordinator: T3CodeCoordinator) -> set[str]:
    """Projects that get their own device."""
    if not coordinator.config_entry.options.get(CONF_PROJECT_DEVICES, DEFAULT_PROJECT_DEVICES):
        return set()
    return {
        pid
        for pid, project in coordinator.data.projects.items()
        if not project.get("archivedAt")
    }


def enabled_provider_ids(coordinator: T3CodeCoordinator) -> set[str]:
    """Provider instances that are turned on."""
    return {pid for pid, p in coordinator.data.providers.items() if p.get("enabled")}


def scheduled_task_ids(coordinator: T3CodeCoordinator) -> set[str]:
    """Scheduled tasks."""
    return set(coordinator.data.scheduled_tasks)


class T3CodeEntity(CoordinatorEntity[T3CodeCoordinator]):
    """Entity on the environment (hub) device."""

    _attr_has_entity_name = True

    def __init__(self, coordinator: T3CodeCoordinator, key: str) -> None:
        """Initialize."""
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_{key}"
        self._attr_device_info = self._hub_device_info()

    def _hub_device_info(self) -> DeviceInfo:
        coordinator = self.coordinator
        env = coordinator.data.environment
        platform = env.get("platform") or {}
        return DeviceInfo(
            identifiers={hub_identifier(coordinator)},
            name=f"T3 Code {env.get('label') or ''}".strip(),
            manufacturer=MANUFACTURER,
            model=f"T3 Code server ({platform.get('os', '?')}/{platform.get('arch', '?')})",
            sw_version=env.get("serverVersion"),
            configuration_url=coordinator.client.base_url,
            entry_type=DeviceEntryType.SERVICE,
        )

    @property
    def available(self) -> bool:
        """Available while the socket is up and the snapshot is current.

        After a reconnect the old thread list is kept until the new snapshot
        arrives; until then it may describe threads that no longer exist.
        """
        data = self.coordinator.data
        return data.connected and data.synced and super().available


class T3CodeProjectEntity(T3CodeEntity):
    """Entity on a project device."""

    def __init__(self, coordinator: T3CodeCoordinator, project_id: str, key: str) -> None:
        """Initialize."""
        super().__init__(coordinator, f"project_{project_id}_{key}")
        self.project_id = project_id
        project = coordinator.data.projects.get(project_id) or {}
        self._attr_device_info = DeviceInfo(
            identifiers={project_identifier(coordinator, project_id)},
            name=project.get("title") or project_id,
            manufacturer=MANUFACTURER,
            model="Project",
            via_device=hub_identifier(coordinator),
            entry_type=DeviceEntryType.SERVICE,
            configuration_url=coordinator.client.base_url,
        )

    @property
    def project(self) -> dict[str, Any] | None:
        """The project."""
        return self.coordinator.data.projects.get(self.project_id)

    @property
    def available(self) -> bool:
        """Available while the project exists."""
        return super().available and self.project is not None


class T3CodeThreadEntity(T3CodeEntity):
    """Entity on a thread device."""

    def __init__(self, coordinator: T3CodeCoordinator, thread_id: str, key: str) -> None:
        """Initialize."""
        super().__init__(coordinator, f"thread_{thread_id}_{key}")
        self.thread_id = thread_id
        thread = coordinator.data.threads.get(thread_id) or {}
        project_id = thread.get("projectId")
        via = (
            project_identifier(coordinator, project_id)
            if project_id and project_id in tracked_project_ids(coordinator)
            else hub_identifier(coordinator)
        )
        self._attr_device_info = DeviceInfo(
            identifiers={thread_identifier(coordinator, thread_id)},
            name=thread.get("title") or thread_id,
            manufacturer=MANUFACTURER,
            model=f"Thread · {coordinator.project_name(project_id) or 'T3 Code'}",
            via_device=via,
            entry_type=DeviceEntryType.SERVICE,
            configuration_url=coordinator.thread_url(thread_id),
        )

    @property
    def thread(self) -> dict[str, Any] | None:
        """The thread."""
        return self.coordinator.data.threads.get(self.thread_id)

    @property
    def available(self) -> bool:
        """Available while the thread is listed."""
        return super().available and self.thread is not None


@callback
def async_add_dynamic(
    coordinator: T3CodeCoordinator,
    async_add_entities: AddConfigEntryEntitiesCallback,
    keys: Callable[[T3CodeCoordinator], set[str]],
    factory: Callable[[str], Iterable[Entity]],
) -> None:
    """Add entities for new keys and remove those whose key went away."""
    known: dict[str, list[Entity]] = {}
    hass = coordinator.hass

    @callback
    def _sync() -> None:
        current = keys(coordinator)
        new = current - known.keys()
        if new:
            entities: list[Entity] = []
            for key in sorted(new):
                created = list(factory(key))
                known[key] = created
                entities.extend(created)
            async_add_entities(entities)
        if not coordinator.data.synced:
            return
        registry = er.async_get(hass)
        for key in list(known.keys() - current):
            for entity in known.pop(key):
                if entity.registry_entry is not None:
                    # The device/hub cleanup may have removed it already.
                    if registry.async_get(entity.entity_id) is not None:
                        registry.async_remove(entity.entity_id)
                elif entity.hass is not None:
                    hass.async_create_task(entity.async_remove(force_remove=True))

    _sync()
    coordinator.config_entry.async_on_unload(coordinator.async_add_listener(_sync))


@callback
def async_cleanup_devices(hass: HomeAssistant, coordinator: T3CodeCoordinator) -> None:
    """Remove thread and project devices that are no longer tracked."""
    if not coordinator.data.synced:
        return
    entry_id = coordinator.config_entry.entry_id
    wanted = {hub_identifier(coordinator)}
    wanted |= {thread_identifier(coordinator, t) for t in tracked_thread_ids(coordinator)}
    wanted |= {project_identifier(coordinator, p) for p in tracked_project_ids(coordinator)}
    titles = {
        thread_identifier(coordinator, tid): thread.get("title")
        for tid, thread in coordinator.data.threads.items()
    }
    titles |= {
        project_identifier(coordinator, pid): project.get("title")
        for pid, project in coordinator.data.projects.items()
    }
    # Walking the registries is the expensive part: skip it when nothing that
    # decides which devices and entities exist has changed since the last run.
    signature = (
        frozenset(wanted),
        frozenset(titles.items()),
        coordinator.data.tasks_loaded,
        frozenset(scheduled_task_ids(coordinator)),
        coordinator.data.providers_loaded,
        frozenset(enabled_provider_ids(coordinator)),
    )
    if signature == getattr(coordinator, "cleanup_signature", None):
        return
    coordinator.cleanup_signature = signature
    registry = dr.async_get(hass)
    for device in dr.async_entries_for_config_entry(registry, entry_id):
        if not device.identifiers & wanted:
            registry.async_update_device(device.id, remove_config_entry_id=entry_id)
            continue
        for ident in device.identifiers:
            title = titles.get(ident)
            if title and device.name != title and device.name_by_user is None:
                registry.async_update_device(device.id, name=title)
    _cleanup_hub_entities(hass, coordinator)


@callback
def _cleanup_hub_entities(hass: HomeAssistant, coordinator: T3CodeCoordinator) -> None:
    """Remove scheduled-task and provider entities left over from earlier runs.

    Thread and project entities go away with their device. Task and provider
    entities live on the hub device, so one deleted while Home Assistant was
    stopped would otherwise stay in the registry forever.
    """
    data = coordinator.data
    entry_id = coordinator.config_entry.entry_id
    task_prefix = f"{entry_id}_task_"
    provider_prefix = f"{entry_id}_provider_"
    tasks = {f"{task_prefix}{t}_" for t in scheduled_task_ids(coordinator)}
    providers = {f"{provider_prefix}{p}" for p in enabled_provider_ids(coordinator)}
    registry = er.async_get(hass)
    for entry in er.async_entries_for_config_entry(registry, entry_id):
        uid = entry.unique_id
        if uid.startswith(task_prefix):
            if data.tasks_loaded and not any(uid.startswith(t) for t in tasks):
                registry.async_remove(entry.entity_id)
        elif uid.startswith(provider_prefix):
            if data.providers_loaded and uid not in providers:
                registry.async_remove(entry.entity_id)

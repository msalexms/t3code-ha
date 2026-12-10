"""Services for the T3 Code integration."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import (
    HomeAssistant,
    ServiceCall,
    ServiceResponse,
    SupportsResponse,
    callback,
)
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.util import dt as dt_util

from .api import T3CodeError, new_id
from .const import APPROVAL_DECISIONS, DOMAIN
from .coordinator import is_settled, is_subagent
from .entity import async_require_admin

if TYPE_CHECKING:
    from .coordinator import T3CodeCoordinator

ATTR_ENTRY_ID = "config_entry_id"
ATTR_THREAD_ID = "thread_id"
ATTR_PROJECT = "project"
ATTR_MESSAGE = "message"
ATTR_TITLE = "title"
ATTR_PROVIDER = "provider"
ATTR_MODEL = "model"
ATTR_RUNTIME_MODE = "runtime_mode"
ATTR_INTERACTION_MODE = "interaction_mode"
ATTR_WORKTREE_BASE = "worktree_base"
ATTR_BRANCH = "branch"
ATTR_MODE = "mode"
ATTR_REQUEST_ID = "request_id"
ATTR_DECISION = "decision"
ATTR_FEEDBACK = "feedback"
ATTR_ANSWERS = "answers"
ATTR_UNTIL = "until"
ATTR_DURATION = "duration"
ATTR_TASK_ID = "task_id"
ATTR_ENABLED = "enabled"
ATTR_FORCE = "force"
ATTR_INCLUDE_ARCHIVED = "include_archived"

RUNTIME_MODES = ["approval-required", "auto-accept-edits", "auto", "full-access"]
DEFAULT_RUNTIME_MODE = "approval-required"
SEND_MODES = ["queue", "steer", "interrupt"]

SERVICE_SEND_MESSAGE = "send_message"
SERVICE_START_THREAD = "start_thread"
SERVICE_STOP_THREAD = "stop_thread"
SERVICE_RESPOND_REQUEST = "respond_request"
SERVICE_SETTLE = "settle_thread"
SERVICE_UNSETTLE = "unsettle_thread"
SERVICE_ARCHIVE = "archive_thread"
SERVICE_UNARCHIVE = "unarchive_thread"
SERVICE_PIN = "pin_thread"
SERVICE_UNPIN = "unpin_thread"
SERVICE_SNOOZE = "snooze_thread"
SERVICE_UNSNOOZE = "unsnooze_thread"
SERVICE_MARK_UNREAD = "mark_unread"
SERVICE_RUN_TASK = "run_scheduled_task"
SERVICE_ENABLE_TASK = "set_scheduled_task_enabled"
SERVICE_GET_THREADS = "get_threads"

BASE = {vol.Optional(ATTR_ENTRY_ID): cv.string}
THREAD_SCHEMA = vol.Schema({**BASE, vol.Required(ATTR_THREAD_ID): cv.string})


def _coordinators(hass: HomeAssistant) -> list[T3CodeCoordinator]:
    return [
        entry.runtime_data
        for entry in hass.config_entries.async_entries(DOMAIN)
        if entry.state is ConfigEntryState.LOADED
    ]


def _coordinator(hass: HomeAssistant, call: ServiceCall) -> T3CodeCoordinator:
    """Pick the environment a call targets."""
    coordinators = _coordinators(hass)
    if not coordinators:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="not_loaded"
        )
    if entry_id := call.data.get(ATTR_ENTRY_ID):
        for coordinator in coordinators:
            if coordinator.config_entry.entry_id == entry_id:
                return coordinator
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="unknown_entry",
            translation_placeholders={"entry_id": entry_id},
        )
    if thread_id := call.data.get(ATTR_THREAD_ID):
        for coordinator in coordinators:
            if thread_id in coordinator.data.threads or thread_id in coordinator.data.archived:
                return coordinator
    if task_id := call.data.get(ATTR_TASK_ID):
        for coordinator in coordinators:
            if task_id in coordinator.data.scheduled_tasks:
                return coordinator
    if project := call.data.get(ATTR_PROJECT):
        # The server that has this project (several may share a repository
        # name; the first one wins, pass config_entry_id to choose).
        for coordinator in coordinators:
            if _find_project(coordinator, project) is not None:
                return coordinator
    return coordinators[0]


def _thread(coordinator: T3CodeCoordinator, thread_id: str) -> dict[str, Any]:
    thread = coordinator.data.threads.get(thread_id) or coordinator.data.archived.get(thread_id)
    if thread is None:
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="unknown_thread",
            translation_placeholders={"thread_id": thread_id},
        )
    return thread


async def _run(coro: Any) -> Any:
    try:
        return await coro
    except T3CodeError as err:
        raise HomeAssistantError(
            translation_domain=DOMAIN,
            translation_key="command_failed",
            translation_placeholders={"error": str(err)},
        ) from err


def _find_project(coordinator: T3CodeCoordinator, value: str) -> dict[str, Any] | None:
    projects = coordinator.data.projects
    if value in projects:
        return projects[value]
    lowered = value.strip().lower()
    for project in projects.values():
        if (project.get("title") or "").lower() == lowered:
            return project
    for project in projects.values():
        root = (project.get("workspaceRoot") or "").replace("\\", "/").rstrip("/").lower()
        if root == lowered.replace("\\", "/").rstrip("/") or root.endswith("/" + lowered):
            return project
    return None


def _resolve_project(coordinator: T3CodeCoordinator, value: str) -> dict[str, Any]:
    if (project := _find_project(coordinator, value)) is not None:
        return project
    raise ServiceValidationError(
        translation_domain=DOMAIN,
        translation_key="unknown_project",
        translation_placeholders={"project": value},
    )


def _latest_thread(
    coordinator: T3CodeCoordinator, project_id: str | None
) -> dict[str, Any] | None:
    threads = [
        t
        for t in coordinator.data.threads.values()
        if (project_id is None or t.get("projectId") == project_id) and not is_subagent(t)
    ]
    if not threads:
        return None
    return max(threads, key=lambda t: t.get("updatedAt") or "")


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Register services."""

    async def thread_command(call: ServiceCall, command: dict[str, Any]) -> None:
        coordinator = _coordinator(hass, call)
        thread_id = call.data[ATTR_THREAD_ID]
        _thread(coordinator, thread_id)
        await _run(coordinator.client.async_dispatch({"threadId": thread_id, **command}))

    async def send_message(call: ServiceCall) -> ServiceResponse:
        await async_require_admin(hass, call.context)
        coordinator = _coordinator(hass, call)
        thread_id = call.data[ATTR_THREAD_ID]
        thread = _thread(coordinator, thread_id)
        mode = call.data[ATTR_MODE]
        active_run = thread.get("activeRunId")
        if mode == "queue" or not active_run:
            dispatch_mode: dict[str, Any] = {"type": "queue_after_active"}
        elif mode == "steer":
            dispatch_mode = {"type": "steer_active", "targetRunId": active_run}
        else:
            dispatch_mode = {"type": "restart_active", "targetRunId": active_run}
        message_id = new_id()
        result = await _run(
            coordinator.client.async_dispatch(
                {
                    "type": "message.dispatch",
                    "threadId": thread_id,
                    "messageId": message_id,
                    "text": call.data[ATTR_MESSAGE],
                    "attachments": [],
                    "dispatchMode": dispatch_mode,
                    "createdBy": "user",
                    "creationSource": "web",
                }
            )
        )
        return {
            "thread_id": thread_id,
            "message_id": message_id,
            "sequence": (result or {}).get("sequence"),
            "url": coordinator.thread_url(thread_id),
        }

    async def start_thread(call: ServiceCall) -> ServiceResponse:
        await async_require_admin(hass, call.context)
        if call.data.get(ATTR_PROVIDER) and not call.data.get(ATTR_MODEL):
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="model_for_provider"
            )
        if call.data.get(ATTR_BRANCH) and not call.data.get(ATTR_WORKTREE_BASE):
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="branch_needs_worktree"
            )
        coordinator = _coordinator(hass, call)
        project = _resolve_project(coordinator, call.data[ATTR_PROJECT])
        reference = _latest_thread(coordinator, project["id"]) or _latest_thread(
            coordinator, None
        )
        model_selection: dict[str, Any] | None = None
        if call.data.get(ATTR_MODEL):
            provider = call.data.get(ATTR_PROVIDER) or (
                (project.get("defaultModelSelection") or {}).get("instanceId")
                or (reference or {}).get("providerInstanceId")
            )
            if not provider:
                raise ServiceValidationError(
                    translation_domain=DOMAIN, translation_key="provider_required"
                )
            model_selection = {"instanceId": provider, "model": call.data[ATTR_MODEL]}
        else:
            model_selection = project.get("defaultModelSelection") or (
                (reference or {}).get("modelSelection")
            )
        if not model_selection:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="model_required"
            )
        # Same permissions as the user's latest session; never more than asked
        # for when there is nothing to copy.
        runtime_mode = (
            call.data.get(ATTR_RUNTIME_MODE)
            or (reference or {}).get("runtimeMode")
            or DEFAULT_RUNTIME_MODE
        )
        workspace: dict[str, Any] = {"type": "root"}
        if base := call.data.get(ATTR_WORKTREE_BASE):
            workspace = {"type": "worktree", "baseRef": base}
            if branch := call.data.get(ATTR_BRANCH):
                workspace["branch"] = branch
        message = call.data[ATTR_MESSAGE]
        title = call.data.get(ATTR_TITLE) or (message.strip().splitlines() or ["Home Assistant"])[0][:80]
        result = await _run(
            coordinator.client.async_call(
                "orchestration.launchThread",
                {
                    "commandId": new_id(),
                    "creationSource": "web",
                    "projectId": project["id"],
                    "title": title,
                    "generateTitle": ATTR_TITLE not in call.data,
                    "modelSelection": model_selection,
                    "runtimeMode": runtime_mode,
                    "interactionMode": call.data[ATTR_INTERACTION_MODE],
                    "workspaceStrategy": workspace,
                    "initialMessage": {"text": message, "attachments": []},
                },
                timeout=120,
            )
        )
        thread_id = (result or {}).get("threadId")
        return {
            "thread_id": thread_id,
            "project_id": project["id"],
            "url": coordinator.thread_url(thread_id) if thread_id else None,
        }

    async def stop_thread(call: ServiceCall) -> None:
        coordinator = _coordinator(hass, call)
        thread_id = call.data[ATTR_THREAD_ID]
        thread = _thread(coordinator, thread_id)
        if call.data[ATTR_FORCE]:
            payload: dict[str, Any] = {"threadId": thread_id}
            if run_id := thread.get("activeRunId") or thread.get("latestRunId"):
                payload["runId"] = run_id
            await _run(coordinator.client.async_call("orchestration.forceStopThread", payload))
            return
        await _run(
            coordinator.client.async_dispatch(
                {"type": "thread.stop", "threadId": thread_id, "reason": "Home Assistant"}
            )
        )

    async def respond_request(call: ServiceCall) -> None:
        await async_require_admin(hass, call.context)
        coordinator = _coordinator(hass, call)
        thread_id = call.data[ATTR_THREAD_ID]
        thread = _thread(coordinator, thread_id)
        request_id = call.data.get(ATTR_REQUEST_ID) or (
            thread.get("pendingRuntimeRequest") or {}
        ).get("id")
        if not request_id:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="no_pending_request",
                translation_placeholders={"thread_id": thread_id},
            )
        if not call.data.get(ATTR_DECISION) and not call.data.get(ATTR_ANSWERS):
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="no_response"
            )
        command: dict[str, Any] = {
            "type": "runtime-request.respond",
            "threadId": thread_id,
            "requestId": request_id,
        }
        if decision := call.data.get(ATTR_DECISION):
            command["decision"] = decision
        if feedback := call.data.get(ATTR_FEEDBACK):
            command["feedback"] = feedback
        if answers := call.data.get(ATTR_ANSWERS):
            command["answers"] = answers
        await _run(coordinator.client.async_dispatch(command))

    async def settle(call: ServiceCall) -> None:
        await thread_command(call, {"type": "thread.settle"})

    async def unsettle(call: ServiceCall) -> None:
        await thread_command(call, {"type": "thread.unsettle", "reason": "user"})

    async def archive(call: ServiceCall) -> None:
        await thread_command(call, {"type": "thread.archive"})

    async def unarchive(call: ServiceCall) -> None:
        await thread_command(call, {"type": "thread.unarchive"})

    async def pin(call: ServiceCall) -> None:
        await thread_command(call, {"type": "thread.pin"})

    async def unpin(call: ServiceCall) -> None:
        await thread_command(call, {"type": "thread.unpin"})

    async def snooze(call: ServiceCall) -> None:
        until: datetime | None = call.data.get(ATTR_UNTIL)
        duration: timedelta | None = call.data.get(ATTR_DURATION)
        if until is None:
            until = dt_util.utcnow() + (duration or timedelta(hours=1))
        elif until.tzinfo is None:
            until = dt_util.as_utc(until.replace(tzinfo=dt_util.get_default_time_zone()))
        await thread_command(
            call,
            {
                "type": "thread.snooze",
                "snoozedUntil": dt_util.as_utc(until).isoformat().replace("+00:00", "Z"),
            },
        )

    async def unsnooze(call: ServiceCall) -> None:
        await thread_command(call, {"type": "thread.unsnooze", "reason": "user"})

    async def mark_unread(call: ServiceCall) -> None:
        await thread_command(call, {"type": "thread.mark-unread"})

    def _task(call: ServiceCall) -> T3CodeCoordinator:
        coordinator = _coordinator(hass, call)
        task_id = call.data[ATTR_TASK_ID]
        if task_id not in coordinator.data.scheduled_tasks:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="unknown_task",
                translation_placeholders={"task_id": task_id},
            )
        return coordinator

    async def run_task(call: ServiceCall) -> None:
        await async_require_admin(hass, call.context)
        coordinator = _task(call)
        await _run(
            coordinator.client.async_call(
                "scheduledTasks.runNow", {"id": call.data[ATTR_TASK_ID]}
            )
        )

    async def enable_task(call: ServiceCall) -> None:
        await async_require_admin(hass, call.context)
        coordinator = _task(call)
        await _run(
            coordinator.client.async_call(
                "scheduledTasks.setEnabled",
                {"id": call.data[ATTR_TASK_ID], "enabled": call.data[ATTR_ENABLED]},
            )
        )

    async def get_threads(call: ServiceCall) -> ServiceResponse:
        coordinator = _coordinator(hass, call)
        project_filter = call.data.get(ATTR_PROJECT)
        project_id = (
            _resolve_project(coordinator, project_filter)["id"] if project_filter else None
        )
        status_filter = call.data.get("status")
        sources = [(t, False) for t in coordinator.data.threads.values()]
        if call.data.get(ATTR_INCLUDE_ARCHIVED):
            sources += [(t, True) for t in coordinator.data.archived.values()]
        threads = []
        for thread, archived in sources:
            if project_id and thread.get("projectId") != project_id:
                continue
            if status_filter and thread.get("status") not in status_filter:
                continue
            request = thread.get("pendingRuntimeRequest")
            latest = thread.get("latestVisibleMessage") or {}
            threads.append(
                {
                    "thread_id": thread["id"],
                    "title": thread.get("title"),
                    "status": thread.get("status"),
                    "project": coordinator.project_name(thread.get("projectId")),
                    "project_id": thread.get("projectId"),
                    "provider": thread.get("providerInstanceId"),
                    "model": (thread.get("modelSelection") or {}).get("model"),
                    "branch": thread.get("branch"),
                    "pinned": bool(thread.get("pinnedAt")),
                    "settled": is_settled(thread),
                    "archived": archived,
                    "pending_request": request,
                    "last_message": (latest.get("text") or "")[:300] or None,
                    "updated_at": thread.get("updatedAt"),
                    "url": coordinator.thread_url(thread["id"]),
                }
            )
        threads.sort(key=lambda t: t.get("updated_at") or "", reverse=True)
        return {"threads": threads}

    reg = hass.services.async_register
    reg(
        DOMAIN,
        SERVICE_SEND_MESSAGE,
        send_message,
        schema=vol.Schema(
            {
                **BASE,
                vol.Required(ATTR_THREAD_ID): cv.string,
                vol.Required(ATTR_MESSAGE): cv.string,
                vol.Optional(ATTR_MODE, default="queue"): vol.In(SEND_MODES),
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
    reg(
        DOMAIN,
        SERVICE_START_THREAD,
        start_thread,
        schema=vol.Schema(
            {
                **BASE,
                vol.Required(ATTR_PROJECT): cv.string,
                vol.Required(ATTR_MESSAGE): cv.string,
                vol.Optional(ATTR_TITLE): cv.string,
                vol.Optional(ATTR_PROVIDER): cv.string,
                vol.Optional(ATTR_MODEL): cv.string,
                vol.Optional(ATTR_RUNTIME_MODE): vol.In(RUNTIME_MODES),
                vol.Optional(ATTR_INTERACTION_MODE, default="default"): vol.In(
                    ["default", "plan"]
                ),
                vol.Optional(ATTR_WORKTREE_BASE): cv.string,
                vol.Optional(ATTR_BRANCH): cv.string,
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
    reg(
        DOMAIN,
        SERVICE_STOP_THREAD,
        stop_thread,
        schema=vol.Schema(
            {
                **BASE,
                vol.Required(ATTR_THREAD_ID): cv.string,
                vol.Optional(ATTR_FORCE, default=False): cv.boolean,
            }
        ),
    )
    reg(
        DOMAIN,
        SERVICE_RESPOND_REQUEST,
        respond_request,
        schema=vol.Schema(
            {
                **BASE,
                vol.Required(ATTR_THREAD_ID): cv.string,
                vol.Optional(ATTR_REQUEST_ID): cv.string,
                vol.Optional(ATTR_DECISION): vol.In(APPROVAL_DECISIONS),
                vol.Optional(ATTR_FEEDBACK): cv.string,
                vol.Optional(ATTR_ANSWERS): dict,
            }
        ),
    )
    for name, handler in (
        (SERVICE_SETTLE, settle),
        (SERVICE_UNSETTLE, unsettle),
        (SERVICE_ARCHIVE, archive),
        (SERVICE_UNARCHIVE, unarchive),
        (SERVICE_PIN, pin),
        (SERVICE_UNPIN, unpin),
        (SERVICE_UNSNOOZE, unsnooze),
        (SERVICE_MARK_UNREAD, mark_unread),
    ):
        reg(DOMAIN, name, handler, schema=THREAD_SCHEMA)
    reg(
        DOMAIN,
        SERVICE_SNOOZE,
        snooze,
        schema=vol.Schema(
            {
                **BASE,
                vol.Required(ATTR_THREAD_ID): cv.string,
                vol.Exclusive(ATTR_UNTIL, "when"): cv.datetime,
                vol.Exclusive(ATTR_DURATION, "when"): cv.time_period,
            }
        ),
    )
    reg(
        DOMAIN,
        SERVICE_RUN_TASK,
        run_task,
        schema=vol.Schema({**BASE, vol.Required(ATTR_TASK_ID): cv.string}),
    )
    reg(
        DOMAIN,
        SERVICE_ENABLE_TASK,
        enable_task,
        schema=vol.Schema(
            {
                **BASE,
                vol.Required(ATTR_TASK_ID): cv.string,
                vol.Required(ATTR_ENABLED): cv.boolean,
            }
        ),
    )
    reg(
        DOMAIN,
        SERVICE_GET_THREADS,
        get_threads,
        schema=vol.Schema(
            {
                **BASE,
                vol.Optional(ATTR_PROJECT): cv.string,
                vol.Optional("status"): vol.All(cv.ensure_list, [cv.string]),
                vol.Optional(ATTR_INCLUDE_ARCHIVED, default=False): cv.boolean,
            }
        ),
        supports_response=SupportsResponse.ONLY,
    )

"""Constants for the T3 Code integration."""

from __future__ import annotations

from datetime import timedelta
from typing import Final

DOMAIN: Final = "t3code"
MANUFACTURER: Final = "T3 Tools"

CONF_URL: Final = "url"
CONF_TOKEN: Final = "token"
CONF_VERIFY_SSL: Final = "verify_ssl"
# Frozen daily cost statistic id (stored in the entry data).
CONF_STATISTIC_ID: Final = "statistic_id"
CONF_PANEL_URL: Final = "panel_url"

# Options
CONF_SCAN_INTERVAL: Final = "scan_interval"
CONF_THREAD_ENTITIES: Final = "thread_entities"
CONF_PROJECT_DEVICES: Final = "project_devices"
CONF_USAGE: Final = "usage"
CONF_INCLUDE_SUBAGENTS: Final = "include_subagents"
CONF_SIDEBAR_PANEL: Final = "sidebar_panel"

THREAD_ENTITIES_NONE: Final = "none"
THREAD_ENTITIES_PINNED: Final = "pinned"
THREAD_ENTITIES_INBOX: Final = "inbox"
THREAD_ENTITIES_ALL: Final = "all"
THREAD_ENTITY_MODES: Final = [
    THREAD_ENTITIES_NONE,
    THREAD_ENTITIES_PINNED,
    THREAD_ENTITIES_INBOX,
    THREAD_ENTITIES_ALL,
]

DEFAULT_SCAN_INTERVAL: Final = 60  # seconds, for polled data (host, usage, providers)
DEFAULT_THREAD_ENTITIES: Final = THREAD_ENTITIES_PINNED
DEFAULT_PROJECT_DEVICES: Final = True
DEFAULT_USAGE: Final = True
DEFAULT_INCLUDE_SUBAGENTS: Final = False
DEFAULT_SIDEBAR_PANEL: Final = True

CONFIG_REFRESH_INTERVAL: Final = timedelta(minutes=10)
USAGE_REFRESH_INTERVAL: Final = timedelta(minutes=5)
COST_HISTORY_DAYS = 60

# Scopes the integration needs.
SCOPE_READ: Final = "orchestration:read"
SCOPE_OPERATE: Final = "orchestration:operate"
SCOPE_DIAGNOSTICS: Final = "diagnostics:read"

ORCHESTRATION_PROTOCOL: Final = "2"

# Thread run statuses reported by the T3 Code shell (OrchestrationV2ShellThreadStatus).
STATUS_IDLE: Final = "idle"
STATUS_PREPARING: Final = "preparing"
STATUS_QUEUED: Final = "queued"
STATUS_STARTING: Final = "starting"
STATUS_RUNNING: Final = "running"
STATUS_WAITING: Final = "waiting"
STATUS_COMPLETED: Final = "completed"
STATUS_INTERRUPTED: Final = "interrupted"
STATUS_FAILED: Final = "failed"
STATUS_CANCELLED: Final = "cancelled"
STATUS_ROLLED_BACK: Final = "rolled_back"

THREAD_STATUSES: Final = [
    STATUS_IDLE,
    STATUS_PREPARING,
    STATUS_QUEUED,
    STATUS_STARTING,
    STATUS_RUNNING,
    STATUS_WAITING,
    STATUS_COMPLETED,
    STATUS_INTERRUPTED,
    STATUS_FAILED,
    STATUS_CANCELLED,
    STATUS_ROLLED_BACK,
]
ACTIVE_STATUSES: Final = frozenset(
    {STATUS_PREPARING, STATUS_QUEUED, STATUS_STARTING, STATUS_RUNNING, STATUS_WAITING}
)
STOPPED_STATUSES: Final = frozenset(
    {
        STATUS_IDLE,
        STATUS_COMPLETED,
        STATUS_INTERRUPTED,
        STATUS_FAILED,
        STATUS_CANCELLED,
        STATUS_ROLLED_BACK,
    }
)

REQUEST_KINDS: Final = [
    "command",
    "file-read",
    "file-change",
    "mcp-elicitation",
    "permission",
    "dynamic_tool_call",
    "user_input",
    "auth_refresh",
]
APPROVAL_KINDS: Final = frozenset(
    {"command", "file-read", "file-change", "permission", "mcp-elicitation"}
)
APPROVAL_DECISIONS: Final = ["accept", "acceptForSession", "acceptAlways", "decline", "cancel"]

PROVIDER_STATUSES: Final = ["ready", "warning", "error", "disabled"]
SCHEDULED_TASK_RUN_STATUSES: Final = ["never", "running", "succeeded", "failed"]

# Bus events fired by the integration.
EVENT_THREAD_STATUS_CHANGED: Final = f"{DOMAIN}_thread_status_changed"
EVENT_THREAD_STARTED: Final = f"{DOMAIN}_thread_started"
EVENT_THREAD_FINISHED: Final = f"{DOMAIN}_thread_finished"
EVENT_REQUEST_PENDING: Final = f"{DOMAIN}_request_pending"
EVENT_REQUEST_RESOLVED: Final = f"{DOMAIN}_request_resolved"

# Event entity types.
EVENT_TYPE_STARTED: Final = "thread_started"
EVENT_TYPE_COMPLETED: Final = "thread_completed"
EVENT_TYPE_FAILED: Final = "thread_failed"
EVENT_TYPE_INTERRUPTED: Final = "thread_interrupted"
EVENT_TYPE_REQUEST: Final = "request_pending"
EVENT_TYPES: Final = [
    EVENT_TYPE_STARTED,
    EVENT_TYPE_COMPLETED,
    EVENT_TYPE_FAILED,
    EVENT_TYPE_INTERRUPTED,
    EVENT_TYPE_REQUEST,
]

# Signals
SIGNAL_THREAD_EVENT: Final = f"{DOMAIN}_thread_event_{{entry_id}}"

/**
 * T3 Code custom Lovelace cards for Home Assistant.
 * Served and auto-registered directly by the t3code integration.
 */

const CARD_PREFIX = "t3code";

/** Colours for models and providers in charts and breakdowns. */
const SERIES_COLORS = ["#5b8def", "#a77bf3", "#2bb3a3", "#e8a33d", "#e86f9a", "#7fa86a"];
const OTHERS_COLOR = "#8a96a3";

/** Model and provider families share a colour, so a model matches its provider everywhere. */
const SERIES_FAMILIES = [
  /claude|anthropic|opus|sonnet|haiku/,
  /codex|openai|gpt|^o\d/,
  /opencode|deepseek|qwen|kimi|glm/,
  /cursor|composer/,
  /gemini|google/,
  /grok|xai|kiro|copilot/,
];

/**
 * A colour that stays the same for the same model or provider in every card
 * (picking by position made one model change colour between two lists).
 */
function seriesColor(name) {
  const key = String(name || "").toLowerCase();
  const family = SERIES_FAMILIES.findIndex((re) => re.test(key));
  if (family >= 0) return SERIES_COLORS[family];
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SERIES_COLORS[h % SERIES_COLORS.length];
}

const APPROVAL_KINDS = new Set([
  "command",
  "file-read",
  "file-change",
  "permission",
  "mcp-elicitation",
]);

/** Request kinds that ask the user a question instead of an approval. */
const QUESTION_KINDS = new Set(["user_input"]);

const ACTIVE_STATUSES = new Set([
  "running",
  "starting",
  "preparing",
  "queued",
  "waiting",
]);

const FALLBACK_SLUGS = {
  running_sessions: ["sesiones_en_ejecucion", "running_sessions"],
  waiting_sessions: ["sesiones_esperando_respuesta", "sessions_waiting_for_input"],
  inbox_sessions: ["sesiones_en_bandeja", "inbox_sessions"],
  failed_sessions: ["sesiones_fallidas", "failed_sessions"],
  pending_requests: ["solicitudes_pendientes", "pending_requests"],
  projects: ["proyectos", "projects"],
  open_pull_requests: ["prs_abiertas", "open_pull_requests"],
  last_activity: ["ultima_actividad", "last_activity"],
  latest_thread: ["ultima_sesion", "latest_session"],
  cost_today: ["coste_hoy", "cost_today"],
  tokens_today: ["tokens_hoy", "tokens_today"],
  cost_month: ["coste_este_mes", "cost_this_month"],
  tokens_month: ["tokens_este_mes", "tokens_this_month"],
  token_expires: ["caducidad_del_token", "token_expires"],
  providers_ready: ["proveedores_listos", "providers_ready"],
};

const HUB_HINT_KEYS = [
  "running_sessions",
  "activity",
  "projects",
  "inbox_sessions",
  "cost_month",
];

const I18N = {
  es: {
    waitingOne: "1 sesión te espera",
    waitingMany: (n) => `${n} sesiones te esperan`,
    workingOne: "1 sesión trabajando",
    workingMany: (n) => `${n} sesiones trabajando`,
    allCalm: "Todo en calma",
    badgeWaiting: "Esperando",
    badgeActive: "Activo",
    badgeCalm: "En calma",
    inboxCount: (n) => `${n} en bandeja`,
    todayShort: "hoy",
    lastActivityPrefix: "Última actividad",
    workingCount: (n) => `${n} trabajando`,
    lastSessionLabel: "Última sesión",
    open: "Abrir",
    stop: "Detener",
    confirmStop: "¿Parar?",
    approve: "Aprobar",
    decline: "Rechazar",
    settle: "Marcar como hecha",
    prSingular: "PR",
    prPlural: "PRs",
    requestsTitle: "Te necesita",
    failedNote: (ago) => (ago ? `Ha fallado ${ago}` : "Ha fallado"),
    askPrefix: (label) => label,
    nothingPending: "Sin solicitudes ni fallos pendientes",
    now: "ahora",
    agoMin: (m) => `hace ${m} min`,
    agoHour: (h) => `hace ${h} h`,
    agoDay: (d) => `hace ${d} d`,
    statuses: {
      running: "Trabajando",
      starting: "Arrancando",
      preparing: "Preparando",
      queued: "En cola",
      waiting: "Esperando",
      completed: "Terminada",
      failed: "Fallida",
      rolled_back: "Revertida",
      interrupted: "Interrumpida",
      cancelled: "Cancelada",
      idle: "Inactiva",
    },
    kinds: {
      command: "Quiere ejecutar un comando",
      "file-read": "Quiere leer un archivo",
      "file-change": "Quiere editar archivos",
      permission: "Pide un permiso",
      user_input: "Tiene una pregunta",
      "mcp-elicitation": "Necesita datos para una herramienta",
      dynamic_tool_call: "Quiere usar una herramienta",
      auth_refresh: "Necesita volver a iniciar sesión",
    },
    providerStatuses: {
      ready: "Listo",
      warning: "Aviso",
      error: "Error",
      disabled: "Desactivado",
      unknown: "Desconocido",
      unavailable: "No disponible",
    },
    sessions: "sesiones",
    sessionOne: "1 sesión",
    modelsHeading: "Por modelo",
    providersHeading: "Proveedores",
    cacheHeading: "Caché",
    cacheHitLabel: "de aciertos",
    breakdownOfflineTitle: "Reparto no disponible sin conexión",
    breakdownOfflineSub: "El reparto por modelo no se guarda; vuelve al reconectar",
    cacheSaved: (val) => `≈ ${val} ahorrados`,
    others: "Otros",
    tokensLabel: "tokens",
    noUsageData: "Sin datos de uso registrados",
    filterAll: "Todas",
    filterActive: "Trabajando",
    filterWaiting: "Esperando",
    filterFailed: "Fallidas",
    filterCompleted: "Terminadas",
    inboxEmptyTitle: "Bandeja al día",
    runningEmptyTitle: "Nada en marcha",
    failedEmptyTitle: "Sin fallos",
    offlineTitle: "T3 Code sin conexión",
    offlineSub: "Los datos volverán en cuanto se reconecte",
    noFilteredSessions: "No hay sesiones en esta categoría",
    colSession: "Sesión",
    colProject: "Proyecto",
    colStatus: "Estado",
    colUpdated: "Actualizada",
    colState: "Estado",
    colRunning: "Trabajando",
    colInbox: "Bandeja",
    colSessions: "Sesiones",
    colLastActivity: "Última actividad",
    draft: "Borrador",
    noOpenPrs: "Sin PRs abiertas",
    projAll: "Todos",
    projActive: "Activos",
    projInbox: "En bandeja",
    projSearchPlaceholder: "Buscar proyecto…",
    projStateWaiting: "Esperando",
    projStateWorking: "Trabajando",
    projStateFailed: "Fallo",
    projStateIdle: "Inactivo",
    projEmpty: "No hay proyectos que coincidan",
    projMoreIdle: (n) =>
      n === 1
        ? "1 proyecto adicional sin sesiones abiertas"
        : `${n} proyectos adicionales sin sesiones abiertas`,
    noProviders: "Sin proveedores configurados",
    runningCount: (n) => `${n} en marcha`,
    actionError: "No se pudo completar la acción",
    unavailable: "Entidad no disponible",
  },
  en: {
    waitingOne: "1 session waiting for you",
    waitingMany: (n) => `${n} sessions waiting for you`,
    workingOne: "1 session working",
    workingMany: (n) => `${n} sessions working`,
    allCalm: "All calm",
    badgeWaiting: "Waiting",
    badgeActive: "Active",
    badgeCalm: "Calm",
    inboxCount: (n) => `${n} in inbox`,
    todayShort: "today",
    lastActivityPrefix: "Last activity",
    workingCount: (n) => `${n} working`,
    lastSessionLabel: "Latest session",
    open: "Open",
    stop: "Stop",
    confirmStop: "Stop?",
    approve: "Approve",
    decline: "Decline",
    settle: "Mark as done",
    prSingular: "PR",
    prPlural: "PRs",
    requestsTitle: "Needs you",
    failedNote: (ago) => (ago ? `Failed ${ago}` : "Failed"),
    askPrefix: (label) => label,
    nothingPending: "No pending requests or failures",
    now: "just now",
    agoMin: (m) => `${m} min ago`,
    agoHour: (h) => `${h} h ago`,
    agoDay: (d) => `${d} d ago`,
    statuses: {
      running: "Working",
      starting: "Starting",
      preparing: "Preparing",
      queued: "Queued",
      waiting: "Waiting",
      completed: "Completed",
      failed: "Failed",
      rolled_back: "Rolled back",
      interrupted: "Interrupted",
      cancelled: "Cancelled",
      idle: "Idle",
    },
    kinds: {
      command: "Wants to run a command",
      "file-read": "Wants to read a file",
      "file-change": "Wants to edit files",
      permission: "Asks for permission",
      user_input: "Has a question",
      "mcp-elicitation": "Needs input for a tool",
      dynamic_tool_call: "Wants to use a tool",
      auth_refresh: "Needs you to sign in again",
    },
    providerStatuses: {
      ready: "Ready",
      warning: "Warning",
      error: "Error",
      disabled: "Disabled",
      unknown: "Unknown",
      unavailable: "Unavailable",
    },
    sessions: "sessions",
    sessionOne: "1 session",
    modelsHeading: "By model",
    providersHeading: "Providers",
    cacheHeading: "Cache",
    cacheHitLabel: "hit rate",
    breakdownOfflineTitle: "Breakdown unavailable offline",
    breakdownOfflineSub: "The per-model breakdown isn't saved; it comes back on reconnect",
    cacheSaved: (val) => `≈ ${val} saved`,
    others: "Others",
    tokensLabel: "tokens",
    noUsageData: "No usage data recorded",
    filterAll: "All",
    filterActive: "Working",
    filterWaiting: "Waiting",
    filterFailed: "Failed",
    filterCompleted: "Completed",
    inboxEmptyTitle: "Inbox clear",
    runningEmptyTitle: "Nothing running",
    failedEmptyTitle: "No failures",
    offlineTitle: "T3 Code is offline",
    offlineSub: "Data will come back as soon as it reconnects",
    noFilteredSessions: "No sessions in this filter",
    colSession: "Session",
    colProject: "Project",
    colStatus: "Status",
    colUpdated: "Updated",
    colState: "State",
    colRunning: "Working",
    colInbox: "Inbox",
    colSessions: "Sessions",
    colLastActivity: "Last activity",
    draft: "Draft",
    noOpenPrs: "No open pull requests",
    projAll: "All",
    projActive: "Active",
    projInbox: "In inbox",
    projSearchPlaceholder: "Search projects…",
    projStateWaiting: "Waiting",
    projStateWorking: "Working",
    projStateFailed: "Failed",
    projStateIdle: "Idle",
    projEmpty: "No matching projects",
    projMoreIdle: (n) =>
      n === 1
        ? "1 more project with no open sessions"
        : `${n} more projects with no open sessions`,
    noProviders: "No providers configured",
    runningCount: (n) => `${n} running`,
    actionError: "Action failed",
    unavailable: "Entity unavailable",
  },
};

function esc(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return "";
}

function getLang(hass) {
  const raw = (hass?.locale?.language || hass?.language || "en").toLowerCase();
  return raw.startsWith("es") ? "es" : "en";
}

function fmtUsd(value, lang) {
  const num = Number(value ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  try {
    if (lang === "es") {
      return `${new Intl.NumberFormat("es-ES", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(safe)} $`;
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return lang === "es" ? `${safe.toFixed(2).replace(".", ",")} $` : `$${safe.toFixed(2)}`;
  }
}

function fmtPct(ratio, lang, decimals = 1) {
  const val = Number(ratio ?? 0) * 100;
  const safe = Number.isFinite(val) ? val : 0;
  const fixed = safe.toFixed(decimals);
  return lang === "es" ? `${fixed.replace(".", ",")} %` : `${fixed}%`;
}

function fmtCompact(value, lang) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0";
  try {
    return new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(num);
  } catch {
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
    return String(Math.round(num));
  }
}

function fmtAgo(iso, lang) {
  if (!iso) return "";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const t = I18N[lang];
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return t.now;
  if (sec < 3600) return t.agoMin(Math.floor(sec / 60));
  if (sec < 86400) return t.agoHour(Math.floor(sec / 3600));
  return t.agoDay(Math.floor(sec / 86400));
}

function fmtDuration(iso) {
  if (!iso) return "";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  return `${mins} min`;
}

function normalizePrefix(prefix) {
  if (!prefix) return "";
  return String(prefix)
    .trim()
    .replace(/^sensor\./, "")
    .replace(/_+$/, "");
}

function resolveHub(hass, config = {}) {
  const entities = hass?.entities || {};
  const states = hass?.states || {};
  const prefix = normalizePrefix(config.prefix);

  let deviceId = config.device_id || null;
  // The sidebar dashboard of one server names its config entry. If that server
  // is gone, show nothing rather than another server's data.
  if (!deviceId && config.entry_id) {
    for (const [id, device] of Object.entries(hass?.devices || {})) {
      if (device?.config_entries?.includes(config.entry_id) && !device.via_device_id) {
        deviceId = id;
        break;
      }
    }
    if (!deviceId) return { deviceId: null, prefix, byKey: {}, providers: [] };
  }
  // A project or session device was picked: walk up to its T3 Code server.
  for (let i = 0; deviceId && i < 3; i++) {
    const parent = hass?.devices?.[deviceId]?.via_device_id;
    if (!parent) break;
    deviceId = parent;
  }

  if (!deviceId && prefix) {
    const sensorPrefix = `sensor.${prefix}_`;
    for (const hintKey of HUB_HINT_KEYS) {
      for (const entry of Object.values(entities)) {
        if (
          entry &&
          entry.platform === CARD_PREFIX &&
          entry.translation_key === hintKey &&
          entry.entity_id?.startsWith(sensorPrefix)
        ) {
          deviceId = entry.device_id || null;
          break;
        }
      }
      if (deviceId) break;
    }
    if (!deviceId) {
      for (const entry of Object.values(entities)) {
        if (
          entry &&
          entry.platform === CARD_PREFIX &&
          entry.entity_id?.startsWith(sensorPrefix) &&
          entry.device_id
        ) {
          deviceId = entry.device_id;
          break;
        }
      }
    }
  }

  if (!deviceId) {
    for (const entry of Object.values(entities)) {
      if (
        entry &&
        entry.platform === CARD_PREFIX &&
        entry.translation_key === "running_sessions" &&
        entry.device_id
      ) {
        deviceId = entry.device_id;
        break;
      }
    }
  }

  const byKey = {};
  const providers = [];

  if (deviceId) {
    for (const entry of Object.values(entities)) {
      if (!entry || entry.platform !== CARD_PREFIX || entry.device_id !== deviceId) {
        continue;
      }
      if (entry.translation_key === "provider_status") {
        providers.push(entry.entity_id);
      } else if (entry.translation_key && !byKey[entry.translation_key]) {
        byKey[entry.translation_key] = entry.entity_id;
      }
    }
  }

  if (prefix) {
    for (const [key, slugs] of Object.entries(FALLBACK_SLUGS)) {
      if (byKey[key]) continue;
      for (const slug of slugs) {
        const candidate = `sensor.${prefix}_${slug}`;
        if (candidate in states) {
          byKey[key] = candidate;
          break;
        }
      }
      if (!byKey[key]) {
        byKey[key] = `sensor.${prefix}_${slugs[0]}`;
      }
    }

    if (providers.length === 0) {
      const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`^sensor\\.${escapedPrefix}_(proveedor|provider)_`);
      for (const entityId of Object.keys(states)) {
        if (re.test(entityId)) {
          providers.push(entityId);
        }
      }
    }
  }

  return { deviceId, prefix, byKey, providers };
}

function getStateObj(hass, hub, key) {
  const entityId = hub.byKey[key];
  if (!entityId) return null;
  return hass?.states?.[entityId] || null;
}

function canOperate(hass, hub, config) {
  if (config?.actions === false) return false;
  const tok = getStateObj(hass, hub, "token_expires");
  const scopes = [
    ...(tok?.attributes?.scopes || []),
    ...(tok?.attributes?.permissions || []),
  ];
  if (scopes.length > 0) {
    return scopes.includes("orchestration:operate");
  }
  // The token sensor is diagnostic and often disabled: ask the connection sensor.
  const conn = getStateObj(hass, hub, "connected")?.attributes?.can_operate;
  if (conn === true || conn === false) return conn;
  return true;
}

/** A CSS color from the card config, or "" when it could escape its declaration. */
function safeCssColor(value) {
  const text = String(value ?? "").trim();
  return /^[\w#\s(),.%+-]+$/.test(text) && text.length <= 64 ? text : "";
}

/** A number from the card config clamped to [min, max], or the fallback. */
function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && value !== "" && value !== null ? Math.min(max, Math.max(min, n)) : fallback;
}

function toneForStatus(status) {
  switch (status) {
    case "running":
    case "starting":
    case "preparing":
      return "green";
    case "waiting":
      return "amber";
    case "queued":
      return "blue";
    case "failed":
    case "rolled_back":
      return "red";
    case "completed":
      return "teal";
    case "interrupted":
      return "purple";
    default:
      return "neutral";
  }
}

/** Tone for a pending request: questions get their own colour, approvals stay amber. */
function toneForRequest(kind) {
  return QUESTION_KINDS.has(kind) ? "pink" : "amber";
}

/** Icon for a pending request. */
function iconForRequest(kind) {
  return QUESTION_KINDS.has(kind) ? "mdi:chat-question-outline" : "mdi:hand-back-right-outline";
}

/** Tone for a session row: a session waiting on a question uses the question tone. */
function toneForThread(th) {
  return QUESTION_KINDS.has(th.request) ? "pink" : toneForStatus(th.status);
}

const APPEARANCES = new Set(["card", "flat", "transparent"]);

const BASE_STYLES = `
  :host {
    display: block;
    --t3-green: var(--success-color, #22c55e);
    --t3-amber: var(--warning-color, #f59e0b);
    --t3-red: var(--error-color, #ef4444);
    --t3-blue: var(--info-color, #3b82f6);
    --t3-teal: var(--teal-color, #14b8a6);
    --t3-purple: var(--purple-color, #a855f7);
    --t3-pink: var(--pink-color, #ec4899);
    --t3-neutral: var(--secondary-text-color, #94a3b8);
    --t3-surface: color-mix(in srgb, var(--primary-text-color, currentColor) 4%, transparent);
    --t3-surface-hover: color-mix(in srgb, var(--primary-text-color, currentColor) 7%, transparent);
    --t3-border: color-mix(in srgb, var(--primary-text-color, currentColor) 14%, transparent);
    --t3-divider: color-mix(in srgb, var(--primary-text-color, currentColor) 9%, transparent);
    --t3-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    --t3-radius: var(--ha-card-border-radius, 12px);
  }

  * {
    box-sizing: border-box;
  }

  ha-card {
    overflow: hidden;
  }

  /* appearance: flat drops the frame, transparent also the background (for
     Bubble Card pop-ups, stacks and other cards that draw their own frame). */
  :host([appearance="flat"]) ha-card {
    box-shadow: none;
    border: none;
  }

  :host([appearance="transparent"]) ha-card {
    background: none;
    box-shadow: none;
    border: none;
    backdrop-filter: none;
  }

  :host([appearance="transparent"]) .t3-wrap,
  :host([appearance="transparent"]) .t3-card-title {
    padding-left: 0;
    padding-right: 0;
  }

  :host([compact]) .t3-wrap {
    padding: 10px 12px;
  }

  :host([compact]) .t3-card-title {
    padding: 10px 12px 0;
    font-size: 16px;
  }

  :host([compact]) .t3-empty {
    padding: 12px 8px;
  }

  /* Transparent stays flush with its container, compact or not. */
  :host([appearance="transparent"][compact]) .t3-wrap,
  :host([appearance="transparent"][compact]) .t3-card-title {
    padding-left: 0;
    padding-right: 0;
  }

  .t3-card-title {
    padding: 16px 16px 0;
    font-size: var(--ha-card-header-font-size, 18px);
    font-weight: 500;
    color: var(--ha-card-header-color, var(--primary-text-color));
    line-height: 1.3;
  }

  .t3-wrap {
    padding: 16px;
    container-type: inline-size;
  }

  .t3-num {
    font-variant-numeric: tabular-nums;
  }

  .t3-mono {
    font-family: var(--t3-mono);
  }

  .t3-muted {
    color: var(--secondary-text-color);
  }

  .t3-link {
    color: var(--primary-text-color);
    text-decoration: none;
    font-weight: 500;
    transition: color 0.15s ease;
  }

  .t3-link:hover {
    color: var(--primary-color);
    text-decoration: underline;
  }

  a:focus-visible,
  button:focus-visible,
  input:focus-visible,
  [tabindex]:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
    }
  }

  .t3-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    display: inline-block;
    flex-shrink: 0;
    background: var(--tone, var(--t3-neutral));
  }

  .tone-green { --tone: var(--t3-green); }
  .tone-amber { --tone: var(--t3-amber); }
  .tone-red { --tone: var(--t3-red); }
  .tone-blue { --tone: var(--t3-blue); }
  .tone-teal { --tone: var(--t3-teal); }
  .tone-purple { --tone: var(--t3-purple); }
  .tone-pink { --tone: var(--t3-pink); }
  .tone-neutral { --tone: var(--t3-neutral); }

  /* A status: coloured dot, text in the normal text colour (coloured text on
     its own tint was unreadable, 1.7:1 for amber in the light theme). */
  .t3-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 9px 2px 8px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.45;
    white-space: nowrap;
    color: var(--primary-text-color);
    background: color-mix(in srgb, var(--tone, var(--t3-neutral)) 12%, transparent);
  }

  .t3-badge::before {
    content: "";
    width: 7px;
    height: 7px;
    border-radius: 999px;
    flex-shrink: 0;
    background: var(--tone, var(--t3-neutral));
  }

  .t3-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 1px 7px;
    border-radius: 6px;
    font-size: 12px;
    line-height: 1.45;
    color: var(--secondary-text-color);
    background: var(--t3-surface);
    white-space: nowrap;
  }

  .t3-icon-circle {
    width: 36px;
    height: 36px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    color: var(--tone, var(--secondary-text-color));
    background: color-mix(in srgb, var(--tone, var(--secondary-text-color)) 14%, transparent);
  }

  .t3-icon-circle ha-icon {
    --mdc-icon-size: 20px;
  }

  .t3-btn {
    appearance: none;
    font: inherit;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 34px;
    padding: 6px 14px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.2;
    cursor: pointer;
    border: 1px solid var(--t3-border);
    background: transparent;
    color: var(--primary-text-color);
    text-decoration: none;
    transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    white-space: nowrap;
  }

  .t3-btn:hover:not(:disabled) {
    background: var(--t3-surface-hover);
  }

  .t3-btn:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .t3-btn ha-icon {
    --mdc-icon-size: 18px;
  }

  .t3-btn-icon {
    padding: 0;
    width: 34px;
    min-width: 34px;
    color: var(--secondary-text-color);
  }

  .t3-btn-icon:hover:not(:disabled) {
    color: var(--primary-text-color);
  }

  /* The one main action of a row (Approve), as Home Assistant's own buttons. */
  .t3-btn-primary {
    background: var(--primary-color);
    border-color: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }

  .t3-btn-primary:hover:not(:disabled) {
    background: color-mix(in srgb, var(--primary-color) 86%, black);
  }

  /* Decline: neutral until it is about to be pressed. */
  .t3-btn-danger:hover:not(:disabled) {
    color: var(--t3-red);
    border-color: color-mix(in srgb, var(--t3-red) 55%, transparent);
    background: color-mix(in srgb, var(--t3-red) 8%, transparent);
  }

  /* An armed confirmation ("Stop?"). */
  .t3-btn-tone {
    color: var(--primary-text-color);
    background: color-mix(in srgb, var(--tone) 14%, transparent);
    border-color: color-mix(in srgb, var(--tone) 55%, transparent);
  }

  .t3-btn-tone:hover:not(:disabled) {
    background: color-mix(in srgb, var(--tone) 22%, transparent);
  }

  @media (pointer: coarse) {
    .t3-btn {
      min-height: 44px;
    }
    .t3-btn-icon {
      width: 44px;
      min-width: 44px;
    }
  }

  .t3-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 24px 12px;
    gap: 6px;
    color: var(--secondary-text-color);
  }

  .t3-empty .t3-icon-circle {
    width: 40px;
    height: 40px;
    margin-bottom: 2px;
  }

  .t3-empty-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--primary-text-color);
  }

  .t3-empty-sub {
    font-size: 13px;
    color: var(--secondary-text-color);
  }

  .t3-error-banner {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    margin-bottom: 12px;
    border-radius: 8px;
    font-size: 13px;
    color: var(--primary-text-color);
    background: color-mix(in srgb, var(--t3-red) 12%, transparent);
  }

  .t3-error-banner ha-icon {
    color: var(--t3-red);
    flex-shrink: 0;
  }

  .t3-section-label {
    font-size: 13px;
    font-weight: 500;
    color: var(--secondary-text-color);
    margin: 0 0 10px;
  }
`;

class T3BaseCard extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._hass = null;
    this._lastSig = null;
    this._ticker = null;
    this._busy = new Set();
    this._confirmStopId = null;
    this._confirmTimer = null;
    this._errorMsg = "";
    this._preview = false;
    this.attachShadow({ mode: "open" });
  }

  /** True when the card is a thumbnail in Home Assistant's "Add card" picker. */
  _detectPicker() {
    let node = this;
    for (let i = 0; node && i < 25; i++) {
      if (node.tagName === "HUI-CARD-PICKER") return true;
      node = node.parentElement || node.getRootNode?.()?.host || null;
    }
    return false;
  }

  /**
   * Cut long lists: to `max_items` when set, and in the card picker so the
   * thumbnail stays compact.
   */
  _cap(list, previewMax) {
    let out = this._preview ? list.slice(0, previewMax) : list;
    const max = Number(this._config?.max_items);
    if (Number.isFinite(max) && max > 0) out = out.slice(0, Math.floor(max));
    return out;
  }

  static getStubConfig() {
    return {};
  }

  get needsTicker() {
    return false;
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return { columns: "full", min_columns: 6 };
  }

  setConfig(config) {
    this._config = config || {};
    this._lastSig = null;
    this._hubCache = null;
    this._applyAppearance();
    if (this._hass) this._maybeRender(true);
  }

  /** `appearance` (card / flat / transparent) and `compact` are host attributes. */
  _applyAppearance() {
    const appearance = APPEARANCES.has(this._config.appearance) ? this._config.appearance : "card";
    if (appearance === "card") this.removeAttribute("appearance");
    else this.setAttribute("appearance", appearance);
    this.toggleAttribute("compact", this._config.compact === true);
  }

  set hass(hass) {
    this._hass = hass;
    this._maybeRender(false);
  }

  connectedCallback() {
    this._preview = this._detectPicker();
    if (this.needsTicker && !this._ticker) {
      this._ticker = setInterval(() => this._maybeRender(false), 30000);
    }
    if (this._hass) this._maybeRender(true);
  }

  disconnectedCallback() {
    if (this._ticker) {
      clearInterval(this._ticker);
      this._ticker = null;
    }
    if (this._confirmTimer) {
      clearTimeout(this._confirmTimer);
      this._confirmTimer = null;
    }
    // A "Stop?" left armed must not survive a view change without its timeout.
    this._confirmStopId = null;
  }

  _hub() {
    // Resolving walks the whole entity registry; only redo it when the
    // registry or the config changed. Prefix-only configs also read the
    // states, so they are not cached.
    const hass = this._hass;
    const c = this._hubCache;
    if (
      c &&
      !this._config?.prefix &&
      c.entities === hass?.entities &&
      c.devices === hass?.devices &&
      c.config === this._config
    ) {
      return c.hub;
    }
    const hub = resolveHub(hass, this._config);
    this._hubCache = { entities: hass?.entities, devices: hass?.devices, config: this._config, hub };
    return hub;
  }

  /** The entity whose state says whether this card has live data. */
  _primaryKey() {
    return null;
  }

  _isOffline(hub) {
    const key = this._primaryKey();
    if (!key) return false;
    const stateObj = getStateObj(this._hass, hub, key);
    if (stateObj) return stateObj.state === "unavailable";
    // Registered but no state yet (Home Assistant still starting, setup retrying).
    const entityId = hub.byKey[key];
    return Boolean(entityId && this._hass?.entities?.[entityId]);
  }

  _renderOffline(_hub) {
    this._renderOfflineEmpty();
  }

  _renderOfflineEmpty() {
    const t = I18N[getLang(this._hass)];
    this._shellBuilt = false;
    this._ensureChrome(`
      <ha-card>
        <div class="t3-wrap">
          <div class="t3-empty">
            <div class="t3-icon-circle tone-neutral"><ha-icon icon="mdi:lan-disconnect"></ha-icon></div>
            <div class="t3-empty-title">${esc(t.offlineTitle)}</div>
            <div class="t3-empty-sub">${esc(t.offlineSub)}</div>
          </div>
        </div>
      </ha-card>
    `);
  }

  _canOperate(hub) {
    return canOperate(this._hass, hub, this._config);
  }

  _signature(_hub) {
    return "";
  }

  _extraStyles() {
    return "";
  }

  _maybeRender(force) {
    if (!this._hass) return;
    const hub = this._hub();
    const bucket = this.needsTicker ? Math.floor(Date.now() / 30000) : 0;
    const busySig = [...this._busy].sort().join(",");
    const offline = this._isOffline(hub);
    const sig = `${getLang(this._hass)}|${this._preview ? "p" : ""}|${offline ? "off" : ""}|${bucket}|${this._confirmStopId || ""}|${busySig}|${this._errorMsg}|${this._signature(hub)}`;
    if (!force && sig === this._lastSig) return;
    this._lastSig = sig;
    if (offline) {
      this._renderOffline(hub);
      return;
    }
    this._render(hub);
  }

  _ensureChrome(innerHtml) {
    const title = this._config?.title;
    // A function replacement: "$&" or "$'" in a title must stay literal text.
    const html =
      title && innerHtml.includes("<ha-card>")
        ? innerHtml.replace("<ha-card>", () => `<ha-card><div class="t3-card-title">${esc(title)}</div>`)
        : innerHtml;
    const root = this.shadowRoot;
    // Remember the focused control so a re-render (the 30 s ticker, a state
    // change) does not throw keyboard and screen reader users out of the card.
    const active = root.activeElement;
    const focusKey = active
      ? [active.dataset?.action, active.dataset?.threadId, active.dataset?.filter, active.dataset?.entityId]
          .map((v) => v || "")
          .join("|")
      : null;
    const css = `${BASE_STYLES}${this._extraStyles()}`;
    if (this._styleText === css && root.firstElementChild?.tagName === "STYLE") {
      // Keep the parsed stylesheet; replace only the content after it.
      while (root.lastChild && root.lastChild !== root.firstElementChild) {
        root.removeChild(root.lastChild);
      }
      root.firstElementChild.insertAdjacentHTML("afterend", html);
    } else {
      root.innerHTML = `<style>${css}</style>${html}`;
      this._styleText = css;
    }
    if (focusKey && focusKey !== "|||") {
      const match = [...root.querySelectorAll("[data-action], [data-filter]")].find(
        (el) =>
          [el.dataset.action, el.dataset.threadId, el.dataset.filter, el.dataset.entityId]
            .map((v) => v || "")
            .join("|") === focusKey
      );
      match?.focus?.();
    }
  }

  _fireMoreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        bubbles: true,
        composed: true,
        detail: { entityId },
      })
    );
  }

  async _callAction(busyKey, service, data) {
    if (!this._hass || this._busy.has(busyKey)) return;
    this._busy.add(busyKey);
    this._errorMsg = "";
    this._maybeRender(true);
    try {
      await this._hass.callService(CARD_PREFIX, service, data);
    } catch (err) {
      const lang = getLang(this._hass);
      this._errorMsg = err?.message || I18N[lang].actionError;
    } finally {
      this._busy.delete(busyKey);
      this._maybeRender(true);
    }
  }

  _armStop(threadId) {
    if (this._confirmStopId === threadId) {
      if (this._confirmTimer) {
        clearTimeout(this._confirmTimer);
        this._confirmTimer = null;
      }
      this._confirmStopId = null;
      this._callAction(`stop:${threadId}`, "stop_thread", { thread_id: threadId });
      return;
    }
    this._confirmStopId = threadId;
    if (this._confirmTimer) clearTimeout(this._confirmTimer);
    this._confirmTimer = setTimeout(() => {
      this._confirmStopId = null;
      this._maybeRender(true);
    }, 4000);
    this._maybeRender(true);
  }

  _bindClicks(root) {
    root.querySelectorAll("[data-action]").forEach((el) => {
      // Clickable rows and tiles are divs: make them reachable and pressable by keyboard.
      if (el.tagName !== "BUTTON" && el.tagName !== "A") {
        el.setAttribute?.("role", "button");
        el.setAttribute?.("tabindex", "0");
        el.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            el.click();
          }
        });
      }
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const action = el.dataset.action;
        const threadId = el.dataset.threadId;
        const requestId = el.dataset.requestId;
        if (action === "approve" && threadId) {
          const payload = { thread_id: threadId, decision: "accept" };
          if (requestId) payload.request_id = requestId;
          this._callAction(`approve:${threadId}`, "respond_request", payload);
        } else if (action === "decline" && threadId) {
          const payload = { thread_id: threadId, decision: "decline" };
          if (requestId) payload.request_id = requestId;
          this._callAction(`decline:${threadId}`, "respond_request", payload);
        } else if (action === "stop" && threadId) {
          this._armStop(threadId);
        } else if (action === "settle" && threadId) {
          this._callAction(`settle:${threadId}`, "settle_thread", { thread_id: threadId });
        } else if (action === "more-info" && el.dataset.entityId) {
          this._fireMoreInfo(el.dataset.entityId);
        }
      });
    });
  }
}

function entityStateSig(hass, hub, keys) {
  return keys
    .map((k) => {
      const s = getStateObj(hass, hub, k);
      if (!s) return `${k}:missing`;
      // last_updated changes whenever the state or an attribute does, so the
      // (large) attributes need not be serialized on every hass update.
      return s.last_updated
        ? `${k}:${s.state}:${s.last_updated}`
        : `${k}:${s.state}:${JSON.stringify(s.attributes || {})}`;
    })
    .join("|");
}

/* ============================================================================
 * 1. t3code-attention-card
 * ========================================================================== */
class T3AttentionCard extends T3BaseCard {
  get needsTicker() {
    return true;
  }

  getCardSize() {
    return 2;
  }

  _primaryKey() {
    return "pending_requests";
  }

  _signature(hub) {
    return entityStateSig(this._hass, hub, [
      "pending_requests",
      "inbox_sessions",
      "token_expires",
      "connected",
    ]);
  }

  _extraStyles() {
    return `
      .att-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .att-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 14px;
        border-radius: 12px;
        background: var(--t3-surface);
      }

      .att-left {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        flex: 1;
      }

      .att-body {
        min-width: 0;
        flex: 1;
      }

      .att-title-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 4px;
      }

      .att-title {
        font-size: 14px;
        font-weight: 500;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
      }

      .att-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        font-size: 13px;
        color: var(--secondary-text-color);
      }

      .att-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }

      @container (max-width: 600px) {
        .att-item {
          flex-direction: column;
          align-items: stretch;
        }
        .att-actions {
          padding-left: 48px;
        }
        .att-actions:empty {
          display: none;
        }
      }
    `;
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const t = I18N[lang];
    const reqObj = getStateObj(this._hass, hub, "pending_requests");
    const inboxObj = getStateObj(this._hass, hub, "inbox_sessions");
    const requests = this._cap(reqObj?.attributes?.requests || [], 2);
    const failed = this._cap(
      (inboxObj?.attributes?.threads || []).filter((th) => th.status === "failed" || th.status === "rolled_back"),
      2
    );
    const operate = this._canOperate(hub);

    if (requests.length === 0 && failed.length === 0) {
      if (this._config.hide_when_empty) {
        this._ensureChrome("");
        return;
      }
      this._ensureChrome(`
        <ha-card>
          <div class="t3-wrap">
            <div class="t3-empty">
              <div class="t3-icon-circle tone-green">
                <ha-icon icon="mdi:check-circle-outline"></ha-icon>
              </div>
              <div class="t3-empty-title">${esc(t.nothingPending)}</div>
            </div>
          </div>
        </ha-card>
      `);
      return;
    }

    const items = [];
    for (const r of requests) {
      const url = safeUrl(r.url);
      const kindLabel = t.kinds[r.kind] || r.kind || "";
      const isApproval = APPROVAL_KINDS.has(r.kind);
      const rTone = toneForRequest(r.kind);
      const busyApp = this._busy.has(`approve:${r.thread_id}`);
      const busyDec = this._busy.has(`decline:${r.thread_id}`);
      const ago = fmtAgo(r.created_at || r.updated_at, lang);
      // One link per row: the title when Approve/Decline are the actions,
      // an explicit Open button otherwise (a question is answered in T3 Code).
      const actionable = operate && isApproval && r.thread_id;
      const titleUrl = actionable ? url : "";
      items.push(`
        <div class="att-item tone-${rTone}">
          <div class="att-left">
            <div class="t3-icon-circle tone-${rTone}">
              <ha-icon icon="${iconForRequest(r.kind)}"></ha-icon>
            </div>
            <div class="att-body">
              <div class="att-title-row">
                ${
                  titleUrl
                    ? `<a class="t3-link att-title" href="${esc(titleUrl)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a>`
                    : `<span class="att-title">${esc(r.title)}</span>`
                }
              </div>
              <div class="att-meta">
                <span class="t3-badge tone-${rTone}">${esc(t.askPrefix(kindLabel))}</span>
                ${r.project ? `<span class="t3-chip">${esc(r.project)}</span>` : ""}
                ${ago ? `<span class="t3-muted t3-num">${esc(ago)}</span>` : ""}
              </div>
            </div>
          </div>
          <div class="att-actions">
            ${
              actionable
                ? `
                  <button class="t3-btn t3-btn-danger" data-action="decline" data-thread-id="${esc(r.thread_id)}" data-request-id="${esc(r.request_id || "")}" ${busyApp || busyDec ? "disabled" : ""}>
                    <span>${esc(t.decline)}</span>
                  </button>
                  <button class="t3-btn t3-btn-primary" data-action="approve" data-thread-id="${esc(r.thread_id)}" data-request-id="${esc(r.request_id || "")}" ${busyApp || busyDec ? "disabled" : ""}>
                    <ha-icon icon="mdi:check"></ha-icon>
                    <span>${esc(t.approve)}</span>
                  </button>
                `
                : url
                  ? `<a class="t3-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span>${esc(t.open)}</span><ha-icon icon="mdi:open-in-new"></ha-icon></a>`
                  : ""
            }
          </div>
        </div>
      `);
    }

    for (const th of failed) {
      const url = safeUrl(th.url);
      const ago = fmtAgo(th.updated_at, lang);
      items.push(`
        <div class="att-item tone-red">
          <div class="att-left">
            <div class="t3-icon-circle tone-red">
              <ha-icon icon="mdi:alert-circle-outline"></ha-icon>
            </div>
            <div class="att-body">
              <div class="att-title-row">
                <span class="att-title">${esc(th.title)}</span>
              </div>
              <div class="att-meta">
                <span class="t3-badge tone-red">${esc(t.statuses.failed)}</span>
                ${th.project ? `<span class="t3-chip">${esc(th.project)}</span>` : ""}
                ${ago ? `<span class="t3-muted t3-num">${esc(ago)}</span>` : ""}
              </div>
            </div>
          </div>
          <div class="att-actions">
            ${
              url
                ? `<a class="t3-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span>${esc(t.open)}</span><ha-icon icon="mdi:open-in-new"></ha-icon></a>`
                : ""
            }
          </div>
        </div>
      `);
    }

    this._ensureChrome(`
      <ha-card>
        <div class="t3-wrap">
          ${this._errorMsg ? `<div class="t3-error-banner" role="alert"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><span>${esc(this._errorMsg)}</span></div>` : ""}
          <div class="att-list">${items.join("")}</div>
        </div>
      </ha-card>
    `);
    this._bindClicks(this.shadowRoot);
  }
}

/* ============================================================================
 * 2. t3code-status-card
 * ========================================================================== */
class T3StatusCard extends T3BaseCard {
  get needsTicker() {
    return true;
  }

  getCardSize() {
    return 4;
  }

  _primaryKey() {
    return "running_sessions";
  }

  _signature(hub) {
    return entityStateSig(this._hass, hub, [
      "running_sessions",
      "waiting_sessions",
      "inbox_sessions",
      "cost_today",
      "last_activity",
      "latest_thread",
      "token_expires",
      "connected",
    ]);
  }

  _extraStyles() {
    return `
      .st-hero {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px;
      }

      .st-hero-left {
        display: flex;
        align-items: center;
        gap: 14px;
        min-width: 0;
        flex: 1;
      }

      .st-hero-icon {
        width: 44px;
        height: 44px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        color: var(--tone);
        background: color-mix(in srgb, var(--tone) 14%, transparent);
      }

      .st-hero-icon ha-icon {
        --mdc-icon-size: 23px;
      }

      .st-headline {
        margin: 0 0 4px;
        font-size: 20px;
        font-weight: 500;
        line-height: 1.25;
        color: var(--primary-text-color);
      }

      .st-substrip {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 2px 0;
        font-size: 13px;
        color: var(--secondary-text-color);
        /* Every item carries a leading dot; the strip is shifted left by one
           dot slot and that slot is clipped, so no line ever starts with "·"
           (also after wrapping on narrow screens). */
        margin-left: -16px;
        clip-path: inset(0 0 0 16px);
      }

      .st-subitem { white-space: nowrap; }

      .st-subitem::before {
        content: "·";
        display: inline-block;
        width: 16px;
        text-align: center;
      }

      .st-threads {
        margin-top: 16px;
        padding-top: 14px;
        border-top: 1px solid var(--t3-divider);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .st-thread {
        padding: 12px 14px;
        border-radius: 12px;
        background: var(--t3-surface);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .st-thread-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px 10px;
      }

      .st-thread-title-wrap {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        flex: 1 1 140px;
      }

      .st-thread-title {
        font-size: 14px;
        font-weight: 500;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .st-thread-right {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
        margin-left: auto;
      }

      .st-thread-chips {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
      }

      .st-goal {
        font-size: 13px;
        line-height: 1.4;
        color: var(--secondary-text-color);
      }

      .st-goal-text {
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .st-latest {
        margin-top: 14px;
        padding: 10px 12px;
        border-radius: 12px;
        background: var(--t3-surface);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 13px;
      }

      .st-latest-left {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1;
      }

      .st-latest-left ha-icon {
        --mdc-icon-size: 16px;
        color: var(--secondary-text-color);
        flex-shrink: 0;
      }

      .st-latest-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      @container (max-width: 600px) {
        .st-hero {
          flex-direction: column;
        }
      }
    `;
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const t = I18N[lang];
    const runObj = getStateObj(this._hass, hub, "running_sessions");
    const waitObj = getStateObj(this._hass, hub, "waiting_sessions");
    const inboxObj = getStateObj(this._hass, hub, "inbox_sessions");
    const costObj = getStateObj(this._hass, hub, "cost_today");
    const actObj = getStateObj(this._hass, hub, "last_activity");
    const latestObj = getStateObj(this._hass, hub, "latest_thread");

    const allThreads = runObj?.attributes?.threads || [];
    const nrun = Number(runObj?.state ?? allThreads.length) || 0;
    const nwait = Number(waitObj?.state ?? 0) || 0;
    // The running sensor counts sessions that wait too; "working" is the rest.
    const nwork = Math.max(0, nrun - nwait);
    // show_waiting: false leaves waiting sessions to the attention card next to it.
    const isWaiting = (th) => th.status === "waiting" || Boolean(th.request);
    const threads =
      this._config.show_waiting === false ? allThreads.filter((th) => !isWaiting(th)) : allThreads;
    const ninbox = Number(inboxObj?.state ?? 0) || 0;
    const costToday = costObj && costObj.state !== "unavailable" && costObj.state !== "unknown"
      ? fmtUsd(costObj.state, lang)
      : null;
    const lastAgo = actObj?.state && actObj.state !== "unavailable" && actObj.state !== "unknown"
      ? fmtAgo(actObj.state, lang)
      : "";

    let tone = "neutral";
    let heroIcon = "mdi:check-circle-outline";
    let headline = t.allCalm;

    if (nwait > 0) {
      tone = "amber";
      heroIcon = "mdi:hand-back-right-outline";
      headline = nwait === 1 ? t.waitingOne : t.waitingMany(nwait);
    } else if (nwork > 0) {
      tone = "green";
      heroIcon = "mdi:robot-outline";
      headline = nwork === 1 ? t.workingOne : t.workingMany(nwork);
    }

    const operate = this._canOperate(hub);

    const threadCards = this._cap(threads, 2)
      .map((th) => {
        const sTone = toneForThread(th);
        const url = safeUrl(th.url);
        const statusLabel = t.statuses[th.status] || th.status;
        const dur = fmtDuration(th.run_started_at);
        const confirming = this._confirmStopId === th.thread_id;
        const stopping = this._busy.has(`stop:${th.thread_id}`);
        const reqKind = th.request ? t.kinds[th.request] || th.request : "";
        const prText = th.open_prs
          ? `${th.open_prs} ${th.open_prs === 1 ? t.prSingular : t.prPlural}`
          : "";

        return `
          <div class="st-thread">
            <div class="st-thread-top">
              <div class="st-thread-title-wrap">
                ${
                  url
                    ? `<a class="t3-link st-thread-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(th.title)}</a>`
                    : `<span class="st-thread-title">${esc(th.title)}</span>`
                }
              </div>
              <div class="st-thread-right">
                <span class="t3-badge tone-${sTone} t3-num">${esc(reqKind ? t.askPrefix(reqKind) : statusLabel)}${dur ? ` · ${esc(dur)}` : ""}</span>
                ${
                  operate && th.thread_id
                    ? `<button class="t3-btn ${confirming ? "t3-btn-tone tone-red" : "t3-btn-icon"}" data-action="stop" data-thread-id="${esc(th.thread_id)}" title="${esc(t.stop)}" aria-label="${esc(`${t.stop}: ${th.title || ""}`)}" ${stopping ? "disabled" : ""}>
                        <ha-icon icon="mdi:stop-circle-outline"></ha-icon>
                        ${confirming ? `<span>${esc(t.confirmStop)}</span>` : ""}
                      </button>`
                    : ""
                }
              </div>
            </div>
            <div class="st-thread-chips">
              ${th.project ? `<span class="t3-chip">${esc(th.project)}</span>` : ""}
              ${
                th.model
                  ? `<span class="t3-chip t3-mono">${esc(th.model)}${th.effort ? ` · ${esc(th.effort)}` : ""}</span>`
                  : ""
              }
              ${th.branch ? `<span class="t3-chip t3-mono">${esc(th.branch)}</span>` : ""}
              ${prText ? `<span class="t3-chip">${esc(prText)}</span>` : ""}
            </div>
            ${th.goal ? `<div class="st-goal"><span class="st-goal-text">${esc(th.goal)}</span></div>` : ""}
          </div>
        `;
      })
      .join("");

    let latestHtml = "";
    if (allThreads.length === 0 && latestObj?.state && latestObj.state !== "unavailable" && latestObj.state !== "unknown") {
      const attrs = latestObj.attributes || {};
      const lUrl = safeUrl(attrs.url);
      const lAgo = fmtAgo(attrs.updated_at, lang);
      latestHtml = `
        <div class="st-latest">
          <div class="st-latest-left">
            <ha-icon icon="mdi:history"></ha-icon>
            <span class="t3-muted">${esc(t.lastSessionLabel)}:</span>
            ${
              lUrl
                ? `<a class="t3-link st-latest-title" href="${esc(lUrl)}" target="_blank" rel="noopener noreferrer">${esc(latestObj.state)}</a>`
                : `<span class="st-latest-title"><strong>${esc(latestObj.state)}</strong></span>`
            }
            ${attrs.project ? `<span class="t3-chip">${esc(attrs.project)}</span>` : ""}
          </div>
          ${lAgo ? `<span class="t3-muted t3-num">${esc(lAgo)}</span>` : ""}
        </div>
      `;
    }

    this._ensureChrome(`
      <ha-card>
        <div class="t3-wrap">
          ${this._errorMsg ? `<div class="t3-error-banner" role="alert"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><span>${esc(this._errorMsg)}</span></div>` : ""}
          <div class="st-hero">
            <div class="st-hero-left">
              <div class="st-hero-icon tone-${tone}">
                <ha-icon icon="${heroIcon}"></ha-icon>
              </div>
              <div>
                <h2 class="st-headline">${esc(headline)}</h2>
                <div class="st-substrip t3-num">
                  ${nwait > 0 && nwork > 0 ? `<span class="st-subitem">${esc(t.workingCount(nwork))}</span>` : ""}
                  <span class="st-subitem">${esc(t.inboxCount(ninbox))}</span>
                  ${costToday !== null ? `<span class="st-subitem">${esc(costToday)} ${esc(t.todayShort)}</span>` : ""}
                  ${lastAgo ? `<span class="st-subitem">${esc(t.lastActivityPrefix)} ${esc(lastAgo)}</span>` : ""}
                </div>
              </div>
            </div>
          </div>
          ${threads.length > 0 ? `<div class="st-threads">${threadCards}</div>` : latestHtml}
        </div>
      </ha-card>
    `);
    this._bindClicks(this.shadowRoot);
  }
}

/* ============================================================================
 * 3. t3code-usage-card
 * ========================================================================== */
class T3UsageCard extends T3BaseCard {
  getCardSize() {
    return 4;
  }

  _costKey() {
    return this._config.period === "today" ? "cost_today" : "cost_month";
  }

  _tokensKey() {
    return this._config.period === "today" ? "tokens_today" : "tokens_month";
  }

  _primaryKey() {
    return this._costKey();
  }

  _signature(hub) {
    return entityStateSig(this._hass, hub, [this._costKey(), this._tokensKey()]);
  }

  // The other usage cards show saved statistics offline; the per-model split
  // is not saved, so say that instead of the generic offline card.
  _renderOffline(_hub) {
    const t = I18N[getLang(this._hass)];
    this._ensureChrome(`
      <ha-card>
        <div class="t3-wrap">
          <div class="t3-empty">
            <div class="t3-icon-circle tone-neutral"><ha-icon icon="mdi:lan-disconnect"></ha-icon></div>
            <div class="t3-empty-title">${esc(t.breakdownOfflineTitle)}</div>
            <div class="t3-empty-sub">${esc(t.breakdownOfflineSub)}</div>
          </div>
        </div>
      </ha-card>
    `);
  }

  _extraStyles() {
    return `
      .usg-section + .usg-section {
        margin-top: 16px;
        padding-top: 14px;
        border-top: 1px solid var(--t3-divider);
      }

      .usg-models {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .usg-model-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 5px;
      }

      .usg-model-name {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        font-size: 13px;
        font-weight: 500;
        color: var(--primary-text-color);
      }

      .usg-model-name span:last-child {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .usg-model-vals {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
        font-size: 13px;
      }

      .usg-pct {
        min-width: 36px;
        text-align: right;
        color: var(--secondary-text-color);
      }

      .usg-bar-track {
        height: 6px;
        border-radius: 999px;
        background: var(--t3-surface);
        overflow: hidden;
      }

      .usg-bar-fill {
        height: 100%;
        border-radius: 999px;
        transition: width 0.3s ease;
      }

      .usg-stack-track {
        height: 8px;
        border-radius: 999px;
        background: var(--t3-surface);
        overflow: hidden;
        display: flex;
        gap: 2px;
        margin-bottom: 10px;
      }

      .usg-stack-seg {
        height: 100%;
      }

      .usg-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 14px;
      }

      .usg-legend-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12.5px;
        color: var(--primary-text-color);
      }

      .usg-cache-line {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 4px 10px;
        margin-bottom: 8px;
        font-size: 13px;
        color: var(--secondary-text-color);
      }

      .usg-cache-line strong {
        font-size: 16px;
        font-weight: 500;
        color: var(--primary-text-color);
      }

      .usg-cache-track {
        height: 6px;
        border-radius: 999px;
        background: var(--t3-surface);
        overflow: hidden;
      }

      .usg-cache-fill {
        height: 100%;
        border-radius: 999px;
        background: var(--t3-green);
      }
    `;
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const t = I18N[lang];
    const costObj = getStateObj(this._hass, hub, this._costKey());
    const tokObj = getStateObj(this._hass, hub, this._tokensKey());
    const attrs = costObj?.attributes || {};
    const tokAttrs = tokObj?.attributes || {};
    const cfg = this._config;
    const maxModels = this._preview ? 3 : Number(cfg.max_models || 5);
    const byTokens = cfg.metric === "tokens";
    const minValue = byTokens ? 0.5 : 0.005;
    const fmtVal = (v) => (byTokens ? fmtCompact(v, lang) : fmtUsd(v, lang));
    const showModels = cfg.show_models !== false;
    const showProviders = cfg.show_providers !== false;
    const showCache = cfg.show_cache !== false;

    const modelEntries = Object.entries(
      (byTokens ? tokAttrs.tokens_by_model : attrs.cost_by_model) || {}
    )
      .map(([name, val]) => [name, Number(val || 0)])
      .filter(([, val]) => val > minValue)
      .sort((a, b) => b[1] - a[1]);

    const totalModelCost = modelEntries.reduce((acc, [, v]) => acc + v, 0);
    const topModels = modelEntries.slice(0, maxModels);
    const otherCost = modelEntries
      .slice(maxModels)
      .reduce((acc, [, v]) => acc + v, 0);
    if (otherCost > minValue) {
      topModels.push([t.others, otherCost]);
    }

    const providerEntries = Object.entries(
      (byTokens ? tokAttrs.tokens_by_provider : attrs.cost_by_provider) || {}
    )
      .map(([name, val]) => [name, Number(val || 0)])
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1]);
    const totalProviderCost = providerEntries.reduce((acc, [, v]) => acc + v, 0);

    const hasCache =
      showCache && attrs.cache_hit_ratio !== undefined && attrs.cache_hit_ratio !== null;
    if (!showModels) topModels.length = 0;
    // With one model per provider the provider list repeats the model amounts.
    const sameAmounts = (a, b) =>
      a.length === b.length &&
      a.map(([, v]) => v.toFixed(2)).sort().join() === b.map(([, v]) => v.toFixed(2)).sort().join();
    if (!showProviders || (topModels.length && sameAmounts(providerEntries, modelEntries))) {
      providerEntries.length = 0;
    }

    if (topModels.length === 0 && providerEntries.length === 0 && !hasCache) {
      this._ensureChrome(`
        <ha-card>
          <div class="t3-wrap">
            <div class="t3-empty">
              <div class="t3-icon-circle tone-neutral"><ha-icon icon="mdi:chart-donut"></ha-icon></div>
              <div class="t3-empty-title">${esc(t.noUsageData)}</div>
            </div>
          </div>
        </ha-card>
      `);
      return;
    }

    const modelsHtml = topModels.length
      ? `
        <div class="usg-section">
          <div class="t3-section-label">${esc(t.modelsHeading)}</div>
          <div class="usg-models">
            ${topModels
              .map(([name, val]) => {
                const color = name === t.others ? OTHERS_COLOR : seriesColor(name);
                const pct = totalModelCost > 0 ? (val / totalModelCost) * 100 : 0;
                return `
                  <div>
                    <div class="usg-model-top">
                      <div class="usg-model-name">
                        <span class="t3-dot" style="background: ${color}"></span>
                        <span class="${name === t.others ? "t3-muted" : "t3-mono"}">${esc(name)}</span>
                      </div>
                      <div class="usg-model-vals t3-num">
                        <strong>${esc(fmtVal(val))}</strong>
                        <span class="usg-pct">${esc(pct > 0 && pct < 0.1 ? `<${fmtPct(0.001, lang)}` : fmtPct(pct / 100, lang, pct > 0 && pct < 1 ? 1 : 0))}</span>
                      </div>
                    </div>
                    <div class="usg-bar-track">
                      <div class="usg-bar-fill" style="width: ${Math.max(2, pct).toFixed(1)}%; background: ${color}"></div>
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>
      `
      : "";

    const providersHtml = providerEntries.length
      ? `
        <div class="usg-section">
          <div class="t3-section-label">${esc(t.providersHeading)}</div>
          <div class="usg-stack-track">
            ${providerEntries
              .map(([name, val]) => {
                const pct = totalProviderCost > 0 ? (val / totalProviderCost) * 100 : 0;
                const color = seriesColor(name);
                return `<div class="usg-stack-seg" style="width: ${pct.toFixed(2)}%; background: ${color}"></div>`;
              })
              .join("")}
          </div>
          <div class="usg-legend">
            ${providerEntries
              .map(([name, val]) => {
                const color = seriesColor(name);
                return `
                  <span class="usg-legend-item t3-num">
                    <span class="t3-dot" style="background: ${color}"></span>
                    <span class="t3-muted">${esc(name)}</span>
                    <strong>${esc(fmtVal(val))}</strong>
                  </span>
                `;
              })
              .join("")}
          </div>
        </div>
      `
      : "";

    const hitPct = Math.max(0, Math.min(100, Number(attrs.cache_hit_ratio || 0) * 100));
    const cacheHtml = hasCache
      ? `
        <div class="usg-section">
          <div class="t3-section-label">${esc(t.cacheHeading)}</div>
          <div class="usg-cache-line t3-num">
            <span><strong>${esc(fmtPct(attrs.cache_hit_ratio, lang, 1))}</strong> ${esc(t.cacheHitLabel)}</span>
            ${attrs.cache_savings_usd !== undefined ? `<span>${esc(t.cacheSaved(fmtUsd(attrs.cache_savings_usd, lang)))}</span>` : ""}
          </div>
          <div class="usg-cache-track"><div class="usg-cache-fill" style="width: ${hitPct.toFixed(1)}%"></div></div>
        </div>
      `
      : "";

    this._ensureChrome(`
      <ha-card>
        <div class="t3-wrap">
          ${modelsHtml}
          ${providersHtml}
          ${cacheHtml}
        </div>
      </ha-card>
    `);
  }
}

/* ============================================================================
 * 4. t3code-sessions-card
 * ========================================================================== */
class T3SessionsCard extends T3BaseCard {
  constructor() {
    super();
    this._filter = "all";
  }

  get needsTicker() {
    return true;
  }

  getCardSize() {
    return 5;
  }

  _sourceKey() {
    const src = this._config.source || "inbox";
    if (src === "running") return "running_sessions";
    if (src === "failed") return "failed_sessions";
    return "inbox_sessions";
  }

  _primaryKey() {
    return this._sourceKey();
  }

  _signature(hub) {
    return `${this._filter}|${entityStateSig(this._hass, hub, [this._sourceKey(), "token_expires", "connected"])}`;
  }

  _extraStyles() {
    return `
      .ses-filters {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 12px;
      }

      .ses-pill {
        appearance: none;
        font: inherit;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 32px;
        padding: 4px 12px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        color: var(--primary-text-color);
        background: transparent;
        border: 1px solid var(--t3-border);
        transition: background 0.15s ease, border-color 0.15s ease;
      }

      .ses-pill:hover {
        background: var(--t3-surface-hover);
      }

      .ses-pill.active {
        background: color-mix(in srgb, var(--primary-color) 16%, transparent);
        border-color: var(--primary-color);
      }

      .ses-pill-count {
        color: var(--secondary-text-color);
      }

      .ses-table {
        width: 100%;
        border-collapse: collapse;
      }

      .ses-table thead th {
        text-align: left;
        font-size: 13px;
        font-weight: 500;
        color: var(--secondary-text-color);
        padding: 0 8px 9px;
        border-bottom: 1px solid var(--t3-border);
        white-space: nowrap;
      }

      .ses-table thead th:first-child,
      .ses-row td:first-child {
        padding-left: 4px;
      }

      .ses-table thead th:last-child,
      .ses-row td:last-child {
        padding-right: 4px;
      }

      .ses-table thead th.right {
        text-align: right;
      }

      .ses-row td {
        padding: 10px 8px;
        border-bottom: 1px solid var(--t3-divider);
        vertical-align: middle;
      }

      .ses-row:last-child td {
        border-bottom: none;
      }

      .ses-col-main {
        width: 100%;
        max-width: 0;
      }

      .ses-main {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        width: 100%;
      }

      .ses-title-col {
        min-width: 0;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }

      .ses-title {
        display: block;
        font-size: 14px;
        font-weight: 500;
        line-height: 1.3;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
      }

      .ses-sub {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 12px;
        color: var(--secondary-text-color);
      }

      .ses-col-proj {
        white-space: nowrap;
      }

      .ses-col-proj .t3-chip {
        max-width: 130px;
      }

      .ses-proj-txt {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }

      .ses-col-status {
        white-space: nowrap;
      }

      .ses-right {
        text-align: right;
        white-space: nowrap;
      }

      .ses-actions-cell {
        text-align: right;
        white-space: nowrap;
        width: 1%;
      }

      .ses-actions {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .ses-proj-mobile {
        display: none;
      }

      @container (max-width: 580px) {
        .ses-table thead,
        .ses-row td.ses-col-proj {
          display: none;
        }
        .ses-table,
        .ses-table tbody {
          display: block;
        }
        .ses-proj-mobile {
          display: inline-flex;
          max-width: 100%;
        }
        .ses-row {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          grid-template-areas: "main actions" "status ago";
          align-items: center;
          gap: 6px 8px;
          padding: 10px 2px;
          border-bottom: 1px solid var(--t3-divider);
        }
        .ses-row:last-child {
          border-bottom: none;
        }
        .ses-row td {
          display: block;
          padding: 0 !important;
          border: none;
        }
        .ses-col-main {
          grid-area: main;
          width: auto;
          max-width: none;
        }
        .ses-row td.ses-col-status {
          grid-area: status;
          min-width: 0;
        }
        .ses-right {
          grid-area: ago;
        }
        .ses-actions-cell {
          grid-area: actions;
          width: auto;
        }
        .ses-sub .t3-mono {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 100%;
        }
      }
    `;
  }

  /** Filters do not overlap: a session waiting on you is not also "working". */
  _matchesFilter(th, filter) {
    const waiting = th.status === "waiting" || Boolean(th.request);
    if (filter === "all") return true;
    if (filter === "active") return ACTIVE_STATUSES.has(th.status) && !waiting;
    if (filter === "waiting") return waiting;
    if (filter === "failed") return th.status === "failed" || th.status === "rolled_back";
    if (filter === "completed") return th.status === "completed";
    return true;
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const t = I18N[lang];
    const srcObj = getStateObj(this._hass, hub, this._sourceKey());
    const threads = srcObj?.attributes?.threads || [];
    const operate = this._canOperate(hub);

    if (threads.length === 0) {
      const source = this._sourceKey();
      const empty =
        source === "running_sessions"
          ? { icon: "mdi:sleep", title: t.runningEmptyTitle }
          : source === "failed_sessions"
            ? { icon: "mdi:check-circle-outline", title: t.failedEmptyTitle }
            : { icon: "mdi:inbox-outline", title: t.inboxEmptyTitle };
      this._ensureChrome(`
        <ha-card>
          <div class="t3-wrap">
            <div class="t3-empty">
              <div class="t3-icon-circle tone-neutral"><ha-icon icon="${empty.icon}"></ha-icon></div>
              <div class="t3-empty-title">${esc(empty.title)}</div>
            </div>
          </div>
        </ha-card>
      `);
      return;
    }

    const counts = {
      all: threads.length,
      active: threads.filter((th) => this._matchesFilter(th, "active")).length,
      waiting: threads.filter((th) => this._matchesFilter(th, "waiting")).length,
      failed: threads.filter((th) => this._matchesFilter(th, "failed")).length,
      completed: threads.filter((th) => this._matchesFilter(th, "completed")).length,
    };

    const filters = [
      { id: "all", label: t.filterAll, count: counts.all },
      { id: "active", label: t.filterActive, count: counts.active },
      { id: "waiting", label: t.filterWaiting, count: counts.waiting },
      { id: "failed", label: t.filterFailed, count: counts.failed },
      { id: "completed", label: t.filterCompleted, count: counts.completed },
    ];

    if (!filters.some((f) => f.id === this._filter)) {
      this._filter = "all";
    }

    const filtered = threads.filter((th) => this._matchesFilter(th, this._filter));

    const rowsHtml = this._cap(filtered, 3)
      .map((th) => {
        const tone = toneForThread(th);
        const isActive = ACTIVE_STATUSES.has(th.status);
        const url = safeUrl(th.url);
        const dur = th.run_started_at ? fmtDuration(th.run_started_at) : "";
        const ago = fmtAgo(th.updated_at, lang);
        const statusLabel = t.statuses[th.status] || th.status;
        const reqKind = th.request ? t.kinds[th.request] || th.request : "";
        const confirming = this._confirmStopId === th.thread_id;
        const stopping = this._busy.has(`stop:${th.thread_id}`);
        const settling = this._busy.has(`settle:${th.thread_id}`);

        return `
          <tr class="ses-row">
            <td class="ses-col-main">
              <div class="ses-main">
                <div class="ses-title-col">
                  ${
                    url
                      ? `<a class="t3-link ses-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(th.title)}</a>`
                      : `<span class="ses-title">${esc(th.title)}</span>`
                  }
                  <div class="ses-sub">
                    ${th.project ? `<span class="t3-chip ses-proj-mobile"><span class="ses-proj-txt">${esc(th.project)}</span></span>` : ""}
                    ${th.model ? `<span class="t3-mono">${esc(th.model)}</span>` : ""}
                    ${th.open_prs ? `<span>· ${th.open_prs} ${th.open_prs === 1 ? t.prSingular : t.prPlural}</span>` : ""}
                  </div>
                </div>
              </div>
            </td>
            <td class="ses-col-proj">
              ${th.project ? `<span class="t3-chip" title="${esc(th.project)}"><span class="ses-proj-txt">${esc(th.project)}</span></span>` : `<span class="t3-muted">—</span>`}
            </td>
            <td class="ses-col-status">
              <span class="t3-badge tone-${tone} t3-num">${esc(reqKind ? t.askPrefix(reqKind) : statusLabel)}${dur ? ` · ${esc(dur)}` : ""}</span>
            </td>
            <td class="ses-right t3-muted t3-num" style="font-size: 12px;">
              ${esc(ago || "—")}
            </td>
            <td class="ses-actions-cell">
              <div class="ses-actions">
                ${
                  operate && isActive && th.thread_id
                    ? `<button class="t3-btn ${confirming ? "t3-btn-tone tone-red" : "t3-btn-icon"}" data-action="stop" data-thread-id="${esc(th.thread_id)}" title="${esc(t.stop)}" aria-label="${esc(`${t.stop}: ${th.title || ""}`)}" ${stopping ? "disabled" : ""}>
                        <ha-icon icon="mdi:stop-circle-outline"></ha-icon>
                        ${confirming ? `<span>${esc(t.confirmStop)}</span>` : ""}
                      </button>`
                    : ""
                }
                ${
                  operate && !isActive && th.thread_id && !th.settled &&
                  (this._sourceKey() === "inbox_sessions" || th.status === "failed" || th.status === "rolled_back")
                    ? `<button class="t3-btn t3-btn-icon" data-action="settle" data-thread-id="${esc(th.thread_id)}" title="${esc(t.settle)}" aria-label="${esc(`${t.settle}: ${th.title || ""}`)}" ${settling ? "disabled" : ""}>
                        <ha-icon icon="mdi:check"></ha-icon>
                      </button>`
                    : ""
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    this._ensureChrome(`
      <ha-card>
        <div class="t3-wrap">
          ${this._errorMsg ? `<div class="t3-error-banner" role="alert"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><span>${esc(this._errorMsg)}</span></div>` : ""}
          <div class="ses-filters">
            ${filters
              .map(
                (f) => `
                  <button class="ses-pill ${this._filter === f.id ? "active" : ""}" data-filter="${f.id}" aria-pressed="${this._filter === f.id}">
                    <span>${esc(f.label)}</span>
                    <span class="ses-pill-count t3-num">${f.count}</span>
                  </button>
                `
              )
              .join("")}
          </div>
          ${
            filtered.length
              ? `
                <table class="ses-table">
                  <thead>
                    <tr>
                      <th class="ses-col-main">${esc(t.colSession)}</th>
                      <th class="ses-col-proj">${esc(t.colProject)}</th>
                      <th class="ses-col-status">${esc(t.colStatus)}</th>
                      <th class="right">${esc(t.colUpdated)}</th>
                      <th class="ses-actions-cell"></th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>
              `
              : `<div class="t3-empty"><div class="t3-empty-sub">${esc(t.noFilteredSessions)}</div></div>`
          }
        </div>
      </ha-card>
    `);

    this.shadowRoot.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._filter = btn.dataset.filter;
        this._maybeRender(true);
      });
    });
    this._bindClicks(this.shadowRoot);
  }
}

/* ============================================================================
 * 5. t3code-prs-card
 * ========================================================================== */
class T3PrsCard extends T3BaseCard {
  get needsTicker() {
    return true;
  }

  getCardSize() {
    return 3;
  }

  _primaryKey() {
    return "open_pull_requests";
  }

  _signature(hub) {
    return entityStateSig(this._hass, hub, ["open_pull_requests"]);
  }

  _extraStyles() {
    return `
      .pr-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .pr-item {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 12px;
        border-radius: 12px;
        background: var(--t3-surface);
      }

      .pr-left {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        flex: 1;
      }

      .pr-body {
        min-width: 0;
        flex: 1;
      }

      .pr-title-row {
        display: flex;
        align-items: center;
        gap: 7px;
        flex-wrap: wrap;
        margin-bottom: 3px;
      }

      .pr-title {
        font-size: 14px;
        font-weight: 500;
        line-height: 1.35;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .pr-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 2px 0;
        font-size: 12px;
        color: var(--secondary-text-color);
        /* Same trick as the status strip: the leading dot of whichever item
           starts a line falls in the clipped slot. */
        margin-left: -14px;
        clip-path: inset(0 0 0 14px);
      }

      .pr-meta > span { white-space: nowrap; }

      .pr-meta > span::before {
        content: "·";
        display: inline-block;
        width: 14px;
        text-align: center;
      }

      .pr-diff {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
        padding-top: 1px;
        font-family: var(--t3-mono);
        font-size: 12px;
      }

      .pr-add i,
      .pr-del i {
        font-style: normal;
        font-weight: 600;
      }

      .pr-add i {
        color: var(--t3-green);
      }

      .pr-del i {
        color: var(--t3-red);
      }
    `;
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const t = I18N[lang];
    const prObj = getStateObj(this._hass, hub, "open_pull_requests");
    const prs = prObj?.attributes?.pull_requests || [];

    if (prs.length === 0) {
      this._ensureChrome(`
        <ha-card>
          <div class="t3-wrap">
            <div class="t3-empty">
              <div class="t3-icon-circle tone-neutral"><ha-icon icon="mdi:source-pull"></ha-icon></div>
              <div class="t3-empty-sub">${esc(t.noOpenPrs)}</div>
            </div>
          </div>
        </ha-card>
      `);
      return;
    }

    this._ensureChrome(`
      <ha-card>
        <div class="t3-wrap">
          <div class="pr-list">
            ${this._cap(prs, 3)
              .map((pr) => {
                const url = safeUrl(pr.url);
                const ref = pr.repository ? `${pr.repository}#${pr.number}` : `#${pr.number || ""}`;
                const ago = fmtAgo(pr.updated_at, lang);
                // The project is usually the repository's name: say it only when it differs.
                const repoName = String(pr.repository || "").split("/").pop();
                const project = pr.project && pr.project !== repoName ? pr.project : "";
                return `
                  <div class="pr-item">
                    <div class="pr-left">
                      <div class="pr-body">
                        <div class="pr-title-row">
                          ${
                            url
                              ? `<a class="t3-link pr-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(pr.title || ref)}">${esc(pr.title || ref)}</a>`
                              : `<span class="pr-title">${esc(pr.title || ref)}</span>`
                          }
                          ${pr.draft ? `<span class="t3-badge tone-neutral">${esc(t.draft)}</span>` : ""}
                        </div>
                        <div class="pr-meta">
                          <span class="t3-mono">${esc(ref)}</span>
                          ${project ? `<span>${esc(project)}</span>` : ""}
                          ${ago ? `<span class="t3-num">${esc(ago)}</span>` : ""}
                        </div>
                      </div>
                    </div>
                    <div class="pr-diff t3-num">
                      <span class="pr-add"><i>+</i>${Number(pr.additions || 0)}</span>
                      <span class="pr-del"><i>−</i>${Number(pr.deletions || 0)}</span>
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>
      </ha-card>
    `);
  }
}

/* ============================================================================
 * 6. t3code-projects-card
 * ========================================================================== */
class T3ProjectsCard extends T3BaseCard {
  constructor() {
    super();
    this._filter = "all";
    this._query = "";
    this._shellBuilt = false;
  }

  get needsTicker() {
    return true;
  }

  getCardSize() {
    return 5;
  }

  _primaryKey() {
    return "projects";
  }

  setConfig(config) {
    // The title is part of the shell: rebuild it when the config changes.
    this._shellBuilt = false;
    super.setConfig(config);
  }

  _signature(hub) {
    return `${this._filter}|${this._query}|${entityStateSig(this._hass, hub, ["projects"])}`;
  }

  _extraStyles() {
    return `
      .prj-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 14px;
      }

      .prj-filters {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
      }

      .prj-pill {
        appearance: none;
        font: inherit;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 32px;
        padding: 4px 12px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        color: var(--primary-text-color);
        background: transparent;
        border: 1px solid var(--t3-border);
        transition: background 0.15s ease, border-color 0.15s ease;
      }

      .prj-pill:hover {
        background: var(--t3-surface-hover);
      }

      .prj-pill.active {
        background: color-mix(in srgb, var(--primary-color) 16%, transparent);
        border-color: var(--primary-color);
      }

      .prj-search {
        position: relative;
        display: flex;
        align-items: center;
        min-width: 190px;
        flex: 0 1 240px;
      }

      .prj-search ha-icon {
        position: absolute;
        left: 10px;
        --mdc-icon-size: 16px;
        color: var(--secondary-text-color);
        pointer-events: none;
      }

      .prj-search input {
        width: 100%;
        font: inherit;
        font-size: 13px;
        min-height: 36px;
        padding: 6px 10px 6px 32px;
        border-radius: 8px;
        border: 1px solid var(--t3-border);
        background: var(--t3-surface);
        color: var(--primary-text-color);
        outline: none;
        transition: border-color 0.15s ease, background 0.15s ease;
      }

      .prj-search input:focus {
        border-color: var(--primary-color);
        background: var(--t3-surface-hover);
      }

      .prj-table {
        width: 100%;
        border-collapse: collapse;
      }

      .prj-table thead th {
        text-align: left;
        font-size: 13px;
        font-weight: 500;
        color: var(--secondary-text-color);
        padding: 0 10px 9px;
        border-bottom: 1px solid var(--t3-border);
      }

      .prj-table thead th.center {
        text-align: center;
      }

      .prj-table thead th.right {
        text-align: right;
      }

      .prj-row td {
        padding: 11px 10px;
        border-bottom: 1px solid var(--t3-divider);
        vertical-align: middle;
      }

      .prj-row:last-child td {
        border-bottom: none;
      }

      .prj-name {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        font-size: 14px;
        font-weight: 500;
        color: var(--primary-text-color);
      }

      .prj-name-txt {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }

      .prj-total-lbl {
        display: none;
        --mdc-icon-size: 14px;
        color: var(--secondary-text-color);
      }

      .prj-center {
        text-align: center;
      }

      .prj-right {
        text-align: right;
        white-space: nowrap;
      }

      .prj-total-cell {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
      }

      .prj-minibar {
        width: 52px;
        height: 5px;
        border-radius: 999px;
        background: var(--t3-surface);
        overflow: hidden;
      }

      .prj-minibar-fill {
        height: 100%;
        border-radius: 999px;
        background: color-mix(in srgb, var(--primary-color) 75%, transparent);
      }

      .prj-footer {
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1px solid var(--t3-divider);
        display: flex;
        align-items: center;
        gap: 7px;
        font-size: 12px;
        color: var(--secondary-text-color);
      }

      .prj-footer ha-icon {
        --mdc-icon-size: 15px;
        opacity: 0.75;
      }

      @container (max-width: 600px) {
        .prj-table thead {
          display: none;
        }
        .prj-table,
        .prj-table tbody {
          display: block;
        }
        .prj-table tr.prj-row {
          display: grid;
          grid-template-columns: auto auto minmax(0, 1fr) auto;
          grid-template-areas: "name name name state" "run inbox total ago";
          align-items: center;
          gap: 6px 0;
          padding: 10px 2px;
          border-bottom: 1px solid var(--t3-divider);
        }
        .prj-table tr.prj-row:last-child {
          border-bottom: none;
        }
        .prj-table tr.prj-row td {
          display: block;
          padding: 0;
          border: none;
          text-align: left;
          min-width: 0;
        }
        .prj-c-name { grid-area: name; }
        .prj-table tr.prj-row td.prj-c-state { grid-area: state; padding-left: 8px; }
        .prj-table tr.prj-row td.prj-c-run { grid-area: run; padding-left: 18px; }
        .prj-c-inbox { grid-area: inbox; }
        .prj-table tr.prj-row td.prj-c-run:not(.prj-empty),
        .prj-table tr.prj-row td.prj-c-inbox:not(.prj-empty) { padding-right: 6px; }
        .prj-table tr.prj-row td.prj-c-ago { padding-left: 8px; }
        .prj-c-total { grid-area: total; }
        .prj-c-ago { grid-area: ago; }
        .prj-empty .t3-muted {
          display: none;
        }
        .prj-total-cell {
          justify-content: flex-start;
          gap: 4px;
        }
        .prj-total-lbl {
          display: inline-flex;
        }
        .prj-minibar {
          display: none;
        }
      }
    `;
  }

  _buildShell(lang) {
    const t = I18N[lang];
    this._ensureChrome(`
      <ha-card>
        <div class="t3-wrap">
          <div class="prj-toolbar">
            <div class="prj-filters"></div>
            <div class="prj-search">
              <ha-icon icon="mdi:magnify"></ha-icon>
              <input type="search" placeholder="${esc(t.projSearchPlaceholder)}" aria-label="${esc(t.projSearchPlaceholder)}" />
            </div>
          </div>
          <div class="prj-body"></div>
        </div>
      </ha-card>
    `);
    const input = this.shadowRoot.querySelector(".prj-search input");
    input.value = this._query;
    input.addEventListener("input", (ev) => {
      this._query = ev.target.value || "";
      this._maybeRender(true);
    });
    this._shellBuilt = true;
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const t = I18N[lang];
    if (!this._shellBuilt) {
      this._buildShell(lang);
    }

    const input = this.shadowRoot.querySelector(".prj-search input");
    if (input && input.placeholder !== t.projSearchPlaceholder) {
      input.placeholder = t.projSearchPlaceholder;
      input.setAttribute("aria-label", t.projSearchPlaceholder);
    }

    const projObj = getStateObj(this._hass, hub, "projects");
    const rows = projObj?.attributes?.summary || [];
    const totalProjects = Number(projObj?.state ?? rows.length) || 0;

    const counts = {
      all: rows.length,
      active: rows.filter((r) => r.running > 0 || r.waiting > 0).length,
      inbox: rows.filter((r) => r.inbox > 0).length,
    };

    const filtersEl = this.shadowRoot.querySelector(".prj-filters");
    const filterDefs = [
      { id: "all", label: t.projAll, count: counts.all },
      { id: "active", label: t.projActive, count: counts.active },
      { id: "inbox", label: t.projInbox, count: counts.inbox },
    ];
    filtersEl.innerHTML = filterDefs
      .map(
        (f) => `
          <button class="prj-pill ${this._filter === f.id ? "active" : ""}" data-pfilter="${f.id}" aria-pressed="${this._filter === f.id}">
            <span>${esc(f.label)}</span>
            <span class="t3-num t3-muted">${f.count}</span>
          </button>
        `
      )
      .join("");
    filtersEl.querySelectorAll("[data-pfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._filter = btn.dataset.pfilter;
        this._maybeRender(true);
      });
    });

    const q = this._query.trim().toLowerCase();
    const visible = rows.filter((r) => {
      if (this._filter === "active" && !(r.running > 0 || r.waiting > 0)) return false;
      if (this._filter === "inbox" && !(r.inbox > 0)) return false;
      if (q && !(r.project || "").toLowerCase().includes(q)) return false;
      return true;
    });

    const maxTotal = Math.max(1, ...rows.map((r) => Number(r.total || 0)));
    const bodyEl = this.shadowRoot.querySelector(".prj-body");

    const shown = this._cap(visible, 4);
    const tableHtml = shown.length
      ? `
        <table class="prj-table">
          <thead>
            <tr>
              <th>${esc(t.colProject)}</th>
              <th>${esc(t.colState)}</th>
              <th class="center">${esc(t.colRunning)}</th>
              <th class="center">${esc(t.colInbox)}</th>
              <th class="right">${esc(t.colSessions)}</th>
              <th class="right">${esc(t.colLastActivity)}</th>
            </tr>
          </thead>
          <tbody>
            ${shown
              .map((r) => {
                let tone = "neutral";
                let stateLabel = t.projStateIdle;
                if (r.waiting > 0) {
                  tone = "amber";
                  stateLabel = t.projStateWaiting;
                } else if (r.running > 0) {
                  tone = "green";
                  stateLabel = t.projStateWorking;
                } else if (r.failed > 0) {
                  tone = "red";
                  stateLabel = t.projStateFailed;
                }
                const pct = Math.max(6, Math.round((Number(r.total || 0) / maxTotal) * 100));
                const ago = fmtAgo(r.last_activity, lang);

                return `
                  <tr class="prj-row">
                    <td class="prj-c-name">
                      <div class="prj-name">
                        <span class="t3-dot tone-${tone}"></span>
                        <span class="prj-name-txt" title="${esc(r.project)}">${esc(r.project)}</span>
                      </div>
                    </td>
                    <td class="prj-c-state">
                      <span class="t3-badge tone-${tone}">${esc(stateLabel)}</span>
                    </td>
                    <td class="prj-center t3-num prj-c-run${r.running > 0 ? "" : " prj-empty"}">
                      ${r.running > 0 ? `<span class="t3-badge tone-green" title="${esc(t.colRunning)}">${r.running}</span>` : `<span class="t3-muted">—</span>`}
                    </td>
                    <td class="prj-center t3-num prj-c-inbox${r.inbox > 0 ? "" : " prj-empty"}">
                      ${r.inbox > 0 ? `<span class="t3-badge tone-blue" title="${esc(t.colInbox)}">${r.inbox}</span>` : `<span class="t3-muted">—</span>`}
                    </td>
                    <td class="prj-right t3-num prj-c-total">
                      <div class="prj-total-cell">
                        <div class="prj-minibar"><div class="prj-minibar-fill" style="width:${pct}%"></div></div>
                        <ha-icon class="prj-total-lbl" icon="mdi:forum-outline" title="${esc(t.colSessions)}"></ha-icon><strong>${Number(r.total || 0)}</strong>
                      </div>
                    </td>
                    <td class="prj-right t3-muted t3-num prj-c-ago" style="font-size: 12px;">
                      ${esc(ago || "—")}
                    </td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      `
      : `
        <div class="t3-empty">
          <div class="t3-icon-circle tone-neutral"><ha-icon icon="mdi:folder-search-outline"></ha-icon></div>
          <div class="t3-empty-sub">${esc(t.projEmpty)}</div>
        </div>
      `;

    const idleCount = Math.max(0, totalProjects - rows.length);
    const footerHtml =
      idleCount > 0
        ? `<div class="prj-footer"><ha-icon icon="mdi:folder-outline"></ha-icon><span>${esc(t.projMoreIdle(idleCount))}</span></div>`
        : "";

    bodyEl.innerHTML = `${tableHtml}${footerHtml}`;
  }
}

/* ============================================================================
 * 7. t3code-providers-card
 * ========================================================================== */
class T3ProvidersCard extends T3BaseCard {
  getCardSize() {
    return 3;
  }

  _signature(hub) {
    return hub.providers
      .map((eid) => {
        const s = this._hass?.states?.[eid];
        return s ? `${eid}:${s.state}:${s.last_updated || ""}:${JSON.stringify(s.attributes || {})}` : `${eid}:missing`;
      })
      .join("|");
  }

  _extraStyles() {
    return `
      .prv-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .prv-row {
        padding: 10px 12px;
        border-radius: 12px;
        background: var(--t3-surface);
        cursor: pointer;
        transition: background 0.12s ease;
      }

      .prv-row:hover {
        background: var(--t3-surface-hover);
      }

      .prv-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px 10px;
      }

      .prv-left {
        display: flex;
        align-items: center;
        gap: 11px;
        min-width: 0;
        flex: 1 1 170px;
      }

      .prv-top > .t3-badge {
        margin-left: auto;
      }

      .prv-info {
        min-width: 0;
        flex: 1;
      }

      .prv-name-row {
        display: flex;
        align-items: center;
        gap: 7px;
        flex-wrap: wrap;
        margin-bottom: 2px;
      }

      .prv-name {
        font-size: 14px;
        font-weight: 500;
        color: var(--primary-text-color);
      }

      .prv-sub {
        display: flex;
        align-items: center;
        gap: 7px;
        font-size: 13px;
        color: var(--secondary-text-color);
      }

      .prv-msg {
        margin-top: 8px;
        padding: 7px 10px;
        border-radius: 8px;
        font-size: 12px;
        line-height: 1.35;
        display: flex;
        align-items: flex-start;
        gap: 7px;
        color: var(--primary-text-color);
        background: color-mix(in srgb, var(--tone) 10%, transparent);
      }

      .prv-msg ha-icon {
        --mdc-icon-size: 16px;
        margin-top: 1px;
        flex-shrink: 0;
        color: var(--tone);
      }
    `;
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const t = I18N[lang];
    const all = hub.providers.map((eid) => this._hass?.states?.[eid]).filter(Boolean);

    if (all.length === 0) {
      this._ensureChrome(`
        <ha-card>
          <div class="t3-wrap">
            <div class="t3-empty">
              <div class="t3-icon-circle tone-neutral"><ha-icon icon="mdi:server-off"></ha-icon></div>
              <div class="t3-empty-sub">${esc(t.noProviders)}</div>
            </div>
          </div>
        </ha-card>
      `);
      return;
    }

    const order = { error: 0, warning: 1, ready: 2, disabled: 3 };
    // Sort before cutting the list, so max_items never hides a failing provider.
    all.sort((a, b) => {
      const oa = order[a.state] ?? 4;
      const ob = order[b.state] ?? 4;
      if (oa !== ob) return oa - ob;
      const na = a.attributes?.displayName || a.attributes?.friendly_name || a.entity_id;
      const nb = b.attributes?.displayName || b.attributes?.friendly_name || b.entity_id;
      return String(na).localeCompare(String(nb));
    });
    const states = this._cap(all, 2);

    const toneMap = {
      ready: "green",
      warning: "amber",
      error: "red",
      disabled: "neutral",
    };
    // Offline the entity loses its attributes: its friendly name is then
    // "<server> Provider <name>"; keep only the provider's name.
    const device = this._hass?.devices?.[hub.deviceId];
    const deviceName = device?.name_by_user || device?.name || "";
    const cleanName = (raw) => {
      let n = String(raw || "");
      if (deviceName && n.startsWith(`${deviceName} `)) n = n.slice(deviceName.length + 1);
      return n.replace(/^(Provider|Proveedor)\s+/i, "");
    };
    const iconMap = {
      ready: "mdi:check-circle-outline",
      warning: "mdi:alert-outline",
      error: "mdi:close-circle-outline",
      disabled: "mdi:pause-circle-outline",
    };

    this._ensureChrome(`
      <ha-card>
        <div class="t3-wrap">
          <div class="prv-list">
            ${states
              .map((s) => {
                const st = s.state;
                const attrs = s.attributes || {};
                const tone = toneMap[st] || "neutral";
                const icon = iconMap[st] || "mdi:help-circle-outline";
                const label = t.providerStatuses[st] || st;
                const name = attrs.displayName || cleanName(attrs.friendly_name) || s.entity_id;
                const ver = attrs.version || "";
                const totalSessions = Number(attrs.sessions || 0);
                const runSessions = Number(attrs.running_sessions || 0);
                const showMsg = attrs.message && st !== "ready";

                return `
                  <div class="prv-row" data-action="more-info" data-entity-id="${esc(s.entity_id)}">
                    <div class="prv-top">
                      <div class="prv-left">
                        <div class="prv-info">
                          <div class="prv-name-row">
                            <span class="prv-name">${esc(name)}</span>
                            ${ver ? `<span class="t3-chip t3-mono">${esc(ver)}</span>` : ""}
                          </div>
                          <div class="prv-sub t3-num">
                            <span>${totalSessions === 1 ? esc(t.sessionOne) : `${totalSessions} ${esc(t.sessions)}`}${
                              runSessions > 0 ? ` · ${esc(t.runningCount(runSessions))}` : ""
                            }</span>
                          </div>
                        </div>
                      </div>
                      <span class="t3-badge tone-${tone}">${esc(label)}</span>
                    </div>
                    ${
                      showMsg
                        ? `<div class="prv-msg tone-${tone}"><ha-icon icon="${icon}"></ha-icon><span>${esc(attrs.message)}</span></div>`
                        : ""
                    }
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>
      </ha-card>
    `);
    this._bindClicks(this.shadowRoot);
  }
}

/* ============================================================================
 * Shared bits for the usage-focused cards (tokens, summary, daily chart)
 * ========================================================================== */
const USAGE_TEXT = {
  en: {
    tokens: "tokens",
    thisMonth: "this month",
    today: "today",
    sessions: (n) => (Number(n) === 1 ? "1 session" : `${n} sessions`),
    cacheHit: (pct) => `${pct} cache hit rate`,
    input: "Input",
    output: "Output",
    cacheRead: "Cache read",
    cacheWrite: "Cache write",
    split: "Token mix",
    perDay: "Per day",
    byModel: "By model",
    others: "Others",
    spent: "Spent this month",
    forecast: "Month-end estimate",
    dailyAvg: "Daily average this month",
    todayLabel: "Today",
    monthTokens: "Tokens this month",
    average: (n) => `${n}-day average`,
    lastDays: (n) => `Last ${n} days`,
    noData: "No usage data yet",
    peak: "Peak",
    total: "Total",
    saved: "Offline · saved data",
    loadingSaved: "Loading saved data…",
  },
  es: {
    tokens: "tokens",
    thisMonth: "este mes",
    today: "hoy",
    sessions: (n) => (Number(n) === 1 ? "1 sesión" : `${n} sesiones`),
    cacheHit: (pct) => `${pct} de aciertos de caché`,
    input: "Entrada",
    output: "Salida",
    cacheRead: "Lectura de caché",
    cacheWrite: "Escritura de caché",
    split: "Reparto de tokens",
    perDay: "Por día",
    byModel: "Por modelo",
    others: "Otros",
    spent: "Gastado este mes",
    forecast: "Estimación a fin de mes",
    dailyAvg: "Media diaria del mes",
    todayLabel: "Hoy",
    monthTokens: "Tokens este mes",
    average: (n) => `media de ${n} días`,
    lastDays: (n) => `Últimos ${n} días`,
    noData: "Aún no hay datos de uso",
    peak: "Máximo",
    total: "Total",
    saved: "Sin conexión · datos guardados",
    loadingSaved: "Cargando datos guardados…",
  },
};

const SPLIT_COLORS = {
  input: "#3b82f6",
  output: "#a855f7",
  cache_read: "#14b8a6",
  cache_write: "#f59e0b",
};

const USAGE_STYLES = `
  .use-hero { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .use-hero-num { font-size: 30px; font-weight: 500; line-height: 1.1; color: var(--primary-text-color); }
  .use-hero-unit { font-size: 14px; color: var(--secondary-text-color); }
  .use-hero-sub { margin-top: 4px; font-size: 13px; color: var(--secondary-text-color); }
  .use-section + .use-section, .use-hero-block + .use-section {
    margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--t3-divider);
  }
  .use-stack { height: 8px; border-radius: 999px; background: var(--t3-surface);
    overflow: hidden; display: flex; gap: 2px; margin-bottom: 10px; }
  .use-legend { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 8px 18px; }
  .use-legend-item { display: flex; align-items: center; gap: 8px; font-size: 13px; min-width: 0; }
  .use-legend-item .t3-dot { flex-shrink: 0; }
  .use-legend-item .lbl { color: var(--secondary-text-color); white-space: nowrap;
    overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .use-legend-item .val { margin-left: auto; font-weight: 500; color: var(--primary-text-color); flex-shrink: 0; }
  .use-legend-item .pct { font-size: 12px; color: var(--secondary-text-color); min-width: 30px;
    text-align: right; flex-shrink: 0; }
  .use-rows { display: flex; flex-direction: column; gap: 10px; }
  .use-row-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 5px; font-size: 13px; }
  .use-row-name { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .use-row-name span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .use-row-top > .t3-num { white-space: nowrap; flex-shrink: 0; }
  .use-track { height: 6px; border-radius: 999px; background: var(--t3-surface); overflow: hidden; }
  .use-fill { height: 100%; border-radius: 999px; }
  .use-chart { position: relative; }
  .use-chart svg { display: block; width: 100%; height: var(--use-chart-h, 140px); overflow: visible; }
  .use-chart rect.bar { fill: var(--use-bar, var(--t3-blue)); opacity: 0.85; }
  .use-chart rect.bar.today { opacity: 1; fill: var(--use-bar-today, var(--use-bar, var(--t3-blue))); }
  .use-chart rect.bar:hover { opacity: 1; }
  .use-chart line.avg { stroke: var(--secondary-text-color); stroke-dasharray: 4 4; stroke-width: 1; opacity: 0.7; }
  .use-axis { display: flex; justify-content: space-between; margin-top: 6px; font-size: 12px; color: var(--secondary-text-color); }
  .use-chart-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap;
    gap: 2px 10px; margin-bottom: 10px; font-size: 13px; color: var(--secondary-text-color); }
  .use-chart-head > span { white-space: nowrap; }
  .use-chart-head strong { color: var(--primary-text-color); font-weight: 500; }
  .use-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 16px; }
  @container (min-width: 620px) { .use-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  .use-stat { display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; margin: 0 -10px;
    border-radius: 8px; cursor: pointer; min-width: 0; }
  .use-stat:hover { background: var(--t3-surface-hover); }
  .use-stat-label { font-size: 13px; line-height: 1.3; color: var(--secondary-text-color); }
  .use-stat-value { font-size: 22px; font-weight: 500; line-height: 1.2; color: var(--primary-text-color); white-space: nowrap; }
  .use-saved { margin-bottom: 12px; }
  :host([compact]) .use-hero-num { font-size: 24px; }
  :host([compact]) .use-stat { padding: 4px 10px; }
  :host([compact]) .use-stat-value { font-size: 18px; }
`;

function usageText(hass) {
  return USAGE_TEXT[getLang(hass)];
}

function numState(stateObj) {
  if (!stateObj || stateObj.state === "unavailable" || stateObj.state === "unknown") return null;
  const n = Number(stateObj.state);
  return Number.isFinite(n) ? n : null;
}

function isoDay(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function fmtDay(day, lang) {
  const date = new Date(`${day}T12:00:00`);
  try {
    return date.toLocaleDateString(lang === "es" ? "es-ES" : "en-US", { month: "short", day: "numeric" });
  } catch {
    return day.slice(5);
  }
}

/** Today as YYYY-MM-DD in Home Assistant's time zone (the days the statistics use). */
function todayKey(hass) {
  const tz = hass?.config?.time_zone;
  return tz ? dayInZone(Date.now(), tz) : isoDay(new Date());
}

/**
 * The last day of saved statistics: the T3 server's "today", which can be a
 * day off Home Assistant's when the two run in different time zones.
 */
function savedLastDay(byDay, hass) {
  const today = todayKey(hass);
  const newest = Object.keys(byDay || {}).sort().pop();
  if (!newest) return today;
  const gap = Math.abs(Date.parse(`${newest}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`));
  return gap <= 86400000 ? newest : today;
}

/** Continuous series for the last `days` days ending `endDay` (missing days are 0). */
function dailySeries(byDay, days, endDay) {
  const out = [];
  const end = /^\d{4}-\d{2}-\d{2}$/.test(String(endDay)) ? String(endDay) : isoDay(new Date());
  const [y, m, d] = end.split("-").map(Number);
  for (let i = days - 1; i >= 0; i--) {
    const key = new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10);
    out.push([key, Number((byDay || {})[key] || 0)]);
  }
  return out;
}

function barChartHtml(series, { fmt, lang, showAverage = true, title = "" }) {
  if (!series.length) return "";
  const max = Math.max(...series.map(([, v]) => v), 0);
  const n = series.length;
  const w = 10;
  const h = 100;
  // The series ends today.
  const lastDay = series[n - 1][0];
  // Average over every day shown (idle days count), like the daily average sensor.
  const avg = series.reduce((a, [, v]) => a + v, 0) / n;
  const bars = series
    .map(([day, v], i) => {
      // A hairline keeps tiny days visible without inflating them.
      const bh = max > 0 ? Math.max(v > 0 ? 0.6 : 0, (v / max) * h) : 0;
      return `<rect class="bar${day === lastDay ? " today" : ""}" x="${i * w + 1.5}" y="${(h - bh).toFixed(2)}" width="${w - 3}" height="${bh.toFixed(2)}" rx="1.5"><title>${esc(fmtDay(day, lang))}: ${esc(fmt(v))}</title></rect>`;
    })
    .join("");
  const avgLine =
    showAverage && avg > 0 && max > 0
      ? `<line class="avg" x1="0" x2="${n * w}" y1="${(h - (avg / max) * h).toFixed(2)}" y2="${(h - (avg / max) * h).toFixed(2)}" vector-effect="non-scaling-stroke"></line>`
      : "";
  const ut = USAGE_TEXT[lang];
  return `
    <div class="use-chart">
      <div class="use-chart-head">
        <span>${esc(title)}</span>
        <span>${esc(ut.peak)} <strong class="t3-num">${esc(fmt(max))}</strong>${
          showAverage && avg > 0 ? ` · ${esc(ut.average(n))} <strong class="t3-num">${esc(fmt(avg))}</strong>` : ""
        }</span>
      </div>
      <svg viewBox="0 0 ${n * w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(title)}">${bars}${avgLine}</svg>
      <div class="use-axis"><span>${esc(fmtDay(series[0][0], lang))}</span><span>${esc(fmtDay(series[n - 1][0], lang))}</span></div>
    </div>
  `;
}

function rankedRowsHtml(entries, { fmt, maxItems, othersLabel }) {
  const sorted = entries
    .map(([k, v]) => [k, Number(v || 0)])
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((a, [, v]) => a + v, 0);
  const top = sorted.slice(0, maxItems);
  const rest = sorted.slice(maxItems).reduce((a, [, v]) => a + v, 0);
  if (rest > 0) top.push([othersLabel, rest]);
  return `<div class="use-rows">${top
    .map(([name, v]) => {
      const color = name === othersLabel ? OTHERS_COLOR : seriesColor(name);
      const pct = total > 0 ? (v / total) * 100 : 0;
      return `
        <div>
          <div class="use-row-top">
            <div class="use-row-name"><span class="t3-dot" style="background:${color}"></span><span class="${name === othersLabel ? "t3-muted" : "t3-mono"}">${esc(name)}</span></div>
            <div class="t3-num"><strong>${esc(fmt(v))}</strong> <span class="t3-muted">${Math.round(pct)}%</span></div>
          </div>
          <div class="use-track"><div class="use-fill" style="width:${Math.max(2, pct).toFixed(1)}%;background:${color}"></div></div>
        </div>`;
    })
    .join("")}</div>`;
}

function emptyCardHtml(icon, text) {
  return `
    <ha-card>
      <div class="t3-wrap">
        <div class="t3-empty">
          <div class="t3-icon-circle tone-neutral"><ha-icon icon="${icon}"></ha-icon></div>
          <div class="t3-empty-title">${esc(text)}</div>
        </div>
      </div>
    </ha-card>`;
}

/* ----------------------------------------------------------------------------
 * Saved data: while the server is offline the usage sensors are unavailable
 * (and lose their attributes), so the usage cards read the daily statistics
 * Home Assistant keeps in its database instead.
 * -------------------------------------------------------------------------- */
const STAT_IDS_STORAGE = "t3code-statistic-ids";
const STAT_IDS = {};
const SAVED_DAILY = new Map();
const SAVED_TTL_MS = 10 * 60 * 1000;
const SAVED_RETRY_MS = 30 * 1000;
const SAVED_TIMEOUT_MS = 20 * 1000;

function storedStatIds() {
  try {
    return JSON.parse(localStorage.getItem(STAT_IDS_STORAGE) || "{}") || {};
  } catch {
    return {};
  }
}

/** Remember the statistic ids the sensors expose while they are online. */
function rememberStatIds(hass, hub) {
  if (!hub?.deviceId) return;
  const ids = {
    cost: getStateObj(hass, hub, "cost_month")?.attributes?.statistic_id,
    tokens: getStateObj(hass, hub, "tokens_month")?.attributes?.statistic_id,
  };
  const known = STAT_IDS[hub.deviceId] || {};
  if ((!ids.cost || ids.cost === known.cost) && (!ids.tokens || ids.tokens === known.tokens)) return;
  STAT_IDS[hub.deviceId] = { ...known, ...Object.fromEntries(Object.entries(ids).filter(([, v]) => v)) };
  try {
    localStorage.setItem(
      STAT_IDS_STORAGE,
      JSON.stringify({ ...storedStatIds(), [hub.deviceId]: STAT_IDS[hub.deviceId] })
    );
  } catch {
    /* Storage can be blocked; the ids are found again below. */
  }
}

/** Number of T3 Code servers Home Assistant knows (from the entity registry). */
function hubCount(hass) {
  const hubs = new Set();
  for (const entry of Object.values(hass?.entities || {})) {
    if (entry?.platform === CARD_PREFIX && entry.translation_key === "running_sessions" && entry.device_id) {
      hubs.add(entry.device_id);
    }
  }
  return hubs.size;
}

async function findStatisticId(hass, hub, metric) {
  const suffix = metric === "tokens" ? "_daily_tokens" : "_daily_cost";
  const list = await hass.callWS({ type: "recorder/list_statistic_ids", statistic_type: "sum" });
  const mine = (list || []).filter(
    (s) => s?.source === CARD_PREFIX && String(s.statistic_id || "").endsWith(suffix)
  );
  if (!mine.length) return null;
  // One server: its statistic is the only one.
  if (hubCount(hass) <= 1 && mine.length === 1) return mine[0].statistic_id;
  // Several servers: the statistic is named "<entry title> daily cost|tokens";
  // only a title no other server shares identifies it.
  const entryId = hass.devices?.[hub.deviceId]?.config_entries?.[0];
  try {
    const entries = (await hass.callWS({ type: "config_entries/get", domain: CARD_PREFIX })) || [];
    const title = entries.find((e) => e.entry_id === entryId)?.title;
    if (!title || entries.filter((e) => e.title === title).length > 1) return null;
    const hits = mine.filter((s) => s.name === `${title} daily ${metric}`);
    if (hits.length === 1) return hits[0].statistic_id;
  } catch {
    /* Not allowed for this user; there is no safe guess. */
  }
  return null;
}

async function statisticIdFor(hass, hub, metric) {
  const known = STAT_IDS[hub.deviceId]?.[metric] || storedStatIds()[hub.deviceId]?.[metric];
  if (known) return known;
  const found = await findStatisticId(hass, hub, metric);
  // Remember it for the other cards (not in localStorage: only ids the
  // sensors reported themselves are kept across reloads).
  if (found) STAT_IDS[hub.deviceId] = { ...(STAT_IDS[hub.deviceId] || {}), [metric]: found };
  return found;
}

function dayInZone(ms, timeZone) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(ms));
  } catch {
    return isoDay(new Date(ms));
  }
}

async function loadSavedDaily(hass, hub, metric, days, explicitId) {
  const id = explicitId || (await statisticIdFor(hass, hub, metric));
  if (!id) return null;
  const now = new Date();
  // The chart range, and at least this month (for the month totals).
  // One spare day covers a browser in another time zone than Home Assistant.
  const start = new Date(now.getFullYear(), now.getMonth(), Math.min(1, now.getDate() - days + 1) - 1);
  const res = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: start.toISOString(),
    statistic_ids: [id],
    period: "day",
    types: ["change"],
  });
  const byDay = {};
  for (const row of res?.[id] || []) {
    const ms = typeof row.start === "number" ? row.start : Date.parse(row.start);
    const value = Number(row.change);
    if (Number.isFinite(ms) && Number.isFinite(value)) {
      byDay[dayInZone(ms, hass.config?.time_zone)] = value;
    }
  }
  return Object.keys(byDay).length ? byDay : null;
}

/**
 * The saved per-day values of `metric`, shared by every card on the page.
 * Returns `{ done, byDay }`; the card re-renders when a pending load ends.
 */
function savedDaily(card, hub, metric, days) {
  const explicitId = card._config?.statistic_id || "";
  const key = `${hub.deviceId}|${metric}|${days}|${explicitId}`;
  let entry = SAVED_DAILY.get(key);
  const age = entry ? Date.now() - entry.at : 0;
  if (!entry || (entry.done && age > (entry.failed ? SAVED_RETRY_MS : SAVED_TTL_MS))) {
    entry = { at: Date.now(), done: false, failed: false, byDay: null, waiters: new Set() };
    SAVED_DAILY.set(key, entry);
    const current = entry;
    // callWS has no timeout of its own; a busy recorder must not leave the
    // card on "Loading" for good.
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("timeout")), SAVED_TIMEOUT_MS);
    });
    Promise.race([loadSavedDaily(card._hass, hub, metric, days, explicitId), timeout])
      .then((byDay) => {
        current.byDay = byDay;
      })
      .catch(() => {
        current.byDay = null;
        current.failed = true;
      })
      .finally(() => {
        clearTimeout(timer);
        current.done = true;
        current.at = Date.now();
        const waiters = [...current.waiters];
        current.waiters.clear();
        waiters.forEach((wake) => wake());
      });
  }
  if (!entry.done) entry.waiters.add(() => card.isConnected && card._maybeRender(true));
  return entry;
}

/** Month total, today and the daily average/forecast from saved per-day values. */
function savedMonth(byDay, today) {
  const [y, m, d] = today.split("-").map(Number);
  const month = today.slice(0, 7);
  const total = Object.entries(byDay || {})
    .filter(([day]) => day.startsWith(month))
    .reduce((acc, [, v]) => acc + v, 0);
  const avg = total / Math.max(1, d);
  const monthDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { total, today: Number(byDay?.[today] || 0), avg, forecast: avg * monthDays };
}

function savedBadgeHtml(ut) {
  return `<div class="use-saved"><span class="t3-badge tone-amber">${esc(ut.saved)}</span></div>`;
}

/**
 * Shared offline path of the usage cards: render `build(byDay)` from the saved
 * statistics, a loading note while they load, or the plain offline card.
 */
function renderSaved(card, hub, metric, days, build) {
  const ut = usageText(card._hass);
  const saved = savedDaily(card, hub, metric, days);
  if (!saved.done) {
    card._ensureChrome(emptyCardHtml("mdi:database-clock-outline", ut.loadingSaved));
    return;
  }
  if (!saved.byDay) {
    card._renderOfflineEmpty();
    if (saved.failed && !card._savedRetry) {
      // Nothing re-renders an offline card on its own: try again later.
      card._savedRetry = setTimeout(() => {
        card._savedRetry = null;
        if (card.isConnected) card._maybeRender(true);
      }, SAVED_RETRY_MS + 1000);
    }
    return;
  }
  card._ensureChrome(build(saved.byDay));
  card._bindClicks(card.shadowRoot);
}

/* ============================================================================
 * 8. t3code-tokens-card
 * ========================================================================== */
class T3TokensCard extends T3BaseCard {
  getCardSize() {
    return 5;
  }

  _key() {
    return this._config.period === "today" ? "tokens_today" : "tokens_month";
  }

  _primaryKey() {
    return this._key();
  }

  _signature(hub) {
    return entityStateSig(this._hass, hub, [this._key(), "tokens_month"]);
  }

  _renderOffline(hub) {
    const lang = getLang(this._hass);
    const ut = usageText(this._hass);
    const cfg = this._config;
    const days = clampNumber(cfg.days, 7, 60, 30);
    const fmt = (v) => fmtCompact(v, lang);
    renderSaved(this, hub, "tokens", days, (byDay) => {
      const month = savedMonth(byDay, savedLastDay(byDay, this._hass));
      const total = cfg.period === "today" ? month.today : month.total;
      const chart =
        cfg.show_chart !== false
          ? `<div class="use-section" style="--use-bar:${esc(cssColor(cfg.color) || "var(--t3-purple)")}">${barChartHtml(
              dailySeries(byDay, days, savedLastDay(byDay, this._hass)),
              { fmt, lang, title: `${ut.perDay} · ${ut.lastDays(days)}` }
            )}</div>`
          : "";
      return `<ha-card><div class="t3-wrap">${savedBadgeHtml(ut)}
        <div class="use-hero-block">
          <div class="use-hero"><span class="use-hero-num t3-num">${esc(fmt(total))}</span><span class="use-hero-unit">${esc(ut.tokens)}</span></div>
          <div class="use-hero-sub">${esc(cfg.period === "today" ? ut.today : ut.thisMonth)}</div>
        </div>${chart}</div></ha-card>`;
    });
  }

  _extraStyles() {
    return USAGE_STYLES;
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const ut = usageText(this._hass);
    const cfg = this._config;
    rememberStatIds(this._hass, hub);
    const obj = getStateObj(this._hass, hub, this._key());
    const total = numState(obj);
    if (total === null) {
      this._ensureChrome(emptyCardHtml("mdi:counter", ut.noData));
      return;
    }
    const a = obj.attributes || {};
    const fmt = (v) => fmtCompact(v, lang);
    const subParts = [cfg.period === "today" ? ut.today : ut.thisMonth];
    if (a.sessions) subParts.push(ut.sessions(a.sessions));
    const hero = `
      <div class="use-hero-block" data-action="more-info" data-entity-id="${esc(obj.entity_id)}" style="cursor:pointer">
        <div class="use-hero"><span class="use-hero-num t3-num">${esc(fmt(total))}</span><span class="use-hero-unit">${esc(ut.tokens)}</span></div>
        <div class="use-hero-sub">${esc(subParts.join(" · "))}</div>
      </div>`;

    let split = "";
    if (cfg.show_split !== false) {
      const parts = [
        ["input", ut.input, Number(a.input_tokens || 0)],
        ["output", ut.output, Number(a.output_tokens || 0)],
        ["cache_read", ut.cacheRead, Number(a.cache_read_tokens || 0)],
        ["cache_write", ut.cacheWrite, Number(a.cache_write_tokens || 0)],
      ];
      const sum = parts.reduce((acc, [, , v]) => acc + v, 0);
      if (sum > 0) {
        split = `
          <div class="use-section">
            <div class="t3-section-label">${esc(ut.split)}</div>
            <div class="use-stack">${parts
              .filter(([, , v]) => v > 0)
              .map(([k, , v]) => `<div style="width:${((v / sum) * 100).toFixed(2)}%;background:${SPLIT_COLORS[k]}"></div>`)
              .join("")}</div>
            <div class="use-legend">${parts
              .map(
                ([k, label, v]) => `
                <div class="use-legend-item t3-num">
                  <span class="t3-dot" style="background:${SPLIT_COLORS[k]}"></span>
                  <span class="lbl">${esc(label)}</span>
                  <span class="val">${esc(fmt(v))}</span>
                  <span class="pct">${Math.round((v / sum) * 100)}%</span>
                </div>`
              )
              .join("")}</div>
          </div>`;
      }
    }

    let chart = "";
    if (cfg.show_chart !== false) {
      const month = getStateObj(this._hass, hub, "tokens_month")?.attributes || {};
      const byDay = month.tokens_history || month.tokens_by_day;
      const days = clampNumber(cfg.days, 7, 60, 30);
      if (byDay && Object.keys(byDay).length) {
        const bar = esc(cssColor(cfg.color) || "var(--t3-purple)");
        chart = `<div class="use-section" style="--use-bar:${bar}">${barChartHtml(dailySeries(byDay, days, month.usage_day || todayKey(this._hass)), {
          fmt,
          lang,
          title: `${ut.perDay} · ${ut.lastDays(days)}`,
        })}</div>`;
      }
    }

    let models = "";
    if (cfg.show_models !== false && a.tokens_by_model && Object.keys(a.tokens_by_model).length) {
      models = `
        <div class="use-section">
          <div class="t3-section-label">${esc(ut.byModel)}</div>
          ${rankedRowsHtml(Object.entries(a.tokens_by_model), {
            fmt,
            maxItems: this._preview ? 3 : Number(cfg.max_models || 5),
            othersLabel: ut.others,
          })}
        </div>`;
    }

    this._ensureChrome(`<ha-card><div class="t3-wrap">${hero}${split}${chart}${models}</div></ha-card>`);
    this._bindClicks(this.shadowRoot);
  }
}

/* ============================================================================
 * 9. t3code-summary-card: spent / forecast / daily average / today
 * ========================================================================== */
class T3SummaryCard extends T3BaseCard {
  getCardSize() {
    return 2;
  }

  _keys() {
    return this._config.metric === "tokens"
      ? ["tokens_month", "tokens_today"]
      : ["cost_month", "cost_month_projected", "cost_daily_average", "cost_today"];
  }

  _primaryKey() {
    return this._keys()[0];
  }

  _signature(hub) {
    return entityStateSig(this._hass, hub, this._keys());
  }

  _extraStyles() {
    return USAGE_STYLES;
  }

  _statsHtml(stats, badge = "") {
    return `
      <ha-card><div class="t3-wrap">${badge}<div class="use-stats">
        ${stats
          .map(
            ([label, value, , , obj]) => `
            <div class="use-stat"${obj ? ` data-action="more-info" data-entity-id="${esc(obj.entity_id || "")}"` : ' style="cursor:default"'}>
              <div class="use-stat-label">${esc(label)}</div>
              <div class="use-stat-value t3-num">${esc(value)}</div>
            </div>`
          )
          .join("")}
      </div></div></ha-card>`;
  }

  _renderOffline(hub) {
    const lang = getLang(this._hass);
    const ut = usageText(this._hass);
    const tokens = this._config.metric === "tokens";
    const fmt = (v) => (tokens ? fmtCompact(v, lang) : fmtUsd(v, lang));
    renderSaved(this, hub, tokens ? "tokens" : "cost", 31, (byDay) => {
      const m = savedMonth(byDay, savedLastDay(byDay, this._hass));
      return this._statsHtml(
        [
          [tokens ? ut.monthTokens : ut.spent, fmt(m.total), tokens ? "mdi:counter" : "mdi:cash-multiple", "tone-blue"],
          [ut.forecast, fmt(m.forecast), "mdi:trending-up", "tone-amber"],
          [ut.dailyAvg, fmt(m.avg), "mdi:calendar-blank", "tone-teal"],
          [ut.todayLabel, fmt(m.today), "mdi:calendar-today", "tone-green"],
        ],
        savedBadgeHtml(ut)
      );
    });
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const ut = usageText(this._hass);
    rememberStatIds(this._hass, hub);
    const get = (k) => getStateObj(this._hass, hub, k);
    let stats;
    if (this._config.metric === "tokens") {
      const month = get("tokens_month");
      const today = get("tokens_today");
      const total = numState(month);
      const now = new Date();
      const elapsed = now.getDate();
      const monthDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const avg = total !== null ? total / Math.max(1, elapsed) : null;
      const fmt = (v) => (v === null ? "—" : fmtCompact(v, lang));
      stats = [
        [ut.monthTokens, fmt(total), "mdi:counter", "tone-blue", month],
        [ut.forecast, fmt(avg === null ? null : avg * monthDays), "mdi:trending-up", "tone-amber", month],
        [ut.dailyAvg, fmt(avg), "mdi:calendar-blank", "tone-teal", month],
        [ut.todayLabel, fmt(numState(today)), "mdi:calendar-today", "tone-green", today],
      ];
    } else {
      const fmt = (o) => (numState(o) === null ? "—" : fmtUsd(numState(o), lang));
      stats = [
        [ut.spent, fmt(get("cost_month")), "mdi:cash-multiple", "tone-blue", get("cost_month")],
        [ut.forecast, fmt(get("cost_month_projected")), "mdi:trending-up", "tone-amber", get("cost_month_projected")],
        [ut.dailyAvg, fmt(get("cost_daily_average")), "mdi:calendar-blank", "tone-teal", get("cost_daily_average")],
        [ut.todayLabel, fmt(get("cost_today")), "mdi:calendar-today", "tone-green", get("cost_today")],
      ];
    }
    if (stats.every(([, , , , obj]) => !obj)) {
      this._ensureChrome(emptyCardHtml("mdi:cash-multiple", ut.noData));
      return;
    }
    this._ensureChrome(this._statsHtml(stats));
    this._bindClicks(this.shadowRoot);
  }
}

/* ============================================================================
 * 10. t3code-daily-chart-card: cost or tokens per day
 * ========================================================================== */
class T3DailyChartCard extends T3BaseCard {
  getCardSize() {
    return 3;
  }

  _key() {
    return this._config.metric === "tokens" ? "tokens_month" : "cost_month";
  }

  _primaryKey() {
    return this._key();
  }

  _signature(hub) {
    return entityStateSig(this._hass, hub, [this._key()]);
  }

  _extraStyles() {
    return USAGE_STYLES;
  }

  _renderOffline(hub) {
    const days = clampNumber(this._config.days, 7, 60, 30);
    const metric = this._config.metric === "tokens" ? "tokens" : "cost";
    renderSaved(this, hub, metric, days, (byDay) =>
      this._chartHtml(byDay, savedBadgeHtml(usageText(this._hass)), savedLastDay(byDay, this._hass))
    );
  }

  _render(hub) {
    const ut = usageText(this._hass);
    const cfg = this._config;
    rememberStatIds(this._hass, hub);
    const byTokens = cfg.metric === "tokens";
    const a = getStateObj(this._hass, hub, this._key())?.attributes || {};
    const byDay = byTokens ? a.tokens_history || a.tokens_by_day : a.cost_history || a.cost_by_day;
    if (!byDay || !Object.keys(byDay).length) {
      this._ensureChrome(emptyCardHtml("mdi:chart-bar", ut.noData));
      return;
    }
    this._ensureChrome(this._chartHtml(byDay, "", a.usage_day));
  }

  _chartHtml(byDay, badge = "", endDay = null) {
    const lang = getLang(this._hass);
    const ut = usageText(this._hass);
    const cfg = this._config;
    const byTokens = cfg.metric === "tokens";
    const days = clampNumber(cfg.days, 7, 60, 30);
    const fmt = (v) => (byTokens ? fmtCompact(v, lang) : fmtUsd(v, lang));
    const height = clampNumber(cfg.height, 80, 400, 140);
    const userColor = cssColor(cfg.color);
    const color = userColor ? `--use-bar:${esc(userColor)};` : byTokens ? "--use-bar: var(--t3-purple);" : "";
    return `
      <ha-card><div class="t3-wrap" style="--use-chart-h:${height}px;${color}">${badge}
        ${barChartHtml(dailySeries(byDay, days, endDay || todayKey(this._hass)), {
          fmt,
          lang,
          showAverage: cfg.show_average !== false,
          title: ut.lastDays(days),
        })}
      </div></ha-card>`;
  }
}

/* ============================================================================
 * Visual editors (Home Assistant renders these with ha-form)
 * ========================================================================== */
const EDITOR_TEXT = {
  en: {
    labels: {
      title: "Title",
      device_id: "T3 Code instance",
      period: "Period",
      metric: "Measure",
      max_models: "Models to list",
      show_models: "Show models",
      show_providers: "Show providers",
      show_cache: "Show cache",
      show_split: "Show token mix",
      show_chart: "Show per-day chart",
      show_average: "Show average line",
      show_waiting: "List waiting sessions",
      days: "Days to show",
      height: "Chart height (px)",
      color: "Bar colour",
      hide_when_empty: "Hide when there's nothing pending",
      source: "Sessions to list",
      appearance: "Style",
      compact: "Compact",
      max_items: "Maximum rows",
      statistic_id: "Statistic for offline data",
    },
    helpers: {
      title: "Optional heading shown at the top of the card.",
      device_id: "Only needed if you have more than one T3 Code server.",
      appearance: "Flat drops the shadow and border; transparent also the background (good inside Bubble Card pop-ups and stacks).",
      max_items: "Leave empty to show every row.",
      show_waiting: "Turn off when a Needs you card already lists them.",
      statistic_id: "Only if you renamed the server: e.g. t3code:my_pc_daily_cost.",
    },
    appearanceTitle: "Appearance",
    advancedTitle: "Advanced",
    options: {
      month: "This month", today: "Today", cost: "Cost", tokens: "Tokens",
      card: "Card", flat: "Flat", transparent: "Transparent",
      inbox: "Inbox", running: "Working", failed: "Failed",
    },
  },
  es: {
    labels: {
      title: "Título",
      device_id: "Instancia de T3 Code",
      period: "Periodo",
      metric: "Medida",
      max_models: "Modelos a mostrar",
      show_models: "Mostrar modelos",
      show_providers: "Mostrar proveedores",
      show_cache: "Mostrar caché",
      show_split: "Mostrar reparto de tokens",
      show_chart: "Mostrar gráfico por día",
      show_average: "Mostrar línea de media",
      show_waiting: "Listar sesiones en espera",
      days: "Días a mostrar",
      height: "Altura del gráfico (px)",
      color: "Color de las barras",
      hide_when_empty: "Ocultar cuando no haya nada pendiente",
      source: "Sesiones a listar",
      appearance: "Estilo",
      compact: "Compacta",
      max_items: "Máximo de filas",
      statistic_id: "Estadística para datos sin conexión",
    },
    helpers: {
      title: "Encabezado opcional en la parte superior de la tarjeta.",
      device_id: "Solo hace falta si tienes más de un servidor de T3 Code.",
      appearance: "Plana quita la sombra y el borde; transparente también el fondo (útil dentro de pop-ups de Bubble Card y pilas).",
      max_items: "Déjalo vacío para mostrar todas las filas.",
      show_waiting: "Desactívalo si ya hay una tarjeta Te necesita que las muestra.",
      statistic_id: "Solo si renombraste el servidor: p. ej. t3code:mi_pc_daily_cost.",
    },
    appearanceTitle: "Apariencia",
    advancedTitle: "Avanzado",
    options: {
      month: "Este mes", today: "Hoy", cost: "Coste", tokens: "Tokens",
      card: "Tarjeta", flat: "Plana", transparent: "Transparente",
      inbox: "Bandeja", running: "Trabajando", failed: "Fallidas",
    },
  },
};

/** A select field whose option labels follow Home Assistant's language. */
function selectField(name, values, tx) {
  return {
    name,
    selector: { select: { mode: "dropdown", options: values.map((value) => ({ value, label: tx.options[value] || value })) } },
  };
}

const F = {
  title: { name: "title", selector: { text: {} } },
  device: { name: "device_id", selector: { device: { filter: { integration: CARD_PREFIX } } } },
  period: (tx) => selectField("period", ["month", "today"], tx),
  metric: (tx) => selectField("metric", ["cost", "tokens"], tx),
  maxModels: { name: "max_models", selector: { number: { min: 1, max: SERIES_COLORS.length, mode: "box" } } },
  days: { name: "days", selector: { number: { min: 7, max: 60, mode: "slider" } } },
  bool: (name) => ({ name, selector: { boolean: {} } }),
  maxItems: { name: "max_items", selector: { number: { min: 1, max: 50, mode: "box" } } },
  // Home Assistant's colour picker; its names become theme colours (see cssColor).
  color: { name: "color", selector: { ui_color: {} } },
  statisticId: { name: "statistic_id", selector: { text: {} } },
};

/**
 * A colour from the card config: Home Assistant colour names ("red",
 * "deep-orange", "primary") become theme variables, CSS colours pass through.
 */
function cssColor(value) {
  const text = safeCssColor(value);
  if (/^[a-z]+(-[a-z]+)*$/.test(text) && text !== "none") return `var(--${text}-color, ${text})`;
  return text;
}

const LIST_CARDS = new Set([
  "T3AttentionCard",
  "T3StatusCard",
  "T3SessionsCard",
  "T3PrsCard",
  "T3ProjectsCard",
  "T3ProvidersCard",
]);

function appearanceSection(cls, tx) {
  return {
    type: "expandable",
    name: "",
    flatten: true,
    title: tx.appearanceTitle,
    icon: "mdi:palette-outline",
    schema: [
      selectField("appearance", ["card", "flat", "transparent"], tx),
      F.bool("compact"),
      ...(LIST_CARDS.has(cls) ? [F.maxItems] : []),
    ],
  };
}

function advancedSection(tx) {
  return { type: "expandable", name: "", flatten: true, title: tx.advancedTitle, icon: "mdi:cog-outline", schema: [F.statisticId] };
}

function editorForm(fields, cls, tx, extra = []) {
  return {
    schema: [F.title, ...fields, F.device, appearanceSection(cls, tx), ...extra],
    computeLabel: (schema) => tx.labels[schema.name] || schema.name,
    computeHelper: (schema) => tx.helpers[schema.name],
  };
}

/** Editors: (card class, editor text, current config) -> ha-form spec. Options that do nothing are left out. */
const CARD_EDITORS = {
  T3AttentionCard: (cls, tx) => editorForm([F.bool("hide_when_empty")], cls, tx),
  T3StatusCard: (cls, tx) => editorForm([F.bool("show_waiting")], cls, tx),
  T3UsageCard: (cls, tx, c) =>
    editorForm(
      [
        F.period(tx),
        F.metric(tx),
        { type: "grid", name: "", schema: [F.bool("show_models"), F.bool("show_providers"), F.bool("show_cache")] },
        ...(c.show_models === false ? [] : [F.maxModels]),
      ],
      cls,
      tx
    ),
  T3SessionsCard: (cls, tx) => editorForm([selectField("source", ["inbox", "running", "failed"], tx)], cls, tx),
  T3PrsCard: (cls, tx) => editorForm([], cls, tx),
  T3ProjectsCard: (cls, tx) => editorForm([], cls, tx),
  T3ProvidersCard: (cls, tx) => editorForm([], cls, tx),
  T3TokensCard: (cls, tx, c) =>
    editorForm(
      [
        F.period(tx),
        { type: "grid", name: "", schema: [F.bool("show_split"), F.bool("show_chart"), F.bool("show_models")] },
        ...(c.show_chart === false ? [] : [F.days, F.color]),
        ...(c.show_models === false ? [] : [F.maxModels]),
      ],
      cls,
      tx,
      [advancedSection(tx)]
    ),
  T3SummaryCard: (cls, tx) => editorForm([F.metric(tx)], cls, tx, [advancedSection(tx)]),
  T3DailyChartCard: (cls, tx) =>
    editorForm(
      [
        F.metric(tx),
        F.days,
        F.bool("show_average"),
        { name: "height", selector: { number: { min: 80, max: 400, step: 10, mode: "box" } } },
        F.color,
      ],
      cls,
      tx,
      [advancedSection(tx)]
    ),
};

/** Options every card understands. */
const COMMON_DEFAULTS = { appearance: "card", compact: false };

/** Defaults each card applies when an option is missing (shown pre-filled in the editor). */
const CARD_DEFAULTS = {
  T3AttentionCard: { hide_when_empty: false },
  T3StatusCard: { show_waiting: true },
  T3UsageCard: {
    period: "month",
    metric: "cost",
    show_models: true,
    show_providers: true,
    show_cache: true,
    max_models: 5,
  },
  T3SessionsCard: { source: "inbox" },
  T3PrsCard: {},
  T3ProjectsCard: {},
  T3ProvidersCard: {},
  T3TokensCard: {
    period: "month",
    show_split: true,
    show_chart: true,
    show_models: true,
    days: 30,
    max_models: 5,
  },
  T3SummaryCard: { metric: "cost" },
  T3DailyChartCard: { metric: "cost", days: 30, show_average: true, height: 140 },
};

/**
 * Visual editor: Home Assistant's own ha-form, pre-filled with the card's defaults.
 * Values equal to a default are left out of the saved YAML to keep it short.
 */
class T3CardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._hass = null;
    this._form = null;
    this._spec = null;
    this._defaults = {};
  }

  /** `build(lang, config)` returns the ha-form spec. */
  configure(build, defaults) {
    this._build = build;
    this._defaults = defaults || {};
    this._update();
  }

  setConfig(config) {
    this._config = { ...(config || {}) };
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  connectedCallback() {
    this._update();
  }

  _update() {
    if (!this._build) return;
    this._spec = this._build(getLang(this._hass), { ...this._defaults, ...this._config });
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.addEventListener("value-changed", (ev) => this._changed(ev));
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = this._spec.schema;
    this._form.computeLabel = this._spec.computeLabel;
    this._form.computeHelper = this._spec.computeHelper;
    this._form.data = { ...this._defaults, ...this._config };
  }

  _changed(ev) {
    ev.stopPropagation();
    const value = { ...(ev.detail?.value || {}) };
    for (const [key, val] of Object.entries(value)) {
      const isDefault = Object.prototype.hasOwnProperty.call(this._defaults, key) && this._defaults[key] === val;
      if (val === undefined || val === null || val === "" || isDefault) delete value[key];
    }
    const config = { type: this._config.type, ...value };
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }
}

/*
 * A cached copy of this module can run before Home Assistant's own frontend code. The
 * frontend then swaps `window.customElements` for its scoped registry, which does not see
 * elements defined earlier, so the dashboard strategy times out ("Timeout waiting for
 * strategy element"). Defining the elements once <home-assistant> exists avoids that.
 */
const FRONTEND_READY = (() => {
  const registry = window.customElements;
  if (typeof registry?.whenDefined !== "function" || registry.get("home-assistant")) return null;
  return Promise.race([registry.whenDefined("home-assistant"), new Promise((resolve) => setTimeout(resolve, 10000))]);
})();

function defineElement(tag, klass) {
  const define = () => {
    if (!window.customElements.get(tag)) window.customElements.define(tag, klass);
  };
  if (FRONTEND_READY) FRONTEND_READY.then(define);
  else define();
}

defineElement("t3code-card-editor", T3CardEditor);

const CARD_DEFS = [
  {
    tag: "t3code-attention-card",
    klass: T3AttentionCard,
    name: "T3 Code: Attention",
    description: "Pending approvals, questions and failed sessions",
  },
  {
    tag: "t3code-status-card",
    klass: T3StatusCard,
    name: "T3 Code: Live status",
    description: "Waiting and working sessions with their run time",
  },
  {
    tag: "t3code-usage-card",
    klass: T3UsageCard,
    name: "T3 Code: Usage breakdown",
    description: "Cost by model, provider distribution and cache efficiency",
  },
  {
    tag: "t3code-sessions-card",
    klass: T3SessionsCard,
    name: "T3 Code: Sessions table",
    description: "Inbox sessions with state filters",
  },
  {
    tag: "t3code-prs-card",
    klass: T3PrsCard,
    name: "T3 Code: Open pull requests",
    description: "Open pull requests linked to T3 Code sessions",
  },
  {
    tag: "t3code-projects-card",
    klass: T3ProjectsCard,
    name: "T3 Code: Projects",
    description: "Projects with search and their current state",
  },
  {
    tag: "t3code-providers-card",
    klass: T3ProvidersCard,
    name: "T3 Code: Providers",
    description: "Provider health, versions and active session counts",
  },
  {
    tag: "t3code-tokens-card",
    klass: T3TokensCard,
    name: "T3 Code: Tokens",
    description: "Token totals, input/output/cache mix, tokens per day and per model",
  },
  {
    tag: "t3code-summary-card",
    klass: T3SummaryCard,
    name: "T3 Code: Monthly summary",
    description: "Spent, forecast, daily average and today, in cost or tokens",
  },
  {
    tag: "t3code-daily-chart-card",
    klass: T3DailyChartCard,
    name: "T3 Code: Daily chart",
    description: "Cost or tokens per day for up to the last 60 days",
  },
];

window.customCards = window.customCards || [];
for (const def of CARD_DEFS) {
  const editor = CARD_EDITORS[def.klass.name];
  if (editor && !Object.prototype.hasOwnProperty.call(def.klass, "getConfigElement")) {
    const defaults = { ...COMMON_DEFAULTS, ...(CARD_DEFAULTS[def.klass.name] || {}) };
    def.klass.getConfigElement = () => {
      const el = new T3CardEditor();
      el.configure((lang, config) => editor(def.klass.name, EDITOR_TEXT[lang], config), defaults);
      return el;
    };
  }
  defineElement(def.tag, def.klass);
  if (!window.customCards.some((c) => c.type === def.tag)) {
    window.customCards.push({
      type: def.tag,
      name: def.name,
      description: def.description,
      preview: true,
    });
  }
}

// ---------------------------------------------------------------------------
// Dashboard strategy: `strategy: {type: custom:t3code}` generates the whole
// T3 Code dashboard from the integration's entities (no prefixes to edit).
// The integration also registers a "T3 Code" sidebar panel that uses it.
// ---------------------------------------------------------------------------

const STRATEGY_TEXT = {
  es: {
    title: "T3 Code",
    now: "Ahora", usage: "Uso", sessions: "Sesiones", projects: "Proyectos", system: "Sistema",
    needsYou: "Te necesita", today: "Hoy", cost: "Coste hoy", working: "Trabajando", active: "Sesiones activas",
    inbox: "Bandeja", openPrs: "PRs abiertas", machine: "Equipo", cpu: "CPU", memory: "Memoria en uso",
    costPerDay: "Coste por día", thisMonth: "Este mes", spent: "Gastado", forecast: "Previsión",
    dailyAvg: "Media diaria", breakdown: "Reparto", last48: "Últimas 48 h", waiting: "Esperando",
    connection: "Conexión", version: "Versión", tokenExpires: "Token caduca", database: "Base de datos",
    refresh: "Actualizar", reconnect: "Reconectar", providers: "Proveedores", schedule: "Programación",
    tasks: "Tareas", next: "Próxima ejecución", tokens: "Tokens",
    missing: "No se encontró ninguna instancia de T3 Code. Añade la integración en *Ajustes → Dispositivos y servicios*.",
  },
  en: {
    title: "T3 Code",
    now: "Now", usage: "Usage", sessions: "Sessions", projects: "Projects", system: "System",
    needsYou: "Needs you", today: "Today", cost: "Cost today", working: "Working", active: "Active sessions",
    inbox: "Inbox", openPrs: "Open PRs", machine: "Machine", cpu: "CPU", memory: "Memory used",
    costPerDay: "Cost per day", thisMonth: "This month", spent: "Spent", forecast: "Forecast",
    dailyAvg: "Daily average", breakdown: "Breakdown", last48: "Last 48 h", waiting: "Waiting",
    connection: "Connection", version: "Version", tokenExpires: "Token expires", database: "Database",
    refresh: "Refresh", reconnect: "Reconnect", providers: "Providers", schedule: "Schedule",
    tasks: "Tasks", next: "Next scheduled run", tokens: "Tokens",
    missing: "No T3 Code instance found. Add the integration in *Settings → Devices & services*.",
  },
};

/** True when Home Assistant is at least `major.minor` (unknown versions count as new). */
function haAtLeast(hass, major, minor) {
  const m = /^(\d+)\.(\d+)/.exec(String(hass?.config?.version || ""));
  if (!m) return true;
  const [maj, min] = [Number(m[1]), Number(m[2])];
  return maj > major || (maj === major && min >= minor);
}

function buildT3Dashboard(config, hass) {
  const T = STRATEGY_TEXT[getLang(hass)];
  const hub = resolveHub(hass, config || {});
  if (!hub.deviceId) {
    return {
      title: T.title,
      views: [{ title: T.title, cards: [{ type: "markdown", content: T.missing }] }],
    };
  }
  const id = (key) => {
    const entityId = hub.byKey[key];
    return entityId && hass.states?.[entityId] ? entityId : null;
  };
  const custom = (type, extra = {}) => ({
    type: `custom:t3code-${type}-card`,
    device_id: hub.deviceId,
    ...extra,
    grid_options: { columns: "full" },
  });
  // One fixed Home Assistant colour per kind of data, so each figure keeps
  // the same colour wherever it appears (and its trend graph follows it).
  // They echo the rest of the dashboard: working sessions are green, the
  // inbox is blue like in the history graph, money is amber like "saved".
  const C = {
    cost: "amber",
    active: "green",
    inbox: "blue",
    prs: "purple",
    cpu: "teal",
    memory: "deep-purple",
    version: "blue-grey",
    token: "orange",
    database: "cyan",
    tasks: "indigo",
    action: null, // buttons stay neutral
  };
  const tile = (key, name, color, extra = {}) =>
    id(key) ? { type: "tile", entity: id(key), name, ...(color ? { color } : {}), ...extra } : null;
  const half = { grid_options: { columns: 6 } };
  // The tile trend graph exists from Home Assistant 2025.9; older versions
  // would show an "Unknown type" error instead of the tile.
  const trend = (hours) =>
    haAtLeast(hass, 2025, 9)
      ? { features: [{ type: "trend-graph", hours_to_show: hours }], features_position: "bottom" }
      : {};
  const heading = (text, icon, extra = {}) => ({ type: "heading", heading: text, icon, ...extra });
  const compact = (cards) => cards.filter(Boolean);
  const basePath =
    config?.url_path ||
    (typeof location !== "undefined" ? location.pathname.split("/")[1] : "") ||
    "t3-code";

  const tasksVisible = id("scheduled_tasks")
    ? [{ condition: "numeric_state", entity: id("scheduled_tasks"), above: 0 }]
    : undefined;

  const badges = compact([
    id("connected") && {
      type: "entity", entity: id("connected"), name: T.connection, show_name: true, color: "red",
      visibility: [{ condition: "state", entity: id("connected"), state: "off" }],
    },
    id("providers_problem") && {
      type: "entity", entity: id("providers_problem"), name: T.providers, show_name: true,
      color: "amber",
      tap_action: { action: "navigate", navigation_path: `/${basePath}/system` },
      visibility: [{ condition: "state", entity: id("providers_problem"), state: "on" }],
    },
  ]);

  const attentionConditions = compact([
    id("pending_requests") && { condition: "numeric_state", entity: id("pending_requests"), above: 0 },
    id("failed") && { condition: "state", entity: id("failed"), state: "on" },
  ]);

  const nowView = {
    title: T.now, path: "now", type: "sections", max_columns: 3,
    badges,
    sections: [
      {
        type: "grid", column_span: 3,
        visibility: attentionConditions.length
          ? [{ condition: "or", conditions: attentionConditions }]
          : undefined,
        cards: [heading(T.needsYou, "mdi:hand-back-right-outline"), custom("attention")],
      },
      // Waiting sessions are already listed under "Needs you".
      { type: "grid", column_span: 2, cards: [custom("status", { show_waiting: false })] },
      {
        type: "grid",
        cards: compact([
          heading(T.today, "mdi:calendar-today"),
          tile("cost_today", T.cost, C.cost, { ...half, ...trend(24) }),
          // Counts working and waiting sessions alike.
          tile("running_sessions", T.active, C.active, { ...half, ...trend(24) }),
          tile("inbox_sessions", T.inbox, C.inbox, half),
          tile("open_pull_requests", T.openPrs, C.prs, half),
          heading(T.machine, "mdi:desktop-tower-monitor", { heading_style: "subtitle" }),
          tile("cpu", T.cpu, C.cpu, { ...half, ...trend(24) }),
          tile("memory_used", T.memory, C.memory, { ...half, ...trend(24) }),
        ]),
      },
    ],
  };

  const hasTokens = Boolean(id("tokens_month"));
  const usageView = {
    title: T.usage, path: "usage", type: "sections", max_columns: 3,
    sections: [
      {
        type: "grid", column_span: 2,
        cards: compact([
          heading(T.costPerDay, "mdi:chart-bar"),
          custom("daily-chart", { metric: "cost", days: 30, height: 180 }),
          hasTokens && heading(T.tokens, "mdi:counter"),
          hasTokens && custom("tokens", { period: "month" }),
        ]),
      },
      {
        type: "grid",
        cards: compact([
          heading(T.thisMonth, "mdi:calendar-month"),
          custom("summary", { metric: "cost" }),
          hasTokens && custom("summary", { metric: "tokens" }),
          heading(T.breakdown, "mdi:chart-donut", { heading_style: "subtitle" }),
          custom("usage", { period: "month", max_models: 5 }),
        ]),
      },
    ],
  };

  // The history graph cannot be given colours; in this order its default
  // palette draws the inbox blue and the waiting sessions amber, as elsewhere.
  const historyEntities = compact([
    id("inbox_sessions") && { entity: id("inbox_sessions"), name: T.inbox },
    id("waiting_sessions") && { entity: id("waiting_sessions"), name: T.waiting },
  ]);

  const sessionsView = {
    title: T.sessions, path: "sessions", type: "sections", max_columns: 3,
    sections: [
      {
        type: "grid", column_span: 2,
        cards: [heading(T.inbox, "mdi:inbox-outline"), custom("sessions", { source: "inbox" })],
      },
      {
        type: "grid",
        cards: compact([
          heading(T.openPrs, "mdi:source-pull"),
          custom("prs"),
          historyEntities.length && heading(T.last48, "mdi:chart-timeline-variant"),
          historyEntities.length && { type: "history-graph", hours_to_show: 48, entities: historyEntities },
        ]),
      },
    ],
  };

  const projectsView = {
    title: T.projects, path: "projects", type: "sections",
    max_columns: 3,
    sections: [
      {
        type: "grid", column_span: 3,
        cards: [heading(T.projects, "mdi:folder-multiple-outline"), custom("projects")],
      },
    ],
  };

  // A tile's default tap opens more-info; these should press the button.
  const button = (key, name, color) =>
    tile(key, name, color, {
      hide_state: true,
      ...half,
      tap_action: { action: "perform-action", perform_action: "button.press", target: { entity_id: id(key) } },
      icon_tap_action: { action: "perform-action", perform_action: "button.press", target: { entity_id: id(key) } },
    });

  const systemView = {
    title: T.system, path: "system", type: "sections", max_columns: 3,
    sections: [
      {
        type: "grid",
        cards: compact([
          heading(T.connection, "mdi:lan-connect"),
          tile("connected", T.connection, "green", half),
          tile("server_version", T.version, C.version, half),
          tile("token_expires", T.tokenExpires, C.token, half),
          tile("database_size", T.database, C.database, half),
          button("refresh", T.refresh, C.action),
          button("reconnect", T.reconnect, C.action),
        ]),
      },
      { type: "grid", cards: [heading(T.providers, "mdi:server-network"), custom("providers")] },
      {
        type: "grid",
        cards: compact([
          heading(T.machine, "mdi:desktop-tower-monitor"),
          tile("cpu", T.cpu, C.cpu, trend(24)),
          tile("memory_used", T.memory, C.memory, trend(24)),
          tasksVisible && heading(T.schedule, "mdi:calendar-clock", {
            heading_style: "subtitle", visibility: tasksVisible,
          }),
          tasksVisible && tile("scheduled_tasks", T.tasks, C.tasks, { ...half, visibility: tasksVisible }),
          tasksVisible && tile("next_scheduled_run", T.next, C.tasks, { ...half, visibility: tasksVisible }),
        ]),
      },
    ],
  };

  return {
    title: config?.title || T.title,
    views: [nowView, usageView, sessionsView, projectsView, systemView],
  };
}

class T3DashboardStrategy extends HTMLElement {
  static async generate(config, hass) {
    return buildT3Dashboard(config, hass);
  }
}

defineElement("ll-strategy-dashboard-t3code", T3DashboardStrategy);

/**
 * T3 Code custom Lovelace cards for Home Assistant.
 * Served and auto-registered directly by the t3code integration.
 */

const CARD_PREFIX = "t3code";

const MODEL_COLORS = [
  "var(--primary-color, #3b82f6)",
  "#8b5cf6",
  "#14b8a6",
  "#f59e0b",
  "#ec4899",
  "#64748b",
];

const PROVIDER_COLORS = [
  "#6366f1",
  "#14b8a6",
  "#f59e0b",
  "#ec4899",
  "#3b82f6",
  "#8b5cf6",
];

const APPROVAL_KINDS = new Set([
  "command",
  "file-read",
  "file-change",
  "permission",
  "mcp-elicitation",
]);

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
    lastActivityPrefix: "actividad",
    lastSessionLabel: "Última sesión",
    open: "Abrir",
    stop: "Detener",
    confirmStop: "¿Parar?",
    approve: "Aprobar",
    decline: "Rechazar",
    settle: "Resolver",
    prSingular: "PR",
    prPlural: "PRs",
    requestsTitle: "Requiere atención",
    failedNote: (ago) => (ago ? `Ha fallado ${ago}` : "Ha fallado"),
    askPrefix: (kind) => `Pide ${kind}`,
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
      command: "ejecutar un comando",
      "file-read": "leer un archivo",
      "file-change": "editar archivos",
      permission: "un permiso",
      user_input: "una respuesta",
      "mcp-elicitation": "datos para una herramienta",
      dynamic_tool_call: "usar una herramienta",
      auth_refresh: "volver a iniciar sesión",
    },
    providerStatuses: {
      ready: "Listo",
      warning: "Aviso",
      error: "Error",
      disabled: "Desactivado",
      unknown: "Desconocido",
    },
    sessions: "sesiones",
    sessionOne: "1 sesión",
    modelsHeading: "Por modelo",
    providersHeading: "Proveedores",
    cacheHeading: "Eficiencia de caché",
    cacheHitLabel: "de la entrada en caché",
    cacheSaved: (val) => `${val} ahorrados`,
    others: "Otros",
    tokensLabel: "tokens",
    noUsageData: "Sin datos de uso registrados",
    filterAll: "Todas",
    filterActive: "Activas",
    filterWaiting: "Esperando",
    filterFailed: "Fallidas",
    filterCompleted: "Terminadas",
    inboxEmptyTitle: "Bandeja al día",
    inboxEmptySub: "No hay sesiones pendientes en la bandeja",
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
    lastActivityPrefix: "activity",
    lastSessionLabel: "Latest session",
    open: "Open",
    stop: "Stop",
    confirmStop: "Stop?",
    approve: "Approve",
    decline: "Decline",
    settle: "Settle",
    prSingular: "PR",
    prPlural: "PRs",
    requestsTitle: "Needs attention",
    failedNote: (ago) => (ago ? `Failed ${ago}` : "Failed"),
    askPrefix: (kind) => `Requests ${kind}`,
    nothingPending: "No pending requests or failures",
    now: "just now",
    agoMin: (m) => `${m}m ago`,
    agoHour: (h) => `${h}h ago`,
    agoDay: (d) => `${d}d ago`,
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
      command: "run a command",
      "file-read": "read a file",
      "file-change": "edit files",
      permission: "permission",
      user_input: "an answer",
      "mcp-elicitation": "tool input",
      dynamic_tool_call: "use a tool",
      auth_refresh: "sign in again",
    },
    providerStatuses: {
      ready: "Ready",
      warning: "Warning",
      error: "Error",
      disabled: "Disabled",
      unknown: "Unknown",
    },
    sessions: "sessions",
    sessionOne: "1 session",
    modelsHeading: "By model",
    providersHeading: "Providers",
    cacheHeading: "Cache efficiency",
    cacheHitLabel: "cache hit rate",
    cacheSaved: (val) => `${val} saved`,
    others: "Others",
    tokensLabel: "tokens",
    noUsageData: "No usage data recorded",
    filterAll: "All",
    filterActive: "Active",
    filterWaiting: "Waiting",
    filterFailed: "Failed",
    filterCompleted: "Completed",
    inboxEmptyTitle: "Inbox clear",
    inboxEmptySub: "No pending sessions in your inbox",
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
    const m = String(mins % 60).padStart(2, "0");
    return `${h} h ${m} min`;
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
  return true;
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

function iconForStatus(status) {
  switch (status) {
    case "running":
    case "starting":
    case "preparing":
      return "mdi:play-circle-outline";
    case "waiting":
      return "mdi:hand-back-right-outline";
    case "queued":
      return "mdi:tray-full";
    case "failed":
    case "rolled_back":
      return "mdi:alert-circle-outline";
    case "completed":
      return "mdi:check-circle-outline";
    case "interrupted":
      return "mdi:pause-circle-outline";
    case "cancelled":
      return "mdi:cancel";
    default:
      return "mdi:circle-outline";
  }
}

const BASE_STYLES = `
  :host {
    display: block;
    --t3-green: var(--success-color, #22c55e);
    --t3-amber: var(--warning-color, #f59e0b);
    --t3-red: var(--error-color, #ef4444);
    --t3-blue: var(--info-color, #3b82f6);
    --t3-teal: #14b8a6;
    --t3-purple: #a855f7;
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
    font-weight: 600;
    transition: color 0.15s ease;
  }

  .t3-link:hover {
    color: var(--primary-color);
  }

  .t3-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    display: inline-block;
    flex-shrink: 0;
    background: var(--tone, var(--t3-neutral));
  }

  .t3-dot.pulse {
    position: relative;
  }

  .t3-dot.pulse::after {
    content: "";
    position: absolute;
    inset: -3px;
    border-radius: 999px;
    background: var(--tone, var(--t3-green));
    opacity: 0.45;
    animation: t3-pulse 2s cubic-bezier(0.24, 0, 0.38, 1) infinite;
  }

  @keyframes t3-pulse {
    0% { transform: scale(0.9); opacity: 0.55; }
    70% { transform: scale(1.9); opacity: 0; }
    100% { transform: scale(1.9); opacity: 0; }
  }

  .tone-green { --tone: var(--t3-green); }
  .tone-amber { --tone: var(--t3-amber); }
  .tone-red { --tone: var(--t3-red); }
  .tone-blue { --tone: var(--t3-blue); }
  .tone-teal { --tone: var(--t3-teal); }
  .tone-purple { --tone: var(--t3-purple); }
  .tone-neutral { --tone: var(--t3-neutral); }

  .t3-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    line-height: 1.3;
    white-space: nowrap;
    color: var(--tone, var(--secondary-text-color));
    background: color-mix(in srgb, var(--tone, var(--secondary-text-color)) 13%, transparent);
    border: 1px solid color-mix(in srgb, var(--tone, var(--secondary-text-color)) 24%, transparent);
  }

  .t3-badge ha-icon {
    --mdc-icon-size: 13px;
  }

  .t3-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 11.5px;
    line-height: 1.35;
    color: var(--secondary-text-color);
    background: var(--t3-surface);
    border: 1px solid var(--t3-divider);
    white-space: nowrap;
  }

  .t3-chip ha-icon {
    --mdc-icon-size: 13px;
    opacity: 0.85;
  }

  .t3-icon-circle {
    width: 34px;
    height: 34px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    color: var(--tone, var(--secondary-text-color));
    background: color-mix(in srgb, var(--tone, var(--secondary-text-color)) 13%, transparent);
    border: 1px solid color-mix(in srgb, var(--tone, var(--secondary-text-color)) 24%, transparent);
  }

  .t3-icon-circle ha-icon {
    --mdc-icon-size: 18px;
  }

  .t3-btn {
    appearance: none;
    font: inherit;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 5px 10px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.2;
    cursor: pointer;
    border: 1px solid var(--t3-border);
    background: var(--t3-surface);
    color: var(--primary-text-color);
    text-decoration: none;
    transition: background 0.15s ease, border-color 0.15s ease, transform 0.1s ease;
    white-space: nowrap;
  }

  .t3-btn:hover:not(:disabled) {
    background: var(--t3-surface-hover);
  }

  .t3-btn:active:not(:disabled) {
    transform: translateY(0.5px);
  }

  .t3-btn:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .t3-btn ha-icon {
    --mdc-icon-size: 15px;
  }

  .t3-btn-icon {
    padding: 5px;
    width: 28px;
    height: 28px;
    border-radius: 8px;
  }

  .t3-btn-tone {
    color: var(--tone);
    background: color-mix(in srgb, var(--tone) 12%, transparent);
    border-color: color-mix(in srgb, var(--tone) 26%, transparent);
  }

  .t3-btn-tone:hover:not(:disabled) {
    background: color-mix(in srgb, var(--tone) 20%, transparent);
    border-color: color-mix(in srgb, var(--tone) 40%, transparent);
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
    font-size: 12.5px;
    color: var(--secondary-text-color);
  }

  .t3-error-banner {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 11px;
    margin-bottom: 10px;
    border-radius: 8px;
    font-size: 12px;
    color: var(--t3-red);
    background: color-mix(in srgb, var(--t3-red) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--t3-red) 28%, transparent);
  }

  .t3-section-label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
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
    this.attachShadow({ mode: "open" });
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
    if (this._hass) this._maybeRender(true);
  }

  set hass(hass) {
    this._hass = hass;
    this._maybeRender(false);
  }

  connectedCallback() {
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
  }

  _hub() {
    return resolveHub(this._hass, this._config);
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
    const sig = `${getLang(this._hass)}|${bucket}|${this._confirmStopId || ""}|${busySig}|${this._errorMsg}|${this._signature(hub)}`;
    if (!force && sig === this._lastSig) return;
    this._lastSig = sig;
    this._render(hub);
  }

  _ensureChrome(innerHtml) {
    this.shadowRoot.innerHTML = `<style>${BASE_STYLES}${this._extraStyles()}</style>${innerHtml}`;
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
      return `${k}:${s.state}:${s.last_updated || ""}:${JSON.stringify(s.attributes || {})}`;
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

  _signature(hub) {
    return entityStateSig(this._hass, hub, [
      "pending_requests",
      "inbox_sessions",
      "token_expires",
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
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 14px 12px 16px;
        border-radius: 10px;
        background: var(--t3-surface);
        border: 1px solid var(--t3-divider);
        overflow: hidden;
      }

      .att-item::before {
        content: "";
        position: absolute;
        left: 0;
        top: 0;
        bottom: 0;
        width: 3px;
        background: var(--tone);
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
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
      }

      .att-meta {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        font-size: 12px;
        color: var(--secondary-text-color);
      }

      .att-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }

      @container (max-width: 560px) {
        .att-item {
          flex-direction: column;
          align-items: stretch;
        }
        .att-actions {
          justify-content: flex-end;
          padding-top: 4px;
        }
      }
    `;
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const t = I18N[lang];
    const reqObj = getStateObj(this._hass, hub, "pending_requests");
    const inboxObj = getStateObj(this._hass, hub, "inbox_sessions");
    const requests = reqObj?.attributes?.requests || [];
    const failed = (inboxObj?.attributes?.threads || []).filter(
      (th) => th.status === "failed" || th.status === "rolled_back"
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
      const busyApp = this._busy.has(`approve:${r.thread_id}`);
      const busyDec = this._busy.has(`decline:${r.thread_id}`);
      const ago = fmtAgo(r.created_at || r.updated_at, lang);
      items.push(`
        <div class="att-item tone-amber">
          <div class="att-left">
            <div class="t3-icon-circle tone-amber">
              <ha-icon icon="mdi:hand-back-right-outline"></ha-icon>
            </div>
            <div class="att-body">
              <div class="att-title-row">
                ${
                  url
                    ? `<a class="t3-link att-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a>`
                    : `<span class="att-title"><strong>${esc(r.title)}</strong></span>`
                }
              </div>
              <div class="att-meta">
                <span class="t3-badge tone-amber">${esc(t.askPrefix(kindLabel))}</span>
                ${r.project ? `<span class="t3-chip"><ha-icon icon="mdi:folder-outline"></ha-icon>${esc(r.project)}</span>` : ""}
                ${ago ? `<span class="t3-muted t3-num">${esc(ago)}</span>` : ""}
              </div>
            </div>
          </div>
          <div class="att-actions">
            ${
              operate && isApproval && r.thread_id
                ? `
                  <button class="t3-btn t3-btn-tone tone-green" data-action="approve" data-thread-id="${esc(r.thread_id)}" data-request-id="${esc(r.request_id || "")}" ${busyApp || busyDec ? "disabled" : ""}>
                    <ha-icon icon="mdi:check"></ha-icon>
                    <span>${esc(t.approve)}</span>
                  </button>
                  <button class="t3-btn t3-btn-tone tone-red" data-action="decline" data-thread-id="${esc(r.thread_id)}" data-request-id="${esc(r.request_id || "")}" ${busyApp || busyDec ? "disabled" : ""}>
                    <ha-icon icon="mdi:close"></ha-icon>
                    <span>${esc(t.decline)}</span>
                  </button>
                `
                : ""
            }
            ${
              url
                ? `<a class="t3-btn t3-btn-icon" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(t.open)}"><ha-icon icon="mdi:open-in-new"></ha-icon></a>`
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
                ${
                  url
                    ? `<a class="t3-link att-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(th.title)}</a>`
                    : `<span class="att-title"><strong>${esc(th.title)}</strong></span>`
                }
              </div>
              <div class="att-meta">
                <span class="t3-badge tone-red">${esc(t.failedNote(ago))}</span>
                ${th.project ? `<span class="t3-chip"><ha-icon icon="mdi:folder-outline"></ha-icon>${esc(th.project)}</span>` : ""}
              </div>
            </div>
          </div>
          <div class="att-actions">
            ${
              url
                ? `<a class="t3-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><ha-icon icon="mdi:open-in-new"></ha-icon><span>${esc(t.open)}</span></a>`
                : ""
            }
          </div>
        </div>
      `);
    }

    this._ensureChrome(`
      <ha-card>
        <div class="t3-wrap">
          ${this._errorMsg ? `<div class="t3-error-banner"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><span>${esc(this._errorMsg)}</span></div>` : ""}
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

  _signature(hub) {
    return entityStateSig(this._hass, hub, [
      "running_sessions",
      "waiting_sessions",
      "inbox_sessions",
      "cost_today",
      "last_activity",
      "latest_thread",
      "token_expires",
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
        border-radius: 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        color: var(--tone);
        background: color-mix(in srgb, var(--tone) 14%, transparent);
        border: 1px solid color-mix(in srgb, var(--tone) 26%, transparent);
      }

      .st-hero-icon ha-icon {
        --mdc-icon-size: 23px;
      }

      .st-headline {
        margin: 0 0 5px;
        font-size: 20px;
        font-weight: 700;
        line-height: 1.2;
        letter-spacing: -0.01em;
        color: var(--primary-text-color);
      }

      .st-substrip {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px 12px;
        font-size: 12.5px;
        color: var(--secondary-text-color);
      }

      .st-subitem {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }

      .st-subitem ha-icon {
        --mdc-icon-size: 14px;
        opacity: 0.78;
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
        border: 1px solid var(--t3-divider);
        display: flex;
        flex-direction: column;
        gap: 8px;
        transition: border-color 0.15s ease, background 0.15s ease;
      }

      .st-thread:hover {
        background: var(--t3-surface-hover);
      }

      .st-thread-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .st-thread-title-wrap {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        flex: 1;
      }

      .st-thread-title {
        font-size: 14.5px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .st-thread-right {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }

      .st-thread-chips {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
      }

      .st-req-strip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 9px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 500;
        color: var(--t3-amber);
        background: color-mix(in srgb, var(--t3-amber) 11%, transparent);
        border: 1px solid color-mix(in srgb, var(--t3-amber) 24%, transparent);
        align-self: flex-start;
      }

      .st-req-strip ha-icon {
        --mdc-icon-size: 14px;
      }

      .st-goal {
        display: flex;
        align-items: flex-start;
        gap: 6px;
        font-size: 12.5px;
        line-height: 1.4;
        color: var(--secondary-text-color);
      }

      .st-goal ha-icon {
        --mdc-icon-size: 14px;
        margin-top: 2px;
        flex-shrink: 0;
        opacity: 0.75;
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
        border-radius: 10px;
        background: var(--t3-surface);
        border: 1px solid var(--t3-divider);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 12.5px;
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

      @container (max-width: 500px) {
        .st-hero {
          flex-direction: column;
        }
        .st-thread-top {
          flex-wrap: wrap;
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

    const threads = runObj?.attributes?.threads || [];
    const nrun = Number(runObj?.state ?? threads.length) || 0;
    const nwait = Number(waitObj?.state ?? 0) || 0;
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
    let badgeText = t.badgeCalm;
    let pulse = false;

    if (nwait > 0) {
      tone = "amber";
      heroIcon = "mdi:hand-back-right-outline";
      headline = nwait === 1 ? t.waitingOne : t.waitingMany(nwait);
      badgeText = t.badgeWaiting;
      pulse = true;
    } else if (nrun > 0) {
      tone = "green";
      heroIcon = "mdi:robot-outline";
      headline = nrun === 1 ? t.workingOne : t.workingMany(nrun);
      badgeText = t.badgeActive;
      pulse = true;
    }

    const operate = this._canOperate(hub);

    const threadCards = threads
      .map((th) => {
        const sTone = toneForStatus(th.status);
        const isActive = ACTIVE_STATUSES.has(th.status);
        const url = safeUrl(th.url);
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
                <span class="t3-dot tone-${sTone} ${isActive ? "pulse" : ""}"></span>
                ${
                  url
                    ? `<a class="t3-link st-thread-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(th.title)}</a>`
                    : `<span class="st-thread-title"><strong>${esc(th.title)}</strong></span>`
                }
              </div>
              <div class="st-thread-right">
                ${
                  dur
                    ? `<span class="t3-badge tone-${sTone} t3-num"><ha-icon icon="mdi:timer-outline"></ha-icon>${esc(dur)}</span>`
                    : `<span class="t3-badge tone-${sTone}">${esc(t.statuses[th.status] || th.status)}</span>`
                }
                ${
                  operate && th.thread_id
                    ? `<button class="t3-btn ${confirming ? "t3-btn-tone tone-red" : "t3-btn-icon"}" data-action="stop" data-thread-id="${esc(th.thread_id)}" title="${esc(t.stop)}" ${stopping ? "disabled" : ""}>
                        <ha-icon icon="mdi:stop-circle-outline"></ha-icon>
                        ${confirming ? `<span>${esc(t.confirmStop)}</span>` : ""}
                      </button>`
                    : ""
                }
                ${
                  url
                    ? `<a class="t3-btn t3-btn-icon" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(t.open)}"><ha-icon icon="mdi:open-in-new"></ha-icon></a>`
                    : ""
                }
              </div>
            </div>
            <div class="st-thread-chips">
              ${th.project ? `<span class="t3-chip"><ha-icon icon="mdi:folder-outline"></ha-icon>${esc(th.project)}</span>` : ""}
              ${
                th.model
                  ? `<span class="t3-chip t3-mono"><ha-icon icon="mdi:creation-outline"></ha-icon>${esc(th.model)}${th.effort ? ` · ${esc(th.effort)}` : ""}</span>`
                  : ""
              }
              ${th.branch ? `<span class="t3-chip t3-mono"><ha-icon icon="mdi:source-branch"></ha-icon>${esc(th.branch)}</span>` : ""}
              ${prText ? `<span class="t3-badge tone-purple"><ha-icon icon="mdi:source-pull"></ha-icon>${esc(prText)}</span>` : ""}
            </div>
            ${
              reqKind
                ? `<div class="st-req-strip"><ha-icon icon="mdi:hand-back-right-outline"></ha-icon><span>${esc(t.askPrefix(reqKind))}</span></div>`
                : ""
            }
            ${
              th.goal
                ? `<div class="st-goal"><ha-icon icon="mdi:target"></ha-icon><span class="st-goal-text">${esc(th.goal)}</span></div>`
                : ""
            }
          </div>
        `;
      })
      .join("");

    let latestHtml = "";
    if (threads.length === 0 && latestObj?.state && latestObj.state !== "unavailable" && latestObj.state !== "unknown") {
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
          ${this._errorMsg ? `<div class="t3-error-banner"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><span>${esc(this._errorMsg)}</span></div>` : ""}
          <div class="st-hero">
            <div class="st-hero-left">
              <div class="st-hero-icon tone-${tone}">
                <ha-icon icon="${heroIcon}"></ha-icon>
              </div>
              <div>
                <h2 class="st-headline">${esc(headline)}</h2>
                <div class="st-substrip">
                  <span class="st-subitem"><ha-icon icon="mdi:inbox-outline"></ha-icon><span class="t3-num">${esc(t.inboxCount(ninbox))}</span></span>
                  ${costToday !== null ? `<span class="st-subitem"><ha-icon icon="mdi:cash"></ha-icon><span class="t3-num">${esc(costToday)} ${esc(t.todayShort)}</span></span>` : ""}
                  ${lastAgo ? `<span class="st-subitem"><ha-icon icon="mdi:clock-outline"></ha-icon><span class="t3-num">${esc(t.lastActivityPrefix)} ${esc(lastAgo)}</span></span>` : ""}
                </div>
              </div>
            </div>
            <span class="t3-badge tone-${tone}">
              <span class="t3-dot tone-${tone} ${pulse ? "pulse" : ""}"></span>
              <span>${esc(badgeText)}</span>
            </span>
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

  _signature(hub) {
    return entityStateSig(this._hass, hub, [this._costKey(), this._tokensKey()]);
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

      .usg-pct-pill {
        font-size: 11px;
        font-weight: 600;
        padding: 1px 6px;
        border-radius: 999px;
        color: var(--secondary-text-color);
        background: var(--t3-surface);
        border: 1px solid var(--t3-divider);
        min-width: 38px;
        text-align: center;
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

      .usg-cache-box {
        padding: 12px 14px;
        border-radius: 10px;
        background: color-mix(in srgb, var(--t3-green) 8%, transparent);
        border: 1px solid color-mix(in srgb, var(--t3-green) 22%, transparent);
      }

      .usg-cache-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 8px;
      }

      .usg-cache-left {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .usg-cache-pct {
        font-size: 18px;
        font-weight: 700;
        color: var(--primary-text-color);
        line-height: 1.1;
      }

      .usg-cache-sub {
        font-size: 12px;
        color: var(--secondary-text-color);
      }

      .usg-cache-track {
        height: 5px;
        border-radius: 999px;
        background: color-mix(in srgb, var(--t3-green) 16%, transparent);
        overflow: hidden;
      }

      .usg-cache-fill {
        height: 100%;
        border-radius: 999px;
        background: var(--t3-green);
      }

      .usg-tokens-foot {
        margin-top: 8px;
        font-size: 11.5px;
        color: var(--secondary-text-color);
        display: flex;
        justify-content: space-between;
        gap: 8px;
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
    const maxModels = Number(this._config.max_models || 5);

    const modelEntries = Object.entries(attrs.cost_by_model || {})
      .map(([name, val]) => [name, Number(val || 0)])
      .filter(([, val]) => val > 0.005)
      .sort((a, b) => b[1] - a[1]);

    const totalModelCost = modelEntries.reduce((acc, [, v]) => acc + v, 0);
    const topModels = modelEntries.slice(0, maxModels);
    const otherCost = modelEntries
      .slice(maxModels)
      .reduce((acc, [, v]) => acc + v, 0);
    if (otherCost > 0.005) {
      topModels.push([t.others, otherCost]);
    }

    const providerEntries = Object.entries(attrs.cost_by_provider || {})
      .map(([name, val]) => [name, Number(val || 0)])
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1]);
    const totalProviderCost = providerEntries.reduce((acc, [, v]) => acc + v, 0);

    const hasCache = attrs.cache_hit_ratio !== undefined && attrs.cache_hit_ratio !== null;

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
              .map(([name, val], idx) => {
                const color =
                  name === t.others
                    ? MODEL_COLORS[5]
                    : MODEL_COLORS[idx % (MODEL_COLORS.length - 1)];
                const pct = totalModelCost > 0 ? (val / totalModelCost) * 100 : 0;
                return `
                  <div>
                    <div class="usg-model-top">
                      <div class="usg-model-name">
                        <span class="t3-dot" style="background: ${color}"></span>
                        <span class="${name === t.others ? "t3-muted" : "t3-mono"}">${esc(name)}</span>
                      </div>
                      <div class="usg-model-vals t3-num">
                        <strong>${esc(fmtUsd(val, lang))}</strong>
                        <span class="usg-pct-pill">${Math.round(pct)} %</span>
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
              .map(([, val], idx) => {
                const pct = totalProviderCost > 0 ? (val / totalProviderCost) * 100 : 0;
                const color = PROVIDER_COLORS[idx % PROVIDER_COLORS.length];
                return `<div class="usg-stack-seg" style="width: ${pct.toFixed(2)}%; background: ${color}"></div>`;
              })
              .join("")}
          </div>
          <div class="usg-legend">
            ${providerEntries
              .map(([name, val], idx) => {
                const color = PROVIDER_COLORS[idx % PROVIDER_COLORS.length];
                return `
                  <span class="usg-legend-item t3-num">
                    <span class="t3-dot" style="background: ${color}"></span>
                    <span class="t3-muted">${esc(name)}</span>
                    <strong>${esc(fmtUsd(val, lang))}</strong>
                  </span>
                `;
              })
              .join("")}
          </div>
        </div>
      `
      : "";

    const totalTok =
      tokObj && tokObj.state !== "unavailable" && tokObj.state !== "unknown"
        ? Number(tokObj.state)
        : null;
    const hitPct = Math.max(0, Math.min(100, Number(attrs.cache_hit_ratio || 0) * 100));
    const cacheHtml = hasCache
      ? `
        <div class="usg-section">
          <div class="usg-cache-box">
            <div class="usg-cache-top">
              <div class="usg-cache-left">
                <div class="t3-icon-circle tone-green">
                  <ha-icon icon="mdi:lightning-bolt"></ha-icon>
                </div>
                <div>
                  <div class="usg-cache-pct t3-num">${esc(fmtPct(attrs.cache_hit_ratio, lang, 1))}</div>
                  <div class="usg-cache-sub">${esc(t.cacheHitLabel)}</div>
                </div>
              </div>
              ${
                attrs.cache_savings_usd !== undefined
                  ? `<span class="t3-badge tone-green t3-num">${esc(t.cacheSaved(fmtUsd(attrs.cache_savings_usd, lang)))}</span>`
                  : ""
              }
            </div>
            <div class="usg-cache-track">
              <div class="usg-cache-fill" style="width: ${hitPct.toFixed(1)}%"></div>
            </div>
            ${
              totalTok !== null
                ? `<div class="usg-tokens-foot t3-num">
                    <span>${esc(fmtCompact(totalTok, lang))} ${esc(t.tokensLabel)}</span>
                    ${tokAttrs.sessions ? `<span>${esc(tokAttrs.sessions)} ${esc(t.sessions)}</span>` : ""}
                  </div>`
                : ""
            }
          </div>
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

  _signature(hub) {
    return `${this._filter}|${entityStateSig(this._hass, hub, [this._sourceKey(), "token_expires"])}`;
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
        padding: 5px 11px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        color: var(--secondary-text-color);
        background: var(--t3-surface);
        border: 1px solid var(--t3-divider);
        transition: all 0.15s ease;
      }

      .ses-pill:hover {
        background: var(--t3-surface-hover);
        color: var(--primary-text-color);
      }

      .ses-pill.active {
        color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 14%, transparent);
        border-color: color-mix(in srgb, var(--primary-color) 32%, transparent);
      }

      .ses-pill-count {
        font-size: 11px;
        opacity: 0.8;
      }

      .ses-table {
        width: 100%;
        border-collapse: collapse;
      }

      .ses-table thead th {
        text-align: left;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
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

      .ses-row {
        transition: background 0.12s ease;
      }

      .ses-row:hover {
        background: var(--t3-surface);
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
        font-size: 13.5px;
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
        font-size: 11.5px;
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
        .ses-table thead {
          display: none;
        }
        .ses-col-proj {
          display: none;
        }
        .ses-proj-mobile {
          display: inline-flex;
        }
        .ses-row td {
          padding: 10px 6px;
        }
      }
    `;
  }

  _matchesFilter(th, filter) {
    if (filter === "all") return true;
    if (filter === "active") return ACTIVE_STATUSES.has(th.status);
    if (filter === "waiting") return th.status === "waiting" || Boolean(th.request);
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
      this._ensureChrome(`
        <ha-card>
          <div class="t3-wrap">
            <div class="t3-empty">
              <div class="t3-icon-circle tone-teal"><ha-icon icon="mdi:inbox-outline"></ha-icon></div>
              <div class="t3-empty-title">${esc(t.inboxEmptyTitle)}</div>
              <div class="t3-empty-sub">${esc(t.inboxEmptySub)}</div>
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
      { id: "all", label: t.filterAll, count: counts.all, show: true },
      { id: "active", label: t.filterActive, count: counts.active, show: true },
      { id: "waiting", label: t.filterWaiting, count: counts.waiting, show: counts.waiting > 0 },
      { id: "failed", label: t.filterFailed, count: counts.failed, show: counts.failed > 0 },
      { id: "completed", label: t.filterCompleted, count: counts.completed, show: true },
    ].filter((f) => f.show);

    if (!filters.some((f) => f.id === this._filter)) {
      this._filter = "all";
    }

    const filtered = threads.filter((th) => this._matchesFilter(th, this._filter));

    const rowsHtml = filtered
      .map((th) => {
        const tone = toneForStatus(th.status);
        const icon = iconForStatus(th.status);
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
                <div class="t3-icon-circle tone-${tone}">
                  <ha-icon icon="${icon}"></ha-icon>
                </div>
                <div class="ses-title-col">
                  ${
                    url
                      ? `<a class="t3-link ses-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(th.title)}</a>`
                      : `<span class="ses-title"><strong>${esc(th.title)}</strong></span>`
                  }
                  <div class="ses-sub">
                    ${th.project ? `<span class="t3-chip ses-proj-mobile"><ha-icon icon="mdi:folder-outline"></ha-icon><span class="ses-proj-txt">${esc(th.project)}</span></span>` : ""}
                    ${th.model ? `<span class="t3-mono">${esc(th.model)}</span>` : ""}
                    ${th.open_prs ? `<span class="t3-badge tone-purple"><ha-icon icon="mdi:source-pull"></ha-icon>${th.open_prs}</span>` : ""}
                    ${reqKind ? `<span class="t3-badge tone-amber">${esc(t.askPrefix(reqKind))}</span>` : ""}
                  </div>
                </div>
              </div>
            </td>
            <td class="ses-col-proj">
              ${th.project ? `<span class="t3-chip" title="${esc(th.project)}"><ha-icon icon="mdi:folder-outline"></ha-icon><span class="ses-proj-txt">${esc(th.project)}</span></span>` : `<span class="t3-muted">—</span>`}
            </td>
            <td class="ses-col-status">
              <span class="t3-badge tone-${tone}">
                <span class="t3-dot tone-${tone} ${isActive ? "pulse" : ""}"></span>
                <span>${esc(statusLabel)}</span>
                ${dur ? `<span class="t3-num">· ${esc(dur)}</span>` : ""}
              </span>
            </td>
            <td class="ses-right t3-muted t3-num" style="font-size: 12px;">
              ${esc(ago || "—")}
            </td>
            <td class="ses-actions-cell">
              <div class="ses-actions">
                ${
                  operate && isActive && th.thread_id
                    ? `<button class="t3-btn ${confirming ? "t3-btn-tone tone-red" : "t3-btn-icon"}" data-action="stop" data-thread-id="${esc(th.thread_id)}" title="${esc(t.stop)}" ${stopping ? "disabled" : ""}>
                        <ha-icon icon="mdi:stop-circle-outline"></ha-icon>
                        ${confirming ? `<span>${esc(t.confirmStop)}</span>` : ""}
                      </button>`
                    : ""
                }
                ${
                  operate && !isActive && this._sourceKey() === "inbox_sessions" && th.thread_id
                    ? `<button class="t3-btn t3-btn-icon" data-action="settle" data-thread-id="${esc(th.thread_id)}" title="${esc(t.settle)}" ${settling ? "disabled" : ""}>
                        <ha-icon icon="mdi:check-all"></ha-icon>
                      </button>`
                    : ""
                }
                ${
                  url
                    ? `<a class="t3-btn t3-btn-icon" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(t.open)}"><ha-icon icon="mdi:open-in-new"></ha-icon></a>`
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
          ${this._errorMsg ? `<div class="t3-error-banner"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><span>${esc(this._errorMsg)}</span></div>` : ""}
          <div class="ses-filters">
            ${filters
              .map(
                (f) => `
                  <button class="ses-pill ${this._filter === f.id ? "active" : ""}" data-filter="${f.id}">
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
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 10px;
        background: var(--t3-surface);
        border: 1px solid var(--t3-divider);
        transition: background 0.12s ease;
      }

      .pr-item:hover {
        background: var(--t3-surface-hover);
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
        font-size: 13.5px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
      }

      .pr-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 11.5px;
        color: var(--secondary-text-color);
      }

      .pr-diff {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
        font-family: var(--t3-mono);
        font-size: 11.5px;
        font-weight: 600;
      }

      .pr-add {
        padding: 2px 6px;
        border-radius: 6px;
        color: var(--t3-green);
        background: color-mix(in srgb, var(--t3-green) 12%, transparent);
      }

      .pr-del {
        padding: 2px 6px;
        border-radius: 6px;
        color: var(--t3-red);
        background: color-mix(in srgb, var(--t3-red) 12%, transparent);
      }

      @container (max-width: 440px) {
        .pr-item {
          flex-direction: column;
          align-items: stretch;
        }
        .pr-diff {
          justify-content: flex-end;
        }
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
            ${prs
              .map((pr) => {
                const url = safeUrl(pr.url);
                const tone = pr.draft ? "neutral" : "green";
                const ref = pr.repository ? `${pr.repository}#${pr.number}` : `#${pr.number || ""}`;
                const ago = fmtAgo(pr.updated_at, lang);
                return `
                  <div class="pr-item">
                    <div class="pr-left">
                      <div class="t3-icon-circle tone-${tone}">
                        <ha-icon icon="mdi:source-pull"></ha-icon>
                      </div>
                      <div class="pr-body">
                        <div class="pr-title-row">
                          ${
                            url
                              ? `<a class="t3-link pr-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(pr.title || ref)}</a>`
                              : `<span class="pr-title"><strong>${esc(pr.title || ref)}</strong></span>`
                          }
                          ${pr.draft ? `<span class="t3-badge tone-neutral">${esc(t.draft)}</span>` : ""}
                        </div>
                        <div class="pr-meta">
                          <span class="t3-mono">${esc(ref)}</span>
                          ${pr.project ? `<span>· ${esc(pr.project)}</span>` : ""}
                          ${ago ? `<span class="t3-num">· ${esc(ago)}</span>` : ""}
                        </div>
                      </div>
                    </div>
                    <div class="pr-diff t3-num">
                      <span class="pr-add">+${Number(pr.additions || 0)}</span>
                      <span class="pr-del">−${Number(pr.deletions || 0)}</span>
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
        padding: 5px 11px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        color: var(--secondary-text-color);
        background: var(--t3-surface);
        border: 1px solid var(--t3-divider);
        transition: all 0.15s ease;
      }

      .prj-pill:hover {
        background: var(--t3-surface-hover);
        color: var(--primary-text-color);
      }

      .prj-pill.active {
        color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 14%, transparent);
        border-color: color-mix(in srgb, var(--primary-color) 32%, transparent);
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
        padding: 6px 10px 6px 32px;
        border-radius: 999px;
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
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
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

      .prj-row {
        transition: background 0.12s ease;
      }

      .prj-row:hover {
        background: var(--t3-surface);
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
        font-size: 13.5px;
        font-weight: 600;
        color: var(--primary-text-color);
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
        .prj-table, .prj-table tbody, .prj-table tr, .prj-table td {
          display: block;
          width: 100%;
        }
        .prj-row {
          padding: 10px 0;
          border-bottom: 1px solid var(--t3-divider);
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .prj-row:last-child {
          border-bottom: none;
        }
        .prj-row td {
          width: auto;
          padding: 0;
          border: none;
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
          <button class="prj-pill ${this._filter === f.id ? "active" : ""}" data-pfilter="${f.id}">
            <span>${esc(f.label)}</span>
            <span class="t3-num" style="opacity:0.75">${f.count}</span>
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

    const tableHtml = visible.length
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
            ${visible
              .map((r) => {
                let tone = "neutral";
                let stateLabel = t.projStateIdle;
                let pulse = false;
                if (r.waiting > 0) {
                  tone = "amber";
                  stateLabel = t.projStateWaiting;
                  pulse = true;
                } else if (r.running > 0) {
                  tone = "green";
                  stateLabel = t.projStateWorking;
                  pulse = true;
                } else if (r.failed > 0) {
                  tone = "red";
                  stateLabel = t.projStateFailed;
                }
                const pct = Math.max(6, Math.round((Number(r.total || 0) / maxTotal) * 100));
                const ago = fmtAgo(r.last_activity, lang);

                return `
                  <tr class="prj-row">
                    <td>
                      <div class="prj-name">
                        <span class="t3-dot tone-${tone} ${pulse ? "pulse" : ""}"></span>
                        <span>${esc(r.project)}</span>
                      </div>
                    </td>
                    <td>
                      <span class="t3-badge tone-${tone}">${esc(stateLabel)}</span>
                    </td>
                    <td class="prj-center t3-num">
                      ${r.running > 0 ? `<span class="t3-badge tone-green">${r.running}</span>` : `<span class="t3-muted">—</span>`}
                    </td>
                    <td class="prj-center t3-num">
                      ${r.inbox > 0 ? `<span class="t3-badge tone-blue">${r.inbox}</span>` : `<span class="t3-muted">—</span>`}
                    </td>
                    <td class="prj-right t3-num">
                      <div class="prj-total-cell">
                        <div class="prj-minibar"><div class="prj-minibar-fill" style="width:${pct}%"></div></div>
                        <strong>${Number(r.total || 0)}</strong>
                      </div>
                    </td>
                    <td class="prj-right t3-muted t3-num" style="font-size: 12px;">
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
        border-radius: 10px;
        background: var(--t3-surface);
        border: 1px solid var(--t3-divider);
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
        gap: 10px;
      }

      .prv-left {
        display: flex;
        align-items: center;
        gap: 11px;
        min-width: 0;
        flex: 1;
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
        font-size: 13.5px;
        font-weight: 600;
        color: var(--primary-text-color);
      }

      .prv-sub {
        display: flex;
        align-items: center;
        gap: 7px;
        font-size: 12px;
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
        color: var(--tone);
        background: color-mix(in srgb, var(--tone) 10%, transparent);
        border: 1px solid color-mix(in srgb, var(--tone) 22%, transparent);
      }

      .prv-msg ha-icon {
        --mdc-icon-size: 15px;
        margin-top: 1px;
        flex-shrink: 0;
      }
    `;
  }

  _render(hub) {
    const lang = getLang(this._hass);
    const t = I18N[lang];
    const states = hub.providers
      .map((eid) => this._hass?.states?.[eid])
      .filter(Boolean);

    if (states.length === 0) {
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
    states.sort((a, b) => {
      const oa = order[a.state] ?? 4;
      const ob = order[b.state] ?? 4;
      if (oa !== ob) return oa - ob;
      const na = a.attributes?.displayName || a.attributes?.friendly_name || a.entity_id;
      const nb = b.attributes?.displayName || b.attributes?.friendly_name || b.entity_id;
      return String(na).localeCompare(String(nb));
    });

    const toneMap = {
      ready: "green",
      warning: "amber",
      error: "red",
      disabled: "neutral",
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
                const name = attrs.displayName || attrs.friendly_name || s.entity_id;
                const ver = attrs.version || "";
                const totalSessions = Number(attrs.sessions || 0);
                const runSessions = Number(attrs.running_sessions || 0);
                const showMsg = attrs.message && st !== "ready";

                return `
                  <div class="prv-row" data-action="more-info" data-entity-id="${esc(s.entity_id)}">
                    <div class="prv-top">
                      <div class="prv-left">
                        <div class="t3-icon-circle tone-${tone}">
                          <ha-icon icon="${icon}"></ha-icon>
                        </div>
                        <div class="prv-info">
                          <div class="prv-name-row">
                            <span class="prv-name">${esc(name)}</span>
                            ${ver ? `<span class="t3-chip t3-mono">${esc(ver)}</span>` : ""}
                          </div>
                          <div class="prv-sub t3-num">
                            <span>${totalSessions === 1 ? esc(t.sessionOne) : `${totalSessions} ${esc(t.sessions)}`}</span>
                            ${
                              runSessions > 0
                                ? `<span class="t3-badge tone-green"><span class="t3-dot tone-green pulse"></span>${runSessions}</span>`
                                : ""
                            }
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
    name: "T3 Code: Live Status",
    description: "Hero overview and active sessions with live durations",
  },
  {
    tag: "t3code-usage-card",
    klass: T3UsageCard,
    name: "T3 Code: Usage Breakdown",
    description: "Cost by model, provider distribution and cache efficiency",
  },
  {
    tag: "t3code-sessions-card",
    klass: T3SessionsCard,
    name: "T3 Code: Sessions Table",
    description: "Filterable inbox and active session table",
  },
  {
    tag: "t3code-prs-card",
    klass: T3PrsCard,
    name: "T3 Code: Open Pull Requests",
    description: "Open pull requests linked to T3 Code sessions",
  },
  {
    tag: "t3code-projects-card",
    klass: T3ProjectsCard,
    name: "T3 Code: Projects",
    description: "Searchable project activity table with live indicators",
  },
  {
    tag: "t3code-providers-card",
    klass: T3ProvidersCard,
    name: "T3 Code: Providers",
    description: "Provider health, versions and active session counts",
  },
];

window.customCards = window.customCards || [];
for (const def of CARD_DEFS) {
  if (!customElements.get(def.tag)) {
    customElements.define(def.tag, def.klass);
  }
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
    needsYou: "Te necesita", today: "Hoy", cost: "Coste", working: "Trabajando", inbox: "Bandeja",
    openPrs: "PRs abiertas", machine: "Equipo", cpu: "CPU", memory: "Memoria",
    costPerDay: "Coste por día", thisMonth: "Este mes", spent: "Gastado", forecast: "Previsión",
    dailyAvg: "Media diaria", breakdown: "Reparto", last48: "Últimas 48 h", waiting: "Esperando",
    connection: "Conexión", version: "Versión", tokenExpires: "Token caduca", database: "Base de datos",
    refresh: "Actualizar", reconnect: "Reconectar", providers: "Proveedores", schedule: "Programación",
    tasks: "Tareas", next: "Próxima",
    missing: "No se encontró ninguna instancia de T3 Code. Añade la integración en *Ajustes → Dispositivos y servicios*.",
  },
  en: {
    title: "T3 Code",
    now: "Now", usage: "Usage", sessions: "Sessions", projects: "Projects", system: "System",
    needsYou: "Needs you", today: "Today", cost: "Cost", working: "Working", inbox: "Inbox",
    openPrs: "Open PRs", machine: "Machine", cpu: "CPU", memory: "Memory",
    costPerDay: "Cost per day", thisMonth: "This month", spent: "Spent", forecast: "Forecast",
    dailyAvg: "Daily average", breakdown: "Breakdown", last48: "Last 48 h", waiting: "Waiting",
    connection: "Connection", version: "Version", tokenExpires: "Token expires", database: "Database",
    refresh: "Refresh", reconnect: "Reconnect", providers: "Providers", schedule: "Schedule",
    tasks: "Tasks", next: "Next",
    missing: "No T3 Code instance found. Add the integration in *Settings → Devices & services*.",
  },
};

function slugifyName(text) {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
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
  const tile = (key, name, color, extra = {}) =>
    id(key) ? { type: "tile", entity: id(key), name, color, ...extra } : null;
  const half = { grid_options: { columns: 6 } };
  const trend = (hours) => ({
    features: [{ type: "trend-graph", hours_to_show: hours }],
    features_position: "bottom",
  });
  const heading = (text, icon, extra = {}) => ({ type: "heading", heading: text, icon, ...extra });
  const compact = (cards) => cards.filter(Boolean);
  const basePath =
    config?.url_path ||
    (typeof location !== "undefined" ? location.pathname.split("/")[1] : "") ||
    "t3-code";

  const costMonth = id("cost_month");
  const device = hass.devices?.[hub.deviceId];
  const statisticId =
    (costMonth && hass.states[costMonth]?.attributes?.statistic_id) ||
    `${CARD_PREFIX}:${slugifyName(device?.name || "")}_daily_cost`;

  const tasksVisible = id("scheduled_tasks")
    ? [{ condition: "numeric_state", entity: id("scheduled_tasks"), above: 0 }]
    : undefined;

  const badges = compact([
    id("connected") && {
      type: "entity", entity: id("connected"), show_name: true, color: "red",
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
    title: T.now, path: "now", icon: "mdi:robot-outline", type: "sections", max_columns: 3,
    badges,
    sections: [
      {
        type: "grid", column_span: 3,
        visibility: attentionConditions.length
          ? [{ condition: "or", conditions: attentionConditions }]
          : undefined,
        cards: [heading(T.needsYou, "mdi:hand-back-right-outline"), custom("attention")],
      },
      { type: "grid", column_span: 2, cards: [custom("status")] },
      {
        type: "grid",
        cards: compact([
          heading(T.today, "mdi:calendar-today"),
          tile("cost_today", T.cost, "green", { ...half, ...trend(24) }),
          tile("running_sessions", T.working, "blue", { ...half, ...trend(24) }),
          tile("inbox_sessions", T.inbox, "indigo", half),
          tile("open_pull_requests", T.openPrs, "purple", half),
          heading(T.machine, "mdi:desktop-tower-monitor", { heading_style: "subtitle" }),
          tile("cpu", T.cpu, "amber", { ...half, ...trend(6) }),
          tile("memory_used", T.memory, "deep-orange", { ...half, ...trend(6) }),
        ]),
      },
    ],
  };

  const usageView = {
    title: T.usage, path: "usage", icon: "mdi:chart-bar", type: "sections", max_columns: 3,
    sections: [
      {
        type: "grid", column_span: 2,
        cards: [
          heading(T.costPerDay, "mdi:chart-bar"),
          {
            type: "statistics-graph", title: "", chart_type: "bar", period: "day",
            stat_types: ["change"], days_to_show: 30, hide_legend: true,
            entities: [{ entity: statisticId, name: T.cost }],
            grid_options: { columns: "full", rows: 6 },
          },
        ],
      },
      {
        type: "grid",
        cards: compact([
          heading(T.thisMonth, "mdi:calendar-month"),
          tile("cost_month", T.spent, "blue", half),
          tile("cost_month_projected", T.forecast, "amber", half),
          tile("cost_daily_average", T.dailyAvg, "teal", half),
          tile("cost_today", T.today, "green", half),
          heading(T.breakdown, "mdi:chart-donut", { heading_style: "subtitle" }),
          custom("usage", { period: "month", max_models: 5 }),
        ]),
      },
    ],
  };

  const historyEntities = compact([
    id("running_sessions") && { entity: id("running_sessions"), name: T.working },
    id("waiting_sessions") && { entity: id("waiting_sessions"), name: T.waiting },
    id("inbox_sessions") && { entity: id("inbox_sessions"), name: T.inbox },
  ]);

  const sessionsView = {
    title: T.sessions, path: "sessions", icon: "mdi:forum-outline", type: "sections", max_columns: 3,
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
          heading(T.last48, "mdi:chart-timeline-variant"),
          historyEntities.length && { type: "history-graph", hours_to_show: 48, entities: historyEntities },
        ]),
      },
    ],
  };

  const projectsView = {
    title: T.projects, path: "projects", icon: "mdi:folder-multiple-outline", type: "sections",
    max_columns: 3,
    sections: [
      {
        type: "grid", column_span: 3,
        cards: [heading(T.projects, "mdi:folder-multiple-outline"), custom("projects")],
      },
    ],
  };

  const button = (key, name, color) =>
    tile(key, name, color, { hide_state: true, ...half });

  const systemView = {
    title: T.system, path: "system", icon: "mdi:cog-outline", type: "sections", max_columns: 3,
    sections: [
      {
        type: "grid",
        cards: compact([
          heading(T.connection, "mdi:lan-connect"),
          tile("connected", T.connection, "green", half),
          tile("server_version", T.version, "blue", half),
          tile("token_expires", T.tokenExpires, "amber", half),
          tile("database_size", T.database, "purple", half),
          button("refresh", T.refresh, "indigo"),
          button("reconnect", T.reconnect, "teal"),
        ]),
      },
      { type: "grid", cards: [heading(T.providers, "mdi:server-network"), custom("providers")] },
      {
        type: "grid",
        cards: compact([
          heading(T.machine, "mdi:desktop-tower-monitor"),
          tile("cpu", T.cpu, "amber", trend(24)),
          tile("memory_used", T.memory, "deep-orange", trend(24)),
          tasksVisible && heading(T.schedule, "mdi:calendar-clock", {
            heading_style: "subtitle", visibility: tasksVisible,
          }),
          tasksVisible && tile("scheduled_tasks", T.tasks, "blue", { ...half, visibility: tasksVisible }),
          tasksVisible && tile("next_scheduled_run", T.next, "teal", { ...half, visibility: tasksVisible }),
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

if (!customElements.get("ll-strategy-dashboard-t3code")) {
  customElements.define("ll-strategy-dashboard-t3code", T3DashboardStrategy);
}

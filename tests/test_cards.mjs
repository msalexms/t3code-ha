import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const registry = new Map();

class MockElement {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase();
    this.dataset = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this._value = "";
    this.placeholder = "";
  }
  setAttribute(k, v) {
    this.attributes.set(k, String(v));
  }
  getAttribute(k) {
    return this.attributes.get(k);
  }
  addEventListener(ev, fn) {
    if (!this.listeners.has(ev)) this.listeners.set(ev, []);
    this.listeners.get(ev).push(fn);
  }
  dispatchEvent(ev) {
    for (const fn of this.listeners.get(ev.type) || []) {
      fn(ev);
    }
    return true;
  }
  get value() {
    return this._value;
  }
  set value(v) {
    this._value = v;
  }
}

function parseElementsFromHtml(html) {
  const actions = [];
  const filters = [];
  const pfilters = [];

  const actionRe = /<(button|div)[^>]*data-action="([^"]+)"([^>]*)>/g;
  let m;
  while ((m = actionRe.exec(html)) !== null) {
    const attrs = m[3];
    const el = new MockElement(m[1]);
    el.dataset.action = m[2];
    const tid = /data-thread-id="([^"]*)"/.exec(attrs);
    const rid = /data-request-id="([^"]*)"/.exec(attrs);
    const eid = /data-entity-id="([^"]*)"/.exec(attrs);
    if (tid) el.dataset.threadId = tid[1];
    if (rid) el.dataset.requestId = rid[1];
    if (eid) el.dataset.entityId = eid[1];
    actions.push(el);
  }

  const filterRe = /data-filter="([^"]+)"/g;
  while ((m = filterRe.exec(html)) !== null) {
    const el = new MockElement("button");
    el.dataset.filter = m[1];
    filters.push(el);
  }

  const pfilterRe = /data-pfilter="([^"]+)"/g;
  while ((m = pfilterRe.exec(html)) !== null) {
    const el = new MockElement("button");
    el.dataset.pfilter = m[1];
    pfilters.push(el);
  }

  return { actions, filters, pfilters };
}

class MockContainer {
  constructor() {
    this._html = "";
    this._parsed = { actions: [], filters: [], pfilters: [] };
  }
  set innerHTML(val) {
    this._html = String(val);
    this._parsed = parseElementsFromHtml(this._html);
  }
  get innerHTML() {
    return this._html;
  }
  querySelectorAll(sel) {
    if (sel === "[data-pfilter]") return this._parsed.pfilters;
    return [];
  }
}

class MockShadowRoot {
  constructor(host) {
    this.host = host;
    this._html = "";
    this._input = null;
    this._filtersEl = null;
    this._bodyEl = null;
    this._parsed = { actions: [], filters: [], pfilters: [] };
  }
  set innerHTML(val) {
    this._html = String(val);
    this._parsed = parseElementsFromHtml(this._html);
    if (this._html.includes('<input type="search"')) {
      this._input = new MockElement("input");
    }
    if (this._html.includes('class="prj-filters"')) {
      this._filtersEl = this._filtersEl || new MockContainer();
      this._bodyEl = this._bodyEl || new MockContainer();
    }
  }
  get innerHTML() {
    return this._html;
  }
  querySelector(sel) {
    if (sel === ".prj-search input") return this._input;
    if (sel === ".prj-filters") return this._filtersEl;
    if (sel === ".prj-body") return this._bodyEl;
    return null;
  }
  querySelectorAll(sel) {
    if (sel === "[data-action]") return this._parsed.actions;
    if (sel === "[data-filter]") return this._parsed.filters;
    return [];
  }
}

globalThis.HTMLElement = class HTMLElement {
  constructor() {
    this._shadow = null;
    this._dispatched = [];
  }
  attachShadow() {
    this._shadow = new MockShadowRoot(this);
    return this._shadow;
  }
  get shadowRoot() {
    return this._shadow;
  }
  dispatchEvent(ev) {
    this._dispatched.push(ev);
    return true;
  }
};

globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
    this.bubbles = init.bubbles;
    this.composed = init.composed;
  }
};

globalThis.window = globalThis;
globalThis.customElements = {
  define(tag, klass) {
    registry.set(tag, klass);
  },
  get(tag) {
    return registry.get(tag);
  },
};

const cardsPath = path.resolve("custom_components/t3code/frontend/t3code-cards.js");
await import(pathToFileURL(cardsPath).href);

const expectedTags = [
  "t3code-attention-card",
  "t3code-status-card",
  "t3code-usage-card",
  "t3code-sessions-card",
  "t3code-prs-card",
  "t3code-projects-card",
  "t3code-providers-card",
];

for (const tag of expectedTags) {
  assert(registry.has(tag), `Missing custom element ${tag}`);
  assert(
    globalThis.window.customCards.some((c) => c.type === tag),
    `Missing customCards entry for ${tag}`
  );
}

// Verify dashboard.yaml references all and only registered custom cards, and zero emojis
const jsRaw = fs.readFileSync(cardsPath, "utf8");
const dashRaw = fs.readFileSync(path.resolve("examples/dashboard.yaml"), "utf8");
assert(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(jsRaw), "Emoji found in t3code-cards.js");
assert(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(dashRaw), "Emoji found in dashboard.yaml");
const yamlCardTags = new Set(
  [...dashRaw.matchAll(/type:\s*custom:(t3code-[a-z0-9-]+)/g)].map((m) => m[1])
);
assert.deepEqual([...yamlCardTags].sort(), [...expectedTags].sort());

function makeHass({ lang = "es", scopes = ["orchestration:read", "orchestration:operate"], empty = false, xss = false } = {}) {
  const calls = [];
  const nowIso = new Date(Date.now() - 15 * 60000).toISOString();
  const hubDev = "dev_hub_1";

  const entities = {
    "sensor.t3_code_equipo_sesiones_en_ejecucion": { entity_id: "sensor.t3_code_equipo_sesiones_en_ejecucion", platform: "t3code", device_id: hubDev, translation_key: "running_sessions" },
    "sensor.t3_code_equipo_sesiones_esperando_respuesta": { entity_id: "sensor.t3_code_equipo_sesiones_esperando_respuesta", platform: "t3code", device_id: hubDev, translation_key: "waiting_sessions" },
    "sensor.t3_code_equipo_sesiones_en_bandeja": { entity_id: "sensor.t3_code_equipo_sesiones_en_bandeja", platform: "t3code", device_id: hubDev, translation_key: "inbox_sessions" },
    "sensor.t3_code_equipo_sesiones_fallidas": { entity_id: "sensor.t3_code_equipo_sesiones_fallidas", platform: "t3code", device_id: hubDev, translation_key: "failed_sessions" },
    "sensor.t3_code_equipo_solicitudes_pendientes": { entity_id: "sensor.t3_code_equipo_solicitudes_pendientes", platform: "t3code", device_id: hubDev, translation_key: "pending_requests" },
    "sensor.t3_code_equipo_proyectos": { entity_id: "sensor.t3_code_equipo_proyectos", platform: "t3code", device_id: hubDev, translation_key: "projects" },
    "sensor.t3_code_equipo_prs_abiertas": { entity_id: "sensor.t3_code_equipo_prs_abiertas", platform: "t3code", device_id: hubDev, translation_key: "open_pull_requests" },
    "sensor.t3_code_equipo_ultima_actividad": { entity_id: "sensor.t3_code_equipo_ultima_actividad", platform: "t3code", device_id: hubDev, translation_key: "last_activity" },
    "sensor.t3_code_equipo_ultima_sesion": { entity_id: "sensor.t3_code_equipo_ultima_sesion", platform: "t3code", device_id: hubDev, translation_key: "latest_thread" },
    "sensor.t3_code_equipo_coste_hoy": { entity_id: "sensor.t3_code_equipo_coste_hoy", platform: "t3code", device_id: hubDev, translation_key: "cost_today" },
    "sensor.t3_code_equipo_coste_este_mes": { entity_id: "sensor.t3_code_equipo_coste_este_mes", platform: "t3code", device_id: hubDev, translation_key: "cost_month" },
    "sensor.t3_code_equipo_tokens_este_mes": { entity_id: "sensor.t3_code_equipo_tokens_este_mes", platform: "t3code", device_id: hubDev, translation_key: "tokens_month" },
    "sensor.t3_code_equipo_caducidad_del_token": { entity_id: "sensor.t3_code_equipo_caducidad_del_token", platform: "t3code", device_id: hubDev, translation_key: "token_expires" },
    "sensor.t3_code_equipo_proveedor_claude": { entity_id: "sensor.t3_code_equipo_proveedor_claude", platform: "t3code", device_id: hubDev, translation_key: "provider_status" },
    "sensor.t3_code_equipo_proveedor_copilot": { entity_id: "sensor.t3_code_equipo_proveedor_copilot", platform: "t3code", device_id: hubDev, translation_key: "provider_status" },
  };

  const title1 = xss ? '<img src=x onerror=alert(1)>' : "Integración T3 Code con Home Assistant";
  const badUrl = xss ? "javascript:alert(1)" : "http://127.0.0.1:3773/thread/t1";

  const states = empty
    ? {
        "sensor.t3_code_equipo_sesiones_en_ejecucion": { state: "0", attributes: { threads: [] } },
        "sensor.t3_code_equipo_sesiones_esperando_respuesta": { state: "0", attributes: {} },
        "sensor.t3_code_equipo_sesiones_en_bandeja": { state: "0", attributes: { threads: [] } },
        "sensor.t3_code_equipo_solicitudes_pendientes": { state: "0", attributes: { requests: [] } },
        "sensor.t3_code_equipo_proyectos": { state: "0", attributes: { summary: [] } },
        "sensor.t3_code_equipo_prs_abiertas": { state: "0", attributes: { pull_requests: [] } },
        "sensor.t3_code_equipo_coste_hoy": { state: "0.00", attributes: {} },
        "sensor.t3_code_equipo_coste_este_mes": { state: "0.00", attributes: {} },
        "sensor.t3_code_equipo_tokens_este_mes": { state: "0", attributes: {} },
        "sensor.t3_code_equipo_caducidad_del_token": { state: "2027-01-01T00:00:00Z", attributes: { scopes } },
      }
    : {
        "sensor.t3_code_equipo_sesiones_en_ejecucion": {
          state: "1",
          attributes: {
            threads: [
              {
                thread_id: "t1",
                title: title1,
                project: "t3Code-HA",
                status: "running",
                model: "claude-opus-5-5",
                effort: "high",
                branch: "feat/cards",
                run_started_at: nowIso,
                updated_at: nowIso,
                goal: "Rediseñar dashboards sin emojis",
                open_prs: 1,
                url: badUrl,
              },
            ],
          },
        },
        "sensor.t3_code_equipo_sesiones_esperando_respuesta": { state: "0", attributes: {} },
        "sensor.t3_code_equipo_sesiones_en_bandeja": {
          state: "2",
          attributes: {
            threads: [
              {
                thread_id: "t1",
                title: title1,
                project: "t3Code-HA",
                status: "running",
                model: "claude-opus-5-5",
                run_started_at: nowIso,
                updated_at: nowIso,
                open_prs: 1,
                url: badUrl,
              },
              {
                thread_id: "t2",
                title: "Sesión completada",
                project: "ha-model",
                status: "completed",
                model: "claude-sonnet-5-5",
                updated_at: nowIso,
                url: "https://example.com/t2",
              },
              {
                thread_id: "t3",
                title: "Sesión fallida",
                project: "cv",
                status: "failed",
                updated_at: nowIso,
                url: "https://example.com/t3",
              },
            ],
          },
        },
        "sensor.t3_code_equipo_solicitudes_pendientes": {
          state: "1",
          attributes: {
            requests: [
              {
                thread_id: "t4",
                request_id: "req_1",
                kind: "command",
                title: title1,
                project: "t3Code-HA",
                created_at: nowIso,
                url: badUrl,
              },
            ],
          },
        },
        "sensor.t3_code_equipo_proyectos": {
          state: "19",
          attributes: {
            summary: [
              { project: "t3Code-HA", running: 1, waiting: 0, inbox: 1, failed: 0, total: 3, last_activity: nowIso },
              { project: "unslop-pad", running: 0, waiting: 0, inbox: 3, failed: 0, total: 5, last_activity: nowIso },
            ],
          },
        },
        "sensor.t3_code_equipo_prs_abiertas": {
          state: "1",
          attributes: {
            pull_requests: [
              {
                title: title1,
                repository: "msalexms/t3code-ha",
                number: 12,
                url: badUrl,
                draft: false,
                additions: 420,
                deletions: 85,
                updated_at: nowIso,
                project: "t3Code-HA",
              },
            ],
          },
        },
        "sensor.t3_code_equipo_ultima_actividad": { state: nowIso, attributes: {} },
        "sensor.t3_code_equipo_ultima_sesion": { state: "Última", attributes: { project: "t3Code-HA", updated_at: nowIso, url: "https://example.com/last" } },
        "sensor.t3_code_equipo_coste_hoy": { state: "53.94", attributes: {} },
        "sensor.t3_code_equipo_coste_este_mes": {
          state: "183.98",
          attributes: {
            cost_by_model: {
              "claude-opus-5-5": 169.66,
              "claude-sonnet-5-5": 8.80,
              "gemini-4-neon": 4.50,
              "deepseek-v4.1-flash": 0.55,
              "gemini-4-hydrogen": 0.40,
              "other-model": 0.06,
            },
            cost_by_provider: { claude: 178.47, antigravity: 4.97, opencode: 0.55 },
            cache_hit_ratio: 0.967,
            cache_savings_usd: 1601.59,
          },
        },
        "sensor.t3_code_equipo_tokens_este_mes": { state: "42300000", attributes: { sessions: 38 } },
        "sensor.t3_code_equipo_caducidad_del_token": { state: "2027-01-01T00:00:00Z", attributes: { scopes } },
        "sensor.t3_code_equipo_proveedor_claude": {
          state: "ready",
          attributes: { displayName: "Claude", version: "2.1.340", sessions: 17, running_sessions: 1 },
        },
        "sensor.t3_code_equipo_proveedor_copilot": {
          state: "warning",
          attributes: { displayName: "GitHub Copilot", version: "1.0.115", sessions: 0, message: "The ACP agent could not create a test session." },
        },
      };

  return {
    language: lang,
    locale: { language: lang },
    entities,
    states,
    calls,
    async callService(domain, service, data) {
      calls.push({ domain, service, data });
    },
  };
}

for (const lang of ["es", "en"]) {
  const hass = makeHass({ lang });
  for (const tag of expectedTags) {
    const Card = registry.get(tag);
    const el = new Card();
    el.setConfig({ prefix: "t3_code_equipo" });
    el.hass = hass;
    const html = el.shadowRoot.innerHTML;
    assert(html.includes("<ha-card>"), `${tag} did not render <ha-card> (${lang})`);
    assert(!/[\u{1F300}-\u{1FAFF}]/u.test(html), `${tag} rendered an emoji!`);
  }
}

const emptyHass = makeHass({ empty: true });
for (const tag of expectedTags) {
  const Card = registry.get(tag);
  const el = new Card();
  el.setConfig({});
  el.hass = emptyHass;
  assert(el.shadowRoot.innerHTML.includes("<ha-card>"), `${tag} empty state failed`);
}

const xssHass = makeHass({ xss: true });
for (const tag of ["t3code-attention-card", "t3code-status-card", "t3code-sessions-card", "t3code-prs-card"]) {
  const Card = registry.get(tag);
  const el = new Card();
  el.setConfig({});
  el.hass = xssHass;
  const html = el.shadowRoot.innerHTML;
  assert(!html.includes("<img src=x"), `${tag} failed to escape HTML tag`);
  assert(html.includes("&lt;img src=x onerror=alert(1)&gt;"), `${tag} missing escaped string`);
  assert(!html.includes("javascript:alert(1)"), `${tag} failed to strip javascript: URL`);
}

{
  const readHass = makeHass({ scopes: ["orchestration:read"] });
  const Att = registry.get("t3code-attention-card");
  const attEl = new Att();
  attEl.setConfig({});
  attEl.hass = readHass;
  assert(!attEl.shadowRoot.innerHTML.includes('data-action="approve"'), "Read-only token showed approve button");

  const opHass = makeHass({ scopes: ["orchestration:read", "orchestration:operate"] });
  const attOp = new Att();
  attOp.setConfig({});
  attOp.hass = opHass;
  const approveBtn = attOp.shadowRoot.querySelectorAll("[data-action]").find((b) => b.dataset.action === "approve");
  assert(approveBtn, "Operate token should show approve button");
  approveBtn.dispatchEvent({ type: "click", stopPropagation() {} });
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(opHass.calls[0], {
    domain: "t3code",
    service: "respond_request",
    data: { thread_id: "t4", request_id: "req_1", decision: "accept" },
  });

  const Stat = registry.get("t3code-status-card");
  const statEl = new Stat();
  statEl.setConfig({});
  statEl.hass = opHass;
  let stopBtn = statEl.shadowRoot.querySelectorAll("[data-action]").find((b) => b.dataset.action === "stop");
  assert(stopBtn, "Status card missing stop button");
  stopBtn.dispatchEvent({ type: "click", stopPropagation() {} });
  assert.equal(opHass.calls.length, 1);
  assert(statEl.shadowRoot.innerHTML.includes("¿Parar?"));
  stopBtn = statEl.shadowRoot.querySelectorAll("[data-action]").find((b) => b.dataset.action === "stop");
  stopBtn.dispatchEvent({ type: "click", stopPropagation() {} });
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(opHass.calls[1], {
    domain: "t3code",
    service: "stop_thread",
    data: { thread_id: "t1" },
  });

  const Ses = registry.get("t3code-sessions-card");
  const sesEl = new Ses();
  sesEl.setConfig({});
  sesEl.hass = opHass;
  const settleBtn = sesEl.shadowRoot.querySelectorAll("[data-action]").find((b) => b.dataset.action === "settle");
  assert(settleBtn, "Sessions card missing settle button");
  settleBtn.dispatchEvent({ type: "click", stopPropagation() {} });
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(opHass.calls[2], {
    domain: "t3code",
    service: "settle_thread",
    data: { thread_id: "t2" },
  });
}

{
  const Prj = registry.get("t3code-projects-card");
  const prjEl = new Prj();
  prjEl.setConfig({});
  prjEl.hass = makeHass();
  const inputBefore = prjEl.shadowRoot.querySelector(".prj-search input");
  assert(inputBefore);
  prjEl.hass = makeHass({ lang: "es" });
  const inputAfter = prjEl.shadowRoot.querySelector(".prj-search input");
  assert.strictEqual(inputBefore, inputAfter, "Projects search input node was replaced on hass update!");
}

{
  // Dashboard strategy: generates all views, resolves real entity ids, no prefix needed.
  const Strategy = registry.get("ll-strategy-dashboard-t3code");
  assert(Strategy && typeof Strategy.generate === "function", "Missing dashboard strategy");
  const hass = makeHass({ lang: "es" });
  hass.states["sensor.t3_code_equipo_coste_este_mes"].attributes.statistic_id = "t3code:t3_code_equipo_daily_cost";
  const dash = await Strategy.generate({ url_path: "t3-code" }, hass);
  assert.deepEqual(dash.views.map((v) => v.path), ["now", "usage", "sessions", "projects", "system"]);
  assert.equal(dash.views[0].title, "Ahora");
  const json = JSON.stringify(dash);
  assert(!json.includes("t3_code_equipo_sesiones_en_ejecucion") || json.includes('"entity":"sensor.t3_code_equipo_sesiones_en_ejecucion"'));
  assert(json.includes("t3code:t3_code_equipo_daily_cost"), "statistic id not taken from attribute");
  assert(json.includes('"device_id":"dev_hub_1"'), "custom cards should be pinned to the hub device");
  for (const m of json.matchAll(/"entity":"([^"]+)"/g)) {
    if (m[1].startsWith("t3code:")) continue;
    assert(m[1] in hass.states, `strategy references missing entity ${m[1]}`);
  }
  for (const m of json.matchAll(/"type":"custom:([^"]+)"/g)) {
    assert(registry.has(m[1]), `strategy uses unregistered card ${m[1]}`);
  }
  const en = await Strategy.generate({}, makeHass({ lang: "en" }));
  assert.equal(en.views[1].title, "Usage");
  const none = await Strategy.generate({}, { states: {}, entities: {}, language: "es" });
  assert.equal(none.views.length, 1, "no hub should yield a single help view");
}

console.log("ALL_CARDS_JS_TESTS_PASSED");

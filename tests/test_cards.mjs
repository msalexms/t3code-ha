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
  appendChild(child) {
    this._children = [...(this._children || []), child];
    return child;
  }
  setAttribute(k, v) {
    (this._attrs ||= new Map()).set(k, String(v));
  }
  getAttribute(k) {
    return this._attrs?.get(k) ?? null;
  }
  hasAttribute(k) {
    return Boolean(this._attrs?.has(k));
  }
  removeAttribute(k) {
    this._attrs?.delete(k);
  }
  toggleAttribute(k, force) {
    const on = force === undefined ? !this.hasAttribute(k) : Boolean(force);
    if (on) this.setAttribute(k, "");
    else this.removeAttribute(k);
    return on;
  }
  get isConnected() {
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

globalThis.document = { createElement: (tag) => new MockElement(tag) };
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
  "t3code-tokens-card",
  "t3code-summary-card",
  "t3code-daily-chart-card",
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
for (const tag of yamlCardTags) {
  assert(expectedTags.includes(tag), `dashboard.yaml uses unregistered card ${tag}`);
}

function makeHass({ lang = "en", scopes = ["orchestration:read", "orchestration:operate"], empty = false, xss = false } = {}) {
  const calls = [];
  const nowIso = new Date(Date.now() - 15 * 60000).toISOString();
  const hubDev = "dev_hub_1";

  const entities = {
    "sensor.t3_code_my_pc_running_sessions": { entity_id: "sensor.t3_code_my_pc_running_sessions", platform: "t3code", device_id: hubDev, translation_key: "running_sessions" },
    "sensor.t3_code_my_pc_sessions_waiting_for_input": { entity_id: "sensor.t3_code_my_pc_sessions_waiting_for_input", platform: "t3code", device_id: hubDev, translation_key: "waiting_sessions" },
    "sensor.t3_code_my_pc_inbox_sessions": { entity_id: "sensor.t3_code_my_pc_inbox_sessions", platform: "t3code", device_id: hubDev, translation_key: "inbox_sessions" },
    "sensor.t3_code_my_pc_failed_sessions": { entity_id: "sensor.t3_code_my_pc_failed_sessions", platform: "t3code", device_id: hubDev, translation_key: "failed_sessions" },
    "sensor.t3_code_my_pc_pending_requests": { entity_id: "sensor.t3_code_my_pc_pending_requests", platform: "t3code", device_id: hubDev, translation_key: "pending_requests" },
    "sensor.t3_code_my_pc_projects": { entity_id: "sensor.t3_code_my_pc_projects", platform: "t3code", device_id: hubDev, translation_key: "projects" },
    "sensor.t3_code_my_pc_open_pull_requests": { entity_id: "sensor.t3_code_my_pc_open_pull_requests", platform: "t3code", device_id: hubDev, translation_key: "open_pull_requests" },
    "sensor.t3_code_my_pc_last_activity": { entity_id: "sensor.t3_code_my_pc_last_activity", platform: "t3code", device_id: hubDev, translation_key: "last_activity" },
    "sensor.t3_code_my_pc_latest_session": { entity_id: "sensor.t3_code_my_pc_latest_session", platform: "t3code", device_id: hubDev, translation_key: "latest_thread" },
    "sensor.t3_code_my_pc_cost_today": { entity_id: "sensor.t3_code_my_pc_cost_today", platform: "t3code", device_id: hubDev, translation_key: "cost_today" },
    "sensor.t3_code_my_pc_cost_this_month": { entity_id: "sensor.t3_code_my_pc_cost_this_month", platform: "t3code", device_id: hubDev, translation_key: "cost_month" },
    "sensor.t3_code_my_pc_tokens_this_month": { entity_id: "sensor.t3_code_my_pc_tokens_this_month", platform: "t3code", device_id: hubDev, translation_key: "tokens_month" },
    "sensor.t3_code_my_pc_token_expires": { entity_id: "sensor.t3_code_my_pc_token_expires", platform: "t3code", device_id: hubDev, translation_key: "token_expires" },
    "sensor.t3_code_my_pc_provider_claude": { entity_id: "sensor.t3_code_my_pc_provider_claude", platform: "t3code", device_id: hubDev, translation_key: "provider_status" },
    "sensor.t3_code_my_pc_provider_copilot": { entity_id: "sensor.t3_code_my_pc_provider_copilot", platform: "t3code", device_id: hubDev, translation_key: "provider_status" },
  };

  const title1 = xss ? '<img src=x onerror=alert(1)>' : "T3 Code Home Assistant integration";
  const badUrl = xss ? "javascript:alert(1)" : "http://127.0.0.1:3773/thread/t1";

  const states = empty
    ? {
        "sensor.t3_code_my_pc_running_sessions": { state: "0", attributes: { threads: [] } },
        "sensor.t3_code_my_pc_sessions_waiting_for_input": { state: "0", attributes: {} },
        "sensor.t3_code_my_pc_inbox_sessions": { state: "0", attributes: { threads: [] } },
        "sensor.t3_code_my_pc_pending_requests": { state: "0", attributes: { requests: [] } },
        "sensor.t3_code_my_pc_projects": { state: "0", attributes: { summary: [] } },
        "sensor.t3_code_my_pc_open_pull_requests": { state: "0", attributes: { pull_requests: [] } },
        "sensor.t3_code_my_pc_cost_today": { state: "0.00", attributes: {} },
        "sensor.t3_code_my_pc_cost_this_month": { state: "0.00", attributes: {} },
        "sensor.t3_code_my_pc_tokens_this_month": { state: "0", attributes: {} },
        "sensor.t3_code_my_pc_token_expires": { state: "2027-01-01T00:00:00Z", attributes: { scopes } },
      }
    : {
        "sensor.t3_code_my_pc_running_sessions": {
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
                goal: "Redesign dashboards without emojis",
                open_prs: 1,
                url: badUrl,
              },
            ],
          },
        },
        "sensor.t3_code_my_pc_sessions_waiting_for_input": { state: "0", attributes: {} },
        "sensor.t3_code_my_pc_inbox_sessions": {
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
                title: "Session completed",
                project: "ha-model",
                status: "completed",
                model: "claude-sonnet-5-5",
                updated_at: nowIso,
                url: "https://example.com/t2",
              },
              {
                thread_id: "t3",
                title: "Session failed",
                project: "cv",
                status: "failed",
                updated_at: nowIso,
                url: "https://example.com/t3",
              },
            ],
          },
        },
        "sensor.t3_code_my_pc_pending_requests": {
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
        "sensor.t3_code_my_pc_projects": {
          state: "19",
          attributes: {
            summary: [
              { project: "t3Code-HA", running: 1, waiting: 0, inbox: 1, failed: 0, total: 3, last_activity: nowIso },
              { project: "unslop-pad", running: 0, waiting: 0, inbox: 3, failed: 0, total: 5, last_activity: nowIso },
            ],
          },
        },
        "sensor.t3_code_my_pc_open_pull_requests": {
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
        "sensor.t3_code_my_pc_last_activity": { state: nowIso, attributes: {} },
        "sensor.t3_code_my_pc_latest_session": { state: "Latest", attributes: { project: "t3Code-HA", updated_at: nowIso, url: "https://example.com/last" } },
        "sensor.t3_code_my_pc_cost_today": { state: "53.94", attributes: {} },
        "sensor.t3_code_my_pc_cost_this_month": {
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
        "sensor.t3_code_my_pc_tokens_this_month": { state: "42300000", attributes: { sessions: 38 } },
        "sensor.t3_code_my_pc_token_expires": { state: "2027-01-01T00:00:00Z", attributes: { scopes } },
        "sensor.t3_code_my_pc_provider_claude": {
          state: "ready",
          attributes: { displayName: "Claude", version: "2.1.340", sessions: 17, running_sessions: 1 },
        },
        "sensor.t3_code_my_pc_provider_copilot": {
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
    el.setConfig({ prefix: "t3_code_my_pc" });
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
  assert(statEl.shadowRoot.innerHTML.includes("Stop?"));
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
  const dash = await Strategy.generate({ url_path: "t3-code" }, hass);
  assert.deepEqual(dash.views.map((v) => v.path), ["now", "usage", "sessions", "projects", "system"]);
  assert.equal(dash.views[0].title, "Ahora");
  const json = JSON.stringify(dash);
  assert(!json.includes("t3_code_my_pc_running_sessions") || json.includes('"entity":"sensor.t3_code_my_pc_running_sessions"'));
  const usageJson = JSON.stringify(dash.views[1]);
  for (const tag of ["daily-chart", "summary", "tokens", "usage"]) {
    assert(usageJson.includes(`"custom:t3code-${tag}-card"`), `usage view should use the ${tag} card`);
  }
  assert(usageJson.includes('"metric":"tokens"'), "usage view should include a token summary");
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

{
  // Every card has a visual editor with a title and an instance picker.
  for (const tag of expectedTags) {
    const Card = registry.get(tag);
    assert.equal(typeof Card.getConfigElement, "function", `${tag} has no visual editor`);
    const editor = Card.getConfigElement();
    editor.setConfig({ type: `custom:${tag}` });
    const form = editor._form;
    assert(form, `${tag} editor did not create ha-form`);
    const names = JSON.stringify(form.schema);
    assert(names.includes('"title"') && names.includes('"device_id"'), `${tag} editor misses common fields`);
    assert.equal(form.computeLabel({ name: "title" }), "Title");
  }

  // Defaults are shown in the form and left out of the saved config.
  const Tok = registry.get("t3code-tokens-card");
  const ed = Tok.getConfigElement();
  ed.setConfig({ type: "custom:t3code-tokens-card", title: "Mine" });
  assert.equal(ed._form.data.show_chart, true, "editor should show default-on toggles as on");
  assert.equal(ed._form.data.days, 30);
  assert.equal(ed._form.data.period, "month");
  ed._form.dispatchEvent({
    type: "value-changed",
    stopPropagation() {},
    detail: { value: { ...ed._form.data, show_chart: false, days: 30, title: "" } },
  });
  const saved = ed._dispatched.at(-1).detail.config;
  assert.deepEqual(saved, { type: "custom:t3code-tokens-card", show_chart: false }, JSON.stringify(saved));
}

{
  // Usage-focused cards render tokens, history and titles.
  const hass = makeHass({ lang: "en" });
  const today = new Date();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const history = {};
  const costHistory = {};
  for (let i = 0; i < 40; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    history[iso(d)] = 1000000 * (i + 1);
    costHistory[iso(d)] = i + 0.5;
  }
  hass.states["sensor.t3_code_my_pc_tokens_this_month"].attributes = {
    sessions: 38,
    input_tokens: 1000,
    output_tokens: 3000,
    cache_read_tokens: 90000,
    cache_write_tokens: 6000,
    cache_hit_ratio: 0.9,
    tokens_by_model: { "claude-opus-5-5": 80000, "gemini-4-neon": 20000 },
    tokens_by_provider: { claude: 80000, antigravity: 20000 },
    tokens_history: history,
  };
  hass.states["sensor.t3_code_my_pc_cost_this_month"].attributes.cost_history = costHistory;

  const Tok = registry.get("t3code-tokens-card");
  const tok = new Tok();
  tok.setConfig({ title: "My tokens", days: 14 });
  tok.hass = hass;
  const tokHtml = tok.shadowRoot.innerHTML;
  assert(tokHtml.includes("My tokens"), "card title not rendered");
  assert(tokHtml.includes("Cache read") && tokHtml.includes("claude-opus-5-5"), "tokens card misses mix or models");
  assert.equal((tokHtml.match(/class="bar/g) || []).length, 14, "tokens chart should have one bar per day");

  const tokMin = new Tok();
  tokMin.setConfig({ show_split: false, show_chart: false, show_models: false });
  tokMin.hass = hass;
  assert(!tokMin.shadowRoot.innerHTML.includes("Cache read"), "show_split: false ignored");
  assert(!tokMin.shadowRoot.innerHTML.includes("<svg"), "show_chart: false ignored");

  const Chart = registry.get("t3code-daily-chart-card");
  const chart = new Chart();
  chart.setConfig({ metric: "cost", days: 30 });
  chart.hass = hass;
  assert.equal((chart.shadowRoot.innerHTML.match(/class="bar/g) || []).length, 30);

  const Sum = registry.get("t3code-summary-card");
  const sum = new Sum();
  sum.setConfig({ metric: "tokens" });
  sum.hass = hass;
  assert(sum.shadowRoot.innerHTML.includes("Month-end estimate"), "summary card misses forecast");

  const Usage = registry.get("t3code-usage-card");
  const usage = new Usage();
  usage.setConfig({ metric: "tokens", show_cache: false, show_providers: false });
  usage.hass = hass;
  const usageHtml = usage.shadowRoot.innerHTML;
  assert(usageHtml.includes("80K") || usageHtml.includes("80k"), "usage card in tokens mode should show token values");
  assert(!usageHtml.includes("cache hit rate"), "show_cache: false ignored");
}

{
  // Robustness against odd config values and an offline server.
  const hass = makeHass();
  const costHistory = {};
  for (let i = 0; i < 40; i++) {
    const d = new Date(Date.now() - i * 86400000);
    costHistory[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`] = i + 1;
  }
  hass.states["sensor.t3_code_my_pc_cost_this_month"].attributes.cost_history = costHistory;
  const Chart = registry.get("t3code-daily-chart-card");

  const evil = new Chart();
  evil.setConfig({ metric: "cost", color: "red;position:fixed;inset:0", title: "Costs $' in $& August" });
  evil.hass = hass;
  const evilHtml = evil.shadowRoot.innerHTML;
  assert(!evilHtml.includes("position:fixed"), "color escaped its CSS declaration");
  assert(evilHtml.includes("Costs $&#39; in $&amp; August") || evilHtml.includes("Costs $' in $& August"), "title with $ was mangled");
  assert.equal((evilHtml.match(/class="t3-card-title"/g) || []).length, 1, "title duplicated the card");
  assert.equal((evilHtml.match(/<ha-card>/g) || []).length, 1, "title injected markup");

  const nan = new Chart();
  nan.setConfig({ metric: "cost", days: "30d", height: "big" });
  nan.hass = hass;
  assert.equal((nan.shadowRoot.innerHTML.match(/class="bar/g) || []).length, 30, "non-numeric days must fall back to 30");
  assert(!nan.shadowRoot.innerHTML.includes("NaN"), "NaN leaked into the chart");

  // Offline: unavailable sensors must not read as "all calm" or keep action buttons.
  const offline = makeHass();
  for (const [id, st] of Object.entries(offline.states)) {
    if (id.startsWith("sensor.t3_code_my_pc_")) offline.states[id] = { ...st, state: "unavailable", attributes: {} };
  }
  for (const tag of ["t3code-status-card", "t3code-attention-card", "t3code-sessions-card", "t3code-projects-card"]) {
    const Card = registry.get(tag);
    const card = new Card();
    card.setConfig({});
    card.hass = offline;
    const html = card.shadowRoot.innerHTML;
    assert(html.includes("T3 Code is offline"), `${tag} does not show the offline state`);
    assert(!html.includes("data-action"), `${tag} shows actions while offline`);
    // Comes back when the server does.
    card.hass = makeHass();
    assert(!card.shadowRoot.innerHTML.includes("T3 Code is offline"), `${tag} stays offline`);
  }

  // A read-only token hides actions even when the token sensor is disabled.
  const Status = registry.get("t3code-status-card");
  for (const canOp of [false, true]) {
    const h = makeHass();
    delete h.states["sensor.t3_code_my_pc_token_expires"];
    h.entities["binary_sensor.t3_code_my_pc_connected"] = {
      entity_id: "binary_sensor.t3_code_my_pc_connected", platform: "t3code", device_id: "dev_hub_1", translation_key: "connected",
    };
    h.states["binary_sensor.t3_code_my_pc_connected"] = { state: "on", attributes: { synced: true, can_operate: canOp } };
    const card = new Status();
    card.setConfig({});
    card.hass = h;
    assert.equal(card.shadowRoot.innerHTML.includes('data-action="stop"'), canOp, `can_operate=${canOp} not honoured`);
  }
}

{
  // Usage cards fall back to the statistics Home Assistant saved while offline.
  const today = new Date();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const offline = makeHass();
  offline.config = { time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
  for (const [id, st] of Object.entries(offline.states)) {
    if (id.startsWith("sensor.t3_code_my_pc_")) offline.states[id] = { ...st, state: "unavailable", attributes: {} };
  }
  const ws = [];
  offline.callWS = async (msg) => {
    ws.push(msg);
    if (msg.type === "recorder/list_statistic_ids") {
      return [
        { statistic_id: "t3code:t3_code_my_pc_daily_cost", source: "t3code", name: "T3 Code My PC daily cost" },
        { statistic_id: "t3code:t3_code_my_pc_daily_tokens", source: "t3code", name: "T3 Code My PC daily tokens" },
        { statistic_id: "sensor.other", source: "recorder" },
      ];
    }
    if (msg.type === "recorder/statistics_during_period") {
      const id = msg.statistic_ids[0];
      const tokens = id.endsWith("_tokens");
      return {
        [id]: [
          { start: midnight(yesterday), change: tokens ? 1000 : 2.5 },
          { start: midnight(today), change: tokens ? 500 : 1.25 },
        ],
      };
    }
    throw new Error(`unexpected ${msg.type}`);
  };
  const flush = () => new Promise((r) => setTimeout(r, 0));
  for (const [tag, config, expect] of [
    ["t3code-daily-chart-card", {}, "$1.25"],
    ["t3code-summary-card", {}, "$1.25"],
    // Month total: 1000 yesterday + 500 today, unless yesterday was last month.
    ["t3code-tokens-card", {}, iso(yesterday).slice(0, 7) === iso(today).slice(0, 7) ? '"use-hero-num t3-num">1.5K<' : '"use-hero-num t3-num">500<'],
    ["t3code-summary-card", { metric: "tokens" }, "500"],
  ]) {
    const Card = registry.get(tag);
    const card = new Card();
    card.setConfig(config);
    card.hass = offline;
    assert(card.shadowRoot.innerHTML.includes("Loading saved data"), `${tag} shows no loading state`);
    for (let i = 0; i < 5; i++) await flush();
    const html = card.shadowRoot.innerHTML;
    assert(html.includes("Offline · saved data"), `${tag} has no saved-data badge: ${html.slice(-400)}`);
    assert(html.includes(expect), `${tag} misses ${expect}`);
    assert(!html.includes("data-action"), `${tag} offers actions on saved data`);
  }
  assert(ws.some((m) => m.statistic_ids?.[0] === "t3code:t3_code_my_pc_daily_tokens"), "tokens statistic not read");
  // Same-day cost appears in the month total too (yesterday may be last month).
  const sameMonth = iso(yesterday).slice(0, 7) === iso(today).slice(0, 7);
  const Summary = registry.get("t3code-summary-card");
  const sum = new Summary();
  sum.setConfig({});
  sum.hass = offline;
  assert(sum.shadowRoot.innerHTML.includes(sameMonth ? "$3.75" : "$1.25"), "saved month total is wrong");

  // No statistics at all: the plain offline card.
  const bare = { ...offline, callWS: async () => [] };
  const Chart = registry.get("t3code-daily-chart-card");
  const chart = new Chart();
  chart.setConfig({ device_id: "dev_hub_1", days: 14 });
  chart.hass = bare;
  for (let i = 0; i < 5; i++) await flush();
  assert(chart.shadowRoot.innerHTML.includes("T3 Code is offline"), "no-statistics fallback missing");

  // Appearance, compact and max_items.
  const Prs = registry.get("t3code-sessions-card");
  const list = new Prs();
  list.setConfig({ appearance: "transparent", compact: true, max_items: 1 });
  list.hass = makeHass();
  assert.equal(list.getAttribute("appearance"), "transparent");
  assert(list.hasAttribute("compact"));
  assert(list.shadowRoot.innerHTML.includes('data-thread-id="t1"'));
  assert(!list.shadowRoot.innerHTML.includes('data-thread-id="t2"'), "max_items ignored");
  list.setConfig({ appearance: "<bad>" });
  assert.equal(list.getAttribute("appearance"), null, "unknown appearance kept");
  assert(!list.hasAttribute("compact"));

  // The strategy can be pinned to a config entry (one sidebar dashboard per server).
  const Strategy = registry.get("ll-strategy-dashboard-t3code");
  const h = makeHass();
  h.devices = {
    dev_hub_1: { config_entries: ["entry_a"], via_device_id: null },
    dev_proj: { config_entries: ["entry_a"], via_device_id: "dev_hub_1" },
    dev_hub_2: { config_entries: ["entry_b"], via_device_id: null },
  };
  const dash = await Strategy.generate({ entry_id: "entry_b" }, h);
  assert(JSON.stringify(dash).includes('"device_id":"dev_hub_2"'), "entry_id not honoured");
  const dashA = await Strategy.generate({ entry_id: "entry_a" }, h);
  assert(JSON.stringify(dashA).includes('"device_id":"dev_hub_1"'), "entry_id A not honoured");
}

{
  // Fixes from the v1.3.0 review.
  const flush = () => new Promise((r) => setTimeout(r, 0));
  // Saved "today" follows Home Assistant's time zone, not the browser's.
  const dayIn = (tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const localDay = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  // UTC+14 or UTC-11: one of them is always on another day than the test machine.
  const zone = dayIn("Pacific/Kiritimati") !== localDay ? "Pacific/Kiritimati" : "Pacific/Pago_Pago";
  const haToday = dayIn(zone);
  assert.notEqual(haToday, localDay);
  const h = makeHass();
  h.config = { time_zone: zone };
  for (const [id, st] of Object.entries(h.states)) {
    if (id.startsWith("sensor.t3_code_my_pc_")) h.states[id] = { ...st, state: "unavailable", attributes: {} };
  }
  h.callWS = async (msg) => {
    if (msg.type === "recorder/list_statistic_ids") {
      return [{ statistic_id: "t3code:tz_daily_cost", source: "t3code" }];
    }
    return { [msg.statistic_ids[0]]: [{ start: Date.now(), change: 7.77 }] };
  };
  const Summary = registry.get("t3code-summary-card");
  const card = new Summary();
  card.setConfig({ title: "tz", statistic_id: "t3code:tz_daily_cost" }); // its own cache entry
  card.hass = h;
  for (let i = 0; i < 5; i++) await flush();
  const html = card.shadowRoot.innerHTML;
  assert(html.includes("Today") && html.includes("$7.77"), `HA-zone today (${haToday}) not used`);

  // A registered entity with no state yet counts as offline.
  const starting = makeHass();
  delete starting.states["sensor.t3_code_my_pc_cost_this_month"];
  starting.callWS = async () => [];
  starting.config = { time_zone: "UTC" };
  const Chart = registry.get("t3code-daily-chart-card");
  const chart = new Chart();
  chart.setConfig({ title: "starting", days: 9 });
  chart.hass = starting;
  for (let i = 0; i < 5; i++) await flush();
  assert(chart.shadowRoot.innerHTML.includes("T3 Code is offline"), "missing state not treated as offline");

  // Two servers, one statistic: it may be the other server's, so it isn't used.
  {
    const two = makeHass();
    two.config = { time_zone: "UTC" };
    for (const [id, st] of Object.entries(two.states)) {
      if (id.startsWith("sensor.t3_code_my_pc_")) two.states[id] = { ...st, state: "unavailable", attributes: {} };
    }
    two.entities["sensor.t3_code_laptop_running_sessions"] = {
      entity_id: "sensor.t3_code_laptop_running_sessions", platform: "t3code", device_id: "dev_hub_2", translation_key: "running_sessions",
    };
    // The laptop is registered but has no state (never came up since HA started).
    two.entities["sensor.t3_code_laptop_tokens_this_month"] = {
      entity_id: "sensor.t3_code_laptop_tokens_this_month", platform: "t3code", device_id: "dev_hub_2", translation_key: "tokens_month",
    };
    two.devices = { dev_hub_1: { config_entries: ["entry_a"] }, dev_hub_2: { config_entries: ["entry_b"] } };
    const asked = [];
    two.callWS = async (msg) => {
      asked.push(msg.type);
      if (msg.type === "recorder/list_statistic_ids") {
        // Only the other server (My PC) has a tokens statistic so far.
        return [{ statistic_id: "t3code:t3_code_my_pc_daily_tokens", source: "t3code", name: "T3 Code My PC daily tokens" }];
      }
      if (msg.type === "config_entries/get") {
        return [{ entry_id: "entry_a", title: "T3 Code My PC" }, { entry_id: "entry_b", title: "T3 Code Laptop" }];
      }
      return { "t3code:t3_code_my_pc_daily_tokens": [{ start: Date.now(), change: 999 }] };
    };
    const Tokens = registry.get("t3code-tokens-card");
    const t = new Tokens();
    t.setConfig({ device_id: "dev_hub_2", days: 8 });
    t.hass = two;
    for (let i = 0; i < 5; i++) await flush();
    assert(t.shadowRoot.innerHTML.includes("T3 Code is offline"), "used another server's statistic");
    assert(!asked.includes("recorder/statistics_during_period"));
  }

  // max_items keeps the provider with a problem (sorted before the cut).
  {
    const Providers = registry.get("t3code-providers-card");
    const p = new Providers();
    p.setConfig({ max_items: 1 });
    p.hass = makeHass();
    const html = p.shadowRoot.innerHTML;
    assert(html.includes("GitHub Copilot") && !html.includes(">Claude<"), "max_items hid the warning provider");
  }

  // The online chart ends on the server's day (usage_day), and a junk value is ignored.
  {
    const Chart = registry.get("t3code-daily-chart-card");
    for (const [usageDay, expectLast] of [["2026-03-15", "Mar 15"], ["not-a-day", null]]) {
      const h = makeHass();
      h.states["sensor.t3_code_my_pc_cost_this_month"].attributes = {
        usage_day: usageDay,
        cost_history: { "2026-03-14": 2, "2026-03-15": 3 },
      };
      const c = new Chart();
      c.setConfig({ days: 7 });
      c.hass = h;
      const html = c.shadowRoot.innerHTML;
      assert(html.includes("<svg"), `chart not drawn for usage_day=${usageDay}`);
      if (expectLast) assert(html.includes(`<span>${expectLast}</span></div>`), "chart does not end on usage_day");
    }
  }

  // The tile trend graph is only used where Home Assistant has it (2025.9+).
  {
    const Strategy = registry.get("ll-strategy-dashboard-t3code");
    for (const [version, expected] of [["2025.2.5", false], ["2025.9.0", true], ["2026.2.3", true]]) {
      const h = makeHass();
      h.config = { version, time_zone: "UTC" };
      const dash = JSON.stringify(await Strategy.generate({}, h));
      assert.equal(dash.includes("trend-graph"), expected, `trend-graph on ${version}`);
    }
  }

  // A dashboard pinned to a removed server shows nothing instead of another server.
  const Strategy = registry.get("ll-strategy-dashboard-t3code");
  const gone = makeHass();
  gone.devices = { dev_hub_1: { config_entries: ["entry_a"], via_device_id: null } };
  const dash = await Strategy.generate({ entry_id: "entry_removed" }, gone);
  assert(!JSON.stringify(dash).includes("dev_hub_1"), "removed entry fell back to another server");
  assert(JSON.stringify(dash).includes("No T3 Code instance found"));
}

{
  // Questions get their own tone; approvals stay amber.
  const h = makeHass();
  h.states["sensor.t3_code_my_pc_pending_requests"].attributes.requests.push({
    thread_id: "tq", request_id: "req_q", title: "Pick a name", project: "p", kind: "user_input",
  });
  h.states["sensor.t3_code_my_pc_inbox_sessions"].attributes.threads.push({
    thread_id: "tq", title: "Pick a name", project: "p", status: "waiting", request: "user_input",
  });
  const Att = registry.get("t3code-attention-card");
  const att = new Att();
  att.setConfig({});
  att.hass = h;
  const ahtml = att.shadowRoot.innerHTML;
  assert(ahtml.includes('att-item tone-pink'), "question request not pink");
  assert(ahtml.includes('att-item tone-amber'), "approval request lost amber");
  assert(ahtml.includes("mdi:chat-question-outline"), "question icon missing");
  const Ses = registry.get("t3code-sessions-card");
  const ses = new Ses();
  ses.setConfig({});
  ses.hass = h;
  assert(ses.shadowRoot.innerHTML.includes('t3-badge tone-pink'), "question session not pink");
}

{
  // A cached module can run before Home Assistant's frontend, which then swaps in its own
  // registry. Elements must wait for <home-assistant> and land in the registry in use then.
  const early = new Map();
  const late = new Map();
  let release;
  const pending = new Promise((r) => (release = r));
  const saved = globalThis.customElements;
  globalThis.customElements = { define: (t, k) => early.set(t, k), get: (t) => early.get(t), whenDefined: () => pending };
  // A fresh copy of the module (the .js file itself is already cached as CommonJS).
  await import("data:text/javascript;base64," + Buffer.from(fs.readFileSync(cardsPath)).toString("base64"));
  assert.equal(early.size, 0, "defined elements before the frontend was ready");
  globalThis.customElements = { define: (t, k) => late.set(t, k), get: (t) => late.get(t), whenDefined: () => Promise.resolve() };
  release();
  await new Promise((r) => setTimeout(r, 0));
  assert(late.has("ll-strategy-dashboard-t3code"), "strategy not defined in the frontend's registry");
  assert(late.has("t3code-status-card"), "cards not defined in the frontend's registry");
  globalThis.customElements = saved;
}

console.log("ALL_CARDS_JS_TESTS_PASSED");

<img src="assets/icon.svg" width="64" height="64" alt="T3 Code">

# T3 Code for Home Assistant

[![Validate](https://github.com/msalexms/t3code-ha/actions/workflows/validate.yaml/badge.svg)](https://github.com/msalexms/t3code-ha/actions/workflows/validate.yaml)
[![GitHub Release](https://img.shields.io/github/v/release/msalexms/t3code-ha)](https://github.com/msalexms/t3code-ha/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=msalexms&repository=t3code-ha&category=integration)
[![Open your Home Assistant instance and start setting up a new integration.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=t3code)

A custom integration that brings [T3 Code](https://t3.codes) into Home Assistant.
See at a glance how many sessions are working, how many are idle or waiting for you,
and which approval requests are pending. You can also act on them: stop, approve or
decline, pin, settle, archive, send messages, or start new sessions from automations.

![The T3 Code dashboard in Home Assistant: requests waiting for you, live sessions and today's usage](assets/screenshots/now.png)

<table>
  <tr>
    <th width="50%">Usage</th>
    <th width="50%">Sessions</th>
  </tr>
  <tr>
    <td><img src="assets/screenshots/usage.png" alt="Usage tab: cost and tokens per day, this month and a breakdown by model and provider"></td>
    <td><img src="assets/screenshots/sessions.png" alt="Sessions tab: a filterable inbox, open pull requests and the last 48 hours"></td>
  </tr>
  <tr>
    <th>System</th>
    <th>Light theme and phone</th>
  </tr>
  <tr>
    <td><img src="assets/screenshots/system.png" alt="System tab: connection, provider health, host machine and scheduled tasks"></td>
    <td><img src="assets/screenshots/light.png" width="68%" alt="The Now tab with a light theme"> <img src="assets/screenshots/phone.png" width="24%" alt="The Now tab on a phone"></td>
  </tr>
</table>

<sub>Screenshots use made-up demo data.</sub>

It uses T3 Code's official remote access: a **scoped bearer token** issued with
`t3 auth session issue`, and the server's **WebSocket RPC** (`/ws`, orchestration
protocol 2). Session counts are pushed by the server (`orchestration.subscribeShell`),
so they update instantly with no polling.

## Installation

### HACS (recommended)

1. Click **Open repository in HACS** above, or add it manually under *HACS → ⋮ → Custom repositories* with this repository's URL (type *Integration*).
2. Click **Download** and **restart Home Assistant**. On startup the integration registers its Lovelace cards and the *T3 Code* sidebar dashboard.

### Manual

Copy `custom_components/t3code` into Home Assistant's `config/custom_components/` folder
(for example with the *Samba share*, *Studio Code Server* or *Terminal & SSH* add-on) and
restart. You should end up with `config/custom_components/t3code/manifest.json`.

**Requirements:** Home Assistant 2025.2 or newer (tested on 2025.2 and 2026.2) and
**T3 Code 0.1.0 or newer** (0.1.10 or newer recommended). The integration's own icon
(`brand/`) shows up from Home Assistant 2026.3; older versions show the generic icon instead,
with no other effect.

### T3 Code compatibility

The integration talks to T3 Code with *orchestration protocol 2*, which T3 Code introduced in
**0.1.0**. Older versions (0.0.x) refuse the connection. A few features arrived later; on older
servers they're simply missing and everything else works:

| T3 Code | What's different |
|---|---|
| 0.1.10 or newer | Nothing: every feature works. Recommended. |
| 0.1.6 – 0.1.9 | Usage refreshes are slower: the server rescans the usage logs instead of answering from its last scan. |
| 0.1.3 – 0.1.5 | Same, and `t3code.stop_thread` with `force: true` isn't available (a normal stop works). |
| 0.1.1 – 0.1.2 | Same, and the session totals also count older settled sessions (the server can't leave them out yet). |
| 0.1.0 | Same, and there's no *Database size* sensor. |

Checked against T3 Code's source for every release from 0.1.0 to 0.1.15, and tested live with
0.1.11. Nightly builds of newer versions should work too, as long as they keep protocol 2.

## Preparing T3 Code

1. **Create a token** on the machine that runs T3 Code:

   ```sh
   t3 auth session issue --label "Home Assistant" --ttl 365d \
     --scope orchestration:read --scope orchestration:operate --scope diagnostics:read \
     --token-only
   ```

   | Scope | What it's for |
   |---|---|
   | `orchestration:read` | **Required.** Sessions, projects, providers, host resources and scheduled tasks. |
   | `orchestration:operate` | Switches, buttons and services (stop, approve, send messages…). Leave it out for a read-only integration. |
   | `diagnostics:read` | Usage sensors: tokens and cost for today and this month. |

   You can list and revoke tokens with `t3 auth session list` / `t3 auth session revoke`,
   or under *Settings → Connections* in T3 Code. The *Token expires* sensor warns you
   ahead of time; once the token expires, Home Assistant asks for a new one (reauthentication).

2. **Make sure Home Assistant can reach the server.** T3 Code listens on port `3773` by
   default. If Home Assistant runs on another machine, allow LAN connections
   (`t3 serve --lan`, `T3CODE_LAN=1`, or `t3 up`) and use the machine's IP address, e.g.
   `http://192.168.1.10:3773`. Tailscale works too (`--tailscale-serve`, with an `https://…` URL).

   Check it from another machine on your network before setting up the integration:
   `curl http://192.168.1.10:3773/api/auth/session` should return JSON containing `"auth"`.
   If it doesn't respond and T3 Code runs on **Windows**, open the port in the firewall
   (PowerShell as administrator):

   ```powershell
   New-NetFirewallRule -DisplayName "T3 Code (Home Assistant)" -Direction Inbound `
     -Protocol TCP -LocalPort 3773 -Action Allow -Profile Private
   ```

3. In Home Assistant, go to *Settings → Devices & services → Add integration → T3 Code*
   and enter the URL and the token. When it's done, **reload the page** (Ctrl+F5, or pull down
   to refresh in the app). Pages that were already open don't have the integration's cards
   and icon yet, so until you reload, the dashboard can say *Timeout waiting for strategy
   element* and devices can show *icon not available*. That's normal, nothing is broken.

## What you get

### The "T3 Code &lt;machine&gt;" device

**Sensors**

| Entity | Description |
|---|---|
| Activity | `waiting_input` / `running` / `idle`, a one-word summary for dashboards |
| Running sessions | Sessions that are working (preparing, queued, starting, running, waiting). The `threads` attribute lists them, plus `by_provider` |
| Sessions waiting for input | Sessions blocked until you answer |
| Stopped sessions | idle, completed, failed, interrupted… (breakdown in the attributes) |
| Sessions | Total listed sessions, broken down by status and provider |
| Inbox sessions | Sessions that haven't been settled |
| Failed sessions | With the list of sessions |
| Pending requests / Pending approvals / Pending questions | Runtime requests (commands, file edits, permissions, questions for you…) with their id and kind |
| Background tasks · Running subagents | Work happening in the background |
| Interrupted · Completed · Queued · Pinned · Snoozed · Usage-limited sessions · Pending guest messages | Disabled by default |
| Projects | Number of projects; the `summary` attribute lists active projects (working, inbox, sessions, last activity) |
| Open pull requests | Open PRs linked to your sessions, with repository, title, +/− and link |
| Last activity · Latest session | Time and title of the most recently updated session |
| Scheduled tasks · Next scheduled run | |
| Providers ready | Plus one status sensor per enabled provider (Claude, Codex, OpenCode…) with its version and session count |
| Host CPU / Host memory used / Host memory available | |
| Cost today · Tokens today · Cost this month · Tokens this month | From T3 Code's usage analyzer. All four include the breakdown by model and provider (`cost_by_model`, `cost_by_provider`, `tokens_by_model`, `tokens_by_provider`); the token sensors also have the input/output/cache split. The *this month* sensors add the per-day values (`cost_by_day`, `tokens_by_day`) and the last 60 days (`cost_history`, `tokens_history`) |
| Projected cost this month · Average daily cost | End-of-month projection at the current pace |
| Database size · Server version · Token expires | Diagnostics |

**Binary sensors:** Connected, Working, Needs attention, Failed sessions in inbox,
Usage limit reached, Provider problem.

**Buttons:** Refresh, Reconnect (reconnects right away, skipping any wait between retries). **Event:** *Session activity* (`thread_started`,
`thread_completed`, `thread_failed`, `thread_interrupted`, `request_pending`).

### One device per project (optional)

Running sessions (with breakdown), Sessions, Sessions waiting for input, Inbox sessions,
and a *Working* binary sensor.

### One device per session (optional)

Controlled by the *Per-session devices* option: none, **pinned sessions** (default),
inbox and pinned sessions, or all listed sessions.

- **Status** sensor (an enum with every T3 Code status), with attributes for project, model, branch, worktree, pending request, error, PRs, URL…
- **Last update** sensor, and a **Last message** sensor that is disabled by default (T3 Code 0.1.x
  doesn't send the latest message text in its stream yet, so it would stay *unknown*)
- **Running** and **Needs input** binary sensors
- **Pinned** and **Settled** switches
- **Stop**, **Archive**, **Approve request** and **Decline request** buttons (only available when they apply)

Devices come and go automatically as your sessions change.

### Scheduled tasks

For each T3 Code scheduled task: a switch to enable it, a *Run now* button and a last-run sensor.

## The T3 Code dashboard

When you add the integration, a ready-made **T3 Code** dashboard appears in the sidebar with
five tabs. It's generated from your entities (no entity IDs to edit) and follows Home Assistant's
language.

- **Now:** what's happening in one line ("1 session working"), a card for each active session with
  project, model, branch, a live timer, a stop button and its goal, plus a *Needs you* block with
  buttons to approve or decline requests right away. Sessions waiting for an approval are amber;
  sessions asking you a question are pink. Each figure on the dashboard keeps one colour (cost
  amber, active sessions green, inbox blue, CPU teal…), and its trend graph follows it.
- **Usage:** cost per day (last 30 days), this month's spend and tokens (spent, forecast, daily
  average, today), a breakdown by model and provider with cache savings, and a *Tokens* section
  (token mix, tokens per day and tokens by model). It's built from the standalone cards below.
- **Sessions:** a filterable inbox with quick actions (stop or settle), open PRs with `+/−`,
  and the last 48 hours of activity.
- **Projects:** a searchable table with activity filters, proportional bars and live status.
- **System:** connection, provider health with detailed warnings, the host machine and scheduled tasks.

With **several T3 Code servers**, each one gets its own sidebar dashboard: the first keeps
`/t3-code` and the others get `/t3-code-<name>` (e.g. `/t3-code-laptop`), titled after the
integration entry. The path is fixed the first time, so a dashboard always shows the same server.
The dashboard is there even while its server is offline (it shows the saved usage data), and it
goes away when you remove the server.

Ways to use it:

- **Customize it:** open the dashboard, click ✏️ → *Take control*. From then on it's a regular
  dashboard and your changes are saved. If you delete its configuration, the generated one comes back.
- **Remove it:** *Settings → Devices & services → T3 Code → Configure* and turn off
  *Sidebar dashboard*. If you already have your own dashboard at `/t3-code`, it's left alone and
  the T3 Code one goes to `/t3-code-<name>` instead.
- **Use it in another dashboard:** the same content is available as a dashboard *strategy*.
  Create a new dashboard, open the raw configuration editor and paste:

  ```yaml
  strategy:
    type: custom:t3code
    # Optional, with several servers: pin one (a T3 Code device ID).
    # device_id: 0123456789abcdef
  ```

- **Individual cards:** every block of the dashboard is also a standalone card. In any dashboard,
  *Add card* → search for "T3 Code". The cards work without any configuration and have a visual
  editor; with several T3 Code instances you can pin one with `device_id`.

### Cards

All cards ship with the integration and register themselves when Home Assistant starts (nothing
extra to install from HACS). They follow the light or dark theme and the language (English or
Spanish), and show action buttons when the token has the `orchestration:operate` scope:

| Card | What it shows |
|---|---|
| `custom:t3code-status-card` | Live summary and running sessions |
| `custom:t3code-attention-card` | Pending requests (approve/decline) and failures |
| `custom:t3code-tokens-card` | Token total, token mix (input, output, cache read/write), tokens per day and tokens by model |
| `custom:t3code-summary-card` | Spent / forecast / daily average / today, in cost or tokens |
| `custom:t3code-daily-chart-card` | Bar chart of cost or tokens per day with an average line |
| `custom:t3code-usage-card` | Breakdown by model and provider (cost or tokens) with cache savings |
| `custom:t3code-sessions-card` | Inbox or session table with filters and actions |
| `custom:t3code-prs-card` | Open pull requests with `+/−` lines |
| `custom:t3code-projects-card` | Searchable project table with filters |
| `custom:t3code-providers-card` | Status, version, sessions and warnings for each provider |

### Card options

Every card can be configured from the visual editor (click the card in edit mode), or in YAML.
The editor shows each option's current value; options left at their default aren't written to
the YAML. All options are optional. Every card accepts:

- `title`: a heading at the top of the card.
- `device_id`: which T3 Code server to show (only needed with more than one).
- `appearance`: `card` (default), `flat` (no shadow or border) or `transparent` (no background
  either, for pop-ups, stacks and cards that draw their own frame).
- `compact`: `true` for tighter padding and smaller numbers.

The list cards (needs attention, status, sessions, pull requests, projects, providers) also accept
`max_items`: the most rows to show in each list (all by default). The needs attention card applies
it to requests and to failures separately; the providers card keeps the ones with problems first.

| Card | Options (default first) |
|---|---|
| Status | `show_waiting`: `true` / `false` (turn off when a *Needs you* card already lists them) |
| Tokens | `period`: `month` / `today` · `show_split`, `show_chart`, `show_models`: `true` / `false` · `days`: `30` (7–60) · `max_models`: `5` (1–6) · `color`: a Home Assistant colour name (`teal`, `deep-purple`…) or any CSS color for the chart |
| Monthly summary | `metric`: `cost` / `tokens` |
| Daily chart | `metric`: `cost` / `tokens` · `days`: `30` (7–60) · `show_average`: `true` / `false` · `height`: `140` (80–400 px) · `color`: a Home Assistant colour name or any CSS color |
| Breakdown (usage) | `period`: `month` / `today` · `metric`: `cost` / `tokens` · `show_models`, `show_providers`, `show_cache`: `true` / `false` · `max_models`: `5` (1–6). The provider list is left out when it would repeat the model list. |
| Needs attention | `hide_when_empty`: `false` / `true` |
| Sessions | `source`: `inbox` / `running` / `failed` |

For example, a compact token card for today:

```yaml
type: custom:t3code-tokens-card
title: Tokens today
period: today
show_chart: false
compact: true
```

and a green 14-day token chart:

```yaml
type: custom:t3code-daily-chart-card
title: Tokens per day
metric: tokens
days: 14
color: "#22c55e"
```

### Offline: saved data

When the T3 Code server is offline, the tokens, monthly summary and daily chart cards don't go
empty: they read the daily cost and token statistics Home Assistant keeps in its database and
show them with an *Offline · saved data* badge (month total, forecast, daily average, today and
the per-day chart). Details that aren't stored per day, such as the split by model, come back when
the server does; the breakdown card says so. The other cards show *T3 Code is offline*.

The cards find the statistics on their own. If you renamed things and they can't, set
`statistic_id` on the card (see [Daily charts](#daily-cost-and-token-charts)).

### Bubble Card and other pop-ups

The cards work inside [Bubble Card](https://github.com/Clooos/Bubble-Card) pop-ups, vertical stacks
and other container cards. Use `appearance: transparent` so they blend with the pop-up background.
For example, a pop-up with the T3 Code essentials (Bubble Card 3.2 or later, where the pop-up
holds its own cards):

```yaml
type: custom:bubble-card
card_type: pop-up
hash: "#t3code"
name: T3 Code
icon: mdi:robot-outline
cards:
  - type: custom:t3code-attention-card
    appearance: transparent
    hide_when_empty: true
  - type: custom:t3code-status-card
    appearance: transparent
    max_items: 3
  - type: custom:t3code-summary-card
    appearance: transparent
    compact: true
```

and, anywhere on the dashboard, a button that opens it and shows how many sessions are running:

```yaml
type: custom:bubble-card
card_type: button
button_type: state
entity: sensor.t3_code_my_pc_running_sessions
name: T3 Code
icon: mdi:robot-outline
button_action:
  tap_action:
    action: navigate
    navigation_path: "#t3code"
tap_action:
  action: navigate
  navigation_path: "#t3code"
```

(`button_action` is the tap on the button, `tap_action` the tap on its icon.)

Any T3 Code sensor also works in a Bubble Card button or sub-button, e.g.
`sensor.t3_code_my_pc_cost_today` or `sensor.t3_code_my_pc_pending_requests`.

### YAML example

If you'd rather start from YAML, [`examples/dashboard.yaml`](examples/dashboard.yaml) contains
the same dashboard built from native Home Assistant cards and the cards above. Replace
`t3_code_my_pc` with your entity prefix and paste it into the raw configuration editor.

## Daily cost and token charts

The integration stores each day's cost and tokens as long-term statistics
(`t3code:<prefix>_daily_cost` and `t3code:<prefix>_daily_tokens`, e.g.
`t3code:t3_code_my_pc_daily_cost`) and backfills the last 60 days on startup. They stay in Home
Assistant's database, so the history survives the server being offline, and you can use the native
*Statistics graph* card. The exact IDs are in the `statistic_id` attribute of the *Cost this month*
and *Tokens this month* sensors. They are fixed when the integration is set up, so renaming the
integration later keeps the same history; a second server with the same name gets its own IDs.

```yaml
type: statistics-graph
chart_type: bar
period: day
stat_types: [change]
days_to_show: 30
entities:
  - t3code:t3_code_my_pc_daily_cost
```

## Actions

| Action | What it does |
|---|---|
| `t3code.send_message` | Sends a message to a session (`mode`: `queue`, `steer`, `interrupt`). Returns a response |
| `t3code.start_thread` | Starts a session in a project (by id, name or folder) with a first message. Returns `thread_id` and `url`. Model and permissions default to the project's default model and your latest session (in that project when it has one); with no session to copy, permissions default to `approval-required`. `provider` needs `model`, and `branch` needs `worktree_base` |
| `t3code.stop_thread` | Stops a session (`force: true` to kill it) |
| `t3code.respond_request` | Approves or declines the pending request (`decision`) or answers questions (`answers`) |
| `t3code.settle_thread` / `unsettle_thread` | Settle / move back to the inbox |
| `t3code.archive_thread` / `unarchive_thread` | Archive / unarchive |
| `t3code.pin_thread` / `unpin_thread` | Pin / unpin |
| `t3code.snooze_thread` / `unsnooze_thread` | Snooze (`until` or `duration`) |
| `t3code.mark_unread` | Mark as unread |
| `t3code.run_scheduled_task` / `set_scheduled_task_enabled` | Scheduled tasks |
| `t3code.get_threads` | Returns the list of sessions (filter by project or status; `include_archived: true` adds archived ones) |

### Who can do what

Starting sessions, sending messages, approving or declining requests and running scheduled
tasks can make an agent run code on the T3 Code machine, so only **Home Assistant
administrators** can do them. This covers the actions (`start_thread`, `send_message`,
`respond_request`, `run_scheduled_task`, `set_scheduled_task_enabled`), the Approve and
Decline buttons on the dashboard and on session devices, and the scheduled task *Run now*
button and *Enabled* switch. **Automations can always do them**, whoever triggers them, so
approving from a phone notification keeps working.

Every user can see everything and stop, settle, pin, snooze or archive sessions. A non-admin
user (a wall tablet, for example) gets *Only Home Assistant administrators can…* when trying
the rest.

## Events

| Event | When |
|---|---|
| `t3code_thread_status_changed` | Any status change (`old_status`, `new_status`) |
| `t3code_thread_started` | A session starts working |
| `t3code_thread_finished` | A session finishes (completed, failed or interrupted) |
| `t3code_request_pending` | A session asks for approval or an answer (`request_id`, `kind`) |
| `t3code_request_resolved` | The request was answered |

Every event includes `thread_id`, `title`, `project`, `provider`, `model`, `status`, `last_message` and `url`.

### Example: notify your phone and approve from the notification

```yaml
automation:
  - alias: T3 Code needs approval
    triggers:
      - trigger: event
        event_type: t3code_request_pending
    actions:
      - action: notify.mobile_app_my_phone
        data:
          title: "T3 Code: {{ trigger.event.data.title }}"
          message: "{{ trigger.event.data.kind }} request in {{ trigger.event.data.project }}"
          data:
            url: "{{ trigger.event.data.url }}"
            actions:
              - action: "T3_ACCEPT_{{ trigger.event.data.thread_id }}"
                title: Approve
              - action: "T3_DECLINE_{{ trigger.event.data.thread_id }}"
                title: Decline

  - alias: T3 Code answer from notification
    triggers:
      - trigger: event
        event_type: mobile_app_notification_action
    conditions:
      - "{{ trigger.event.data.action.startswith('T3_') }}"
    actions:
      - action: t3code.respond_request
        data:
          thread_id: "{{ trigger.event.data.action.split('_', 2)[2] }}"
          decision: "{{ 'accept' if trigger.event.data.action.startswith('T3_ACCEPT') else 'decline' }}"
```

### Example: get notified when a session finishes

```yaml
automation:
  - alias: T3 Code session finished
    triggers:
      - trigger: event
        event_type: t3code_thread_finished
    actions:
      - action: notify.notify
        data:
          message: "{{ trigger.event.data.title }} → {{ trigger.event.data.status }}"
```

### Example: start a session

```yaml
action: t3code.start_thread
data:
  project: t3code-ha
  message: Look at the failing tests and fix them
response_variable: new_session
```

## Options

- **Per-session devices:** none / pinned sessions / inbox and pinned sessions / all listed sessions.
- **Per-project devices:** on/off.
- **Count subagents as sessions:** by default subagents only count towards *Running subagents*.
- **Usage and cost sensors:** on/off (needs `diagnostics:read`).
- **Sidebar dashboard:** adds or removes the generated *T3 Code* dashboard.
- **Polling interval** for host, providers and usage. Session data is always live.

## How it works

```
Home Assistant ──HTTP── GET  /api/auth/session              (checks the token and its scopes)
               ──HTTP── POST /api/auth/websocket-ticket/rpc  (single-use ticket)
               ══WS════ /ws?orchestrationProtocol=2&wsTicket=…
                          ├─ orchestration.subscribeShell   → snapshot + thread.updated (push)
                          ├─ scheduledTasks.subscribe       → scheduled tasks (push)
                          ├─ server.getConfig / getHostResources / getUsageSummary (polled)
                          └─ orchestration.dispatchCommand / launchThread (actions)
```

If the connection drops, the integration reconnects with backoff and receives a fresh
snapshot; status changes that happened while it was disconnected (including sessions that
finished and were archived meanwhile) are fired as events once it's back. Until that
snapshot arrives the entities stay *unavailable* instead of showing stale data, and the
cards show *T3 Code is offline* (the tokens, monthly summary and daily chart cards show the
saved daily statistics instead, see [Offline: saved data](#offline-saved-data)).

### Privacy and security

- **Everything stays local.** The integration only talks to the T3 Code URL you configure.
  It sends nothing anywhere else: no telemetry, no analytics, and the cards load nothing
  from the internet. It has no Python dependencies to download.
- **The token** is only sent in the `Authorization` header to your T3 Code server. It's
  never logged, never shown in entities or events, and redacted from the diagnostics. The
  WebSocket ticket lasts a few minutes and is scrubbed from error messages.
- **Plain `http://` isn't encrypted.** On a LAN URL like `http://192.168.1.10:3773`, the
  token and session titles travel unencrypted, so anyone who can watch your network traffic
  could read them. Use an `https://` URL (for example Tailscale Serve or a reverse proxy)
  if that matters on your network. Certificate checks are on unless you turn off
  *Verify SSL certificate*.
- **Who can see what:** session titles, message excerpts and pending requests are entity
  attributes, so every Home Assistant user can see them, like any other entity.
- **Diagnostics** leave out the token, message text, error text, folder paths and the
  details of pending requests.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| *Cannot reach the T3 Code server* when adding the integration | Home Assistant can't reach the URL. Run the `curl` check above from the Home Assistant machine, and check the firewall and that T3 Code listens on the network (not only on `127.0.0.1`). |
| *The token was rejected* | The token was mistyped, has expired or was revoked. Issue a new one with `t3 auth session issue … --token-only`. |
| *The token needs at least the orchestration:read scope* | Issue the token with `--scope orchestration:read`. |
| Buttons or actions fail with *T3 Code refused the command* | The token doesn't have `orchestration:operate`. |
| *Only Home Assistant administrators can…* | Starting sessions, sending messages, approving and running scheduled tasks are admin-only (see [Who can do what](#who-can-do-what)). Use an admin account, or do it from an automation. |
| Cost sensors are empty | The token doesn't have `diagnostics:read`, or *Usage and cost sensors* is turned off. |
| Entities are *unavailable* | The WebSocket connection dropped; check *Connected* (its `disconnect_reason` attribute says why) and press *Reconnect*. The Stop, Approve and Decline buttons are only available when they apply. |
| Right after adding the integration (or updating it), the dashboard says *Timeout waiting for strategy element* or devices show *icon not available* | Normal, nothing is broken: pages that were already open don't have the integration's cards and icon yet. Reload the page (Ctrl+F5, or pull down to refresh in the app). If it also happens on later reloads, update to 1.3.6 or newer: older versions could fail to load when the browser had the cards cached. |
| Cards show *Configuration error* right after an update | The browser still has the old card code cached. Reload with Ctrl+F5. |
| The token stopped working, or T3 Code moved to another IP | You don't need to delete the integration: *Settings → Devices & services → T3 Code → ⋮ → Reconfigure* lets you change the URL and keep the current token (leave the token field blank). If Home Assistant asks you to re-authenticate, the URL is pre-filled. |
| Reconfigure says *This URL points to a different T3 Code server* | Each integration entry belongs to one T3 Code server, so its history and devices don't get mixed. To add another server, use *Add integration*. |
| Re-authentication says *This T3 Code server is already set up in another entry* | The same server was added twice. Remove the older entry and keep the one that works. |

For more detail, enable debug logging in `configuration.yaml` and download the diagnostics
from *Settings → Devices & services → T3 Code → ⋮ → Download diagnostics* (the token is redacted):

```yaml
logger:
  logs:
    custom_components.t3code: debug
```

## Development

```sh
pip install -r requirements_test.txt
pytest -q
node tests/test_cards.mjs
```

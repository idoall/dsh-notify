<h1 align="center">DSH Notify</h1>

<p align="center">In-page task notifications for DeepSeek Harness: clear status toasts, a collapsible stack, sound, and background-tab attention. Live delivery only — notification records are never stored.</p>

<p align="center">
  <a href="https://github.com/idoall/dsh-notify/actions/workflows/ci.yml"><img src="https://github.com/idoall/dsh-notify/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/@idoall/dsh-notify"><img src="https://img.shields.io/npm/v/@idoall/dsh-notify?label=npm&color=CB3837" alt="npm version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0F172A" alt="MIT"></a>
  <img src="https://img.shields.io/badge/DSH-0.4.0--alpha.1-4B6BFB" alt="DSH 0.4.0-alpha.1">
</p>

<p align="center">English | <a href="README.zh.md">中文</a></p>

<p align="center">
  <a href="#what-it-does">What it does</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#settings">Settings</a> ·
  <a href="#compatibility">Compatibility</a> ·
  <a href="#uninstall">Uninstall</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

> DSH Notify is a DeepSeek Harness community plugin. It registers only a settings section and an in-page overlay; it does not modify DSH source.

When a session really stops, fails, asks a question, or needs approval, a card appears in the conversation's top-left corner of the current page. A green **Task completed** card follows DSH's native `agent/status: idle` transition — the same state that stops the session-tree spinner — rather than the earlier moment when text first looks complete. Intermediate goal rounds and queued follow-up turns stay quiet. Everything happens in the page you already have open: there is no service worker, web push, host OS notification, or notification history.

<p align="center">
  <img src="./assets/toast.png" width="70%" alt="Enhanced notification stack: the newest error card is fully visible and earlier blue, amber and green cards expose equal lower edges">
</p>

## What it does

- **Enhanced or soft toast styling.** The default **Enhanced** style gives each notification a clear status colour and a short four-second attention bar; the bar is attention only, not a dismissal timer. **Soft** is a lower-key alternative. A card remains until you close it, open its session, or complete an in-card answer.
- **A collapsible page-local stack.** With **Collapse multiple notifications** enabled (the default), the second card and onward form a pile: the newest card is fully readable on top, while earlier cards remain complete underneath and expose equal `18px` lower edges. Pointer entry or keyboard focus expands the pile. From two cards on, a **Clear all** action sits above the pile and retires every card on this page at once; clearing stays page-local, so a pending question or approval is untouched and still waits in its session. The page keeps up to 50 live cards; pending actions are prioritised before ordinary cards, then newer cards come first.
- **Direct, traceable navigation.** Clicking a card opens its session and the exact originating turn. After the host selects that session, the selected row is smoothly revealed in the left session tree, even when it lives in a different off-screen workspace. A card stays put with an explanation if navigation cannot succeed.
- **Answer in the toast.** A pending question or approval renders the same compatible options as the composer. Execution approvals and plan reviews share DSH's amber decision colour; ordinary questions remain blue. In-card and composer answers share the same host interaction.
- **Sound and background attention.** Built-in WebAudio cues and validated custom uploads play only after a card is admitted to an enabled visual Toast queue, including while the page is hidden. One polling batch produces one cue. A background tab with unseen notifications receives a temporary bell prefix and favicon attention marker.
- **Completion means native idle, once per task.** A green card waits until DSH reports the owning Agent as `idle`, matching the session-tree spinner instead of guessing from a rendered answer or an elapsed timer. A plan review and an execution approval are control gates, so their temporary idle pause does not create an extra completion card; the later work turn supplies the one card. An ordinary question is different: if its answer directly finishes the task, that same turn still produces one green card. If work resumes, the prior candidate is cancelled and only the final native-idle transition is announced. A goal that keeps auto-continuing is treated the same way: while it is armed, every round end is an intermediate idle and stays silent; the card appears only after the goal disarms and the final turn ends. A goal that stops because the model or a supervisor blocks it says `任务受阻` with the recorded reason (error tone), and a deliberate pause or clear stays silent. While a dispatched subagent is still running, its parent's completion is held; if the parent wakes to consume the result, the held card is cancelled, otherwise it is released once the parent really stays idle.
- **Task-noise control.** Subtask, background-job, and workflow completion notifications are off by default, so the main task is the only thing the page announces. Turning the switch on adds one card per finished subagent session (`子任务完成` / `子任务失败`), background job, or workflow.
- **Online version detection.** The settings page shows the running version against the newest one published on npm, with **Check for updates**, GitHub, Changelog and Issues links. The check is read-only: the host asks the registry, reports, and shows a copyable upgrade command — it never installs anything and never restarts DSH. An unreachable registry renders as a failed check instead of presenting the running version as the newest.
- **No history by design.** Notification records are held only in the open page's in-memory queue. Settled history is never replayed after a refresh or overlay remount; an interaction that is still open when the host can report it is restored silently.

## Quick start

Requirements:

- DeepSeek Harness with a Web profile
- Node.js 24.22.3 or newer in the 24.x line, or 26.13.1 or newer, for current DSH (the plugin itself declares Node.js 20+)
- Supported DeepSeek Harness: `>=0.1.7-rc.1 <0.4.0` (every release below `0.4.0`, prereleases included)
- Verified DeepSeek Harness version: `0.4.0-alpha.1`

Install from npm into your Web profile:

```sh
dsh plugin --profile web add @idoall/dsh-notify@latest
```

Install from GitHub:

```sh
dsh plugin --profile web add "github:idoall/dsh-notify"
```

From a local clone:

```sh
git clone https://github.com/idoall/dsh-notify.git
cd dsh-notify
npm install
dsh plugin --profile web add "link:$(pwd)"
```

Reload the profile or restart DSH only when its plugin host has not hot-reloaded the client. The client registers `settings.section` and `shell.overlay`; the host mounts through `cordis.patch.yml`.

> **Name note:** the unscoped npm name `dsh-notify` belongs to another author. Install this plugin as **`@idoall/dsh-notify`**. Its internal Cordis name, mount id, and `/plugins/dsh-notify/*` routes remain `dsh-notify`.

## Settings

**Settings → Notifications** provides a compact preview-first control surface:

<p align="center">
  <img src="./assets/settings.png" width="60%" alt="DSH notification settings with enhanced and soft style choice, collapsed-stack toggle, sound, and task reminder controls">
</p>

| Setting | Default | What it does |
| --- | --- | --- |
| Toast position | conversation top-left (default) | Anchors the overlay to the chat column's left edge, starts just below the conversation body so the session toolbar above it stays clear, and follows sidebar layout changes; top-right, screen top-right and off are the alternatives. |
| Notification style | **Enhanced** | Enhanced uses clear status colours and a short attention bar; Soft uses a quieter presentation. |
| Collapse multiple notifications | **on** | From two cards onward, show the newest card fully and stack older cards below it; hover or focus expands them. |
| In-page sound | **on** | Plays one cue when a polling batch admits one or more new visible Toasts, including while DSH is in a background tab. Built-ins: chime, ping, alert, silent; custom uploads are supported. |
| Subtask / background completion | **off** | Keeps the page to main-task completion only. Turn it on to also announce every finished subagent session (with the catalog label), background job, and workflow. |
| Preview and self-test | — | Sends page-local examples only: **Completed**, **Confirm**, **Failed**, **Info**, replay all four styles, fold the active examples, or clear them. No test sends a system notification or changes a real task. |

Custom sounds are stored in `<dataDir>/sounds/` in the profile data directory, not the plugin installation. Uploads are limited to 1 MB and `mp3 / m4a / aac / wav / ogg / flac`; names must be a single path segment.

Above the cards, the page shows the running version against the newest one on npm: `v0.5.2 ✓ 最新`, `v0.5.1 ➔ v0.5.2`, or `v0.5.2 · 检查失败`. **检查更新** forces a fresh lookup (`GET /plugins/dsh-notify/update?force=1`, authenticated); a page load reuses the host's six-hour cache. When a newer version exists the row reveals `dsh plugin --profile web add @idoall/dsh-notify@<version>` with a copy button — installing it, and restarting DSH afterwards, stays your decision.

<p align="center">
  <img src="./assets/version-check.png" width="60%" alt="DSH notification settings with the version row: v0.4.0 newest, Check for updates, GitHub, Changelog and Issues links">
</p>

## Compatibility

Current release: plugin **`0.6.7`** supports DeepSeek Harness **`>=0.1.7-rc.1 <0.4.0`** — every release below `0.4.0`, prereleases included. Boot-verified on **`0.4.0-alpha.1`**.

The range is the compatibility claim: a new `0.3.0` or `0.4.0` prerelease (alpha, beta, rc) loads without another plugin release, and the same requirement is written once in `dsh.engines.dsh` and repeated by every `@deepseek-ai/dsh-*` peer. `dsh.compatibility.dshReleases` records the releases the plugin was actually boot-tested on — evidence, not the boundary.

| Plugin | Declared DeepSeek Harness | What that version is |
| --- | --- | --- |
| **`0.6.7`** | `>=0.1.7-rc.1 <0.4.0` | Declares DeepSeek Harness `>=0.1.7-rc.1 <0.4.0` — every release below `0.4.0`, prereleases included, so `0.4.0-alpha.*` and `0.4.0-rc.*` load without another plugin release. Boot-verified on `0.4.0-alpha.1`. Twelve bound packages were diffed across `0.3.0-rc.4` → `0.4.0-alpha.1`. `dsh-client-ui-slots` and `dsh-settings` changed only in docs, i18n and dependency pins; `dsh-client-ui-session` additionally renames `uiSession.x` sub-service keys to `uiSession:x` (the plugin reads the plain `uiSession.pendingInteractions` member, which is unchanged). `dsh-jobs` adds `JobRegistry.detach()`, the `'detached'` event and `description`/`attached` registration fields — additive; the plugin consumes `onJobDone`, which is unchanged. The WebServer `WebRoute` contract (`kind`, `path`, `auth`, `handler`) and the `settings.section` / `shell.overlay` seats and DOM hooks are unchanged. Cordis `4.2.1` → `4.2.2-alpha.3` and schemastery `3.20.1` → `3.20.2-alpha.3` are admitted by new prerelease branches in the peers. The `v0.3.0-rc.4` guide section (13 entries) — agent factory `start`, `agent/request-finish` replacing `agent/request-error`, compaction, credentials at startup, CUA `normalized` coordinates and system input, worktree split, session directory readers, persistence deletion members, SSH timeout, subagent results, tool registry selector — touches no surface this plugin listens to or registers; the installed guide index has no `v0.3.0-rc.5` section. No notification source changes. |
| **`0.6.6`** | `>=0.1.7-rc.1 <0.3.1` | Declares DeepSeek Harness `>=0.1.7-rc.1 <0.3.1` — every release below `0.3.1`, prereleases included — so official `0.3.0` RCs no longer need a plugin release. Boot-verified on `0.3.0-rc.4`. Twelve packages were diffed across `0.3.0-rc.2` → `0.3.0-rc.4`: no shipped `.js` changed at all beyond version strings (`dsh-client-ui-settings-general`'s client bundle only carries the host version constant it displays); the remaining differences are `package.json` version and dependency pins. The `0.3.0-rc.2` → `0.3.0-rc.3` → `0.3.0-rc.4` guides add four entries — the Chat preset's tool set and working-directory line, Computer Use offering its built-in `computer-use` skill by default, Computer Use on by default, and old CUA build-output cleanup — none of them a surface this plugin registers or reads. Cordis `4.2.0` → `4.2.1` and schemastery `3.20.0` → `3.20.1` are patch releases whose source is unchanged. The release gate is now range-based: `dshReleases` is recorded boot evidence, not the boundary, and no longer has to end at the verified runtime. No notification source changes. |
| **`0.6.5`** | `0.3.0-rc.2` | Declares DSH `0.3.0-rc.2` compatible. `dsh.engines.dsh` already admitted it — a prerelease of the range's own ceiling — so this is one `dshReleases` row. Twelve packages were diffed across `0.3.0-rc.1` → `0.3.0-rc.2`: the eight bound client and host packages plus `dsh-client-ui-slots`, `dsh-client-ui-primitives`, `dsh-settings` and `dsh-client-store`. Beyond version strings no shipped `.js` changed at all; the remaining differences are README wording that re-points dead `.agents/notes` links at `docs/subsystems/slots.md`, and source maps that follow those comments. The host's Cordis `4.2.0`, schemastery `3.20.0` and React `19.3.1` are unchanged. The single `0.3.0-rc.1` → `0.3.0-rc.2` upgrade-guide entry moves Computer use from an optional bundle to the built-in `ui-cua.enabled` setting and retires `@deepseek-ai/dsh-cua-bundle`, none of which this plugin names. `npm test` now runs the release gate over the committed files, so a half-finished release fails the ordinary test command. No notification source changes. |
| **`0.6.4`** | `0.3.0-rc.1` | Declares DSH `0.3.0-rc.1` compatible. `dsh.engines.dsh` already admitted it — a prerelease of the range's own ceiling — so this is one `dshReleases` row. All eight bound packages are byte-identical across `0.3.0-alpha.1` → `0.3.0-rc.1` apart from their own versions (`dsh-client-ui-settings-general`'s client bundle differs only in the version constant it displays), and the page still serves React `19.3.1`. The host's Cordis `4.2.0-alpha.4` → `4.2.0` and schemastery `3.20.0-alpha.4` → `3.20.0` promoted to stable with no source change at all: only manifest version strings moved. The release gate now refuses a `dshReleases` row newer than the runtime `scripts/host-runtime.mjs` was verified on. No notification source changes. |
| `0.6.3` | `0.3.0-alpha.1` | Declares DSH `0.3.0-alpha.1` compatible. `dsh.engines.dsh` already admitted it — the host judges the range with `includePrerelease`, so `>=0.1.7-rc.1 <0.3.0` accepts a prerelease of its own ceiling — so this is one `dshReleases` row. Five of the eight bound packages (`dsh-client-ui-renderer`, `dsh-client-ui-settings`, `dsh-client-connection`, `dsh-host-webserver`, `dsh-jobs`) are byte-identical across `alpha.4` → `0.3.0-alpha.1` apart from their own versions; `dsh-client-ui-session` differs only in a source map. `dsh-client-ui-layout` now saves the sidebar and right-panel widths and stops reporting a drag that never left its origin, but its `shell.overlay` registration and render are character-identical and every DOM hook the overlay measures is unchanged; `dsh-client-ui-settings-general` drops the built-in Plugins nav icon and keeps the first section selected when a row registers ahead of it. Neither reaches this plugin. The release gate now judges a verified release with the host's own prerelease rule instead of a local approximation. No notification source changes. |
| `0.6.2` | `0.2.3-alpha.4` | Declares DSH `0.2.3-alpha.4` compatible. Of the eight client and host packages it binds, every one is byte-identical across `alpha.3` → `alpha.4` apart from its own version, and the page still serves React `19.3.1`. Only Cordis `4.2.0-alpha.3` and schemastery `3.20.0-alpha.3` moved, and their two breaks — `ctx.emit()` isolating listener errors, and a listener removed before its turn no longer running in an active dispatch — never reach this plugin, which emits no event and disposes no listener mid-dispatch. The release gate now also fails when a README's Quick start line names an older verified DSH. No notification source changes. |
| `0.6.1` | `0.2.3-alpha.3` | Declares DSH `0.2.3-alpha.3` compatible and makes the declared runtime match the host: the peers now admit the React 19.3.1 the page has provided since `0.2.3-alpha.2`, and the host's own Cordis `4.2.0-alpha.2` / schemastery `3.20.0-alpha.2`; the suite itself runs on React 19.3.1. Fixes a folded card staying in the tab order: React 19 treats the empty-string `inert` as false and warns, so the value now follows the React major. Notification triggers are unchanged. |
| `0.6.0` | `0.2.3-alpha.2` | Notifies only when the main task really ends. A goal that is still auto-continuing no longer raises one card per round, and a parent whose subagent is still running holds its completion until the child settles. The subtask switch now actually covers subagent sessions: when enabled, each finished child produces one `子任务完成` / `子任务失败` card labelled from `subagent/catalog`; it stays off by default. |
| `0.5.2` | `0.2.3-alpha.2` | Fixes the tab marker outliving the notification: closing, clearing, answering or jumping from a card now drops it from the unread set at the click, and the marker is recomputed from the cards still on screen. Stopping also stops reverting a session title the host renamed meanwhile. |
| `0.5.1` | `0.2.3-alpha.2` | Fixes the window covering the session toolbar: its vertical start is now measured from the conversation body (8px below it, 56px floor) instead of a hardcoded 56px offset, and follows resizes and zoom. The screen-corner placement keeps its own variable. |
| `0.5.0` | `0.2.3-alpha.2` | Puts the notification window in the conversation's **top-left** corner by default — the settings page keeps the top-right corner, the screen corner and off as alternatives. Adds the left-edge anchor and re-anchors it through the same sidebar-following observer. Notification content, sounds and triggers are unchanged. |
| `0.4.17` | `0.2.3-alpha.2` | **Fixes two breaks on the current host.** DSH moved HTTP admission into the WebServer and removed `Connection.requestRejection` — routes now declare `auth: 'required'` and call the method only when it still exists — and moved the Session status snapshot behind a `uiSession.sessionStatus` service that throws unless injected, so the toast reads the injection-free `uiSession.pendingInteractions` source instead. `0.4.16` failed every plugin endpoint and lost in-toast answering on this host. |
| `0.4.16` | `0.2.2-rc.5` | Declares DSH `0.2.2-rc.5` compatible — the first RC on npm `latest`. The one break since `rc.4` is a search-provider default this plugin never touches. Of the 15 packages it binds, the six that own its interfaces are byte-identical apart from their own versions; the only other changes are the same search work and release metadata (one source-location character, the displayed host version, the reported commit). No notification source changes. |
| `0.4.15` | `0.2.2-rc.4` | Declares DSH `0.2.2-rc.4` compatible. The one break since `rc.3` moves the DeepSeek refusal code to `CONTENT_REFUSED`, which this plugin never classifies. Of the 15 packages it binds, everything is byte-identical apart from each `package.json`'s version; only the general-settings display version and the module loader's reported commit changed at runtime. No notification source changes. |
| `0.4.14` | `0.2.2-rc.3` | Declares DSH `0.2.2-rc.3` compatible and reviews every break between it and `rc.1`. Of the 15 packages it binds, nothing on its call path moved: `dsh-host-webserver`'s `register(route)` half and `dsh-client-connection`'s host half are byte-identical, and the `hoc` slot kind, `JobError` and one `web/providers-changed` declaration are all additive. No notification source changes. |
| `0.4.13` | `0.2.2-rc.1` | Declares the new DSH RC compatible, preserves existing support, and updates bilingual release information and the current DSH Node.js requirement. No notification source changes. |
| `0.4.12` | `0.2.2-alpha.3` | Fixes Client entry lifecycle handling (constructor detection and cleanup return), declares the current DSH alpha compatible, synchronizes lockfile DSH peer ranges, updates locked Zod, and adds bilingual release checks. Notification logic is unchanged; see the release notes for verification limits. |
| `0.4.11` | `0.2.2-alpha.2` | Declares DSH `0.2.2-alpha.2` compatible — one `dshReleases` line, since `>=0.1.7-rc.1 <0.3.0` already admitted it. No source change: `dsh-client-ui-renderer`, which owns the whole `slots` service, is byte-identical, as are `dsh-client-ui-settings`, `dsh-jobs`, `dsh-client-ui-slots`, `dsh-tool-workflow` and `dsh-client-connection`'s host half. The six packages that did change are all additive and off the notification call path — a second `resource` route style in `dsh-host-webserver` (its `register(route)` body and the `{kind,path,handler}` dispatch are unchanged), one new `whenAccess()` in `dsh-client-ui-session`, six locale dictionaries in `dsh-client-ui-layout`, `require.asset` plus the `/plugins/<pkg>/assets` route in `dsh-client-modules`, a settings-panel grid restyle in `dsh-client-ui-settings-general` (the seat's `{close}` props are unchanged), and one browser-transport type in `dsh-client-connection` |
| `0.4.10` | `0.2.1-rc.4` | Declares DSH `0.2.1-rc.4` compatible — one `dshReleases` line, since `>=0.1.7-rc.1 <0.3.0` already admitted it. No source change: of the packages it binds, every one is byte-identical across `0.2.1-rc.3` → `0.2.1-rc.4` except `dsh-client-ui-settings-general`, whose client only substitutes the host version string it displays |
| `0.4.9` | `0.2.1-rc.3` | Adds one-click **clear-all** above the notification pile — page-local, it never answers a waiting interaction; host requirement and DSH declarations are unchanged |
| `0.4.8` | `0.2.1-rc.3` | Declares DSH `0.2.1-rc.3` compatible; notification behavior and the existing host requirement are unchanged |
| `0.4.7` | `0.2.1-rc.2` | Declares DeepSeek Harness `0.2.1-rc.2` compatible — one `dshReleases` line, since `>=0.1.7-rc.1 <0.3.0` already admitted it. No source change: of the packages it binds, only `dsh-client-ui-settings-general` differs across `0.2.1-alpha.5` → `0.2.1-rc.2`, and only in the host version string it displays. The host's `cordis` and `schemastery` also promoted to stable `4.0.5` / `3.18.5`, which are byte-identical to the alphas this plugin already ran against |
| `0.4.6` | `0.2.1-alpha.5` | Declares DeepSeek Harness `0.2.1-alpha.5` compatible — one `dshReleases` line, since `>=0.1.7-rc.1 <0.3.0` already admitted it. No source change: every package it binds is byte-identical across `0.2.1-alpha.4` → `0.2.1-alpha.5` except two that changed off this plugin's paths — `dsh-tools` (the `run_code` tool description) and `dsh-client-ui-settings-general` (the displayed host version string). Also fixes the Chinese README's DSH badge, which had been left two releases behind |
| `0.4.5` | `0.2.1-alpha.4` | Declares DeepSeek Harness `0.2.1-alpha.4` compatible — one `dshReleases` line, since `>=0.1.7-rc.1 <0.3.0` already admitted it. No source change: every package it binds is byte-identical across `0.2.1-alpha.3` → `0.2.1-alpha.4` except `dsh-client-ui-settings-general`, whose only additions are a Host release prompt and its locale keys |
| `0.4.4` | `0.2.1-alpha.3` | Declares DeepSeek Harness `0.2.1-alpha.3` compatible — one `dshReleases` line, since `>=0.1.7-rc.1 <0.3.0` already admitted it. No source change: every interface it binds is unchanged, and the running `0.4.3` was already booting and delivering on `0.2.1-alpha.3` |
| `0.4.3` | `0.2.1-alpha.1` | The 「通知位置」and「提示音」dropdowns pin their own 13px instead of following the host's content font size, which made them render larger than their own labels. Client half only |
| `0.4.2` | `0.2.1-alpha.1` | A task that asked for your approval is announced again when it finishes (since `0.3.2` those completions were withheld forever), and `0.2.0-rc.2` / `0.2.1-alpha.1` are declared compatible — one `dshReleases` line each, since `>=0.1.7-rc.1 <0.3.0` already admitted them |
| `0.4.1` | `0.2.0-rc.1` | Compatibility follow-up: declares the DSH `0.2.0` line (`>=0.1.7-rc.1 <0.3.0`), so the plugin is no longer dropped at profile load when `0.2.0` ships. No source change — every interface it binds is unchanged |
| `0.4.0` | `0.1.7-rc.2` | Online version detection in 设置 → 通知: the running version against npm's newest, a manual **检查更新** (`?force=1`), repository/changelog/issues links, and a copyable upgrade command — read-only, cached, and it never installs or restarts anything |
| `0.3.4` | `0.1.7-rc.1` | Trigger-timing fixes: a failure is delivered at `agent/error` (one card with `turn/end`), a same-stack `idle → running` flap no longer announces a finished task, and the client pulls at once on a session-state change or a visible-again tab (1.5 s interval kept as fallback) |
| `0.3.3` | `0.1.7-rc.1` | Adapts to DSH 0.1.7: job completions follow `jobs.events.subscribe`, tool results read the flattened tool-role message, in-toast answers read `uiSession.sessionStatus`, and `@deepseek-ai/schemastery` is a peer |
| `0.3.2` | `0.1.6-alpha.1` | Completion follows native `agent/status: idle`; one green card per continuous task |
| `0.3.1` | `0.1.6-alpha.1` | Sound matches visible delivery; open interactions recover after overlay remount |
| `0.3.0` | `0.1.6-alpha.1` | Enhanced/soft styles, collapsed stack, and page-local self-test |
| `0.2.2` | `0.1.6-alpha.1` | Latest published npm `latest` until `0.3.3` is released |
| `0.2.1` | `0.1.6-alpha.1` | — |
| `0.2.0` | `0.1.6-alpha.1` | — |
| `0.1.2` | `0.1.6-alpha.1` | — |

- **`0.3.3` supports the DSH `0.1.7` line only.** DSH `0.1.7` removed `jobs.onJobDone`, flattened tool-result identity onto the tool-role message, and replaced `uiSession.pendingInteractions` with the unified `sessionStatus` snapshot. On an older DSH — including `0.1.6-alpha.1` — stay on plugin **`0.3.2`**.
- Two declarations decide whether the plugin loads at all: `dsh.engines.dsh` and every `@deepseek-ai/dsh-*` peer state the same requirement, `>=0.1.7-rc.1 <0.3.0` as of `0.4.1`. DSH refuses an incompatible bundle at profile load, so a range that excluded the running release would silently drop the plugin — which is exactly what the old `<0.2.0` ceiling would have done on the `0.2.0` release.
- **An interactive gate only withholds a completion while it is unanswered.** DSH resolves an execution approval and a plan review *inside* the turn that asked them (`approval.request()` awaits its outcome under an open turn; `exit_plan_mode` returns its verdict to the same turn), so the turn that resumes is the turn that asked, and its end is the user's task finishing. `0.4.2` makes that the rule; `0.3.2`–`0.4.1` suppressed the whole turn, which silently dropped the completion of every approval-gated task.
- `@deepseek-ai/schemastery` is a **peer**, not a plain dependency: DSH resolves only a linked plugin's peer dependencies from the running installation, so a `link:` install of this directory would otherwise fail to import the Host half.
- **Verified releases are listed, not just matched.** `dsh.compatibility.dshReleases` names every release this plugin was actually booted on (`0.1.7-rc.1`, `0.1.7-rc.2`, `0.2.0-rc.1`, `0.2.0-rc.2`, `0.2.1-alpha.1`, `0.2.1-alpha.3`, `0.2.1-alpha.4`, `0.2.1-alpha.5`, `0.2.1-rc.2`, `0.2.1-rc.3`, `0.2.1-rc.4`, `0.2.2-alpha.2`, `0.2.2-alpha.3`, `0.2.2-rc.1`, `0.2.2-rc.3`, `0.2.2-rc.4`, `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`, `0.2.3-alpha.4` as of `0.6.2`) and `npm run pack:check` fails when one of them falls outside the declared range. Each entry means a real boot, not a semver guess.
- **The suite runs on the runtime the page provides.** `scripts/host-runtime.mjs` names the DSH release, React, Cordis and schemastery a release was verified against. `npm run pack:check` refuses peers or devDependencies that cannot admit them, so a React 18-only peer or a Cordis range that excludes the host's prerelease can no longer ship as a compatibility claim. The same values must appear in `dshReleases`, the CHANGELOG and both READMEs.

The screenshots below come from earlier browser verification, not a new RC visual test. This check covers interface compatibility, automated tests and live overlay registration, not a fresh visual or audio test. The layout was checked at a 390px mobile viewport: the settings controls reflow and the toast becomes full-width without falling behind the mobile sidebar.

<p align="center">
  <img src="./assets/mobile.png" width="34%" alt="390 pixel mobile viewport showing a full-width enhanced notification stack with equal coloured edges beneath the newest card">
</p>

At this release, npm DSH `latest` and `next` both point to `0.2.2-rc.5`, while the running, newly verified `0.2.3-alpha.4` sits on `alpha`. Both are in the verified list, so either channel is safe; `latest` simply has not caught up with the `0.2.3` line yet.

## Uninstall

```sh
dsh plugin --profile web remove @idoall/dsh-notify
```

Uninstalling does not delete uploaded sounds or `settings.json` in the profile data directory. Notification records are never written to disk.

## Development

```sh
npm install
npm run verify     # typecheck + tests + build + package check
npm run test       # node --test test/*.test.js
npm run build      # dist/index.js, dist/client.js
npm run pack:check # publish preconditions + client registration check
npm run host:smoke -- /path/to/node_modules/@deepseek-ai/dsh  # boot the built Host half against that installation
```

## Releasing

Releases are tag-driven. Bump `package.json` and the lockfile root versions, synchronize both READMEs and the DSH declarations, move the matching CHANGELOG section out of `Unreleased`, write `release-notes/v<version>.md`, then push the release commit and tag:

```sh
git tag v0.6.7
git push origin v0.6.7
```

The release workflow runs `npm run verify`, packs the plugin, publishes through npm trusted publishing (OIDC), and creates a GitHub Release with the package tarball and sha256.

## License

MIT. See [LICENSE](LICENSE).

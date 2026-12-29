# SimpleMind

English | [中文](./README.md)

A free, in-browser mind mapping tool. The app opens on a tech-styled **Home** page of template cards. In the editor, the right side is a dockable, resizable **SimpleChat** AI panel (OpenAI-compatible cloud chat configured in panel ⚙, or **Chrome Built-in AI** Gemini Nano on-device chat with **no API key**). Toolbar **AI Generate** or the right-edge **AI Panel** tab opens it. Knowledge-base **AI Expand** and the reserved `BuiltinPromptAI` child-generation channel use **only Chrome Built-in AI (Prompt API)** and never fall back to the cloud.

- Live demo: https://simple-mind-five.vercel.app
- Repository: https://github.com/SimpleAI2026/SimpleMind

Stack: Vue 3, Vite 7, Ant Design Vue 4, vue-router, [simple-mind-map](https://github.com/wanglin2/mind-map).

## Screenshots (samples)

Screenshots from the current UI: tech-style Home (with the bottom Built-in AI status bar), Editor with the docked SimpleChat panel and compact centered toolbar, and Card view aligned with global chrome tokens.

### Home

![Home sample](./ScreenShot1.png)

Brand **SimpleMind** on the left; language and theme selectors on the right (background, grid, accent color, and cards follow the theme; dark themes switch chrome to dark surfaces). The main area is a “Create” card plus thinking-template cards with method badges. The bottom bar shows Built-in AI status (status dot, label, **Recheck**, and **Download / enable model** when downloadable).

### Mind map and SimpleChat panel

![Mind map sample](./ScreenShot2.png)

The screenshot loads the code-generation template card “简洁版本浏览器开发” (browser engine topic) with the theme switched to **经典蓝** (`classicBlue`; default theme is `mint`, and some template JSONs carry per-node text-color overrides). On the right is the **docked SimpleChat AI panel** (left-edge drag resize 320–720px, collapsed by default; shown here with `chrome-ai` selected by SimpleChat and its on-device Nano tool-limitation composer hint). The top toolbar box wraps the button group compactly and centers within the visible canvas, ordered as: Back to Home → zoom → undo/redo → new / add child / delete node → export/import entry → detailed/simple mode and card view → settings → AI Generate (no “Set Thinking Template” toolbar entry). When the panel is closed, a vertical **AI Panel** tab with a Built-in AI status dot sits on the right screen edge.

### Card view

![Card view sample](./ScreenShot3.png)

Opens a modal that renders the map as layered, document-style cards inside an embedded iframe (level-1 branch cards and nested child cards, with styling aligned with global chrome tokens); can also be exported as a standalone `card.html` from the Export settings tab.

## Features

### Home and navigation

- **Default route `/`**: tech-style Home page (radial accent gradient + grid background), not the canvas.
- **Header**: brand `SimpleMind` on the left; language and theme dropdowns on the right (same `getThemeList()` list as Settings: “Default” plus `simple-mind-map-plugin-themes`). Background, accent color, cards, and text follow the selected theme; themes flagged `dark` switch chrome and Ant Design Vue to dark surfaces (no separate light/dark toggle).
- **Template card grid**: first card is always “Create (+)”; remaining cards are flattened `thinkingModels` examples (default, note-taking, course learning, first principles, Feynman technique, Bayesian thinking, critical thinking, code generation), each showing a method badge, title, and description.
- **Enter editor**: “Create” → `/map` with a new map; a template card → `/map` with that example plus its `layout` and thinking model applied. To switch templates, go back to Home.
- **Built-in AI footer bar**: shows Chrome Built-in AI status (checking / available / downloadable / downloading with progress % / unavailable) with a **Recheck** button and, when downloadable or downloading, a **Download / enable model** button.
- **Back to Home**: explicit first control in the editor toolbar (flushes pending map saves immediately).

### AI generation (Built-in AI + SimpleChat)

- **Open the right panel**: click toolbar **AI Generate** or the vertical right-edge **AI Panel** tab (visible when collapsed) to open SimpleChat; if already open, it calls `focusComposer()` to focus the composer and close the panel’s inner settings drawer. Open/closed state persists in `localStorage` (`simplemind-ai-panel-open`).
- **SimpleChat cloud channel**: multi-turn OpenAI-compatible chat + tools. Configure `apiBaseUrl` / `apiKey` / `model` in panel top-right **⚙** (localStorage); separate from the Built-in AI channel.
- **SimpleChat Built-in AI channel (Gemini Nano)**: pick the `chrome-ai` provider in panel ⚙ for on-device chat with **no API key**. Nano cannot call tools, so the app switches to a tool-free system prompt and shows a composer hint to switch to an OpenAI-compatible provider for map edits, instead of pretending it edited the map. Requires Chrome 138+ (on web, per Prompt API rollout).
- **Thinking templates and system prompt**: the thinking model (default, note-taking, course learning, first principles, Feynman technique, Bayesian thinking, critical thinking, code generation) is carried in from the Home card; chat system prompt auto-injects knowledge base (Settings → Knowledge Base) + truly selected node + thinking model + tool instructions.
- **Knowledge base and AI expand**: in the Settings modal **Knowledge Base** tab, type context or upload `.md` / `.txt` / `.csv` / `.pdf` (truncated for on-device context); click **AI Expand** to expand it with the built-in model.
- **`BuiltinPromptAI` local generation channel (kept in code)**: `generateText` / `BuiltinPromptAI` (`src/ai/`) uses **only** Chrome Prompt API (never cloud fallback), reusing `buildPrompt` / `extractIdeas` (with `jsonrepair`), and shrinks scope (1 layer, fewer nodes) or fails explicitly on Nano limits; Settings **child count** suggests 1–4 (`depth`, 1–4). Toolbar **AI Generate** now opens SimpleChat; the prompt-confirm modal flow (`openBuiltinAiPrompt`) is not bound to a toolbar button.
- **Host tools (Chat)**: minimal tools only — `get_selected_node` (reads the truly active node via flat `getData()`) and `add_child_nodes` (writes under the truly active node only; rejects stale right-click fallback nodes, summary nodes, cross-instance/detached nodes, blank text, and batches over 20 items; supports `expectedTargetUid` validation; verifies insert delta and restores parent selection). Tools return result objects on success and `throw Error` on failure (rendered as an error tool card).

### SimpleChat integration (vendor, no npm portal)

- **Artifact**: In sibling [SimpleChat](https://github.com/SimpleAI2026/SimpleChat), run `yarn build:min` to build and copy into `src/vendor/simplechat/simplechat.min.js` (styles inside Shadow DOM; no extra CSS), plus the self-contained type declaration `simplechat.min.d.ts` and build metadata `simplechat.manifest.json` (`sourceCommit`/`sha256`).
- **Local wrapper**: `src/components/SimpleChatSidebar.js` wraps `<simple-chat layout="panel">`. **No** Yarn portal / npm `@simplechat/*`.
- **Resizable**: Left-edge resize (~320–720px), synced with `--sc-width`, `localStorage` `simplechat:sidebar-width`, and host `--ai-panel-width`.
- **⚙ settings**: Base URL / Key / Model / Provider (incl. Chrome built-in AI) / theme / tool styles. Built-in AI comes from SimpleChat’s own panel (Mind no longer injects via `setHostSettingsSlot`). Under the fixed namespace `settings-storage-key="simplemind-simplechat"`, AI settings and remembered keys persist in `simplemind-simplechat:ai-settings` while theme/tool styles persist in `simplemind-simplechat:settings` (never the global `simplechat:global-ai-settings`); `rememberKey=false` session keys live only in page memory, never localStorage. Settings survive map switches and panel toggles, legacy settings are migrated once into `:ai-settings`, while chat history is isolated per map via `storage-key` (`simplemind-chat-<uid>`). The right AI panel is collapsed by default; open/closed is stored in `localStorage` (`simplemind-ai-panel-open`; missing/invalid → closed). Closing only hides the panel (does not unmount `<simple-chat>`), so streams and drafts survive. If the API key starts with `my-`, SimpleChat strips the prefix and Base64-decodes before Bearer auth.
- **Layout avoidance and edge tab**: at viewport `>=960px` the panel docks on the right and shrinks the canvas and centered toolbar (effective panel width capped at `100vw - 360px`); below `960px` it overlays without narrowing the canvas. When closed, a vertical **AI Panel** button (with Built-in AI status dot) sits on the right screen edge. Host injects localized `labels` (including `停止中…` / `Stopping…` for stopping) and keeps `features` at `{ githubLink: false }`.
- **History**: `storageKey` is bound to the map root `uid` (`simplemind-chat-<uid>`).
- **Message time**: Built-in mode shows local `HH:mm` timestamps under user/assistant messages by default (full datetime on hover `title`) plus cross-day date dividers (`.sc-date-divider`) per local calendar day, colored via `--sc-muted` / `--sc-border`. Upstream `features.messageTime` defaults to `true` (SimpleMind leaves it on); `setFeatures({ messageTime: false })` hides them in place without touching streams or the engine. Current vendor tracks upstream `d17a317` (exact `sourceCommit`/`sha256` in `simplechat.manifest.json`).
- **Refresh vendor**: `cd ../SimpleChat && yarn build:min` (auto-copies to both SimpleMind and SimpleExcalidraw by default). To sync only SimpleMind (or when SimpleExcalidraw has uncommitted changes), run `yarn build:min --no-copy` and copy the three `dist/` files (`.min.js`, `.min.d.ts`, `.manifest.json`) into `src/vendor/simplechat/`.

### Editing and views

- **Toolbar**: frozen order — **Back to Home** → zoom `[- 100% +]` (hidden on mobile) → undo/redo `[<][>]` (`BACK` / `FORWARD` commands; hover titles read Back/Forward) → new map / add child / remove current node → export/import button (cloud-download icon, opens the Settings **Export** tab; import lives in the **Import** tab) → detailed/simple mode and card view → settings → AI Generate (**no** “Set Thinking Template” toolbar button). Translucent blurred surface with group dividers; mobile (`<=600px`) stacks vertically at top-left with zoom cluster and AI text hidden.
- **Panel docking and toolbar centering**: at viewport `>=960px` with the AI panel open, the panel docks on the right with effective width `--ai-panel-effective-width` = `min(panel width, 100vw - 360px)`; canvas width shrinks accordingly and `mindMap.resize()` is driven via `ResizeObserver` + rAF. Toolbar `left` is the visible-canvas center with `translateX(-50%)`; `.toolbar` and `.toolbar-inner` both use `width: max-content`, capped by `max-width` with horizontal scrolling inside `.toolbar-inner` when space runs out. Below `960px` the panel overlays (`width: min(panel width, 100vw)`).
- **Settings modal (5 tabs)**: **Settings** (language, min child count, theme, font, line style, layout button grid, SimpleChat hints), **Knowledge Base** (prompt/knowledge textarea, file upload, AI expand), **Export**, **Import**, and **More Settings** (canvas background, line color, line width, GitHub link).
- **Layouts**: mind map, logical structure, organization chart, catalog organization, timeline, fishbone.
- **Detailed / simple mode**: starts in simple mode (button not highlighted, titles only). Detailed mode appends node `note` after a newline (idempotent when already appended); switching back strips that suffix.
- **Card view**: toolbar card-view button opens a modal (with loading state) that renders `buildCardHtml` output inside a Blob-URL iframe; can also be exported as `card.html` and opened offline.
- **Node actions**: context menu supports add child, remove current node, remove node with children, copy / cut / paste, mark / unmark; clamps inside viewport near screen edges.
- **Theme and style**: default theme `mint`. **More Settings** customizes canvas background, line color, and line width (1–10px), each with its own reset button; **Settings** customizes line style (curve / straight / direct) and font (Microsoft YaHei, SimSun, KaiTi, SimHei, LiSu, Arial, etc.). With dark themes, toolbar, modal shells, context menu, and AI panel shell use dark chrome tokens.
- **Language**: Simplified Chinese and English; `<html lang>` stays in sync and survives reload. Mouse-wheel zoom and node drag enabled; `prefers-reduced-motion: reduce` disables decorative motion.

### Import, export, and storage

- **Export** (Settings → **Export**, or toolbar export/import button straight there): `.smm`, `.json`, `.svg`, `.png`, `.pdf`, `.md`, `.xmind`, `.txt`, `card.html`. Export / PDF / XMind plugins load lazily on first use.
- **Import** (Settings → **Import**): `.smm`, `.json`, `.xmind`, `.md`. The UI also lists `.xlsx`, but parsing is not implemented.
- **Persistence**: the web build stores settings and map data in the tab’s `sessionStorage` (map edits auto-save with a 400ms debounce and flush on Back to Home); the Chrome extension prefers `chrome.storage.local` (hydrated into an in-memory mirror at startup, also mirrored to `sessionStorage`). SimpleChat AI settings, appearance, and history live in localStorage (see above).

## Requirements

- Node.js `^20.19.0` or `>=22.12.0`
- Yarn (the repo includes `yarn.lock`)

## Setup

```sh
yarn
```

Development:

```sh
yarn dev
```

Production build:

```sh
yarn build
```

Preview the production build:

```sh
yarn preview
```

The dev server defaults to Vite port `5173` (auto-increments if busy); pass `yarn dev --port <port>` to pin one. Other scripts:

```sh
yarn test           # Vitest unit tests (jsdom)
yarn coverage       # tests with coverage
yarn check:bundle   # verify bundle chunking and size budgets
yarn build:all      # build web (dist/) and Chrome extension (dist-extension/)
```

## Install the Chrome extension

1. `yarn && yarn build:extension`
2. Chrome → `chrome://extensions` → Developer mode → Load unpacked → `dist-extension/`
3. Click the toolbar icon to open SimpleMind in a **normal Chrome tab** (full page, hash routing). The editor’s **right side is the SimpleChat panel** (collapsed by default; open via **AI Generate** or the right-edge **AI Panel** tab; configure cloud chat or the Chrome built-in AI provider in panel ⚙).
4. Requires Chrome 138+. The Built-in AI path needs no API key.

Permissions: `permissions` is only `["storage"]`; `host_permissions` (`https://*/*`, `http://localhost/*`, `http://127.0.0.1/*`) are used solely by SimpleChat inside the extension page for OpenAI-compatible cross-origin requests to your configured endpoint. Built-in Gemini Nano (Prompt API) does not use them.

## Running as a local web app

`yarn dev` / `yarn build` also work as a normal web page. Built-in AI (Prompt API / Gemini Nano) needs Chrome 138+ (on web, per rollout) and a capable device. SimpleChat’s OpenAI-compatible cloud chat also works on web, but cross-origin requests depend on your endpoint’s CORS policy (allowed via `host_permissions` inside the extension).

The Built-in AI path does **not** need `VITE_API` / `VITE_SECRET` / `VITE_MODEL`. Optional cloud chat is configured in SimpleChat **⚙**.

## Usage

1. Open the app (extension: toolbar icon → main tab) on Home; switch language / theme in the header. If you want local models, download or recheck Built-in AI in the bottom status bar.
2. Click **Create** for a blank map, or open a template card to load an example (with its layout and thinking model) into the editor.
3. Open **SimpleChat** with toolbar **AI Generate** or the right-edge **AI Panel** tab, then click **⚙**: set cloud Base URL / API Key / Model, or switch Provider to Chrome built-in AI (status and download inside the panel).
4. Select the root node or any node (chat tools only target the truly active node) and set its text to the topic; optionally add or expand material in Settings → **Knowledge Base**.
5. **Cloud chat**: talk in SimpleChat; with an OpenAI-compatible provider the model can read the selected node and add children under it via tools. **Built-in AI**: pick Chrome built-in AI in ⚙ for on-device chat (no editing tools, text suggestions only). To switch thinking templates, click **Back to Home** at the far left of the toolbar.

## Implementation notes

- Model JSON is often invalid; the app already repairs it with [`jsonrepair`](https://www.npmjs.com/package/jsonrepair) before parsing.
- The official `simple-mind-map` `TouchEvent` plugin binds touch handlers on `window` and blocks Ant Design Vue controls on mobile. This repo uses `src/plugins/TouchEvent.js`, which ignores touches whose target is outside the mind-map container.
- Routes: `/` → Home (eager), `/map` → Editor (lazy-loaded). Web uses History routing; the Chrome extension uses hash routing. The SimpleChat panel mounts lazily on first open and then stays mounted.

## References

- [SimpleChat](https://github.com/SimpleAI2026/SimpleChat) (vendor source for the right chat panel)
- [simple-mind-map constructor methods](https://wanglin2.github.io/mind-map-docs/api/constructor/constructor-methods.html#on-event-fn)
- [Ant Design Vue](https://ant.design/)
- [Thinking frameworks: nine models](https://medium.com/vincent-chen/%E8%AE%80%E6%9B%B8%E5%BF%83%E5%BE%97-%E6%80%9D%E8%80%83%E7%9A%84%E6%A1%86%E6%9E%B6-%E4%BA%8C-%E4%B9%9D%E5%A4%A7%E6%80%9D%E7%B6%AD%E6%A8%A1%E5%9E%8B-e6e6d5ad568)
- [ProcessOn mind map templates](https://www.processon.com/template/mind_free)
- [ProcessOn mind map knowledge](https://www.processon.com/knowledge/mindmaptemplate)

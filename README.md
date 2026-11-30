# mcp-connect

Open, reusable visual setup guides, client metadata, and verified one-click deep links for connecting **remote HTTP (+ OAuth) MCP servers** across AI clients.

**[Try the live generator →](https://grmkris.github.io/mcp-connect/)** · **[Agent instructions (`llms.txt`) →](https://grmkris.github.io/mcp-connect/llms.txt)**

### Let your coding agent set it up

Have a remote MCP server? Paste this into Claude Code, Codex, Cursor, or any coding agent:

```text
Read https://grmkris.github.io/mcp-connect/llms.txt and add MCP client setup guides (verified deep links + exported looping walkthrough videos for Claude, ChatGPT, Grok, Mistral, and Devin) to this app using our MCP URL and existing UI stack.
```

Every remote MCP app needs the same setup instructions for Claude, ChatGPT, Grok, Mistral Le Chat, Devin, Cursor, VS Code, Goose, Raycast, Claude Code, and Codex — and consumer AI UIs rearrange their menus every few months. `mcp-connect` keeps those empty-modal captures, normalized overlay/hotspot coordinates, and deep-link builders in one small, versioned, MIT-licensed repository so any app can consume them natively or export custom walkthrough videos with its own name and URL.

<table>
  <tr>
    <td><img src="./examples/claude-demo.gif" alt="Parameterized Claude custom connector walkthrough exported for Acme" width="420" /></td>
    <td><img src="./examples/chatgpt-demo.gif" alt="Parameterized ChatGPT custom MCP server walkthrough exported for Acme" width="420" /></td>
  </tr>
  <tr>
    <td align="center"><sub><strong>Claude</strong></sub></td>
    <td align="center"><sub><strong>ChatGPT</strong></sub></td>
  </tr>
  <tr>
    <td><img src="./examples/grok-demo.gif" alt="Parameterized Grok custom connector walkthrough exported for Acme" width="420" /></td>
    <td><img src="./examples/mistral-demo.gif" alt="Parameterized Mistral Le Chat custom connector walkthrough exported for Acme" width="420" /></td>
  </tr>
  <tr>
    <td align="center"><sub><strong>Grok</strong></sub></td>
    <td align="center"><sub><strong>Mistral Le Chat</strong></sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="./examples/devin-demo.gif" alt="Parameterized Devin custom MCP walkthrough exported for Acme" width="420" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub><strong>Devin</strong> · All 5 generated with <code>bun run export --name "Acme" --url "https://mcp.acme.dev/mcp" --gif</code></sub></td>
  </tr>
</table>

## What's in here

- [`registry.json`](./registry.json) — machine-readable registry of 15 remote-HTTP MCP clients (`lastVerified`, `capabilities`, `directUrl`, `deeplink`, `cliTemplate`, `config`, `steps[]` with cropped WebP screenshots, hotspot boxes, and normalized `0..1` live-overlay boxes).
- [`schema/registry.schema.json`](./schema/registry.schema.json) — JSON Schema for `registry.json`.
- [`clients/`](./clients/) — tightly cropped WebP screenshots (`< 200 KB`) and optional muted H.264 walkthrough clips (`< 1.5 MB`), captured with **empty** modal inputs so any consuming app can overlay its own `{{name}}` and `{{url}}` dynamically.
- [`src/index.ts`](./src/index.ts) — zero-dependency TypeScript helpers (`buildDeeplink`, `buildActionUrl`, `buildCliCommand`, `buildConfigSnippet`, `filterClientsByCapability`, `interpolateTemplate`, `resolveAssetUrl`).
- [`llms.txt`](./llms.txt) — paste-ready instructions for coding agents to wire `mcp-connect` into any app.

## Client coverage & capabilities

Different MCP clients support very different slices of the protocol (Tools, Resources, Prompts, MCP Apps UI, Elicitation, Skills, Tasks). `registry.json` tracks each client's verified capabilities (`yes` / `partial` / `no` / `unknown`, cross-checked against the [official MCP extension matrix](https://modelcontextprotocol.io/extensions/client-matrix) and vendor docs) so your app can badge or filter compatible clients via `filterClientsByCapability()`.

| Client | Install | HTTP + OAuth | Tools | Resources | Prompts | MCP Apps (UI) | Elicitation | Skills | Tasks |
| --- | --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **Claude** | Visual web | Yes | Yes | Yes | Yes | **Yes** | ? | **Yes** | **Yes** |
| **ChatGPT** | Visual web | Yes | Yes | Partial | No | **Yes** | ? | Partial | ? |
| **Grok** | Visual web + CLI | Yes | Yes | ? | ? | No | ? | ? | ? |
| **Mistral Le Chat** | Visual web | Yes | Yes | ? | ? | No | **Yes** | ? | ? |
| **Devin** | Visual web + CLI | Yes | Yes | ? | Yes | No | ? | ? | ? |
| **Cursor** | One-click link | Yes | Yes | Yes | Yes | **Yes** | **Yes** | ? | ? |
| **VS Code** | One-click link | Yes | Yes | Yes | Yes | **Yes** | **Yes** | **Yes** | ? |
| **Goose** | One-click link | Yes | Yes | Yes | Yes | **Yes** | **Yes** | No | ? |
| **LM Studio** | One-click link | Yes | Yes | No | No | No | No | No | No |
| **Raycast** | One-click link | Yes | Yes | ? | ? | No | ? | ? | ? |
| **Claude Code** | CLI | Yes | Yes | Yes | Yes | No | **Yes** | **Yes** | **Yes** |
| **Codex** | CLI | Yes | Yes | Yes | ? | No | **Yes** | No | ? |
| **Windsurf** | JSON config | Yes | Yes | Yes | ? | No | ? | ? | ? |
| **Zed** | JSON config | Yes | Yes | No | Yes | No | No | No | No |
| **OpenClaw & Hermes** | Agent prompt | Yes | Yes | ? | ? | No | ? | ? | ? |

*(Notice something outdated or newly shipped? Open a PR updating `registry.json` with a link to the client's release notes or docs.)*

## Quick start (use it for your MCP server)

### 1. Zero-install browser playground & shareable setup page

Open **[grmkris.github.io/mcp-connect](https://grmkris.github.io/mcp-connect/)** or pre-fill it with query parameters to link directly from your docs:

```text
https://grmkris.github.io/mcp-connect/?name=Acme&url=https://mcp.acme.dev/mcp
```

From the browser you can preview all 15 clients, copy verified deep links / CLI commands / JSON configs, download customized modal PNGs, or record a browser-side `.webm` walkthrough.

### 2. Export 30 fps H.264 MP4s & GIFs in one command (no clone)

Generate crisp 30 fps H.264 looping MP4 walkthroughs (60–115 KB each), WebP posters, and looping GIFs customized with **your** app name and MCP URL (typing live into the real empty-modal captures for Claude, ChatGPT, Grok, Mistral, and Devin):

```bash
npx github:grmkris/mcp-connect --name "Acme" --url "https://mcp.acme.dev/mcp" --out ./out --posters --gif
# or with Bun:
bunx github:grmkris/mcp-connect --name "Acme" --url "https://mcp.acme.dev/mcp" --out ./out --posters --gif
```

Requires `python3` with `Pillow` (`pip install pillow`) and `ffmpeg`. Pass `--clients claude,chatgpt` to export a subset.

### 3. Consume directly from your app

1. **Pin and mirror or load from CDN** (`https://grmkris.github.io/mcp-connect/registry.json` or pinned jsDelivr `https://cdn.jsdelivr.net/gh/grmkris/mcp-connect@v0.1.0/registry.json`).
2. Read `registry.json` (or install directly from GitHub: `bun add github:grmkris/mcp-connect#v0.1.0` to import TypeScript types + deep-link builders).
3. Render `steps[]` using your own UI components and translations, displaying each `step.media.image` (or exported MP4) with positioned overlays from `overlays[]` (`left: x * 100%`, `top: y * 100%`, `width: w * 100%`, `height: h * 100%`) filled via `interpolateTemplate(overlay.template, server)`.

## Updating a client when its UI changes

See [`clients/README.md`](./clients/README.md) for capture guidelines, crop/overlay conventions, and `bun run optimize`.

```bash
bun run check   # validates registry.json, asset budgets, overlay bounds, and runs unit tests
```

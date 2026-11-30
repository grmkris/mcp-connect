# Capturing & updating client visuals

When an AI client rearranges its connector UI, updating it here fixes every app consuming `mcp-connect`.

## Rules for clean, reusable captures

1. **Keep modals empty.** Capture the "Add custom connector / MCP server" form *before* typing any app name or URL. Record the normalized (`0..1`) `x, y, w, h` coordinates of the Name and URL inputs in `registry.json` under `media.overlays` so every consuming app renders its own `{{name}}` and `{{url}}` live on top.
2. **Crop tightly around the action.** Include enough context to orient the user (header, tab bar, or modal edges with ~36px breathing room), never a full desktop screenshot with personal chats or bookmarks visible.
3. **Budget:**
   - Screenshots: `.webp`, max width `1200px`, `< 200 KB` (`bun run optimize image raw.png clients/<id>/step-1.webp`).
   - Walkthrough loops (optional): silent H.264 `.mp4` (`yuv420p`, `+faststart`, 8–12s), max width `1080px`, `< 1.5 MB` (`bun run optimize video raw.mov clients/<id>/walkthrough.mp4`).
4. **Bump `lastVerified`** on the client entry in `registry.json` and run `bun run check`.

## Visual status

| Client | Screenshots | Walkthrough video | Last verified |
| --- | --- | --- | --- |
| Claude | `step-1-add-connector.webp`, `step-2-modal.webp` | pending | 2026-11-30 |
| ChatGPT | pending (`chatgpt.com/plugins` → `+` → `Add custom MCP server`) | pending | 2026-11-30 |
| Grok | pending (`grok.com/connectors` → `New Connector` → `Custom`) | pending | 2026-11-30 |
| Mistral Le Chat | pending (`Intelligence → Connectors → Custom MCP`) | pending | 2026-11-30 |
| Devin | pending (`Customize → MCPs → Add custom MCP server`) | optional | 2026-11-30 |
| Raycast | pending (`Install MCP Server` HTTP + Dynamic OAuth form) | optional | 2026-11-30 |

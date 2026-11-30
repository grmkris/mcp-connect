#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const script = resolve(here, '..', 'scripts', 'export-videos.py')
const args = process.argv.slice(2)

if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  console.log(`mcp-connect — export parameterized MCP walkthrough videos & GIFs

Usage:
  npx github:grmkris/mcp-connect --name "Acme" --url "https://mcp.acme.dev/mcp" --out ./out
  bunx github:grmkris/mcp-connect --name "Acme" --url "https://mcp.acme.dev/mcp" --out ./out --posters --gif

Options:
  --name <name>         App display name shown inside modals (required)
  --url <https-url>     Remote Streamable HTTP MCP URL (required)
  --out <dir>           Output directory (required)
  --clients <list>      Comma-separated subset (default: claude,chatgpt,grok,mistral,devin)
  --posters             Also write completed-state WebP posters
  --gif                 Also write palette-optimized looping GIFs
  --gif-width <px>      GIF width in pixels (default: 840)
  --gif-fps <fps>       GIF frame rate (default: 15)

Requires python3 with Pillow (pip install pillow) and ffmpeg.
Live browser playground: https://grmkris.github.io/mcp-connect/`)
  process.exit(0)
}

const pyCheck = spawnSync('python3', ['-c', 'import PIL'], { stdio: 'ignore' })
if (pyCheck.status !== 0) {
  console.error('Missing python3 or Pillow. Install Pillow with: pip install pillow')
  process.exit(1)
}

const ffCheck = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' })
if (ffCheck.status !== 0) {
  console.error('Missing ffmpeg. Install it via Homebrew (brew install ffmpeg) or your system package manager.')
  process.exit(1)
}

const result = spawnSync('python3', [script, ...args], { stdio: 'inherit' })
process.exit(result.status ?? 1)

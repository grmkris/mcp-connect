#!/usr/bin/env bun
/**
 * Export parameterized walkthrough MP4 videos for any remote HTTP MCP server.
 *
 * Usage:
 *   bun run export --name "Swarmm" --url "https://swarmm.app/mcp" --out ./out
 *   bun run export --name "My App" --url "https://myapp.com/mcp" --out ./out --clients claude,chatgpt --posters --gif
 */
import { resolve } from 'node:path'

const script = resolve(import.meta.dir, 'export-videos.py')
const proc = Bun.spawn(['python3', script, ...Bun.argv.slice(2)], {
  stdout: 'inherit',
  stderr: 'inherit',
})
const code = await proc.exited
if (code !== 0) process.exit(code)

export {}

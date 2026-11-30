import { describe, expect, test } from 'bun:test'
import registryJson from '../registry.json'
import {
  type Registry,
  type ServerTarget,
  buildActionUrl,
  buildCliCommand,
  buildConfigSnippet,
  buildDeeplink,
  filterClientsByCapability,
  interpolateTemplate,
  resolveAssetUrl,
  slugOf,
} from './index'

const registry = registryJson as unknown as Registry

const SWARMM: ServerTarget = {
  name: 'Swarmm',
  slug: 'swarmm',
  url: 'https://swarmm.app/mcp',
  description: 'Swarmm video studio MCP',
}

describe('deep-link builders', () => {
  test('cursor uses HTTPS redirector with base64 JSON config', () => {
    const href = buildDeeplink('cursor', SWARMM)
    const parsed = new URL(href)
    expect(parsed.origin + parsed.pathname).toBe('https://cursor.com/en/install-mcp')
    expect(parsed.searchParams.get('name')).toBe('swarmm')
    const decoded = JSON.parse(atob(parsed.searchParams.get('config') ?? ''))
    expect(decoded).toEqual({ url: 'https://swarmm.app/mcp' })
  })

  test('vscode uses vscode.dev HTTPS redirector with http transport', () => {
    const href = buildDeeplink('vscode', SWARMM)
    const parsed = new URL(href)
    expect(parsed.origin + parsed.pathname).toBe('https://vscode.dev/redirect/mcp/install')
    expect(parsed.searchParams.get('name')).toBe('swarmm')
    expect(JSON.parse(parsed.searchParams.get('config') ?? '')).toEqual({
      type: 'http',
      url: 'https://swarmm.app/mcp',
    })
  })

  test('goose uses streamable_http extension scheme', () => {
    const href = buildDeeplink('goose', SWARMM)
    expect(href).toStartWith('goose://extension?')
    const params = new URLSearchParams(href.split('?')[1])
    expect(params.get('url')).toBe('https://swarmm.app/mcp')
    expect(params.get('type')).toBe('streamable_http')
    expect(params.get('id')).toBe('swarmm')
    expect(params.get('name')).toBe('Swarmm')
  })

  test('raycast targets the install-mcp-server extension command', () => {
    const href = buildDeeplink('raycast', SWARMM)
    expect(href).toContain('raycast://extensions/raycast/model-context-protocol/install-mcp-server')
    expect(href).toContain(encodeURIComponent('https://swarmm.app/mcp'))
  })

  test('directoryUrls overrides manual directUrl when present', () => {
    const claude = registry.clients.find((c) => c.id === 'claude')!
    expect(buildActionUrl(claude, SWARMM)).toBe('https://claude.ai/settings/connectors')
    expect(
      buildActionUrl(claude, {
        ...SWARMM,
        directoryUrls: { claude: 'https://claude.ai/directory/swarmm-id' },
      }),
    ).toBe('https://claude.ai/directory/swarmm-id')
  })
})

describe('templates, CLI, and config snippets', () => {
  test('slugOf normalizes names safely', () => {
    expect(slugOf({ name: 'My Cool App!', url: 'https://example.com/mcp' })).toBe('my-cool-app')
  })

  test('Claude, ChatGPT, Grok, Mistral, and Devin overlay templates interpolate name and url', () => {
    for (const id of ['claude', 'chatgpt', 'grok', 'devin']) {
      const client = registry.clients.find((c) => c.id === id)!
      const overlays = client.steps[1]?.media?.overlays ?? []
      expect(overlays.map((o) => interpolateTemplate(o.template, SWARMM))).toEqual([
        'Swarmm',
        'https://swarmm.app/mcp',
      ])
    }
    const mistral = registry.clients.find((c) => c.id === 'mistral')!
    expect((mistral.steps[1]?.media?.overlays ?? []).map((o) => interpolateTemplate(o.template, SWARMM))).toEqual([
      'https://swarmm.app/mcp',
      'Swarmm',
    ])
  })

  test('CLI and config builders render valid snippets', () => {
    const claudeCode = registry.clients.find((c) => c.id === 'claude-code')!
    expect(buildCliCommand(claudeCode, SWARMM)).toBe('claude mcp add --transport http swarmm https://swarmm.app/mcp')

    const zed = registry.clients.find((c) => c.id === 'zed')!
    expect(JSON.parse(buildConfigSnippet(zed, SWARMM)!)).toEqual({
      context_servers: { swarmm: { url: 'https://swarmm.app/mcp' } },
    })

    const devin = registry.clients.find((c) => c.id === 'devin')!
    expect(buildCliCommand(devin, SWARMM)).toBe(
      'devin mcp add --transport http swarmm https://swarmm.app/mcp\ndevin mcp login swarmm',
    )
    expect(JSON.parse(buildConfigSnippet(devin, SWARMM)!)).toEqual({
      mcpServers: { swarmm: { url: 'https://swarmm.app/mcp', transport: 'http' } },
    })
  })

  test('resolveAssetUrl joins cleanly regardless of slashes', () => {
    expect(resolveAssetUrl('clients/claude/step-2-modal.webp', 'https://cdn.example.com/mcp-connect/')).toBe(
      'https://cdn.example.com/mcp-connect/clients/claude/step-2-modal.webp',
    )
  })
})

describe('capabilities matrix', () => {
  test('every client declares all capability keys and filterClientsByCapability matches expected hosts', () => {
    expect(registry.clients.every((c) => c.capabilities.streamableHttp === 'yes')).toBe(true)
    const mcpAppIds = filterClientsByCapability(registry.clients, 'mcpApps').map((c) => c.id)
    expect(mcpAppIds).toEqual(['claude', 'chatgpt', 'cursor', 'vscode', 'goose'])
    const skillsStrict = filterClientsByCapability(registry.clients, 'skills', false).map((c) => c.id)
    expect(skillsStrict).toEqual(['claude', 'vscode', 'claude-code'])
    const skillsWithPartial = filterClientsByCapability(registry.clients, 'skills', true).map((c) => c.id)
    expect(skillsWithPartial).toContain('chatgpt')
  })
})

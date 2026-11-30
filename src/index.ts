export type ClientKind = 'web-connector' | 'deeplink' | 'cli' | 'config' | 'agent-prompt'

export type Platform = 'web' | 'mac' | 'windows' | 'linux' | 'ios' | 'android'

export type DeeplinkBuilderId =
  | 'cursor'
  | 'vscode'
  | 'vscode-insiders'
  | 'goose'
  | 'lm-studio'
  | 'visual-studio'
  | 'raycast'

export type ConfigStyle =
  | 'mcpServers-url'
  | 'mcpServers-url-http'
  | 'servers-http'
  | 'mcpServers-serverUrl'
  | 'contextServers-url'

export interface NormalizedRect {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

export interface FieldOverlay extends NormalizedRect {
  readonly template: string
  readonly mono?: boolean
  readonly label?: string
}

export interface Hotspot extends NormalizedRect {
  readonly label?: string
}

export interface StepMedia {
  readonly image: string
  readonly video?: string
  readonly width: number
  readonly height: number
  readonly alt: string
  readonly theme?: 'dark' | 'light'
  readonly overlays?: readonly FieldOverlay[]
  readonly hotspots?: readonly Hotspot[]
}

export interface GuideStep {
  readonly id: string
  readonly text: string
  readonly media?: StepMedia
}

export interface WalkthroughVideo {
  readonly src: string
  readonly poster: string
  readonly width: number
  readonly height: number
  readonly durationSeconds: number
}

export type CapabilitySupport = 'yes' | 'partial' | 'no' | 'unknown'

export interface ClientCapabilities {
  /** Remote Streamable HTTP transport (HTTPS endpoint). */
  readonly streamableHttp: CapabilitySupport
  /** OAuth 2.1 sign-in for remote servers. */
  readonly oauth: CapabilitySupport
  /** Core MCP Tools (`tools/list`, `tools/call`). */
  readonly tools: CapabilitySupport
  /** Core MCP Resources (`resources/list`, `resources/read`). */
  readonly resources: CapabilitySupport
  /** Core MCP Prompts (`prompts/list`, `prompts/get`). */
  readonly prompts: CapabilitySupport
  /** Interactive inline UI (`io.modelcontextprotocol/ui` / MCP Apps). */
  readonly mcpApps: CapabilitySupport
  /** Structured mid-session user input (`elicitation/create` or URL mode). */
  readonly elicitation: CapabilitySupport
  /** Skills over MCP (`io.modelcontextprotocol/skills`). */
  readonly skills: CapabilitySupport
  /** Long-running async tasks (`io.modelcontextprotocol/tasks`). */
  readonly tasks: CapabilitySupport
}

export type CapabilityKey = keyof ClientCapabilities

export interface ClientGuide {
  readonly id: string
  readonly name: string
  readonly maker: string
  readonly kind: ClientKind
  readonly platforms?: readonly Platform[]
  readonly lastVerified: string
  readonly capabilities: ClientCapabilities
  readonly directUrl?: string
  readonly docsUrl?: string
  readonly deeplink?: DeeplinkBuilderId
  readonly cliTemplate?: string
  readonly config?: {
    readonly file: string
    readonly style: ConfigStyle
  }
  readonly steps: readonly GuideStep[]
  readonly walkthroughVideo?: WalkthroughVideo
  readonly note?: string
}

export interface Registry {
  readonly version: 1
  readonly updatedAt: string
  readonly clients: readonly ClientGuide[]
}

export interface ServerTarget {
  /** Human-facing name shown in modals and UI, e.g. "Swarmm". */
  readonly name: string
  /** Machine-safe identifier for CLI commands, JSON keys, and deep links, e.g. "swarmm". */
  readonly slug?: string
  /** Public HTTPS Streamable HTTP MCP endpoint, e.g. "https://swarmm.app/mcp". */
  readonly url: string
  /** Optional short description used by clients like Goose. */
  readonly description?: string
  /** Optional official directory URLs per client id (overrides manual connector flow when listed). */
  readonly directoryUrls?: Readonly<Record<string, string>>
}

export const slugOf = (server: ServerTarget): string =>
  (server.slug ?? server.name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'mcp-server'

const encodeBase64Utf8 = (value: string): string => {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export const interpolateTemplate = (template: string, server: ServerTarget): string =>
  template
    .replaceAll('{{name}}', server.name)
    .replaceAll('{{slug}}', slugOf(server))
    .replaceAll('{{url}}', server.url)
    .replaceAll('{{description}}', server.description ?? server.name)

/**
 * Build a verified one-click install or form-jump URL for a remote HTTP MCP server.
 * Prefers official directory URLs when supplied on `server.directoryUrls`.
 */
export const buildActionUrl = (client: Pick<ClientGuide, 'id' | 'deeplink' | 'directUrl'>, server: ServerTarget): string | undefined => {
  const directoryUrl = server.directoryUrls?.[client.id]
  if (directoryUrl) return directoryUrl
  if (client.deeplink) return buildDeeplink(client.deeplink, server)
  return client.directUrl
}

export const buildDeeplink = (builder: DeeplinkBuilderId, server: ServerTarget): string => {
  const slug = slugOf(server)
  switch (builder) {
    case 'cursor': {
      const config = encodeBase64Utf8(JSON.stringify({ url: server.url }))
      return `https://cursor.com/en/install-mcp?name=${encodeURIComponent(slug)}&config=${encodeURIComponent(config)}`
    }
    case 'vscode': {
      const config = JSON.stringify({ type: 'http', url: server.url })
      return `https://vscode.dev/redirect/mcp/install?name=${encodeURIComponent(slug)}&config=${encodeURIComponent(config)}`
    }
    case 'vscode-insiders': {
      const config = JSON.stringify({ type: 'http', url: server.url })
      return `https://insiders.vscode.dev/redirect/mcp/install?name=${encodeURIComponent(slug)}&config=${encodeURIComponent(config)}&quality=insiders`
    }
    case 'visual-studio': {
      const config = JSON.stringify({ name: slug, type: 'http', url: server.url })
      return `https://vs-open.link/mcp-install?${encodeURIComponent(config)}`
    }
    case 'lm-studio': {
      const config = encodeBase64Utf8(JSON.stringify({ url: server.url }))
      return `lmstudio://add_mcp?name=${encodeURIComponent(slug)}&config=${encodeURIComponent(config)}`
    }
    case 'goose': {
      const description = server.description ?? server.name
      return (
        `goose://extension?url=${encodeURIComponent(server.url)}` +
        `&type=streamable_http` +
        `&id=${encodeURIComponent(slug)}` +
        `&name=${encodeURIComponent(server.name)}` +
        `&description=${encodeURIComponent(description)}`
      )
    }
    case 'raycast':
      return `raycast://extensions/raycast/model-context-protocol/install-mcp-server?fallbackText=${encodeURIComponent(server.url)}`
  }
}

export const buildCliCommand = (client: Pick<ClientGuide, 'cliTemplate'>, server: ServerTarget): string | undefined =>
  client.cliTemplate ? interpolateTemplate(client.cliTemplate, server) : undefined

export const buildConfigSnippet = (client: Pick<ClientGuide, 'config'>, server: ServerTarget): string | undefined => {
  if (!client.config) return undefined
  const slug = slugOf(server)
  switch (client.config.style) {
    case 'mcpServers-url':
      return JSON.stringify({ mcpServers: { [slug]: { url: server.url } } }, null, 2)
    case 'mcpServers-url-http':
      return JSON.stringify({ mcpServers: { [slug]: { url: server.url, transport: 'http' } } }, null, 2)
    case 'servers-http':
      return JSON.stringify({ servers: { [slug]: { type: 'http', url: server.url } } }, null, 2)
    case 'mcpServers-serverUrl':
      return JSON.stringify({ mcpServers: { [slug]: { serverUrl: server.url } } }, null, 2)
    case 'contextServers-url':
      return JSON.stringify({ context_servers: { [slug]: { url: server.url } } }, null, 2)
  }
}

export const resolveAssetUrl = (assetPath: string, baseUrl: string): string =>
  `${baseUrl.replace(/\/+$/, '')}/${assetPath.replace(/^\/+/, '')}`

export const filterClientsByCapability = (
  clients: readonly ClientGuide[],
  capability: CapabilityKey,
  includePartial = true,
): ClientGuide[] =>
  clients.filter((client) => {
    const status = client.capabilities[capability]
    return status === 'yes' || (includePartial && status === 'partial')
  })

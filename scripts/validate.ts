import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import registryJson from '../registry.json'
import type { CapabilityKey, CapabilitySupport, NormalizedRect, Registry } from '../src/index'

const CAPABILITY_KEYS: readonly CapabilityKey[] = [
  'streamableHttp',
  'oauth',
  'tools',
  'resources',
  'prompts',
  'mcpApps',
  'elicitation',
  'skills',
  'tasks',
]
const VALID_SUPPORT = new Set<CapabilitySupport>(['yes', 'partial', 'no', 'unknown'])

const ROOT = resolve(import.meta.dir, '..')
const MAX_WEBP_BYTES = 200 * 1024
const MAX_VIDEO_BYTES = 1500 * 1024

const registry = registryJson as unknown as Registry
const errors: string[] = []

const checkRect = (ctx: string, rect: NormalizedRect): void => {
  if (rect.x < 0 || rect.x > 1 || rect.y < 0 || rect.y > 1) {
    errors.push(`${ctx}: x/y out of [0,1] (${rect.x}, ${rect.y})`)
  }
  if (rect.w <= 0 || rect.h <= 0 || rect.x + rect.w > 1.001 || rect.y + rect.h > 1.001) {
    errors.push(`${ctx}: box exceeds [0,1] bounds (x=${rect.x}, y=${rect.y}, w=${rect.w}, h=${rect.h})`)
  }
}

const checkAsset = (ctx: string, relPath: string, maxBytes: number): void => {
  const full = resolve(ROOT, relPath)
  if (!existsSync(full)) {
    errors.push(`${ctx}: missing asset ${relPath}`)
    return
  }
  const size = statSync(full).size
  if (size === 0) errors.push(`${ctx}: empty asset ${relPath}`)
  if (size > maxBytes) {
    errors.push(`${ctx}: ${relPath} is ${Math.round(size / 1024)} KB (budget: ${Math.round(maxBytes / 1024)} KB)`)
  }
}

if (registry.version !== 1) errors.push(`Expected registry.version === 1, got ${registry.version}`)
if (!/^\d{4}-\d{2}-\d{2}$/.test(registry.updatedAt)) errors.push(`Invalid updatedAt: ${registry.updatedAt}`)

const seenIds = new Set<string>()
let imageCount = 0
let videoCount = 0

for (const client of registry.clients) {
  if (seenIds.has(client.id)) errors.push(`Duplicate client id: ${client.id}`)
  seenIds.add(client.id)

  if (!/^\d{4}-\d{2}-\d{2}$/.test(client.lastVerified)) {
    errors.push(`${client.id}: invalid lastVerified "${client.lastVerified}"`)
  }
  if (!client.capabilities) {
    errors.push(`${client.id}: missing capabilities object`)
  } else {
    for (const key of CAPABILITY_KEYS) {
      const value = client.capabilities[key]
      if (!VALID_SUPPORT.has(value)) {
        errors.push(`${client.id}: invalid capabilities.${key} "${String(value)}"`)
      }
    }
  }
  if (client.steps.length === 0) errors.push(`${client.id}: must have at least one step`)

  const seenStepIds = new Set<string>()
  for (const step of client.steps) {
    if (seenStepIds.has(step.id)) errors.push(`${client.id}: duplicate step id "${step.id}"`)
    seenStepIds.add(step.id)

    if (step.media) {
      imageCount++
      checkAsset(`${client.id}.${step.id}.image`, step.media.image, MAX_WEBP_BYTES)
      if (step.media.video) {
        videoCount++
        checkAsset(`${client.id}.${step.id}.video`, step.media.video, MAX_VIDEO_BYTES)
      }
      for (const [i, overlay] of (step.media.overlays ?? []).entries()) {
        checkRect(`${client.id}.${step.id}.overlays[${i}]`, overlay)
      }
      for (const [i, hotspot] of (step.media.hotspots ?? []).entries()) {
        checkRect(`${client.id}.${step.id}.hotspots[${i}]`, hotspot)
      }
    }
  }

  if (client.walkthroughVideo) {
    videoCount++
    checkAsset(`${client.id}.walkthroughVideo.src`, client.walkthroughVideo.src, MAX_VIDEO_BYTES)
    checkAsset(`${client.id}.walkthroughVideo.poster`, client.walkthroughVideo.poster, MAX_WEBP_BYTES)
  }
}

if (errors.length > 0) {
  console.error('Registry validation failed:')
  for (const error of errors) console.error(`  - ${error}`)
  process.exit(1)
}

console.log(
  `✓ registry.json valid: ${registry.clients.length} clients, ${imageCount} screenshots, ${videoCount} video clips`,
)

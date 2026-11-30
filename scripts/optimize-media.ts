#!/usr/bin/env bun
/**
 * Optimize a raw screenshot (PNG/JPG -> WebP, max 1200px wide) or screen recording
 * (MOV/MP4 -> silent looping H.264 MP4 <= 1080px wide, yuv420p, faststart).
 *
 * Usage:
 *   bun run optimize image <input> <output.webp> [maxWidth=1200]
 *   bun run optimize video <input> <output.mp4>  [maxWidth=1080]
 */

const [mode, input, output, rawWidth] = Bun.argv.slice(2)
if (!mode || !input || !output || (mode !== 'image' && mode !== 'video')) {
  console.error('Usage: bun run optimize <image|video> <input> <output> [maxWidth]')
  process.exit(1)
}

const maxWidth = Number(rawWidth || (mode === 'image' ? 1200 : 1080))
if (!Number.isFinite(maxWidth) || maxWidth < 200) {
  console.error(`Invalid maxWidth: ${rawWidth}`)
  process.exit(1)
}

const args =
  mode === 'image'
    ? [
        'ffmpeg',
        '-y',
        '-i',
        input,
        '-vf',
        `scale='min(${maxWidth},iw)':-2`,
        '-c:v',
        'libwebp',
        '-quality',
        '86',
        '-compression_level',
        '6',
        output,
      ]
    : [
        'ffmpeg',
        '-y',
        '-i',
        input,
        '-an',
        '-vf',
        `scale='min(${maxWidth},iw)':-2,fps=24`,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '26',
        '-preset',
        'slow',
        '-movflags',
        '+faststart',
        output,
      ]

const proc = Bun.spawn(args, { stdout: 'inherit', stderr: 'inherit' })
const code = await proc.exited
if (code !== 0) process.exit(code)
console.log(`✓ wrote ${output}`)

export {}

#!/usr/bin/env python3
"""
Parameterized walkthrough video exporter for mcp-connect.

Takes the verified empty-modal screenshots + normalized overlay/hotspot coordinates
from registry.json and renders razor-sharp 30fps H.264 looping MP4 walkthroughs
customized for any remote HTTP MCP server's --name and --url.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

FPS = 30
CANVAS_W = 1200
CANVAS_H = 760
STAGE_PAD_X = 44
STAGE_PAD_TOP = 64
STAGE_PAD_BOTTOM = 32
ACCENT_RGB = (79, 134, 247)  # crisp studio blue matching Swarmm --primary
CANVAS_BG = (17, 18, 21)
CARD_BORDER = (52, 56, 66)

SANS_CANDIDATES = [
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/System/Library/Fonts/SFNS.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]
SANS_BOLD_CANDIDATES = [
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/System/Library/Fonts/SFNS.ttf",
]
MONO_CANDIDATES = [
    "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    "/System/Library/Fonts/SFNSMono.ttf",
    "/System/Library/Fonts/Menlo.ttc",
]


def load_font(candidates: list[str], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def ease_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 1.0 - (1.0 - t) ** 3


def ease_in_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 4 * t * t * t if t < 0.5 else 1 - ((-2 * t + 2) ** 3) / 2


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def interpolate(template: str, name: str, url: str) -> str:
    return template.replace("{{name}}", name).replace("{{url}}", url)


def fit_step_image(img: Image.Image) -> tuple[Image.Image, tuple[int, int, int, int]]:
    """Place a step screenshot centered inside the 1200x760 stage with clean rounded frame."""
    avail_w = CANVAS_W - STAGE_PAD_X * 2
    avail_h = CANVAS_H - STAGE_PAD_TOP - STAGE_PAD_BOTTOM
    scale = min(avail_w / img.width, avail_h / img.height, 1.0)
    tw = max(1, round(img.width * scale))
    th = max(1, round(img.height * scale))
    resized = img.resize((tw, th), Image.Resampling.LANCZOS)

    x0 = (CANVAS_W - tw) // 2
    y0 = STAGE_PAD_TOP + (avail_h - th) // 2

    canvas = Image.new("RGBA", (CANVAS_W, CANVAS_H), (*CANVAS_BG, 255))

    # Rounded mask for screenshot card
    radius = 14
    mask = Image.new("L", (tw, th), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, tw - 1, th - 1], radius=radius, fill=255)
    canvas.paste(resized.convert("RGBA"), (x0, y0), mask)

    # Crisp subtle frame outline
    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle([x0, y0, x0 + tw - 1, y0 + th - 1], radius=radius, outline=(*CARD_BORDER, 255), width=2)
    return canvas, (x0, y0, tw, th)


def draw_header(canvas: Image.Image, client_name: str, badge_text: str, progress: float) -> None:
    draw = ImageDraw.Draw(canvas)
    font_bold = load_font(SANS_BOLD_CANDIDATES, 18)
    font_sub = load_font(SANS_CANDIDATES, 15)

    draw.text((STAGE_PAD_X, 20), client_name, font=font_bold, fill=(242, 244, 248, 255))
    name_bbox = draw.textbbox((STAGE_PAD_X, 20), client_name, font=font_bold)
    pill_x = name_bbox[2] + 14
    tb = draw.textbbox((0, 0), badge_text, font=font_sub)
    pw = (tb[2] - tb[0]) + 22
    ph = 28
    draw.rounded_rectangle([pill_x, 16, pill_x + pw, 16 + ph], radius=14, fill=(32, 35, 43, 255), outline=(64, 70, 84, 255), width=1)
    draw.text((pill_x + 11, 21), badge_text, font=font_sub, fill=(196, 204, 218, 255))

    # Subtle bottom progress bar
    bar_h = 3
    draw.rectangle([0, CANVAS_H - bar_h, CANVAS_W, CANVAS_H], fill=(32, 35, 43, 255))
    draw.rectangle([0, CANVAS_H - bar_h, round(CANVAS_W * max(0.0, min(1.0, progress))), CANVAS_H], fill=(*ACCENT_RGB, 255))


def rect_to_px(rect: dict[str, Any], box: tuple[int, int, int, int]) -> tuple[int, int, int, int]:
    bx, by, bw, bh = box
    x0 = round(bx + rect["x"] * bw)
    y0 = round(by + rect["y"] * bh)
    x1 = round(bx + (rect["x"] + rect["w"]) * bw)
    y1 = round(by + (rect["y"] + rect["h"]) * bh)
    return (x0, y0, x1, y1)


def draw_hotspot(canvas: Image.Image, px_rect: tuple[int, int, int, int], alpha: float) -> None:
    if alpha <= 0.01:
        return
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    x0, y0, x1, y1 = px_rect
    pad = 3
    draw.rounded_rectangle(
        [x0 - pad - 3, y0 - pad - 3, x1 + pad + 3, y1 + pad + 3],
        radius=10,
        outline=(*ACCENT_RGB, round(85 * alpha)),
        width=5,
    )
    draw.rounded_rectangle(
        [x0 - pad, y0 - pad, x1 + pad, y1 + pad],
        radius=8,
        outline=(*ACCENT_RGB, round(240 * alpha)),
        width=2,
    )
    canvas.alpha_composite(overlay)


def draw_ripple(canvas: Image.Image, cx: float, cy: float, t_since_click: float) -> None:
    dur = 0.45
    if t_since_click < 0.0 or t_since_click > dur:
        return
    p = ease_out_cubic(t_since_click / dur)
    r = lerp(6, 36, p)
    alpha = round(210 * (1.0 - p))
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(*ACCENT_RGB, alpha), width=3)
    draw.ellipse([cx - r * 0.55, cy - r * 0.55, cx + r * 0.55, cy + r * 0.55], fill=(*ACCENT_RGB, round(alpha * 0.28)))
    canvas.alpha_composite(overlay)


def draw_cursor(canvas: Image.Image, x: float, y: float, pressed: bool = False) -> None:
    scale = 0.9 if pressed else 1.0
    pts = [
        (0, 0),
        (0, 22),
        (5.5, 17),
        (9.5, 25),
        (13, 23.2),
        (9, 15.2),
        (16, 15.2),
    ]
    shifted = [(x + px * scale, y + py * scale) for px, py in pts]
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    shadow = [(px + 1.5, py + 2.5) for px, py in shifted]
    draw.polygon(shadow, fill=(0, 0, 0, 120))
    draw.polygon(shifted, fill=(255, 255, 255, 255), outline=(15, 17, 22, 255))
    canvas.alpha_composite(overlay)


def sample_input_bg(base_canvas: Image.Image, px_rect: tuple[int, int, int, int]) -> tuple[int, int, int]:
    """Sample clean dark interior background from near the corners/edges, avoiding placeholder glyphs."""
    x0, y0, x1, y1 = px_rect
    w = max(8, x1 - x0)
    h = max(8, y1 - y0)
    pts = [
        (x0 + 4, y0 + 3),
        (x1 - 5, y0 + 3),
        (x1 - 5, y1 - 4),
        (x0 + w // 2, y0 + 3),
        (x1 - max(6, w // 10), y0 + h // 2),
    ]
    samples = [base_canvas.getpixel((px, py))[:3] for px, py in pts]
    # Pick the darkest sample so bright placeholder text never contaminates the fill
    return min(samples, key=lambda rgb: rgb[0] + rgb[1] + rgb[2])


def draw_typed_field(
    canvas: Image.Image,
    base_canvas: Image.Image,
    px_rect: tuple[int, int, int, int],
    text: str,
    mono: bool,
    focused: bool,
    show_caret: bool,
    full_text: str,
) -> None:
    x0, y0, x1, y1 = px_rect
    h = max(16, y1 - y0)
    w = max(40, x1 - x0)
    bg = sample_input_bg(base_canvas, px_rect)

    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.rounded_rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], radius=6, fill=(*bg, 255))
    border_col = (*ACCENT_RGB, 245) if focused else (92, 102, 120, 190)
    draw.rounded_rectangle([x0, y0, x1, y1], radius=7, outline=border_col, width=2 if focused else 1)

    pad_x = max(7, round(h * 0.30))
    max_text_w = w - pad_x * 2 - 4
    font_size = max(11, min(18, round(h * (0.48 if mono else 0.52))))
    candidates = MONO_CANDIDATES if mono else SANS_CANDIDATES
    font = load_font(candidates, font_size)
    while font_size > 10 and draw.textlength(full_text, font=font) > max_text_w:
        font_size -= 1
        font = load_font(candidates, font_size)

    display = text
    while len(display) > 1 and draw.textlength(display, font=font) > max_text_w:
        display = display[1:]

    tb = draw.textbbox((0, 0), display or "Ag", font=font)
    text_h = tb[3] - tb[1]
    ty = y0 + (h - text_h) / 2 - tb[1]
    tx = x0 + pad_x
    if display:
        draw.text((tx, ty), display, font=font, fill=(244, 246, 250, 255))

    if show_caret:
        cx = tx + (draw.textlength(display, font=font) if display else 0) + 1.5
        cy0 = y0 + round(h * 0.22)
        cy1 = y1 - round(h * 0.22)
        draw.line([(cx, cy0), (cx, cy1)], fill=(*ACCENT_RGB, 255), width=2)

    canvas.alpha_composite(overlay)


def render_client_video(
    root: Path,
    client: dict[str, Any],
    server_name: str,
    server_url: str,
    out_mp4: Path,
    out_poster: Path | None = None,
    out_gif: Path | None = None,
    gif_width: int = 840,
    gif_fps: int = 15,
) -> dict[str, Any]:
    steps = client.get("steps", [])
    if len(steps) < 2 or "media" not in steps[0] or "media" not in steps[1]:
        raise ValueError(f"Client {client['id']} does not have 2 visual steps")

    m1 = steps[0]["media"]
    m2 = steps[1]["media"]
    img1 = Image.open(root / m1["image"]).convert("RGB")
    img2 = Image.open(root / m2["image"]).convert("RGB")

    base1, box1 = fit_step_image(img1)
    base2, box2 = fit_step_image(img2)

    # Coordinates in canvas pixels
    hs1 = rect_to_px(m1["hotspots"][0], box1) if m1.get("hotspots") else (CANVAS_W // 2, CANVAS_H // 2, CANVAS_W // 2 + 120, CANVAS_H // 2 + 40)
    hs1_cx = (hs1[0] + hs1[2]) / 2
    hs1_cy = (hs1[1] + hs1[3]) / 2

    overlays_meta = m2.get("overlays", [])
    fields: list[tuple[tuple[int, int, int, int], str, bool]] = []
    for ov in overlays_meta:
        fields.append((rect_to_px(ov, box2), interpolate(ov["template"], server_name, server_url), bool(ov.get("mono"))))

    hs2 = rect_to_px(m2["hotspots"][0], box2) if m2.get("hotspots") else None
    hs2_cx = (hs2[0] + hs2[2]) / 2 if hs2 else CANVAS_W * 0.8
    hs2_cy = (hs2[1] + hs2[3]) / 2 if hs2 else CANVAS_H * 0.88

    # Timeline (seconds)
    t_s1_end = 1.9
    t_xfade = 0.28
    t_s2_start = t_s1_end
    t_cursor_to_click1_start = 0.25
    t_cursor_to_click1_end = 1.15
    t_click1 = 1.35

    # Typing windows for each overlay field in step 2
    typing_schedule: list[tuple[float, float]] = []
    cur = t_s2_start + t_xfade + 0.25
    for _, text, _ in fields:
        dur = max(0.55, min(1.35, len(text) * 0.055))
        typing_schedule.append((cur, cur + dur))
        cur += dur + 0.22

    t_move_to_submit_start = cur
    t_move_to_submit_end = cur + 0.65
    t_click2 = t_move_to_submit_end + 0.15
    total_dur = t_click2 + 1.55
    total_frames = round(total_dur * FPS)

    out_mp4.parent.mkdir(parents=True, exist_ok=True)

    ffmpeg_cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        f"{CANVAS_W}x{CANVAS_H}",
        "-r",
        str(FPS),
        "-i",
        "-",
        "-an",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "23",
        "-preset",
        "medium",
        "-movflags",
        "+faststart",
        str(out_mp4),
    ]
    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None

    cursor_start_x = hs1_cx - 210
    cursor_start_y = min(CANVAS_H - 90, hs1_cy + 140)
    last_field_cx = (fields[-1][0][0] + fields[-1][0][2]) / 2 if fields else CANVAS_W / 2
    last_field_cy = (fields[-1][0][1] + fields[-1][0][3]) / 2 if fields else CANVAS_H / 2

    poster_frame: Image.Image | None = None
    step1_label = f"1 / 2  ·  {m1['hotspots'][0].get('label', 'Open menu')}" if m1.get("hotspots") else "1 / 2"
    step2_label = f"2 / 2  ·  Enter {server_name} & MCP URL"

    for i in range(total_frames):
        t = i / FPS
        progress = t / total_dur

        if t < t_s1_end:
            frame = base1.copy()
            draw_header(frame, client["name"], step1_label, progress)
            hl_alpha = ease_out_cubic((t - 0.6) / 0.45)
            draw_hotspot(frame, hs1, hl_alpha)
            mp = ease_in_out_cubic((t - t_cursor_to_click1_start) / (t_cursor_to_click1_end - t_cursor_to_click1_start))
            cx = lerp(cursor_start_x, hs1_cx, mp)
            cy = lerp(cursor_start_y, hs1_cy, mp)
            pressed = t_click1 <= t <= t_click1 + 0.12
            draw_ripple(frame, hs1_cx, hs1_cy, t - t_click1)
            draw_cursor(frame, cx, cy, pressed=pressed)
        elif t < t_s2_start + t_xfade:
            p = ease_in_out_cubic((t - t_s2_start) / t_xfade)
            f1 = base1.copy()
            draw_header(f1, client["name"], step1_label, progress)
            draw_hotspot(f1, hs1, 1.0 - p)
            f2 = base2.copy()
            draw_header(f2, client["name"], step2_label, progress)
            frame = Image.blend(f1, f2, p)
        else:
            frame = base2.copy()
            draw_header(frame, client["name"], step2_label, progress)

            # Render each typed field
            for idx, ((f_rect, full_text, is_mono), (ts, te)) in enumerate(zip(fields, typing_schedule)):
                if t < ts:
                    continue
                if t < te:
                    frac = (t - ts) / max(0.01, te - ts)
                    chars = max(1, min(len(full_text), math.ceil(frac * len(full_text))))
                    blink = (int((t - ts) * 3.5) % 2) == 0
                    draw_typed_field(frame, base2, f_rect, full_text[:chars], is_mono, focused=True, show_caret=blink, full_text=full_text)
                else:
                    is_still_focused = (idx == len(fields) - 1) and (t < t_move_to_submit_start)
                    draw_typed_field(frame, base2, f_rect, full_text, is_mono, focused=is_still_focused, show_caret=False, full_text=full_text)

            # Highlight + click submit hotspot
            if hs2 is not None and t >= t_move_to_submit_start:
                hl = ease_out_cubic((t - t_move_to_submit_start) / 0.35)
                draw_hotspot(frame, hs2, hl)
                mp = ease_in_out_cubic((t - t_move_to_submit_start) / (t_move_to_submit_end - t_move_to_submit_start))
                cx = lerp(last_field_cx, hs2_cx, mp)
                cy = lerp(last_field_cy, hs2_cy, mp)
                pressed = t_click2 <= t <= t_click2 + 0.12
                draw_ripple(frame, hs2_cx, hs2_cy, t - t_click2)
                draw_cursor(frame, cx, cy, pressed=pressed)

            if i == total_frames - 1:
                poster_frame = frame.copy()

        proc.stdin.write(frame.convert("RGB").tobytes())

    proc.stdin.close()
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg failed for {client['id']} (exit {rc})")

    if out_poster is not None and poster_frame is not None:
        poster_frame.convert("RGB").save(out_poster, "WEBP", quality=86, method=6)

    gif_bytes = None
    if out_gif is not None:
        vf = (
            f"fps={gif_fps},scale={gif_width}:-1:flags=lanczos,"
            "split[s0][s1];[s0]palettegen=max_colors=128:stats_mode=diff[p];"
            "[s1][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle"
        )
        gif_cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(out_mp4),
            "-vf",
            vf,
            "-loop",
            "0",
            str(out_gif),
        ]
        gif_rc = subprocess.run(gif_cmd).returncode
        if gif_rc != 0:
            raise RuntimeError(f"ffmpeg GIF export failed for {client['id']} (exit {gif_rc})")
        gif_bytes = out_gif.stat().st_size

    return {
        "client": client["id"],
        "file": str(out_mp4),
        "bytes": out_mp4.stat().st_size,
        "gifFile": str(out_gif) if out_gif is not None else None,
        "gifBytes": gif_bytes,
        "width": CANVAS_W,
        "height": CANVAS_H,
        "durationSeconds": round(total_dur, 2),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Export parameterized MCP walkthrough MP4 videos from registry.json")
    parser.add_argument("--name", required=True, help="App display name, e.g. Swarmm")
    parser.add_argument("--url", required=True, help="Remote MCP URL, e.g. https://swarmm.app/mcp")
    parser.add_argument("--out", required=True, help="Output directory")
    parser.add_argument("--clients", default="", help="Comma-separated client ids (default: all visual clients)")
    parser.add_argument("--posters", action="store_true", help="Also write completed-state WebP posters")
    parser.add_argument("--gif", action="store_true", help="Also export palette-optimized looping GIFs")
    parser.add_argument("--gif-width", type=int, default=840, help="Width in pixels for --gif exports (default: 840)")
    parser.add_argument("--gif-fps", type=int, default=15, help="Frame rate for --gif exports (default: 15)")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    registry = json.loads((root / "registry.json").read_text())
    wanted = {c.strip() for c in args.clients.split(",") if c.strip()} if args.clients else None

    out_dir = Path(args.out)
    results = []
    for client in registry["clients"]:
        if wanted is not None and client["id"] not in wanted:
            continue
        steps = client.get("steps", [])
        if len(steps) < 2 or "media" not in steps[0] or "media" not in steps[1]:
            continue
        mp4_path = out_dir / f"{client['id']}.mp4"
        poster_path = (out_dir / f"{client['id']}.poster.webp") if args.posters else None
        gif_path = (out_dir / f"{client['id']}.gif") if args.gif else None
        info = render_client_video(
            root,
            client,
            args.name,
            args.url,
            mp4_path,
            poster_path,
            out_gif=gif_path,
            gif_width=args.gif_width,
            gif_fps=args.gif_fps,
        )
        results.append(info)
        gif_note = f", GIF {info['gifBytes'] // 1024} KB" if info["gifBytes"] is not None else ""
        print(f"✓ {info['client']}: {info['file']} ({info['bytes'] // 1024} KB, {info['durationSeconds']}s{gif_note})")

    if not results:
        print("No matching visual clients found.", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()

"""Process 4x4 generated runner sprite sheet(s) into public/sprites/iso_runner.png + .json."""
import argparse
import json
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

FRAME_W = 32
FRAME_H = 38
INNER_W = 30
INNER_H = 36
TARGET_H = 27
FOOT_ROW = 35
INK = (0x2B, 0x1A, 0x14, 255)


def is_magenta(r, g, b):
    return (r > 120) & (b > 120) & (g < 120) & ((np.minimum(r, b).astype(np.int16) - g.astype(np.int16)) > 35)


def key_and_despill(cell_rgb: np.ndarray) -> np.ndarray:
    """Return RGBA uint8 array with magenta background removed and border despilled."""
    h, w, _ = cell_rgb.shape
    r = cell_rgb[:, :, 0].astype(np.int16)
    g = cell_rgb[:, :, 1].astype(np.int16)
    b = cell_rgb[:, :, 2].astype(np.int16)

    mag = is_magenta(r, g, b)
    border = np.zeros((h, w), dtype=bool)
    border[:3, :] = True
    border[-3:, :] = True
    border[:, :3] = True
    border[:, -3:] = True
    mag = mag | (border & (r > 90) & (b > 90) & (g < 100))

    bg = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if mag[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if mag[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and mag[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    bg = bg | mag

    adj = np.zeros((h, w), dtype=bool)
    adj[1:, :] |= bg[:-1, :]
    adj[:-1, :] |= bg[1:, :]
    adj[:, 1:] |= bg[:, :-1]
    adj[:, :-1] |= bg[:, 1:]
    fringe = adj & (~bg)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, :3] = cell_rgb
    out[:, :, 3] = np.where(bg, 0, 255).astype(np.uint8)

    if np.any(fringe):
        fr_r = r[fringe]
        fr_g = g[fringe]
        fr_b = b[fringe]
        purplish = (np.minimum(fr_r, fr_b) - fr_g) > 15
        if np.any(purplish):
            fy, fx = np.where(fringe)
            py, px = fy[purplish], fx[purplish]
            lum = 0.299 * r[py, px] + 0.587 * g[py, px] + 0.114 * b[py, px]
            dark = lum < 110
            out[py[dark], px[dark], 0] = INK[0]
            out[py[dark], px[dark], 1] = INK[1]
            out[py[dark], px[dark], 2] = INK[2]
            bright = ~dark
            if np.any(bright):
                cap = np.minimum(255, g[py[bright], px[bright]] + 15)
                out[py[bright], px[bright], 0] = np.minimum(out[py[bright], px[bright], 0], cap)
                out[py[bright], px[bright], 2] = np.minimum(out[py[bright], px[bright], 2], cap)

    return out


def remove_small_specks(rgba: np.ndarray, min_pixels: int = 12) -> np.ndarray:
    """Remove disconnected opaque components smaller than min_pixels."""
    alpha = rgba[:, :, 3] > 0
    h, w = alpha.shape
    visited = np.zeros((h, w), dtype=bool)
    out = rgba.copy()
    for y in range(h):
        for x in range(w):
            if alpha[y, x] and not visited[y, x]:
                comp = []
                q = deque([(y, x)])
                visited[y, x] = True
                while q:
                    cy, cx = q.popleft()
                    comp.append((cy, cx))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and alpha[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                if len(comp) < min_pixels:
                    for cy, cx in comp:
                        out[cy, cx, 3] = 0
    return out


def add_outline(rgba: np.ndarray) -> np.ndarray:
    """Draw a 1px 4-neighbour #2b1a14 outline around opaque pixels."""
    h, w, _ = rgba.shape
    opaque = rgba[:, :, 3] > 0
    adj = np.zeros((h, w), dtype=bool)
    adj[1:, :] |= opaque[:-1, :]
    adj[:-1, :] |= opaque[1:, :]
    adj[:, 1:] |= opaque[:, :-1]
    adj[:, :-1] |= opaque[:, 1:]
    ring = adj & (~opaque)
    out = rgba.copy()
    out[ring] = INK
    return out


def extract_4x4_crops(path: Path) -> list[np.ndarray]:
    img = Image.open(path).convert("RGB")
    arr = np.array(img)
    H, W, _ = arr.shape
    cw, ch = W // 4, H // 4
    crops = []
    for row in range(4):
        for col in range(4):
            y0, y1 = row * ch, (row + 1) * ch
            x0, x1 = col * cw, (col + 1) * cw
            rgba = key_and_despill(arr[y0:y1, x0:x1])
            rgba = remove_small_specks(rgba, min_pixels=12)
            ys, xs = np.where(rgba[:, :, 3] > 0)
            if len(ys) == 0:
                raise RuntimeError(f"{path.name} cell ({row}, {col}) is empty after chroma-keying!")
            crops.append(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    return crops


def render_frame(crop: np.ndarray, base_scale: float) -> Image.Image:
    ch_i, cw_i, _ = crop.shape
    scale = min(base_scale, INNER_W / cw_i, INNER_H / ch_i)
    nw = max(1, int(round(cw_i * scale)))
    nh = max(1, int(round(ch_i * scale)))

    resized = Image.fromarray(crop, mode="RGBA").resize((nw, nh), Image.Resampling.BOX)
    r_arr = np.array(resized)
    opaque = r_arr[:, :, 3] >= 128
    r_arr[:, :, 3] = np.where(opaque, 255, 0).astype(np.uint8)
    r_arr[~opaque, :3] = 0

    frame = np.zeros((FRAME_H, FRAME_W, 4), dtype=np.uint8)
    ox = (FRAME_W - nw) // 2
    oy = max(1, FOOT_ROW - nh + 1)
    frame[oy:oy + nh, ox:ox + nw] = r_arr
    frame = add_outline(frame)
    return Image.fromarray(frame, mode="RGBA")


def build_sequence(s1: list[np.ndarray], s2: list[np.ndarray] | None):
    if s2 is None:
        seq = [(c, 95 if i < 4 else 70 if i < 8 else 100) for i, c in enumerate(s1)]
        tags = [
            {"name": "run", "from": 0, "to": 3, "direction": "forward"},
            {"name": "sprint", "from": 4, "to": 7, "direction": "forward"},
            {"name": "lane_l", "from": 0, "to": 3, "direction": "forward"},
            {"name": "lane_r", "from": 0, "to": 3, "direction": "forward"},
            {"name": "idle", "from": 8, "to": 8, "direction": "forward"},
            {"name": "jump_up", "from": 9, "to": 9, "direction": "forward"},
            {"name": "jump_air", "from": 10, "to": 10, "direction": "forward"},
            {"name": "fall", "from": 11, "to": 11, "direction": "forward"},
            {"name": "land", "from": 12, "to": 12, "direction": "forward"},
            {"name": "exhausted", "from": 12, "to": 12, "direction": "forward"},
            {"name": "slide", "from": 13, "to": 13, "direction": "forward"},
            {"name": "stumble", "from": 14, "to": 14, "direction": "forward"},
            {"name": "finish", "from": 15, "to": 15, "direction": "forward"},
        ]
        return seq, tags

    groups = [
        ("run", [s1[0], s1[1], s1[2], s1[3]], 95, "forward"),
        ("sprint", [s1[4], s1[5], s1[6], s1[7]], 70, "forward"),
        ("idle", [s1[8], s2[12], s2[13]], 200, "pingpong"),
        ("lane_l", [s2[3], s1[1]], 90, "forward"),
        ("lane_r", [s2[6], s1[3]], 90, "forward"),
        ("jump_up", [s1[9]], 100, "forward"),
        ("jump_air", [s1[10], s2[11]], 110, "forward"),
        ("fall", [s1[11], s2[15]], 110, "forward"),
        ("land", [s1[12], s2[7]], 50, "forward"),
        ("slide", [s2[4], s1[13], s2[5]], 120, "forward"),
        ("stumble", [s1[14], s2[0], s2[1], s2[2]], 120, "forward"),
        ("exhausted", [s2[8], s2[9], s2[10]], 150, "pingpong"),
        ("finish", [s1[15], s2[14]], 180, "pingpong"),
    ]
    seq = []
    tags = []
    idx = 0
    for name, frames, dur, direction in groups:
        start = idx
        for f in frames:
            seq.append((f, dur))
            idx += 1
        tags.append({"name": name, "from": start, "to": idx - 1, "direction": direction})
    return seq, tags


def process(raw_path: Path, extra_path: Path | None, out_dir: Path, preview_path: Path | None = None):
    s1 = extract_4x4_crops(raw_path)
    s2 = extract_4x4_crops(extra_path) if extra_path else None

    median_h = float(np.median([c.shape[0] for c in s1[:9]]))
    base_scale = TARGET_H / median_h

    seq, tags = build_sequence(s1, s2)
    n_frames = len(seq)
    sheet = Image.new("RGBA", (FRAME_W * n_frames, FRAME_H), (0, 0, 0, 0))
    frames_meta = {}

    for i, (crop, dur) in enumerate(seq):
        frame_img = render_frame(crop, base_scale)
        sheet.paste(frame_img, (i * FRAME_W, 0))
        frames_meta[f"iso_runner {i}"] = {
            "frame": {"x": i * FRAME_W, "y": 0, "w": FRAME_W, "h": FRAME_H},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": FRAME_W, "h": FRAME_H},
            "sourceSize": {"w": FRAME_W, "h": FRAME_H},
            "duration": dur,
        }

    out_dir.mkdir(parents=True, exist_ok=True)
    png_out = out_dir / "iso_runner.png"
    json_out = out_dir / "iso_runner.json"
    sheet.save(png_out, "PNG")

    meta_json = {
        "frames": frames_meta,
        "meta": {
            "app": "process_runner.py",
            "version": "1.1",
            "image": "iso_runner.png",
            "format": "RGBA8888",
            "size": {"w": FRAME_W * n_frames, "h": FRAME_H},
            "scale": "1",
            "frameTags": tags,
        },
    }
    json_out.write_text(json.dumps(meta_json, indent=2), encoding="utf-8")

    if preview_path is not None:
        preview_path.parent.mkdir(parents=True, exist_ok=True)
        cols = 6 if n_frames > 16 else 4
        rows = (n_frames + cols - 1) // cols
        scale_up = 4
        pw, ph = FRAME_W * cols * scale_up, FRAME_H * rows * scale_up
        bg = Image.new("RGBA", (pw, ph), (42, 46, 56, 255))
        bg_arr = np.array(bg)
        yy, xx = np.mgrid[0:ph, 0:pw]
        chk = ((xx // 16) + (yy // 16)) % 2 == 0
        bg_arr[chk] = [52, 56, 68, 255]
        bg = Image.fromarray(bg_arr, mode="RGBA")
        for i in range(n_frames):
            r, c = divmod(i, cols)
            cell_img = sheet.crop((i * FRAME_W, 0, (i + 1) * FRAME_W, FRAME_H))
            cell_big = cell_img.resize((FRAME_W * scale_up, FRAME_H * scale_up), Image.Resampling.NEAREST)
            bg.alpha_composite(cell_big, (c * FRAME_W * scale_up, r * FRAME_H * scale_up))
        bg.save(preview_path, "PNG")

    print(f"Wrote {png_out} ({sheet.size[0]}x{sheet.size[1]}, {n_frames} frames) and {json_out}")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("raw", type=Path)
    p.add_argument("--extra", type=Path, default=None)
    p.add_argument("--out", type=Path, default=Path("public/sprites"))
    p.add_argument("--preview", type=Path, default=None)
    args = p.parse_args()
    process(args.raw, args.extra, args.out, args.preview)

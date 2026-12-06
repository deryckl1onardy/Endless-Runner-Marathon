"""Process 4x4 generated NPC / racer sprite sheets into public/sprites/iso_npc.* and iso_racers.*."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

from process_runner import add_outline, extract_4x4_crops

NPC_NAMES = [
    "walk_b_0", "walk_b_1", "walk_b_2", "walk_b_3",
    "walk_f_0", "walk_f_1", "walk_f_2", "walk_f_3",
    "cheer_0", "cheer_1", "fan_0", "fan_1",
    "porter_0", "porter_1", "cyclist_b", "cyclist_f",
]
NPC_FLIP = {4, 5, 6, 7, 15}

RACER_NAMES = [
    "run_0", "run_1", "run_2", "run_3",
    "weave_l", "weave_r", "elbow_0", "elbow_1",
    "selfie_0", "selfie_1", "limp_0", "limp_1",
    "sit", "hijab_0", "hijab_1", "cap_0",
]

CAST_NAMES = [
    "c0_idle_0", "c0_idle_1", "c0_run_0", "c0_run_1",
    "c1_idle_0", "c1_idle_1", "c1_run_0", "c1_run_1",
    "c2_idle_0", "c2_idle_1", "c2_run_0", "c2_run_1",
    "c3_idle_0", "c3_idle_1", "c3_run_0", "c3_run_1",
]


def render_cell(crop: np.ndarray, base_scale: float, fw: int, fh: int, iw: int, ih: int, foot_row: int) -> Image.Image:
    ch_i, cw_i, _ = crop.shape
    scale = min(base_scale, iw / cw_i, ih / ch_i)
    nw = max(1, int(round(cw_i * scale)))
    nh = max(1, int(round(ch_i * scale)))

    resized = Image.fromarray(crop, mode="RGBA").resize((nw, nh), Image.Resampling.BOX)
    r_arr = np.array(resized)
    opaque = r_arr[:, :, 3] >= 128
    r_arr[:, :, 3] = np.where(opaque, 255, 0).astype(np.uint8)
    r_arr[~opaque, :3] = 0

    frame = np.zeros((fh, fw, 4), dtype=np.uint8)
    ox = (fw - nw) // 2
    oy = max(1, foot_row - nh + 1)
    frame[oy:oy + nh, ox:ox + nw] = r_arr
    frame = add_outline(frame)
    return Image.fromarray(frame, mode="RGBA")


def extract_runner_idle_frames(runner_atlas: Path, fw: int = 32, fh: int = 38) -> list[tuple[str, Image.Image]]:
    """Extract idle frames 8, 9, 10 from iso_runner.png, remove red headband, and stamp a 4x4 white bib."""
    atlas = Image.open(runner_atlas).convert("RGBA")
    out = []
    for j, idx in enumerate((8, 9, 10)):
        cell = atlas.crop((idx * fw, 0, (idx + 1) * fw, fh))
        arr = np.array(cell)
        r = arr[:, :, 0].astype(np.int16)
        g = arr[:, :, 1].astype(np.int16)
        b = arr[:, :, 2].astype(np.int16)
        a = arr[:, :, 3] > 0

        # Replace red headband pixels in head region (y < 16) with dark brown-black hair
        yy, _ = np.mgrid[0:fh, 0:fw]
        headband = (yy < 16) & a & (r > g + 30) & (r > b + 30)
        arr[headband] = [0x3A, 0x24, 0x1B, 255]

        # Find teal torso centroid in y in [13..24] and stamp a 4x4 white race bib
        torso_mask = (yy >= 13) & (yy <= 24) & a & (g > r + 18) & (b > r + 10)
        ys, xs = np.where(torso_mask)
        if len(xs) > 0:
            cx = int(round(float(np.mean(xs))))
            cy = int(round(float(np.mean(ys))))
            bx0 = max(0, min(fw - 4, cx - 2))
            by0 = max(0, min(fh - 4, cy - 2))
            arr[by0:by0 + 3, bx0:bx0 + 4] = [0xFF, 0xF8, 0xEA, 255]
            arr[by0 + 3, bx0:bx0 + 4] = [0xD4, 0xBF, 0x9D, 255]

        out.append((f"idle_{j}", Image.fromarray(arr, mode="RGBA")))
    return out


def pack_sheet(
    raw_path: Path,
    names: list[str],
    out_name: str,
    out_dir: Path,
    fw: int,
    fh: int,
    iw: int,
    ih: int,
    foot_row: int,
    target_h: int,
    stand_slice: slice,
    flip_indices: set[int] | None = None,
    extra_frames: list[tuple[str, Image.Image]] | None = None,
    preview_path: Path | None = None,
):
    crops = extract_4x4_crops(raw_path)
    if flip_indices:
        for idx in flip_indices:
            crops[idx] = crops[idx][:, ::-1, :]

    median_h = float(np.median([c.shape[0] for c in crops[stand_slice]]))
    base_scale = target_h / median_h

    rendered: list[tuple[str, Image.Image]] = [
        (key, render_cell(crop, base_scale, fw, fh, iw, ih, foot_row))
        for crop, key in zip(crops, names)
    ]
    if extra_frames:
        rendered.extend(extra_frames)

    n = len(rendered)
    sheet = Image.new("RGBA", (fw * n, fh), (0, 0, 0, 0))
    frames_meta = {}

    for i, (key, frame_img) in enumerate(rendered):
        sheet.paste(frame_img, (i * fw, 0))
        frames_meta[key] = {
            "frame": {"x": i * fw, "y": 0, "w": fw, "h": fh},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": fw, "h": fh},
            "sourceSize": {"w": fw, "h": fh},
            "duration": 100,
        }

    out_dir.mkdir(parents=True, exist_ok=True)
    png_out = out_dir / f"{out_name}.png"
    json_out = out_dir / f"{out_name}.json"
    sheet.save(png_out, "PNG")
    json_out.write_text(
        json.dumps(
            {
                "frames": frames_meta,
                "meta": {
                    "app": "process_npcs.py",
                    "version": "1.1",
                    "image": f"{out_name}.png",
                    "format": "RGBA8888",
                    "size": {"w": fw * n, "h": fh},
                    "scale": "1",
                    "frameTags": [],
                },
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    if preview_path is not None:
        preview_path.parent.mkdir(parents=True, exist_ok=True)
        cols = 5 if n > 16 else 4
        rows = (n + cols - 1) // cols
        scale_up = 4
        pw, ph = fw * cols * scale_up, fh * rows * scale_up
        bg = Image.new("RGBA", (pw, ph), (42, 46, 56, 255))
        bg_arr = np.array(bg)
        yy, xx = np.mgrid[0:ph, 0:pw]
        chk = ((xx // 16) + (yy // 16)) % 2 == 0
        bg_arr[chk] = [52, 56, 68, 255]
        bg = Image.fromarray(bg_arr, mode="RGBA")
        for i in range(n):
            r, c = divmod(i, cols)
            cell_img = sheet.crop((i * fw, 0, (i + 1) * fw, fh))
            cell_big = cell_img.resize((fw * scale_up, fh * scale_up), Image.Resampling.NEAREST)
            bg.alpha_composite(cell_big, (c * fw * scale_up, r * fh * scale_up))
        bg.save(preview_path, "PNG")

    print(f"Wrote {png_out} ({sheet.size[0]}x{sheet.size[1]}, {n} frames) and {json_out}")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--npc", type=Path, default=None)
    p.add_argument("--racers", type=Path, default=None)
    p.add_argument("--cast", type=Path, default=None)
    p.add_argument("--runner-atlas", type=Path, default=Path("public/sprites/iso_runner.png"))
    p.add_argument("--out", type=Path, default=Path("public/sprites"))
    p.add_argument("--preview-dir", type=Path, default=None)
    args = p.parse_args()

    if args.npc:
        pack_sheet(
            args.npc,
            NPC_NAMES,
            "iso_npc",
            args.out,
            fw=32,
            fh=40,
            iw=30,
            ih=38,
            foot_row=37,
            target_h=26,
            stand_slice=slice(0, 8),
            flip_indices=NPC_FLIP,
            preview_path=(args.preview_dir / "iso_npc_preview.png") if args.preview_dir else None,
        )
    if args.racers:
        idle_extras = extract_runner_idle_frames(args.runner_atlas) if args.runner_atlas.exists() else None
        pack_sheet(
            args.racers,
            RACER_NAMES,
            "iso_racers",
            args.out,
            fw=32,
            fh=38,
            iw=30,
            ih=36,
            foot_row=35,
            target_h=27,
            stand_slice=slice(0, 4),
            extra_frames=idle_extras,
            preview_path=(args.preview_dir / "iso_racers_preview.png") if args.preview_dir else None,
        )
    if args.cast:
        pack_sheet(
            args.cast,
            CAST_NAMES,
            "iso_racers_cast",
            args.out,
            fw=32,
            fh=38,
            iw=30,
            ih=36,
            foot_row=35,
            target_h=27,
            stand_slice=slice(1, 16),
            preview_path=(args.preview_dir / "iso_racers_cast_preview.png") if args.preview_dir else None,
        )

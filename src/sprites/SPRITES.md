# Replacing the placeholder art

Every sheet is drawn in code until you put a real export in `public/sprites/`. The game loads
`public/sprites/<sheet>.png` + `<sheet>.json`; if either is missing it falls back to the code-drawn
placeholder in `src/sprites/placeholder/<sheet>.js`. No code changes are needed to swap a sheet.

## Aseprite export settings

File > Export Sprite Sheet (or CLI `--sheet X.png --data X.json --format json-hash --list-tags`):

- Output: sheet PNG and JSON data, file names exactly `<sheet>.png` and `<sheet>.json` into `public/sprites/`
- JSON Data format: **Hash** (not Array). Meta: tick **Tags** (Frame Tags). Slices optional.
- Layout: any packing; **Trim Sprite / Trim Cells off** (frames must keep their full canvas, the
  anchor depends on it); Padding: Border 0, Spacing 1, Inner 0 is fine (Extrude optional).
- Frame durations are read from the JSON (ms). Tag directions forward / reverse / pingpong are honoured.
- Sheets can contain several tags; each frame sits in the tag named below. Frames without tags are
  addressed by their Hash key (see `ui` and `font`: the key is the frame name, e.g. `heart_full`, `A`).
  Name those frames in Aseprite with a layer/slice-less file per frame, or use "{title}" templates so that
  the hash key equals the name (`--filename-format '{tag}'` or `{layer}`).

## Anchors, size, scale

- World sprites (everything except `ui`, `font`, screen-space backdrop/near pieces) are billboards: the
  bottom-centre of the frame sits on the world point (pickups: the centre). Keep the feet / base on
  the last pixel row, the object centred horizontally.
- On-screen size comes from `worldHeight` (metres of full frame height) in `src/sprites/manifest.js`,
  not from the PNG size, so higher or lower resolution art keeps its scale. The runner is the exception:
  `snap: true`, drawn at an integer multiple of the frame so it stays crisp (68 px high frame = 1x).
- Internal canvas is 270 px wide (height 480 to 640), scaled up with nearest-neighbour. Draw for that
  grid: 1 art pixel = 1 internal pixel. Recommended frame sizes are in the tables (the sizes of the placeholders).

## Sheets and required names

Tags (animated, one tag = one animation) unless stated otherwise.

| Sheet | Names (frames per tag, placeholder size) |
|---|---|
| `runner` | run (6) sprint (6) idle (4) lane_l (2) lane_r (2) jump_up (1) jump_air (2) fall (2) land (2) slide (3) stumble (3) exhausted (4) finish (4); all 48x68, three-quarter rear view, bib 087 |
| `kotatua` | museum 112x84, colonial_wall 96x60, warung 60x52, lamp 16x72, lamp_flicker (2) 16x72, bollard 10x16, tree 72x96, bougainvillea 52x38, bench 30x20, museum_landmark 152x168, colonial3 / colonial3b 92x120, colonial2 / colonial2b 92x90, tree_big 128x150, far_block_a 56x150, far_block_b 72x120, finish_arch 160x120; screen-space foreground: canopy_near 168x118 (top-left), lamp_near 30x220 and bougain_near 84x92 (bottom-right) |
| `backdrop` | monas 44x84 (bottom-centre on the horizon), towers 270x104 (tiles horizontally, so keep the left and right edges seamless) |
| `obstacles` | cone 22x26, crate 28x28, barrier 68x48, sign_low 192x72, puddle 60x20 (anchor = centre), sign_shortcut 60x72, sign_turun 60x72 |
| `vehicles` | bajaj_run (2) 60x60, bajaj_blink_l 60x60, bajaj_blink_r 60x60, moto_run (2) 64x50, cart (2) 64x58 |
| `pickups` | coin (6, spin) 16x16, esteh (4, bob) 18x28, gorengan (4, sparkle) 28x22; anchor = centre |
| `crowd` | cheer / cheer2 / cheer3 (4) 26x42, vendor (2) 30x46, walk / walk2 (4) 22x44, pigeon_peck (2) 16x14, pigeon_fly (4, centre anchor) 34x26 |
| `font` | one **frame per glyph**, key = the character: `0-9 A-Z ! . , : - / x % ' ?` and ` ` (space). Each glyph has a second frame `<char>_o` = the 1px outline ring only. See below |
| `ui` | named frames (no tags), see below |

### `font`
- Glyph `A` = white (#ffffff) fill, 7 px tall, **trimmed to the ink width** (advance = width + 1 px). The
  game tints the white to any colour at runtime, so draw the fill pure white with no shading.
- `A_o` = the dark outline ring around the glyph (2 px wider and taller than the fill; the fill sits at offset 1,1)
  in the ink colour (`#2b1a14`). It is drawn under the fill when a label needs to be readable over the scene.
- `x` is the small multiplication sign used in "x2". The space frame is 3 px wide, empty.

### `ui` frames
- On-screen controls 48x48 (up and `_down` states): `btn_left btn_right btn_jump btn_slide btn_sprint` (+ `_down`)
- Wordmark: `logo` (218x27, menu) and `logo_small` (74x10, HUD): "LARI TERUS!", marigold with dark outline
- 9-slice sources (the game stretches the middle, corners stay): `panel` 12x12 (corner/slice 4, translucent
  dark panel for the HUD), `plate` 14x14 (slice 5, pause plate), `sign` 24x16 (slice 4, painted street sign banner),
  `menu_btn_up/_down` and `menu_btn2_up/_down` 16x16 (slice 6, primary and secondary buttons)
- Hearts: `heart_full`, `heart_empty` 11x10, `heart_break_0..2` 13x14 (crack, split, falling halves)
- Icons: `coin_icon` 9x9, `pin_icon` 7x8, `icon_pause` 6x8, `icon_sound_on/off` 11x9, `icon_haptic_on/off` 9x7, `cursor` 5x7 (keyboard focus arrow)
- Stamina segments 5x7: `seg_on seg_amber seg_red seg_off`
- Toggles: `toggle_on`, `toggle_off` 36x13 (knob right when on, left when off; the ON/OFF word is drawn by the game)

The results bib card, the REKOR BARU stamp and the menu start banner's poles and ropes are drawn in code
(`src/ui/results.js`, `src/ui/menu.js`).

## Palette

Warm golden-hour Jakarta, darks are warm brown-black. Source of truth: `src/sprites/palette.js`.

sky `#d9894f #e59857 #eeaa63 #f4bd77 #f8cf92 #fbdfb0` - clouds `#fde8cc #f8c39a #ec9d74`
roofs `#d9784a #b95a33 #8d3f25` - walls `#fbf3e2 #efe2c8 #d4bf9d #ad9573` - ochre `#e4c58e #c9a56d`
shutters `#4f7d4b #335a37 #6c9a5c` - cobbles `#9a8f9c #82778a #6a5f70` mortar `#4e4249`
paving `#e0c294 #cfa977 #b98f60` - kerb `#f3e8d2 #8c5a3c` - grass `#6f8f3c #58792f`
leaves `#86a843 #548530 #34602c #20402a` - bougainvillea `#f58db4 #dc4f8a #a82f64`
accents orange `#ea8420` dark orange `#b45a16` red `#d63a2f` yellow `#f2c52f` teal `#2fa896` gold `#ffe2a0`
darks ink `#2b1a14` brown `#4d3023` trunk `#6b4630` `#8a5e3f` maroon `#5b2a2a` `#7a3c36` iron `#43352d` `#6a5648`
skin `#d49462 #b97848 #8f5733` - white `#fff8ea` - far silhouettes `#e6bd92 #d3a07b #c08a69`

## Verifying an override

1. Export a sheet (for example `pickups.png` + `pickups.json`) to `public/sprites/`.
2. Reload the page and open the console. Each sheet logs one line:
   `[atlas] pickups: file (14 frames, 3 tags)` when your export is used, `placeholder` when the fallback ran.
3. If it says `placeholder` for a sheet you exported, the JSON or PNG was not found (check names and that the
   dev server serves `/sprites/<sheet>.json` as JSON), and an unknown tag name throws `frame/tag "x" not in sheet y`.

## Isometric stacks

The `/iso.html` prototype draws vehicles, props and trees as sprite stacks, not hand-drawn frames. Each stack is two files in `public/iso/stacks/`: `<name>.png`, a single horizontal strip of `count` equal slices, and `<name>.json` with `{count, w, h, nose}` where `w x h` is one slice in pixels and `nose` is `"+y"`.

- Nose-down convention: inside every slice the front of the object points DOWN the image (+y). The runtime rotates each slice about its centre and squashes it by 0.5 for the 2:1 camera.
- Slice order: bottom to top, so the ground slice is the leftmost cell and the highest slice is the rightmost. The image width must be a multiple of `count` (checked at load).
- Regenerate the shipped stacks with `python tools/stacks/make_stacks.py [name ...]` (voxel models in that file, check sheets land in `tools/stacks/_work/`). It drives the sprite-stacking slicer and rewrites both the PNG and the JSON.
- From MagicaVoxel: model with the nose toward -Y of the viewer's front (so it points down in the top view), then use File > Export > Slice (or the slice exporter) to get one PNG per Z layer, lowest layer first. Lay the layers left to right into one strip, crop each to the same `w x h` with the nose down, and write the JSON `{count, w, h, nose: "+y"}`. Use about 17 slices per metre of height and about 17 px per metre of ground (the street scale is 12 px per metre along each axis).

#!/usr/bin/env python
"""Generates the sprite-stacking strips for the isometric diorama (public/iso/stacks/<name>.png + .json).

Path (c) of the sprite-stacking skill: each object is modelled as a small colour voxel grid, the four
orthographic views (TOP front-down, SIDE front-left, FRONT, BACK) are rendered from it at native
resolution (1 art pixel = 1 voxel, no outline: the renderer outlines the finished stack once),
pasted on flat white with 40 px gaps, then carved with the skill's views_to_slices.py.

Replace any stack later with your own MagicaVoxel / Aseprite strip: keep the same file name, a
horizontal strip of `count` slices (ground slice on the left, nose pointing DOWN inside each slice)
and update the JSON {count, w, h, nose}.

Usage:  python tools/stacks/make_stacks.py [name ...]      (no names = all)
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'iso' / 'stacks'
WORK = ROOT / 'tools' / 'stacks' / '_work'
SLICER = Path.home() / '.claude' / 'skills' / 'sprite-stacking' / 'scripts' / 'views_to_slices.py'

# --- palette (src/sprites/palette.js plus two quiet extras that the palette lacks) -----------------
C = dict(
    orange='#ea8420', orangeDk='#b45a16', orangeHi='#f6a84a', red='#d63a2f', redDk='#a82a22', yellow='#f2c52f',
    teal='#2fa896', tealDk='#23796d', gold='#ffe2a0', ink='#2b1a14', brown='#4d3023', trunk='#6b4630',
    trunkHi='#8a5e3f', skin='#b97848', skinHi='#d49462', skinDk='#8f5733', maroon='#5b2a2a', maroonHi='#7a3c36',
    iron='#43352d', ironHi='#6a5648', white='#f2e6cc', ochre='#e4c58e', ochreSh='#c9a56d',
    leafHi='#86a843', leaf='#548530', leafDk='#34602c', leafDeep='#20402a', pinkHi='#f58db4', pink='#dc4f8a',
    pinkDk='#a82f64', roof='#b95a33', roofHi='#d9784a', roofDk='#8d3f25', wall='#efe2c8', wallSh='#d4bf9d',
    canvas='#7b8f98', canvasHi='#9bb0b6', canvasDk='#5a6c78', glass='#a9d6cf', glassDk='#3d6a66',
    stripeRed='#d63a2f', khaki='#c9a56d',
    blue='#2c78a0', blueDk='#1f587a', blueHi='#4a9cc0', cream='#efe2c8', rope='#9a6a3c',
    lacquer='#8a2a22', lacquerHi='#b83a2e', jade='#3e9a78', jadeDk='#2a6f58', jadeHi='#6cc6a0', brass='#d9a441', cardboard='#c9a56d',
)


def rgb(h):
    h = C.get(h, h)
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


class Vox:
    """a[z, l, w] RGBA. l: 0 = rear ... L-1 = nose. w: 0..W-1 (left to right on the TOP view)."""

    def __init__(self, L, W, H):
        self.L, self.W, self.H = L, W, H
        self.a = np.zeros((H, L, W, 4), np.uint8)

    def put(self, mask, col):
        zz, ll, ww = np.nonzero(mask)
        for z, l, w in zip(zz, ll, ww):
            c = col(l, w, z) if callable(col) else col
            if c is None:
                continue
            self.a[z, l, w, :3] = rgb(c)
            self.a[z, l, w, 3] = 255

    def grid(self):
        z, l, w = np.mgrid[0:self.H, 0:self.L, 0:self.W]
        return z, l, w

    def box(self, l0, l1, w0, w1, z0, z1, col):
        z, l, w = self.grid()
        self.put((l >= l0) & (l < l1) & (w >= w0) & (w < w1) & (z >= z0) & (z < z1), col)

    def ell(self, cl, cw, cz, rl, rw, rz, col):
        z, l, w = self.grid()
        d = ((l + .5 - cl) / rl) ** 2 + ((w + .5 - cw) / rw) ** 2 + ((z + .5 - cz) / rz) ** 2
        self.put(d <= 1, col)

    def cylw(self, cl, cz, r, w0, w1, col):
        """wheel: axis along w"""
        z, l, w = self.grid()
        self.put(((l + .5 - cl) ** 2 + (z + .5 - cz) ** 2 <= r * r) & (w >= w0) & (w < w1), col)

    def cyll(self, cw, cz, r, l0, l1, col):
        """roll / pipe: axis along l (the nose axis)"""
        z, l, w = self.grid()
        self.put(((w + .5 - cw) ** 2 + (z + .5 - cz) ** 2 <= r * r) & (l >= l0) & (l < l1), col)

    def cylz(self, cl, cw, r, z0, z1, col):
        z, l, w = self.grid()
        self.put(((l + .5 - cl) ** 2 + (w + .5 - cw) ** 2 <= r * r) & (z >= z0) & (z < z1), col)

    def mask(self, fn, col):
        z, l, w = self.grid()
        self.put(fn(l, w, z), col)

    def shade_tops(self, hi=1.12, lo=0.9):
        """lift the colour of any voxel whose +z neighbour is empty (a lit top edge), darken the bottom row of
        free-standing masses: a baked 3-tone feel without directional light (the stack rotates)."""
        occ = self.a[..., 3] > 0
        above = np.zeros_like(occ)
        above[:-1] = occ[1:]
        top = occ & ~above
        f = np.where(top, hi, 1.0)[..., None]
        self.a[..., :3] = np.clip(self.a[..., :3] * f, 0, 255).astype(np.uint8)


def views(v):
    H, L, W = v.H, v.L, v.W
    a = v.a
    occ = a[..., 3] > 0
    top = np.zeros((L, W, 4), np.uint8)
    for z in range(H):
        top = np.where(occ[z][..., None], a[z], top)
    side = np.zeros((H, L, 4), np.uint8)   # from -w, columns = L-1-l (front on the left)
    front = np.zeros((H, W, 4), np.uint8)  # from +l, columns = w
    back = np.zeros((H, W, 4), np.uint8)   # from -l, columns = W-1-w
    for z in range(H):
        r = H - 1 - z
        for l in range(L):
            ws = np.nonzero(occ[z, l])[0]
            if len(ws):
                side[r, L - 1 - l] = a[z, l, ws[0]]
        for w in range(W):
            ls = np.nonzero(occ[z, :, w])[0]
            if len(ls):
                front[r, w] = a[z, ls[-1], w]
                back[r, W - 1 - w] = a[z, ls[0], w]
    return top, side, front, back


def sheet(v, path):
    vs = views(v)
    gap = 40
    Hh = max(x.shape[0] for x in vs)
    Ww = sum(x.shape[1] for x in vs) + gap * 5
    im = np.zeros((Hh + gap * 2, Ww, 4), np.uint8)
    im[...] = (255, 255, 255, 255)
    x = gap
    for vw in vs:
        h, w = vw.shape[:2]
        sub = im[gap:gap + h, x:x + w]
        sub[vw[..., 3] > 0] = vw[vw[..., 3] > 0]
        x += w + gap
    Image.fromarray(im).save(path)


# --- noise helper: clustered 3px value noise so foliage reads as clumps, not speckle -----------------
def vnoise(seed, scale=3):
    rng = np.random.default_rng(seed)
    tab = rng.random((64, 64, 64))

    def f(l, w, z):
        return tab[(int(l) // scale) % 64, (int(w) // scale) % 64, (int(z) // scale) % 64]
    return f


# =============================================================================================
def bajaj():
    L, W, H = 44, 22, 29
    v = Vox(L, W, H)
    O, OD = 'orange', 'orangeDk'
    # wheels (axle along w): two rear, one front
    for w0, w1 in ((0, 3), (19, 22)):
        v.cylw(9, 4.5, 4.5, w0, w1, lambda l, w, z: 'ironHi' if (l - 9) ** 2 + (z - 4) ** 2 < 6 else 'ink')
    v.cylw(38.5, 4.5, 4.5, 9, 13, lambda l, w, z: 'ironHi' if (l - 38) ** 2 + (z - 4) ** 2 < 6 else 'ink')
    # lower body
    v.box(2, 31, 2, 20, 4, 13, lambda l, w, z: OD if z < 6 else O)
    v.box(31, 40, 7, 15, 5, 13, lambda l, w, z: OD if z < 6 else O)
    v.ell(40, 11, 8.5, 5, 4, 4.5, O)                     # rounded nose cowl
    v.box(34, 43, 8, 14, 6, 11, O)                         # front fender
    # passenger cabin: canvas walls with dark window bands on both sides and in the back
    def cab(l, w, z):
        if 15 <= z <= 20 and 5 <= l <= 26 and (w <= 3 or w >= 18):
            return 'glassDk'
        if 16 <= z <= 20 and l <= 3 and 6 <= w <= 15:
            return 'glassDk'
        return 'canvasDk' if z < 15 else 'canvas'
    v.box(2, 29, 2, 20, 13, 23, cab)
    # roof: rounded canvas slab
    v.mask(lambda l, w, z: (z >= 23) & (z < 27) & (((l - 15.5) / 16.5) ** 4 + ((w - 10.5) / 10.5) ** 4 <= 1),
           lambda l, w, z: 'canvasHi' if z >= 26 else 'canvas')
    # windshield
    v.mask(lambda l, w, z: (z >= 13) & (z < 22) & (w >= 3) & (w < 19) & (l >= 29 + (z - 13) * -0.0) & (l < 31),
           lambda l, w, z: 'glass' if (w + z) % 7 == 0 else 'glassDk')
    # driver in front of the roof: khaki shirt, head, cap
    v.box(32, 36, 8, 14, 13, 22, 'khaki')
    v.ell(34, 11, 25, 3, 3, 3.2, 'skin')
    v.box(31.5, 36.5, 8, 14, 26.5, 28, 'ink')              # hair / cap
    # handlebar
    v.box(36, 38, 3, 19, 15, 17, 'ironHi')
    v.box(36, 38, 9, 13, 11, 15, 'iron')
    # headlight
    v.ell(41.5, 11, 10.5, 2.2, 2.2, 2.2, 'gold')
    v.shade_tops(1.1)
    return v, dict(top_nose='down', shade=0.16, colours=36)


def moto():
    L, W, H = 32, 13, 30
    v = Vox(L, W, H)
    v.cylw(6.5, 4.5, 4.5, 5, 8, lambda l, w, z: 'ironHi' if (l - 6) ** 2 + (z - 4) ** 2 < 5 else 'ink')
    v.cylw(25.5, 4.5, 4.5, 5, 8, lambda l, w, z: 'ironHi' if (l - 25) ** 2 + (z - 4) ** 2 < 5 else 'ink')
    v.box(10, 19, 4, 9, 3, 8, 'iron')                      # engine
    v.box(11, 21, 4, 9, 8, 13, lambda l, w, z: 'redDk' if z < 9 else 'red')   # tank
    v.box(5, 14, 4, 9, 8, 10, 'ink')                       # seat
    v.box(1, 7, 4, 9, 8, 11, 'red')                        # tail
    v.box(23, 26, 5, 8, 4, 15, 'iron')                     # fork
    v.box(23, 25, 1, 12, 15, 17, 'ironHi')                 # handlebar
    v.ell(27.5, 6.5, 13, 2.3, 2.3, 2.3, 'gold')            # headlight
    # rider: trousers, jacket, arms, helmet
    v.box(9, 16, 2, 5, 9, 16, 'maroon')
    v.box(9, 16, 8, 11, 9, 16, 'maroon')
    v.box(7, 13, 3, 10, 15, 24, lambda l, w, z: 'tealDk' if z < 17 else 'teal')
    v.box(13, 23, 2, 4, 17, 20, 'teal')
    v.box(13, 23, 9, 11, 17, 20, 'teal')
    v.ell(11, 6.5, 27, 3.6, 3.6, 3.4, 'yellow')
    v.box(12, 15, 4, 9, 26, 28, 'ink')                     # visor
    v.shade_tops(1.1)
    return v, dict(top_nose='down', shade=0.16, colours=32)


def gerobak():
    L, W, H = 38, 22, 29
    v = Vox(L, W, H)
    def wheel(l, w, z):
        rr = ((l - 19) ** 2 + (z - 7) ** 2) ** .5
        if rr > 6: return 'brown'
        if rr < 1.8: return 'ironHi'
        ang = np.arctan2(z - 7, l - 19)
        return 'trunkHi' if int(round(ang / (np.pi / 4))) % 2 == 0 and rr > 2 else 'trunk'
    for w0, w1 in ((0, 3), (19, 22)):
        v.cylw(19, 7, 7, w0, w1, wheel)
    v.box(3, 33, 2, 20, 8, 16, lambda l, w, z: 'trunkHi' if z >= 15 else 'maroon')
    v.box(3, 33, 2, 20, 8, 9, 'maroonHi')
    # glass display box with gorengan inside
    def glass(l, w, z):
        edge = (l in (5, 6, 30, 31) and w in (3, 4, 17, 18)) or z in (16, 24)
        if edge: return 'ochre'
        if z < 20 and (l * 3 + w * 5 + z) % 5 < 2: return 'orange'
        if z < 20 and (l * 3 + w * 5 + z) % 5 == 2: return 'yellow'
        return 'glass'
    v.box(5, 32, 3, 19, 16, 25, glass)
    # striped awning
    v.box(2, 35, 0, 22, 25, 28, lambda l, w, z: 'red' if (w // 3) % 2 == 0 else 'white')
    # push handles behind
    v.box(0, 4, 4, 6, 11, 13, 'trunk')
    v.box(0, 4, 16, 18, 11, 13, 'trunk')
    v.box(0, 2, 4, 18, 11, 13, 'trunk')
    v.box(33, 37, 8, 14, 8, 12, 'iron')                    # front prop
    return v, dict(top_nose='down', shade=0.14, colours=36)


def cone():
    # a real traffic cone: wide square base plate, tapered orange body, two white reflective bands (about 0.75 m tall)
    L, W, H = 10, 10, 13
    v = Vox(L, W, H)
    v.box(0, 10, 0, 10, 0, 2, 'ink')
    def body(l, w, z):
        r = 3.7 - (z - 2) * 0.28
        if (l - 4.5) ** 2 + (w - 4.5) ** 2 > r * r: return None
        return 'white' if (5 <= z < 7 or 9 <= z < 10) else 'orange'
    v.mask(lambda l, w, z: (z >= 2), body)
    return v, dict(top_nose='down', shade=0.1, colours=16, round=True)


def bollard():
    # Kota Tua kerb post: dark cast iron, a swelling foot, a thin collar and a small domed cap (about 0.85 m)
    L, W, H = 7, 7, 15
    v = Vox(L, W, H)
    def post(l, w, z):
        d2 = (l - 3) ** 2 + (w - 3) ** 2
        if z < 2: r = 3.4
        elif z < 4: r = 2.7
        elif z < 11: r = 2.1
        elif z < 12: r = 2.9                      # collar
        elif z < 14: r = 2.6                      # cap
        else: r = 1.5                             # crown
        if d2 > r * r: return None
        return 'ironHi' if z >= 12 else 'iron'
    v.mask(lambda l, w, z: (z >= 0), post)
    return v, dict(top_nose='down', shade=0.14, colours=12, round=True)


def barrier():
    L, W, H = 34, 6, 15
    v = Vox(L, W, H)
    for l0 in (1, 29):
        v.box(l0, l0 + 4, 1, 5, 0, 10, 'iron')
    v.box(0, 34, 1, 5, 9, 14, lambda l, w, z: 'red' if (l // 4) % 2 == 0 else 'white')
    v.box(1, 33, 1, 5, 4, 6, lambda l, w, z: 'orange' if (l // 4) % 2 == 0 else 'white')
    v.shade_tops(1.08)
    return v, dict(top_nose='down', shade=0.1, colours=20)


def tree():
    L, W, H = 40, 40, 56
    v = Vox(L, W, H)
    n = vnoise(7, 3)
    v.cylz(20, 20, 2.6, 0, 27, lambda l, w, z: 'trunkHi' if (l + w) % 5 == 0 else 'trunk')
    v.box(18, 23, 18, 23, 0, 2, 'trunk')

    def leaf(l, w, z):
        k = n(l, w, z)
        t = z / 55.0
        if k > 0.82 or (t > .6 and k > .62): return 'leafHi'
        if k < 0.25 or t < 0.45 and k < 0.4: return 'leafDk'
        return 'leaf'
    for cl, cw, cz, r, rz in ((20, 20, 36, 17, 14), (13, 27, 30, 10, 8), (27, 13, 32, 11, 9), (21, 19, 47, 10, 8),
                              (28, 28, 30, 9, 7), (12, 12, 31, 8, 7)):
        v.ell(cl, cw, cz, r, r, rz, leaf)
    return v, dict(top_nose='down', shade=0.1, colours=24, round=True)


def planter():
    L, W, H = 20, 20, 24
    v = Vox(L, W, H)
    n = vnoise(11, 3)
    v.cylz(10, 10, 6.8, 0, 8, lambda l, w, z: 'roofHi' if z >= 7 else 'roof')
    v.cylz(10, 10, 5.6, 8, 9, 'brown')
    def bush(l, w, z):
        k = n(l, w, z)
        if k > .55: return 'pinkHi' if k > .8 else 'pink'
        return 'leafDk' if k < .2 else 'leaf'
    v.ell(10, 10, 15, 9.4, 9.4, 8.2, bush)
    return v, dict(top_nose='down', shade=0.1, colours=20, round=True)



def crate():
    # market crate, 1.25 m wide x 0.8 m deep x 0.8 m tall: slatted timber, iron corner straps, a red stencil band and a
    # heap of oranges on top so it reads as a jumpable low obstacle from above.
    L, W, H = 14, 21, 12
    v = Vox(L, W, H)
    def slat(l, w, z):
        edge = (l <= 1 or l >= L - 2 or w <= 1 or w >= W - 2)
        if edge and (z < 2 or z >= 9): return 'iron'
        if z in (4, 5): return 'trunkHi' if (w // 3) % 2 == 0 else 'trunk'
        return 'ochreSh' if z % 3 == 0 else ('trunkHi' if (z + w // 4) % 2 == 0 else 'trunk')
    v.box(0, L, 0, W, 0, 10, slat)
    v.box(1, L - 1, 1, W - 1, 10, 11, 'ochre')                  # lid boards
    for (cl, cw) in ((4, 5), (8, 5), (4, 10), (8, 11), (5, 16), (9, 16), (7, 8)):
        v.ell(cl + .5, cw + .5, 11.5, 2.5, 2.5, 1.6, lambda l, w, z: 'orangeHi' if (l + w) % 3 == 0 else 'orange')
    return v, dict(top_nose='down', shade=0.12, colours=20)


# ----------------------------------------------------------------------------------------------- Glodok
def rombong():
    # a pushcart (rombong) of a street cook: red lacquer cabinet on two spoked wheels, an iron pot with a lid on the
    # counter, a jade-and-gold parasol on a pole, push handles at the rear. About 2.1 m long, 1.3 m wide.
    L, W, H = 36, 22, 31
    v = Vox(L, W, H)
    def wheel(l, w, z):
        rr = ((l - 17) ** 2 + (z - 7) ** 2) ** .5
        if rr > 6.5: return 'brown'
        if rr < 1.8: return 'ironHi'
        ang = np.arctan2(z - 7, l - 17)
        return 'trunkHi' if int(round(ang / (np.pi / 4))) % 2 == 0 and rr > 2 else 'trunk'
    for w0, w1 in ((0, 3), (19, 22)):
        v.cylw(17, 7, 7, w0, w1, wheel)
    v.box(5, 31, 3, 19, 8, 17, lambda l, w, z: 'brass' if z in (14, 15) else ('maroon' if z < 10 else ('lacquerHi' if (l // 6) % 2 == 0 else 'lacquer')))
    v.box(4, 32, 2, 20, 17, 18, 'trunkHi')                       # counter top
    v.box(30, 33, 6, 16, 8, 12, 'iron')                          # front prop / foot
    v.cylz(21, 11, 5.6, 18, 22, lambda l, w, z: 'ironHi' if z >= 21 else 'iron')   # the pot
    v.cylz(21, 11, 4.4, 22, 23, 'ironHi'); v.box(20, 22, 10, 12, 23, 25, 'brass')   # lid + knob
    v.box(9, 14, 4, 18, 18, 21, 'ochre')                         # a tray of buns beside the pot
    v.box(10, 13, 6, 16, 21, 22, 'white')
    v.box(0, 7, 4, 6, 11, 13, 'trunk'); v.box(0, 7, 16, 18, 11, 13, 'trunk'); v.box(0, 3, 4, 18, 11, 13, 'trunk')   # push handles
    v.box(7, 9, 4, 6, 18, 20, 'trunk')
    v.cylz(14, 11, 1.6, 18, 29, 'trunkHi')                       # parasol pole (3 px)
    def canopy(l, w, z):
        ang = np.arctan2(w + .5 - 11, l + .5 - 14)
        return 'jade' if int(np.floor((ang + np.pi) / (np.pi / 4))) % 2 == 0 else 'brass'
    v.cylz(14, 11, 11, 29, 31, canopy)
    v.cylz(14, 11, 5, 31, 32, 'jadeHi') if False else None
    return v, dict(top_nose='down', shade=0.14, colours=30)


def tumpukan():
    # tall stack of goods: a timber crate, two taped cardboard cartons and a sack on top (full block, not jumpable)
    L, W, H = 16, 22, 27
    v = Vox(L, W, H)
    def slat(l, w, z):
        edge = (l <= 1 or l >= L - 2 or w <= 1 or w >= W - 2)
        if edge and (z < 2 or z >= 7): return 'iron'
        return 'trunkHi' if (z + w // 4) % 2 == 0 else 'trunk'
    v.box(0, L, 0, W, 0, 9, slat)
    def carton(l, w, z):
        if w in (10, 11): return 'red'                              # tape
        if z % 8 == 0: return 'ochreSh'
        return 'cardboard' if (w // 5) % 2 == 0 else 'khaki'
    v.box(1, L - 1, 1, W - 1, 9, 18, carton)
    v.box(2, L - 2, 3, 17, 18, 24, lambda l, w, z: 'white' if z % 5 == 0 else 'ochre')
    v.ell(8, 9, 24.5, 5.5, 7.5, 2.8, lambda l, w, z: 'ochre' if (l + w) % 3 else 'wall')   # a sack on the top
    v.box(6, 10, 7, 11, 24, 27, 'red')                                    # a red-ribboned parcel
    return v, dict(top_nose='down', shade=0.12, colours=24)


def kurir():
    # parked delivery motorbike: thin frame, two wheels, and a big red courier box with a gold band on the rear rack
    L, W, H = 36, 14, 26
    v = Vox(L, W, H)
    def wheel(l, w, z, c):
        rr = ((l - c) ** 2 + (z - 6) ** 2) ** .5
        if rr > 6.2: return None
        return 'ironHi' if rr < 2 else ('brown' if rr > 4.6 else 'iron')
    for c in (6, 29):
        v.cylw(c, 6, 6.5, 5, 9, lambda l, w, z, c=c: wheel(l, w, z, c))
    v.box(8, 27, 5, 9, 7, 11, 'iron')                            # frame
    v.box(18, 27, 4, 10, 11, 15, 'orange')                       # tank / fairing
    v.box(10, 19, 4, 10, 11, 13, 'trunk')                        # seat
    v.box(26, 29, 5, 9, 6, 19, 'ironHi')                         # fork
    v.box(26, 30, 0, 14, 18, 20, 'iron')                         # handlebar
    v.box(29, 31, 5, 9, 15, 18, 'yellow')                        # headlight
    def box(l, w, z):
        if z in (19, 20): return 'brass'
        return 'lacquerHi' if z >= 23 else 'red'
    v.box(0, 12, 1, 13, 13, 25, box)                             # courier box on the rack
    v.box(1, 11, 2, 12, 25, 26, 'lacquer')
    return v, dict(top_nose='down', shade=0.13, colours=26)


def lampion():
    # street lantern post of Glodok: dark lacquer pole on a plinth, a gilt crossbar and a red paper lantern hanging at each end
    L, W, H = 8, 25, 58
    v = Vox(L, W, H)
    v.box(1, 7, 9, 16, 0, 3, 'maroon')
    v.cylz(4, 12.5, 2.2, 3, 50, lambda l, w, z: 'lacquerHi' if z % 12 < 2 else 'lacquer')
    v.cylz(4, 12.5, 3, 40, 42, 'brass')
    v.box(3, 5, 3, 22, 48, 50, 'brass')                          # crossbar
    v.cylz(4, 12.5, 1.8, 50, 55, 'brass'); v.cylz(4, 12.5, 1.5, 55, 58, 'brass')
    def lantern(cw):
        v.ell(4, cw + .5, 41, 3.9, 3.9, 5.2, lambda l, w, z: 'lacquerHi' if (l + w) % 4 == 0 else 'red')
        v.cylz(4, cw + .5, 2.3, 46, 47.5, 'brass'); v.cylz(4, cw + .5, 2.3, 34.5, 36, 'brass')
        v.cylz(4, cw + .5, 1.5, 30, 34.5, 'yellow')
        v.box(3, 5, int(cw), int(cw) + 1, 47, 49, 'iron')
    lantern(4); lantern(20)
    return v, dict(top_nose='down', shade=0.12, colours=24)


# ----------------------------------------------------------------------------------------------- Tanah Abang
FAB = ['red', 'yellow', 'teal', 'pinkHi', 'orange', 'leaf', 'white', 'lacquerHi']


def angkot():
    # angkot / mikrolet: a boxy blue-green minibus (about 3.8 m x 1.6 m x 2.0 m): two-tone body, a band of dark windows with pillars,
    # a white roof with a luggage rack, a yellow route stripe, a sliding-door seam, headlights, a dark grille and a chrome bumper.
    L, W, H = 64, 27, 34
    v = Vox(L, W, H)
    for l0 in (13, 50):
        for w0, w1 in ((0, 3), (24, 27)):
            v.cylw(l0, 4.5, 4.5, w0, w1, lambda l, w, z, l0=l0: 'ironHi' if (l - l0) ** 2 + (z - 4) ** 2 < 6 else 'ink')
    def body(l, w, z):
        side = w <= 1 or w >= W - 2
        if z < 6: return 'blueDk'
        if side and z in (14, 15): return 'yellow'                       # route stripe
        if side and 17 <= z <= 24 and 6 <= l <= 56:
            pillar = (l % 14) in (0, 1) or l in (27, 28)
            return 'blueDk' if pillar else 'glassDk'
        if l >= 57 and 15 <= z <= 24 and 3 <= w <= W - 4: return 'glass'      # windscreen
        if l <= 2 and 16 <= z <= 24 and 4 <= w <= W - 5: return 'glassDk'    # rear window
        if z >= 25: return 'white' if z >= 27 else 'cream'
        return 'teal' if z < 14 else 'blue'
    v.box(1, 62, 1, W - 1, 4, 28, body)
    v.box(58, 64, 3, W - 3, 4, 13, lambda l, w, z: 'ink' if (z in (9, 10) and l >= 62) else ('teal' if z > 5 else 'blueDk'))   # short bonnet
    v.box(62, 64, 4, W - 4, 9, 11, 'ironHi')                              # chrome bumper strip
    v.box(62, 64, 4, 8, 11, 13, 'gold'); v.box(62, 64, W - 8, W - 4, 11, 13, 'gold')   # headlights
    v.box(0, 2, 3, 7, 10, 12, 'red'); v.box(0, 2, W - 7, W - 3, 10, 12, 'red')       # tail lamps
    v.box(0, 2, 8, W - 8, 5, 8, 'ironHi')                                  # rear bumper
    v.box(26, 30, 0, 1, 7, 26, 'ink')                                      # sliding door seam (left)
    v.box(26, 30, W - 1, W, 7, 26, 'ink')
    # roof: white cap, a rack on top with a bundle of cloth
    v.box(2, 60, 2, W - 2, 28, 29, 'white')
    for l0 in (8, 28, 48):
        v.box(l0, l0 + 2, 3, W - 3, 29, 31, 'iron')
    v.box(5, 52, 3, 5, 29, 31, 'iron'); v.box(5, 52, W - 5, W - 3, 29, 31, 'iron')
    v.box(10, 26, 5, W - 6, 29, 33, lambda l, w, z: 'orange' if (w // 4) % 2 == 0 else 'cream')
    v.shade_tops(1.08)
    return v, dict(top_nose='down', shade=0.14, colours=36)


def troli():
    # gerobak dorong barang (a porter's handcart): a timber bed on two big spoked wheels, a tall tied mound of colourful cloth bolts
    # and cream sacks, a rope, long push handles at the back
    L, W, H = 46, 24, 31
    v = Vox(L, W, H)
    def wheel(l, w, z):
        rr = ((l - 22) ** 2 + (z - 7) ** 2) ** .5
        if rr > 6.6: return 'brown'
        if rr < 1.8: return 'ironHi'
        ang = np.arctan2(z - 7, l - 22)
        return 'trunkHi' if int(round(ang / (np.pi / 4))) % 2 == 0 and rr > 2 else 'trunk'
    for w0, w1 in ((0, 3), (21, 24)):
        v.cylw(22, 7, 7, w0, w1, wheel)
    v.box(8, 42, 2, 22, 7, 10, lambda l, w, z: 'trunkHi' if z >= 9 else 'trunk')        # bed
    v.box(40, 46, 9, 15, 6, 10, 'iron')                                  # front prop
    v.box(0, 12, 4, 6, 9, 11, 'trunk'); v.box(0, 12, 18, 20, 9, 11, 'trunk'); v.box(0, 3, 4, 20, 9, 11, 'trunk')   # push handles
    # cargo: three layers of cloth bolts (axis across the cart) and two sacks on top
    rows = [(12.5, [(12, 'red'), (19, 'yellow'), (26, 'teal'), (33, 'pinkHi')]), (18.5, [(15.5, 'orange'), (22.5, 'leaf'), (29.5, 'white')]), (24.5, [(19, 'lacquerHi'), (26, 'yellow')])]
    for cz, lst in rows:
        for cl, colr in lst:
            v.cylw(cl, cz, 3.7, 3, 21, lambda l, w, z, colr=colr: ('cream' if w in (4, 5) else colr))
    v.ell(21, 12, 29, 5.5, 8.5, 2.6, lambda l, w, z: 'cream' if (l + w) % 3 else 'ochre')
    v.box(12, 36, 11, 13, 10, 29, 'rope'); v.box(12, 36, 5, 6, 10, 26, 'rope')       # ties
    return v, dict(top_nose='down', shade=0.14, colours=34)


def rakkain():
    # a fabric rack (rak kain): an iron frame holding two layers of rolled bolts, red / yellow / teal / pink / orange / green / white,
    # about 1.5 m wide, 0.7 m deep and 0.8 m tall (a jumpable low obstacle)
    L, W, H = 12, 26, 14
    v = Vox(L, W, H)
    for l0 in (0, 10):
        for w0 in (0, 24):
            v.box(l0, l0 + 2, w0, w0 + 2, 0, 5, 'iron')                   # legs
    v.box(0, 12, 0, 26, 4, 5, 'iron')                                    # shelf
    for i in range(6):                                                   # bottom layer of bolts (axis along l)
        v.cyll(2 + i * 4 + .5, 7, 2.1, 1, 11, lambda l, w, z, i=i: FAB[i % 8])
    for i in range(5):                                                   # top layer, offset
        v.cyll(4 + i * 4 + .5, 11, 2.0, 1, 11, lambda l, w, z, i=i: FAB[(i + 3) % 8])
    v.box(4, 8, 0, 26, 12, 13, lambda l, w, z: 'ink' if w in (0, 25) else None)
    return v, dict(top_nose='down', shade=0.12, colours=26)


def scooter(t1, t2):
    # a parked matic scooter (the everyday Jakarta motorbike), about 1.9 m long: fat wheels, big painted body covers, a black seat, a
    # leg shield, a 2px handlebar with mirrors and a headlight. The world places several of them in a row along the kerb.
    L, W, H = 32, 11, 22
    v = Vox(L, W, H)
    c = 3
    for cl in (6.5, 26.5):
        v.cylw(cl, 4.5, 4.5, c, c + 5, lambda l, w, z, cl=cl: 'ironHi' if (l - cl + .5) ** 2 + (z - 4) ** 2 < 4 else 'iron')
    v.box(3, 26, c - 1, c + 6, 6, 12, lambda l, w, z: t2 if z < 8 else t1)            # body covers
    v.box(21, 27, c - 1, c + 6, 12, 17, t1)                                            # leg shield
    v.box(3, 15, c - 1, c + 6, 12, 14, 'ink')                                          # seat
    v.box(16, 21, c, c + 5, 6, 8, 'iron')                                              # floorboard dip
    v.box(24, 28, 1, 10, 17, 19, 'ironHi')                                             # handlebar
    v.box(24, 28, 1, 3, 19, 21, 'ink'); v.box(24, 28, 8, 10, 19, 21, 'ink')           # mirrors
    v.ell(29.5, c + 2.5, 14, 2.6, 2.6, 2.6, 'gold')                                    # headlight
    v.shade_tops(1.1)
    return v, dict(top_nose='down', shade=0.14, colours=20)


def scooter_red(): return scooter('red', 'redDk')
def scooter_teal(): return scooter('teal', 'tealDk')
def scooter_orange(): return scooter('orange', 'orangeDk')
def scooter_white(): return scooter('cream', 'wallSh')


# ----------------------------------------------------------------------------------------------- Sudirman
def bis():
    # a BRT city bus (about 5.9 m x 1.95 m x 2.6 m): white body with a teal skirt and a blue belt stripe, a long band of dark windows
    # with pillars, a flat roof with two grey AC pods, a big windscreen and a dark grille, black wheels.
    L, W, H = 100, 33, 44
    v = Vox(L, W, H)
    for l0 in (20, 76):
        for w0, w1 in ((0, 4), (29, 33)):
            v.cylw(l0, 6, 6, w0, w1, lambda l, w, z, l0=l0: 'ironHi' if (l - l0) ** 2 + (z - 6) ** 2 < 8 else 'ink')
    def body(l, w, z):
        side = w <= 1 or w >= W - 2
        if z < 9: return 'tealDk'
        if side and z in (14, 15): return 'blue'                       # belt stripe
        if side and 20 <= z <= 33 and 8 <= l <= 90:
            pillar = (l % 15) in (0, 1) or l in (44, 45)
            if (l in (50, 51, 52, 53) and z < 31): return 'tealDk'     # the door
            return 'white' if pillar else 'glassDk'
        if l >= 95 and 18 <= z <= 34 and 3 <= w <= W - 4: return 'glass'      # windscreen
        if l <= 2 and 20 <= z <= 33: return 'glassDk'
        if z >= 40: return 'cream'
        return 'white' if z >= 16 else 'tealDk'
    v.box(1, 98, 1, W - 1, 6, 40, body)
    v.box(96, 100, 3, W - 3, 8, 24, lambda l, w, z: 'ink' if z in (10, 11, 12) else ('white' if z > 12 else 'ironHi'))      # nose + grille + bumper
    v.box(98, 100, 4, 9, 14, 17, 'gold'); v.box(98, 100, W - 9, W - 4, 14, 17, 'gold')                                  # headlights
    v.box(0, 2, 3, 8, 12, 15, 'red'); v.box(0, 2, W - 8, W - 3, 12, 15, 'red')                                          # tail lamps
    v.box(2, 96, 2, W - 2, 40, 41, 'cream')
    v.box(14, 34, 8, W - 8, 41, 44, lambda l, w, z: 'ironHi' if z == 43 else 'iron')                                    # AC pod
    v.box(58, 80, 8, W - 8, 41, 44, lambda l, w, z: 'ironHi' if z == 43 else 'iron')
    v.shade_tops(1.08)
    return v, dict(top_nose='down', shade=0.14, colours=36)


def sedan(body, dk, roof=None, taxi=False):
    # a family car (about 4.3 m x 1.78 m x 1.45 m): rounded body, a darker lower skirt, a glass cabin with pillars, bright lamps
    L, W, H = 72, 30, 25
    v = Vox(L, W, H)
    for l0 in (14, 58):
        for w0, w1 in ((0, 3), (27, 30)):
            v.cylw(l0, 4.5, 4.5, w0, w1, lambda l, w, z, l0=l0: 'ironHi' if (l - l0) ** 2 + (z - 4) ** 2 < 5 else 'ink')
    v.box(1, 71, 1, W - 1, 3, 12, lambda l, w, z: dk if z < 6 else body)
    v.box(4, 68, 2, W - 2, 12, 14, body)
    def cabin(l, w, z):
        side = w <= 3 or w >= W - 4
        if side and z <= 20: return 'white' if ((l - 18) % 12) in (0, 1) else 'glassDk'
        if l >= 54 and z <= 19: return 'glass'
        if l <= 21 and z <= 19: return 'glassDk'
        return roof or body
    v.mask(lambda l, w, z: (z >= 14) & (z < 21) & (l >= 17 + (z - 14)) & (l < 55 - (z - 14) * 1) & (w >= 3) & (w < W - 3), cabin)
    v.mask(lambda l, w, z: (z >= 21) & (z < 22) & (l >= 24) & (l < 48) & (w >= 4) & (w < W - 4), roof or body)
    v.box(69, 72, 3, 9, 8, 11, 'gold'); v.box(69, 72, W - 9, W - 3, 8, 11, 'gold')      # headlights
    v.box(0, 2, 3, 9, 8, 11, 'red'); v.box(0, 2, W - 9, W - 3, 8, 11, 'red')            # tail lamps
    v.box(70, 72, 9, W - 9, 5, 8, 'ironHi')                                              # bumper
    if taxi: v.box(36, 42, 11, 19, 22, 24, 'yellow')                                     # roof sign
    v.shade_tops(1.1)
    return v, dict(top_nose='down', shade=0.14, colours=28)


def sedan_white(): return sedan('white', 'wallSh')
def sedan_silver(): return sedan('canvasHi', 'canvasDk')
def sedan_taxi(): return sedan('blue', 'blueDk', roof='blueHi', taxi=True)


MODELS = dict(crate=crate, bajaj=bajaj, moto=moto, gerobak=gerobak, cone=cone, bollard=bollard, barrier=barrier, tree=tree, planter=planter, rombong=rombong, tumpukan=tumpukan, kurir=kurir, lampion=lampion, angkot=angkot, troli=troli, rakkain=rakkain, scooter_red=scooter_red, scooter_teal=scooter_teal, scooter_orange=scooter_orange, scooter_white=scooter_white, bis=bis, sedan_white=sedan_white, sedan_silver=sedan_silver, sedan_taxi=sedan_taxi)


def build(name):
    v, opt = MODELS[name]()
    occ = v.a[..., 3] > 0           # crop to the occupied bounds so the views agree pixel for pixel
    zs, ls, ws = (np.nonzero(occ.any(axis=ax))[0] for ax in ((1, 2), (0, 2), (0, 1)))
    v.a = v.a[zs[0]:zs[-1] + 1, ls[0]:ls[-1] + 1, ws[0]:ws[-1] + 1]
    v.H, v.L, v.W = v.a.shape[:3]
    WORK.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    sh = WORK / f'{name}_views.png'
    sheet(v, sh)
    out = OUT / f'{name}.png'
    H = views(v)[1].shape[0]    # the SIDE view's native height (the slicer must not resample)
    cmd = [sys.executable, str(SLICER), str(sh), str(out), '--slices', str(H), '--order', 'reading',
           '--top-nose', opt.get('top_nose', 'down'), '--side-nose', 'left', '--dark-thresh', '0',
           '--shade', str(opt.get('shade', .15)), '--colours', str(opt.get('colours', 24)),
           '--preview', str(WORK / f'{name}_check.png')]
    if opt.get('round'):
        cmd.append('--round')
    r = subprocess.run(cmd, capture_output=True, text=True)
    print(name, '->', r.stdout.strip().replace('\n', ' | '), r.stderr.strip()[-300:])
    im = Image.open(out)
    count = H
    assert im.width % count == 0, (name, im.width, count)
    meta = dict(count=count, w=im.width // count, h=im.height, nose='+y')
    (OUT / f'{name}.json').write_text(json.dumps(meta))
    print('   ', meta)


if __name__ == '__main__':
    for n in (sys.argv[1:] or MODELS):
        build(n)

// Unified input -> action queue. Actions: left, right, jump, slide, sprintStart, sprintEnd, pause.
// Sources: pointer swipes (one finger, dominant axis, one swipe = one action), on-screen buttons
// drawn into the internal canvas, and the keyboard. Buttons live in internal canvas coordinates; the
// pointer position is converted from CSS pixels through the canvas' bounding rect.
import { CFG } from '../config.js';
import { getFrame } from '../sprites/atlas-loader.js';

const SWIPE_PX = 24;          // CSS px of travel for a swipe
const FLICK_PX = 12;          // shorter travel is enough when the finger is fast...
const FLICK_SPEED = 0.55;     // ...CSS px per ms
const BTN_R = 24, HIT_R = 27, MARGIN = 10, GAP = 8;

// Button centres in internal px. Portrait: left/right bottom-left, thumb cluster bottom-right (sprint above it).
// Landscape: everything sits in the two bottom corners on ONE low row (the runner stands at ~0.28 W, 0.70 H and the road
// runs up and to the right, so the corners are free): left / right at the left, sprint / slide / jump at the right.
export function buttonLayout(W = CFG.W, H = CFG.H) {
  const land = W > H * 1.05;
  const y = land ? H - 8 - BTN_R : H - 14 - BTN_R;
  const jx = W - MARGIN - BTN_R;
  return [
    { id: 'left', action: 'left', x: MARGIN + BTN_R, y },
    { id: 'right', action: 'right', x: MARGIN + BTN_R * 3 + GAP, y },
    { id: 'slide', action: 'slide', x: jx - BTN_R * 2 - GAP, y },
    { id: 'jump', action: 'jump', x: jx, y },
    land ? { id: 'sprint', action: 'sprintStart', hold: true, x: jx - BTN_R * 4 - GAP * 2, y }
      : { id: 'sprint', action: 'sprintStart', hold: true, x: jx - BTN_R - GAP / 2, y: y - BTN_R * 2 - GAP - 2 },
    // HUD pause button: invisible hit rectangle (the HUD draws it), 28x28 around the 16px panel
    { id: 'pause', action: 'pause', rect: [W - 28, 0, W, 28], noDraw: true },
  ];
}

const KEYS = {
  ArrowLeft: 'left', a: 'left', A: 'left', KeyA: 'left',
  ArrowRight: 'right', d: 'right', D: 'right', KeyD: 'right',
  ArrowUp: 'jump', w: 'jump', W: 'jump', KeyW: 'jump', ' ': 'jump', Space: 'jump',
  ArrowDown: 'slide', s: 'slide', S: 'slide', KeyS: 'slide',
  p: 'pause', P: 'pause', KeyP: 'pause', Escape: 'pause',
};
const BTN_OF_ACTION = { left: 'left', right: 'right', jump: 'jump', slide: 'slide' };

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.q = [];
    this.pointers = new Map();      // pointerId -> {kind:'button', id} | {kind:'swipe', x0,y0,t0,done}
    this.down = new Set();          // button ids currently held by a pointer
    this.flash = new Map();         // button id -> performance.now() until which it shows pressed (keyboard)
    this.shift = false;
    this.layout = buttonLayout();
    // on-screen buttons: hidden on a desktop pointer device until a touch is seen (then shown for good)
    this.touchSeen = false;
    this.showButtons = !(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
    this.uiMode = false;            // true on menu / pause / results: pointer goes to ui.handler
    this.ui = null;                 // {down(x,y), move(x,y), up(x,y), hover(x,y)->bool}

    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointercancel', (e) => this.onUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.releaseAll());
    window.addEventListener('touchstart', () => this.sawTouch(), { passive: true, capture: true });
  }

  sawTouch() { this.touchSeen = true; this.showButtons = true; }

  relayout() { this.layout = buttonLayout(); }

  // Haptics are driven by game events (engine/haptics.js), not by raw input.
  emit(action) { this.q.push(action); }

  drain() { if (!this.q.length) return this.q; const out = this.q; this.q = []; return out; }

  // ---- pointer ----------------------------------------------------------------------------
  toInternal(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * CFG.W, y: ((e.clientY - r.top) / r.height) * CFG.H };
  }

  hit(x, y) {
    for (const b of this.layout) {
      if (!b.rect && !this.showButtons) continue;
      if (b.rect) { if (x >= b.rect[0] && x <= b.rect[2] && y >= b.rect[1] && y <= b.rect[3]) return b; continue; }
      if (Math.hypot(x - b.x, y - b.y) <= HIT_R) return b;
    }
    return null;
  }

  setUi(handler) { this.uiMode = !!handler; this.ui = handler || null; this.releaseAll(); this.canvas.style.cursor = ''; }

  onDown(e) {
    e.preventDefault();
    if (e.pointerType === 'touch' || e.pointerType === 'pen') this.sawTouch();
    try { this.canvas.setPointerCapture(e.pointerId); } catch (_) { /* not capturable */ }
    const { x, y } = this.toInternal(e);
    if (this.uiMode) {
      this.pointers.set(e.pointerId, { kind: 'ui' });
      if (this.ui) this.ui.down(x, y);
      return;
    }
    const b = this.hit(x, y);
    if (b) {
      // a press on a button never starts a swipe
      this.pointers.set(e.pointerId, { kind: 'button', id: b.id });
      this.down.add(b.id);
      this.emit(b.action, true);
    } else {
      this.pointers.set(e.pointerId, { kind: 'swipe', x0: e.clientX, y0: e.clientY, t0: e.timeStamp, done: false });
    }
  }

  onMove(e) {
    const p = this.pointers.get(e.pointerId);
    if (this.uiMode) {
      if (!this.ui) return;
      const { x, y } = this.toInternal(e);
      if (p) this.ui.move(x, y);
      this.canvas.style.cursor = this.ui.hover(x, y) ? 'pointer' : '';
      return;
    }
    if (!p || p.kind !== 'swipe' || p.done) return;
    const dx = e.clientX - p.x0, dy = e.clientY - p.y0;
    const ax = Math.abs(dx), ay = Math.abs(dy);
    const dist = Math.max(ax, ay);
    const speed = Math.hypot(dx, dy) / Math.max(1, e.timeStamp - p.t0);
    if (dist < SWIPE_PX && !(dist >= FLICK_PX && speed >= FLICK_SPEED)) return;
    // dominant axis wins: a mostly-vertical swipe can never become a lane change
    if (ax > ay) this.emit(dx < 0 ? 'left' : 'right', true);
    else this.emit(dy < 0 ? 'jump' : 'slide', true);
    p.done = true;                                  // one swipe = one action
  }

  onUp(e) {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    if (p && p.kind === 'ui') { if (this.ui) { const { x, y } = this.toInternal(e); if (e.type === 'pointercancel') this.ui.move(-99, -99); this.ui.up(x, y); } return; }
    if (p && p.kind === 'button') {
      this.down.delete(p.id);
      if (p.id === 'sprint') this.emit('sprintEnd', true);
    }
  }

  releaseAll() {
    if (this.down.has('sprint') || this.shift) this.emit('sprintEnd');
    this.pointers.clear(); this.down.clear(); this.shift = false;
  }

  // ---- keyboard ---------------------------------------------------------------------------
  onKey(e, isDown) {
    if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (this.uiMode) return;
      if (isDown && !this.shift) { this.shift = true; this.emit('sprintStart'); }
      else if (!isDown && this.shift) { this.shift = false; this.emit('sprintEnd'); }
      return;
    }
    if (this.uiMode) return;          // screens own the keyboard (gameManager)
    if (!isDown || e.repeat) return;
    const a = KEYS[e.key] || KEYS[e.code];
    if (!a) return;
    if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
    this.emit(a);
    const id = BTN_OF_ACTION[a];
    if (id) this.flash.set(id, performance.now() + 110);
  }

  // ---- drawing ----------------------------------------------------------------------------
  draw(ctx, now = performance.now()) {
    if (!this.showButtons) return;
    ctx.globalAlpha = 0.94;
    for (const b of this.layout) {
      if (b.noDraw) continue;
      const held = this.down.has(b.id) || (b.id === 'sprint' && this.shift) || (this.flash.get(b.id) || 0) > now;
      const fr = getFrame('ui', `btn_${b.id}${held ? '_down' : ''}`);
      ctx.drawImage(fr.image, fr.x, fr.y, fr.w, fr.h, Math.round(b.x - fr.w / 2), Math.round(b.y - fr.h / 2), fr.w, fr.h);
    }
    ctx.globalAlpha = 1;
  }
}

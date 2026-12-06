# Lari Terus!

H5 endless runner set in a living, humorous Jakarta (Kota Tua marathon). Vanilla Canvas + Vite, 270 px wide pixel canvas.

## Run

```
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve the build
```

## Controls

- Touch: swipe left/right (lane), up (jump), down (slide); on-screen buttons bottom-left (left, right) and
  bottom-right (slide, jump, sprint hold); pause button top-right.
- Keyboard: arrows or WASD (move, jump, slide), Shift (sprint, hold), P or Esc (pause).
- Menus: Enter or Space starts, arrows or W/S move the focus, Enter activates, Esc resumes or goes back to the menu.

Sound and haptics toggles live on the menu and in the pause panel (saved in localStorage). The best result
is saved as `lariTerus.best`.

## Debug

- `` ` `` toggles the debug overlay.
- `window.__game`: `restart()`, `god = true` (no damage), `skipTo(metres)` (e.g. `skipTo(790)` then wait for the finish),
  `update(dt)` advances the simulation one step, `freezeAt(m, lane)`, `validate()` (fairness check), `autoPause = false`
  (the game pauses when the tab is hidden), `gm.state` (menu / playing / paused / results), `off` (the 270 px internal canvas).

Replacing the placeholder art: see `src/sprites/SPRITES.md`.

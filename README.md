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

## Pace multiplier (prototype branch)

Every metre and coin scores at gorengan x pace. Pace tiers are x1, x1.5, x2, x3, x4 (the HUD panel next to stamina shows the
total and a meter to the next tier). The meter fills while you sprint and when you clear a hazard in your lane or the next one
(three times as much while sprinting). It leaks after 1.2 s of jogging. Running the stamina dry costs half a tier, an elbow one
tier, a lost heart all of it. Tune it in `CFG.pace` (`src/config.js`); the logic is `src/game/pace.js`.

## Risky rewards, near misses and NPC chatter (prototype branch)

- Risky lanes: `src/game/levels/risk.js` moves coin groups onto the lane that asks something (an arc over a cone or crate, a low
  line under a sign, a line that ends just short of a blocker) and hangs gorengan over hazards. Coins are moved, never added.
  Turn it off with `buildLevel(route, seed, { risk: false })`.
- Near miss ("NYARIS!"): staying in front of a blocker until the last 2.2 m, clearing a jump by less than 0.3 m, or sliding
  late under a sign. Pays pace and 25 points (times the multiplier). Numbers in `CFG.pace` (`near*`).
- NPC chatter: `src/iso/chatter.js`. Spectators, runners, vendors and drivers say short lines over their heads on near misses,
  pace tiers, hits, running dry, gorengan, district changes, the drivers' moves and now and then in between. Max two bubbles,
  never while paused or on the menu. All lines are in `LINES` at the top of that file.

## Debug

- `` ` `` toggles the debug overlay.
- `window.__game`: `restart()`, `god = true` (no damage), `skipTo(metres)` (e.g. `skipTo(790)` then wait for the finish),
  `update(dt)` advances the simulation one step, `freezeAt(m, lane)`, `validate()` (fairness check), `autoPause = false`
  (the game pauses when the tab is hidden), `gm.state` (menu / playing / paused / results), `off` (the 270 px internal canvas).

Replacing the placeholder art: see `src/sprites/SPRITES.md`.

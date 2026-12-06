// Headless fairness sweep: builds the whole route for 40 seeds (+ the default) and runs the validator at the top speed.
// Usage: node tools/sweep.mjs [--list 0.5]   (lists every row pair whose margin is below the threshold, per seed)
globalThis.window = { innerWidth: 375, innerHeight: 812 };
const { HAZARDS } = await import('../src/game/hazards.js');
await import('../src/iso/tuning.js');
const { CFG } = await import('../src/config.js');
const { buildLevel } = await import('../src/game/levels/build.js');
const { validate } = await import('../src/game/levels/validate.js');
const { ROUTE } = await import('../src/districts/index.js');
const { TOP_SPEED } = await import('../src/iso/tuning.js');
const listIdx = process.argv.indexOf('--list');
const thr = listIdx > 0 ? +process.argv[listIdx + 1] : 0;
let worst = Infinity, bad = 0, wt = null; const seen = new Map();
const l0 = buildLevel(ROUTE, CFG.seed);
console.log(`route ${l0.length} m, finish ${l0.finishZ} m, kmScale ${l0.kmScale.toFixed(3)}, hazards ${l0.hazards.length}`);
for (const d of l0.districts) console.log(`  ${d.id}: ${d.z0}..${d.z1} (${d.z1 - d.z0} m)`);
for (let s = 0; s <= 40; s++) {
  const L = buildLevel(ROUTE, CFG.seed + s);
  const r = validate(L, { quiet: true, speed: TOP_SPEED, threshold: thr });
  if (!r.pass) { bad++; console.log('seed', s, 'FAIL', r.problems.slice(0, 3)); }
  if (r.minSlack < worst) { worst = r.minSlack; wt = r.tightest + ' seed ' + s; }
  for (const t of r.tight || []) { const k = t.key; if (!seen.has(k) || seen.get(k).slack > t.slack) seen.set(k, t); }
}
console.log(`PASS ${41 - bad}/41; tightest margin ${worst.toFixed(3)} s (${wt})`);
if (thr) [...seen.values()].sort((a, b) => a.slack - b.slack).forEach((t) => console.log(t.slack.toFixed(3), t.key));

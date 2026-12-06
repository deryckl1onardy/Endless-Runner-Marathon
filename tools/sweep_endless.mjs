// Endless fairness sweep: every lap variant (laps 0..5) of 41 seeds at the endless top speed (11.7 m/s) plus the telegraph audit at that speed.
globalThis.window = { innerWidth: 375, innerHeight: 812 };
await import('../src/iso/tuning.js');
const { CFG } = await import('../src/config.js');
const { buildLevel } = await import('../src/game/levels/build.js');
const { validate } = await import('../src/game/levels/validate.js');
const { ROUTE } = await import('../src/districts/index.js');
const { telegraphAudit } = await import('../src/iso/audit.js');
const V = 11.7;
let worst = Infinity, wt = '', bad = 0, n = 0, worstLead = Infinity, wl = '';
for (let lap = 0; lap <= 5; lap++) {
  let dens = 0;
  for (let s = 0; s <= 40; s++) {
    const L = buildLevel(ROUTE, CFG.seed + s + lap * 131, { lap });
    dens = L.densified || 0; n++;
    const r = validate(L, { quiet: true, speed: V });
    if (!r.pass) { bad++; console.log('lap', lap, 'seed', s, 'FAIL', r.problems.slice(0, 2)); }
    if (r.minSlack < worst) { worst = r.minSlack; wt = `lap ${lap} seed ${s} ${r.tightest}`; }
    if (s < 6) { const a = telegraphAudit(L, { speed: V }); if (a.worst.lead < worstLead) { worstLead = a.worst.lead; wl = `lap ${lap} seed ${s} ${a.worst.view} ${a.worst.type}@${a.worst.z}`; } }
  }
  console.log(`lap ${lap}: +${dens} hazards on seed ${CFG.seed}-variant`);
}
console.log(`levels ${n}, fail ${bad}, tightest margin ${worst.toFixed(3)} s (${wt}) at ${V} m/s`);
console.log(`audit at ${V} m/s: worst lead ${worstLead} s (${wl})`);

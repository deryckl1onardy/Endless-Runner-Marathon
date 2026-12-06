// Headless telegraph audit (same code as __game.telegraphAudit() in the browser).  node tools/audit.mjs [speed]
globalThis.window = { innerWidth: 375, innerHeight: 812 };
await import('../src/iso/tuning.js');
const { CFG } = await import('../src/config.js');
const { buildLevel } = await import('../src/game/levels/build.js');
const { ROUTE } = await import('../src/districts/index.js');
const { telegraphAudit, reportAudit } = await import('../src/iso/audit.js');
const speed = +process.argv[2] || 11;
let allPass = true;
for (const s of [0, 1, 2, 3, 4, 5]) {
  const res = telegraphAudit(buildLevel(ROUTE, CFG.seed + s), { speed });
  if (s === 0) reportAudit(res); else console.log(`seed ${s}: ${res.pass ? 'PASS' : 'FAIL'} worst ${res.worst.lead} s (${res.worst.view} ${res.worst.type}@${res.worst.z})`);
  allPass = allPass && res.pass;
}
process.exit(allPass ? 0 : 1);

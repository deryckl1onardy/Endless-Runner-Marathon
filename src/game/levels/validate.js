// Fairness checker, run on load in dev. For every hazard row it checks that
//  1. no row blocks all three lanes with something un-jumpable / un-slidable ('full' or moving vehicle),
//  2. from the lanes the runner can be in before a row, at least one safe action chain exists to the next
//     row at MAX speed: lane changes take CFG.move.laneTime each, a jump needs its airtime, a slide its window.
// It is a conservative model: moving hazards block every lane they can occupy.
import { CFG } from '../../config.js';
import { HAZARDS, laneX } from '../hazards.js';

const PLAYER_HALF = CFG.move.halfW - 0.08;
const JUMP_NEED = CFG.move.jumpAir + CFG.move.landTime;          // jump -> next action
const SLIDE_NEED = CFG.move.slideTime + CFG.move.slideRecover;   // slide -> slide
const SLIDE_TO_JUMP = 0.35;                                       // a jump cancels a slide
const REACT = 0.1;                                                // never ask for an action in zero time

// jump+slide in one lane of one row cannot both be satisfied: it counts as blocked
const merge = (cur, r) => (r === 'free' ? cur : cur === 'free' ? r : cur === r && r !== 'block' ? r : 'block');

function requirement(kind) { return kind === 'low' ? 'jump' : kind === 'high' ? 'slide' : kind === 'full' ? 'block' : 'free'; }

// per-lane requirement of one hazard record (lanes -1, 0, 1 -> index 0..2) + z padding
function footprint(h) {
  const req = ['free', 'free', 'free'];
  const mark = (lane, r) => { req[lane + 1] = merge(req[lane + 1], r); };
  const d = HAZARDS[h.type];
  let pad = 0;
  if (h.type === 'pigeons') { for (let l = h.lane; l < h.lane + (h.span || 2); l++) mark(l, 'slide'); return { req, depth: 3.2, pad: 0 }; }
  if (d.move === 'bajaj') { mark(h.lane, 'block'); mark(h.to != null ? h.to : h.lane, 'block'); if (h.then != null) mark(h.then, 'block'); return { req, depth: d.depth, pad: h.then != null ? 12 : 8 }; }
  if (d.move === 'moto' || d.move === 'lion' || d.move === 'crowd') { mark(h.danger != null ? h.danger : 0, 'block'); return { req, depth: d.depth, pad: 6 }; }
  if (d.move === 'cart') pad = 6;
  if (d.pad) pad = d.pad;
  for (let l = -1; l <= 1; l++) {
    if (Math.abs(laneX(l) - laneX(h.lane || 0)) < d.halfW + (d.drift || 0) + PLAYER_HALF) mark(l, requirement(d.kind));
  }
  return { req, depth: d.depth, pad };
}

export function validate(level, opts = {}) {
  const speed = opts.speed || CFG.speed.max;
  const problems = [], notes = [];
  // group hazards into rows (same z within 4 m)
  const rows = [];
  for (const h of level.hazards) {
    if (HAZARDS[h.type].move === 'elbow') continue;                 // never blocks: he only bumps a runner who changes lane into him
    const f = footprint(h);
    const last = rows[rows.length - 1];
    if (last && h.z - last.zMax < 4) {
      last.items.push(h); last.zMax = Math.max(last.zMax, h.z);
      f.req.forEach((r, i) => { last.req[i] = merge(last.req[i], r); });
      last.depth = Math.max(last.depth, f.depth); last.pad = Math.max(last.pad, f.pad);
    } else rows.push({ z: h.z, zMax: h.z, items: [h], req: f.req.slice(), depth: f.depth, pad: f.pad });
  }
  let minGap = Infinity, tightest = null;
  const tight = [];                     // every viable row pair whose margin is under opts.threshold (for the tuning sweep)
  let reach = [true, true, true];       // lanes the runner could be in before the first row
  let prev = null;
  for (const row of rows) {
    const names = row.items.map((i) => i.type).join('+');
    if (row.req.every((r) => r === 'block')) problems.push(`row @${row.z.toFixed(0)}m (${names}) blocks all three lanes`);
    const next = [false, false, false];
    const dt = prev ? Math.max(0, (row.z - prev.z - (prev.depth + row.depth) / 2 - (prev.pad + row.pad) * 0.0)) / speed : Infinity;
    for (let b = 0; b < 3; b++) {
      if (row.req[b] === 'block') continue;
      let ok = !prev;
      if (prev) for (let a = 0; a < 3 && !ok; a++) {
        if (!reach[a]) continue;
        const ra = prev.req[a], rb = row.req[b];
        let need = Math.abs(a - b) * CFG.move.laneTime + REACT;
        if (ra === 'jump' && rb !== 'free') need = Math.max(need, JUMP_NEED);
        else if (ra === 'slide' && rb === 'slide') need = Math.max(need, SLIDE_NEED);
        else if (ra === 'slide' && rb === 'jump') need = Math.max(need, SLIDE_TO_JUMP);
        else if (ra === 'jump' && rb === 'free') need = Math.max(need, 0);
        // a moving hazard needs extra room (its position is uncertain by `pad` metres)
        const slack = dt - need - (prev.pad + row.pad) / speed * 0.5;
        if (slack >= 0) {
          ok = true;
          const pair = `${prev.items.map((i) => i.type).join('+')}@${prev.z.toFixed(0)} -> ${names}@${row.z.toFixed(0)}`;
          if (slack < minGap) { minGap = slack; tightest = pair; }
          if (opts.threshold && slack < opts.threshold) tight.push({ slack, key: pair + ` (lane ${a - 1}->${b - 1})` });
        }
      }
      next[b] = ok;
    }
    if (!next.some(Boolean)) problems.push(`row @${row.z.toFixed(0)}m (${names}) cannot be reached safely from the previous row at ${speed} m/s`);
    reach = next.some(Boolean) ? next : [true, true, true];   // keep going so every problem is listed
    prev = row;
  }
  // deck sanity: nothing hazardous should sit on the walkway lane while it is raised
  for (const dk of level.decks || (level.deck ? [level.deck] : [])) for (const h of level.hazards) {
    if (h.z > dk.z0 && h.z < dk.z1 && (h.lane === 1 || (h.span && h.lane + h.span > 1))) notes.push(`${h.type} at ${h.z.toFixed(0)}m shares the walkway lane (ignored while on the deck)`);
  }
  const pass = problems.length === 0;
  const res = { pass, rows: rows.length, hazards: level.hazards.length, pickups: level.pickups.length, problems, notes, minSlack: minGap, tightest, tight };
  if (!opts.quiet) {
    const head = `[validate] ${pass ? 'PASS' : 'FAIL'} - ${level.name}: ${res.hazards} hazards in ${res.rows} rows, ${res.pickups} pickups; ` +
      `checked at ${speed} m/s, tightest margin ${Number.isFinite(minGap) ? minGap.toFixed(2) + ' s' : 'n/a'}${tightest ? ' (' + tightest + ')' : ''}`;
    if (pass) console.info(head);
    else { console.error(head); problems.forEach((p) => console.error('[validate]   ' + p)); }
    notes.forEach((n) => console.info('[validate]   note: ' + n));
  }
  return res;
}

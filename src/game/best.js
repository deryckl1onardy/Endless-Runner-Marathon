// Best result, persisted in localStorage as {v, distance, score, finish}: distance in metres of the route, score in points,
// `finish` = the finish line's metre mark of the route it was set on. The HUD shows distance scaled so the finish reads
// 42.195 km, so a best from a shorter / longer route is rescaled by finish ratio (the same fraction of the race) instead of
// showing a bogus record when a district is added.
//   classic page : key `lariTerus.best`      (plain metres, one district, never scaled)
//   isometric    : key `lariTerus.best.v2`   (route metres + finish mark). The old unversioned value of the isometric page was
//                  stored in pre-scaling metres under the SAME key as classic, so it is never read as a route result.
let KEY = 'lariTerus.best';
let V2 = false;

// called once by the isometric entry before any screen reads the best
export function useRouteBest() { KEY = 'lariTerus.best.v2'; V2 = true; }

export function loadBest(finish = 0) {
  try {
    const b = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (b && typeof b.distance === 'number' && isFinite(b.distance) && b.distance >= 0) {
      if (V2) {
        if (b.v !== 2 || !(b.finish > 0)) return { distance: 0, score: 0 };       // anything not written by this version: ignore
        const k = finish > 0 ? finish / b.finish : 1;
        return { distance: b.distance * k, score: b.score || 0 };
      }
      return { distance: b.distance, score: b.score || 0 };
    }
  } catch (e) { /* ignore */ }
  return { distance: 0, score: 0 };
}

// Returns {best, record, prev}: record is true when distance or score beat the saved best.
export function submitResult(distance, score, finish = 0) {
  const prev = loadBest(finish);
  const record = distance > prev.distance + 0.5 || score > prev.score;
  const best = { distance: Math.max(prev.distance, distance), score: Math.max(prev.score, score) };
  try {
    const out = V2 ? { v: 2, ...best, finish: finish || 1 } : best;
    localStorage.setItem(KEY, JSON.stringify(out));
  } catch (e) { /* storage unavailable */ }
  return { best, record, prev };
}

// Endless: the furthest total distance (metres of the route, laps added up), kept apart from the marathon record.
const EKEY = 'lariTerus.endless.v1';
export function loadEndless(finish = 0) {
  try {
    const b = JSON.parse(localStorage.getItem(EKEY) || 'null');
    if (b && b.v === 1 && isFinite(b.distance) && b.distance >= 0 && b.finish > 0) return { distance: b.distance * (finish > 0 ? finish / b.finish : 1), score: b.score || 0 };
  } catch (e) { /* ignore */ }
  return { distance: 0, score: 0 };
}
export function submitEndless(distance, score, finish = 0) {
  const prev = loadEndless(finish);
  const record = distance > prev.distance + 0.5;
  const best = { distance: Math.max(prev.distance, distance), score: Math.max(prev.score, score) };
  try { localStorage.setItem(EKEY, JSON.stringify({ v: 1, ...best, finish: finish || 1 })); } catch (e) { /* storage unavailable */ }
  return { best, record, prev };
}

// Loads Aseprite "Hash" exports from /sprites/<name>.png + .json. When either is missing,
// falls back to the code-drawn placeholder in ./placeholder/<name>.js (same JSON shape).
const placeholders = import.meta.glob('./placeholder/*.js');
const sheets = new Map();

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image failed: ' + url));
    img.src = url;
  });
}

function buildSheet(name, image, json, source) {
  const entries = Array.isArray(json.frames)
    ? json.frames.map((f, i) => [f.filename || `${name} ${i}.aseprite`, f])
    : Object.entries(json.frames);
  const frames = entries.map(([key, f], index) => ({
    name: key, index, image,
    x: f.frame.x, y: f.frame.y, w: f.frame.w, h: f.frame.h,
    duration: f.duration || 100,
  }));
  const byName = new Map(frames.map((f) => [f.name, f]));
  const tags = new Map();
  for (const t of (json.meta && json.meta.frameTags) || []) {
    let idx = [];
    for (let i = t.from; i <= t.to; i++) idx.push(i);
    if (t.direction === 'reverse') idx.reverse();
    else if (t.direction === 'pingpong' && idx.length > 2) idx = idx.concat(idx.slice(1, -1).reverse());
    const seq = idx.map((i) => frames[i]);
    tags.set(t.name, { name: t.name, seq, total: seq.reduce((s, f) => s + f.duration, 0) });
  }
  return { name, image, frames, byName, tags, source };
}

export async function loadSheet(name) {
  const base = import.meta.env.BASE_URL || '/';
  let sheet = null;
  try {
    const jr = await fetch(`${base}sprites/${name}.json`);
    if (!jr.ok) throw new Error('json ' + jr.status);
    const json = await jr.json(); // dev servers answer missing files with index.html -> throws here
    const image = await loadImage(`${base}sprites/${name}.png`);
    sheet = buildSheet(name, image, json, 'file');
  } catch (e) {
    const loader = placeholders[`./placeholder/${name}.js`];
    if (!loader) throw new Error(`No art and no placeholder for sheet "${name}"`);
    const mod = await loader();
    const { image, json } = mod.default.build();
    sheet = buildSheet(name, image, json, 'placeholder');
  }
  console.info(`[atlas] ${name}: ${sheet.source} (${sheet.frames.length} frames, ${sheet.tags.size} tags)`);
  sheets.set(name, sheet);
  return sheet;
}

export async function loadSheets(names) {
  await Promise.all(names.map(loadSheet));
  return sheets;
}

export const getSheet = (name) => sheets.get(name);

// Returns the frame object {image,x,y,w,h,duration,index} for a tag (animated by timeMs)
// or a single named frame. `fps` overrides per-frame durations when given.
export function getFrame(sheetName, tagOrFrame, timeMs = 0, fps = 0) {
  const s = sheets.get(sheetName);
  if (!s) throw new Error('sheet not loaded: ' + sheetName);
  const tag = s.tags.get(tagOrFrame);
  if (tag) {
    const n = tag.seq.length;
    if (n === 1) return tag.seq[0];
    if (fps > 0) return tag.seq[Math.floor((timeMs / 1000) * fps) % n];
    let t = ((timeMs % tag.total) + tag.total) % tag.total;
    for (let i = 0; i < n; i++) {
      t -= tag.seq[i].duration;
      if (t < 0) return tag.seq[i];
    }
    return tag.seq[n - 1];
  }
  const f = s.byName.get(tagOrFrame) || s.byName.get(`${tagOrFrame}.aseprite`) || s.byName.get(`${s.name} ${tagOrFrame}.aseprite`);
  if (!f) throw new Error(`frame/tag "${tagOrFrame}" not in sheet ${sheetName}`);
  return f;
}

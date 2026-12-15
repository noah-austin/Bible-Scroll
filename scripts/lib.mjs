// Shared helpers: reference parsing and verse lookup.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FULL = path.join(ROOT, 'data/nasb.full.json');
const SUBSET = path.join(ROOT, 'data/verses.json');

export const hasFull = fs.existsSync(FULL);
// Full text when available locally, otherwise the committed subset of quoted verses.
export const bible = JSON.parse(fs.readFileSync(hasFull ? FULL : SUBSET, 'utf8'));

const ALIASES = { Psalm: 'Psalms', 'Song of Songs': 'Song of Solomon', Revelations: 'Revelation' };

// "Mark 1:1", "Mark 1:1-8", "Mark 1:40-2:5", "Mark 4" (whole chapter)
export function parseRef(ref) {
  const m = /^(.+?)\s+(\d+)(?::(\d+)(?:\s*[-–]\s*(?:(\d+):)?(\d+))?)?$/.exec(ref.trim());
  if (!m) throw new Error(`Unparseable reference: "${ref}"`);
  const book = ALIASES[m[1]] || m[1];
  if (!bible[book]) throw new Error(`Unknown book in "${ref}"`);
  const c1 = +m[2];
  if (!bible[book][c1]) throw new Error(`No such chapter in "${ref}"`);
  if (!m[3]) return { book, c1, v1: 1, c2: c1, v2: Object.keys(bible[book][c1]).length };
  const v1 = +m[3];
  const c2 = m[4] ? +m[4] : c1;
  const v2 = m[5] ? +m[5] : v1;
  if (c2 < c1 || (c2 === c1 && v2 < v1)) throw new Error(`Backwards range in "${ref}"`);
  return { book, c1, v1, c2, v2 };
}

// Returns [{ c, v, t }] for every verse in the reference.
export function verses(ref) {
  const { book, c1, v1, c2, v2 } = parseRef(ref);
  const out = [];
  for (let c = c1; c <= c2; c++) {
    const ch = bible[book][c];
    if (!ch) throw new Error(`No such chapter in "${ref}"`);
    const from = c === c1 ? v1 : 1;
    const to = c === c2 ? v2 : Object.keys(ch).length;
    for (let v = from; v <= to; v++) {
      if (ch[v] === undefined) throw new Error(`Verse ${book} ${c}:${v} not available (from "${ref}")`);
      out.push({ c, v, t: ch[v] });
    }
  }
  return out;
}

export const wordCount = (s) => s.trim().split(/\s+/).filter(Boolean).length;

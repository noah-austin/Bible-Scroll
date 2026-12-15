#!/usr/bin/env node
// Validates content/paths/**, resolves Scripture references to NASB text, and writes
// public/feed.json (what the app loads) plus data/verses.json (the committed subset of verses).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, hasFull, parseRef, verses, wordCount } from './lib.mjs';

const TRACKS = ['scripture', 'doctrine', 'apologetics', 'history', 'voices', 'practice'];
const TEXT_TYPES = ['context', 'word', 'thread', 'misread', 'person', 'story', 'doctrine', 'objection', 'history', 'practice'];
const REQUIRED = {
  passage: ['ref', 'title'],
  word: ['title', 'body', 'term', 'lang', 'gloss'],
  thread: ['title', 'body', 'refs'],
  misread: ['title', 'body', 'refs'],
  doctrine: ['title', 'body', 'refs'],
  quote: ['text', 'author', 'work', 'location'],
  recall: ['question', 'options', 'answer', 'explain'],
  pause: ['body'],
};
for (const t of TEXT_TYPES) REQUIRED[t] ||= ['title', 'body'];
const MAX_PASSAGE_WORDS = 170, MIN_BODY = 20, MAX_BODY = 95, MAX_TITLE = 60;

const errors = [];
const used = {}; // book -> chapter -> verse -> text
const seenIds = new Set();

function resolve(ref, where) {
  try {
    const { book } = parseRef(ref);
    const vs = verses(ref);
    for (const { c, v, t } of vs) {
      // The source PDF is not a clean NASB 1995: some verses carry older wording or lost lines.
      // Refuse to publish any verse that shows the tell-tale signs.
      if (/\b(Thou|Thee|Thy|Thine|hast|wilt|didst)\b/.test(t) || /\b[A-Z]\d+\b/.test(t) || t.split('{').length !== t.split('}').length)
        throw new Error(`${book} ${c}:${v} looks defective in the source text (from "${ref}") - cite a different verse`);
      ((used[book] ||= {})[c] ||= {})[v] = t;
    }
    return { ref, book, verses: vs };
  } catch (e) {
    errors.push(`${where}: ${e.message}`);
    return null;
  }
}

function checkSlide(s, where) {
  const req = REQUIRED[s.type];
  if (!req) return errors.push(`${where}: unknown slide type "${s.type}"`);
  for (const f of req) if (s[f] === undefined || s[f] === '' || (Array.isArray(s[f]) && !s[f].length)) errors.push(`${where}: ${s.type} slide missing "${f}"`);
  if (s.title && s.title.length > MAX_TITLE) errors.push(`${where}: title over ${MAX_TITLE} chars`);
  if (s.body && s.type !== 'quote' && s.type !== 'pause') {
    const n = wordCount(s.body);
    if (n < MIN_BODY || n > MAX_BODY) errors.push(`${where}: body is ${n} words (want ${MIN_BODY}-${MAX_BODY})`);
  }
  if (s.type === 'pause' && s.body && wordCount(s.body) > 60) errors.push(`${where}: pause over 60 words`);
  if (s.type === 'quote' && s.text && wordCount(s.text) > 80) errors.push(`${where}: quote over 80 words`);
  if (s.type === 'recall') {
    if (!Array.isArray(s.options) || s.options.length < 3 || s.options.length > 4) errors.push(`${where}: recall needs 3-4 options`);
    else if (!Number.isInteger(s.answer) || s.answer < 0 || s.answer >= s.options.length) errors.push(`${where}: recall answer index out of range`);
  }
  const out = { ...s };
  if (s.type === 'passage' && s.ref) {
    const r = resolve(s.ref, where);
    if (r) {
      const n = wordCount(r.verses.map((x) => x.t).join(' '));
      if (n > MAX_PASSAGE_WORDS) errors.push(`${where}: passage ${s.ref} is ${n} words (max ${MAX_PASSAGE_WORDS}) - split it`);
      out.verses = r.verses;
    }
  }
  if (s.refs) {
    if (!Array.isArray(s.refs)) errors.push(`${where}: refs must be an array`);
    else out.refs = s.refs.map((r) => resolve(r, where)).filter(Boolean).map((r) => ({ ref: r.ref, verses: r.verses }));
  }
  return out;
}

const pathsDir = path.join(ROOT, 'content/paths');
const feed = { built: new Date().toISOString().slice(0, 10), paths: [] };
for (const dir of fs.readdirSync(pathsDir).sort()) {
  const pj = path.join(pathsDir, dir, 'path.json');
  if (!fs.existsSync(pj)) continue;
  const meta = JSON.parse(fs.readFileSync(pj, 'utf8'));
  if (meta.id !== dir) errors.push(`${dir}/path.json: id must equal directory name`);
  if (!TRACKS.includes(meta.track)) errors.push(`${dir}/path.json: unknown track "${meta.track}"`);
  const out = { id: meta.id, title: meta.title, track: meta.track, description: meta.description, order: meta.order ?? 99, parts: [] };
  for (const part of meta.parts) {
    const file = path.join(pathsDir, dir, `${part}.json`);
    if (!fs.existsSync(file)) { errors.push(`${dir}/${part}.json: listed in path.json but missing`); continue; }
    let data;
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { errors.push(`${dir}/${part}.json: invalid JSON (${e.message})`); continue; }
    const cards = [];
    for (const card of data.cards || []) {
      const where = `${dir}/${part}.json ${card.id}`;
      if (!card.id || seenIds.has(card.id)) errors.push(`${where}: missing or duplicate id`);
      seenIds.add(card.id);
      if (!Array.isArray(card.slides) || !card.slides.length) { errors.push(`${where}: no slides`); continue; }
      if (card.slides.length > 5) errors.push(`${where}: more than 5 slides`);
      cards.push({ id: card.id, slides: card.slides.map((s, i) => checkSlide(s, `${where} slide ${i + 1}`)) });
    }
    out.parts.push({ id: part, title: data.title, cards });
  }
  feed.paths.push(out);
}
feed.paths.sort((a, b) => a.order - b.order);

if (errors.length) {
  console.error(`${errors.length} problem(s):\n` + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}
fs.writeFileSync(path.join(ROOT, 'public/feed.json'), JSON.stringify(feed));
if (hasFull) fs.writeFileSync(path.join(ROOT, 'data/verses.json'), JSON.stringify(used));
const nCards = feed.paths.reduce((n, p) => n + p.parts.reduce((m, x) => m + x.cards.length, 0), 0);
console.log(`OK: ${feed.paths.length} paths, ${nCards} cards -> public/feed.json`);

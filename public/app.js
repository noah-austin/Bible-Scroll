// Bible Scroll — a swipe feed that teaches. No framework, no build step for the client.
const PORTION = 12; // cards in a day's portion before the stopping point
const MIX_PATTERN = [0, 0, 1, 0, 0, 2]; // path order indexes, repeated
const KEY = 'bible-scroll:v1';

const LABELS = {
  passage: 'Scripture', context: 'Context', word: 'Word study', thread: 'Thread', misread: 'Commonly misread',
  person: 'Who & where', story: 'The big story', doctrine: 'Doctrine', objection: 'Objection',
  history: 'Church history', practice: 'Practice', quote: 'Voices', recall: 'Recall', pause: 'Pause',
};
const ACCENT = {
  passage: 'scripture', context: 'scripture', word: 'scripture', thread: 'scripture', misread: 'scripture',
  person: 'scripture', story: 'scripture', doctrine: 'doctrine', objection: 'apologetics',
  history: 'history', practice: 'practice', quote: 'voices', recall: 'doctrine', pause: 'practice',
};
const TRACK_NAMES = { scripture: 'Scripture', doctrine: 'Doctrine', apologetics: 'Apologetics', history: 'Church history', voices: 'Voices', practice: 'Practice' };
const ICONS = {
  home: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M6 4h12v17l-6-4-6 4z"/></svg>',
};

const app = document.getElementById('app');
const sheet = document.getElementById('sheet');
let feedData, flat = {}, byId = {};

// ---------- state ----------
const today = () => new Date().toLocaleDateString('en-CA');
const state = Object.assign({ ptr: {}, saved: [], recall: {}, day: { date: today(), seen: [] } }, load());
if (state.day.date !== today()) state.day = { date: today(), seen: [] };
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function persist() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ } }

// ---------- text helpers ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rich = (s) => esc(s).split(/\n\s*\n/).map((p) => `<p>${p.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>')}</p>`).join('');
// NASB notation: {supplied words} -> italics, * (historical present marker) dropped.
// Runs of capitals (Old Testament quotations, "LORD") are set in small caps, as in print editions.
const verseText = (t) => esc(t.replace(/`/g, '‘').replace(/(\S)'/g, '$1’')).replace(/\{([^}]*)\}/g, '<i>$1</i>').replace(/\*(?=\w)/g, '')
  .replace(/\b([A-Z])([A-Z]+(?:[\s,;:'’-]+[A-Z]+)*)\b/g, '$1<span class="sc">$2</span>');
function scriptureHtml(verses) {
  const words = verses.reduce((n, v) => n + v.t.split(/\s+/).length, 0);
  const size = words <= 55 ? 's' : words <= 110 ? 'm' : 'l';
  let lastC = verses[0]?.c;
  const body = verses.map((v) => {
    const num = v.c !== lastC ? `${v.c}:${v.v}` : v.v;
    lastC = v.c;
    return `<sup>${num}</sup>${verseText(v.t)}`;
  }).join(' ');
  return `<p class="scripture ${size}">${body}</p>`;
}

// ---------- slides ----------
function refsHtml(refs) {
  if (!refs?.length) return '';
  return `<div class="refs">${refs.map((r) => `<button class="ref" data-ref="${esc(r.ref)}">${esc(r.ref)}</button>`).join('')}</div>`;
}
function slideHtml(s, cardId) {
  const accent = `style="--accent: var(--${ACCENT[s.type] || 'scripture'})"`;
  const label = `<div class="label">${LABELS[s.type] || ''}</div>`;
  let inner;
  switch (s.type) {
    case 'passage':
      inner = `${label}<p class="passage-title">${esc(s.title)}</p>${scriptureHtml(s.verses)}<div class="cite"><b>${esc(s.ref)}</b> · NASB</div>`;
      break;
    case 'word':
      inner = `${label}<p class="term">${esc(s.term)}</p><p class="gloss">${esc(s.lang)} · “${esc(s.gloss)}”</p><h2>${esc(s.title)}</h2><div class="body">${rich(s.body)}</div>${refsHtml(s.refs)}`;
      break;
    case 'quote':
      inner = `${label}<blockquote class="${s.text.length > 220 ? 'long' : ''}">“${esc(s.text)}”</blockquote><div class="attrib"><b>${esc(s.author)}</b><br>${esc(s.work)}, ${esc(s.location)}${s.year ? ` (${esc(s.year)})` : ''}</div>${s.body ? `<div class="framing">${esc(s.body)}</div>` : ''}${refsHtml(s.refs)}`;
      break;
    case 'recall': {
      const done = state.recall[cardId];
      inner = `${label}<h2>${esc(s.question)}</h2><div class="options" data-recall="${esc(cardId)}">${s.options.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div><div class="explain" hidden>${esc(s.explain)}</div>${refsHtml(s.refs)}`;
      if (done) queueMicrotask(() => revealRecall(cardId, done.pick));
      break;
    }
    case 'pause':
      inner = `${label}<div class="body">${rich(s.body)}</div>`;
      break;
    default:
      inner = `${label}<h2>${esc(s.title)}</h2><div class="body">${rich(s.body)}</div>${refsHtml(s.refs)}`;
  }
  return `<div class="slide ${s.type}" ${accent}><div class="inner">${inner}</div></div>`;
}
function cardHtml(card) {
  const n = card.slides.length;
  const dots = n > 1 ? `<div class="dots">${card.slides.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div><div class="deeper">go deeper →</div>` : '';
  return `<div class="slides">${card.slides.map((s) => slideHtml(s, card.id)).join('')}</div>${dots}`;
}
function revealRecall(cardId, pick) {
  const box = app.querySelector(`[data-recall="${CSS.escape(cardId)}"]`);
  if (!box) return;
  const answer = byId[cardId].card.slides.find((s) => s.type === 'recall').answer;
  box.querySelectorAll('.opt').forEach((b, i) => {
    b.disabled = true;
    if (i === answer) b.classList.add('right');
    else if (i === pick) b.classList.add('wrong');
  });
  box.nextElementSibling.hidden = false;
}

// ---------- feed construction ----------
// A feed is a list of items: { kind: 'card' | 'part' | 'portion' | 'end' | 'review', ... }
function pathItems(p) {
  const items = [];
  let lastPart = -1;
  flat[p.id].forEach((entry, idx) => {
    if (entry.partIdx !== lastPart) { items.push({ kind: 'part', path: p, part: p.parts[entry.partIdx], n: entry.partIdx + 1 }); lastPart = entry.partIdx; }
    items.push({ kind: 'card', path: p, idx, ...entry });
  });
  items.push({ kind: 'end', path: p });
  return items;
}
function mixItems() {
  const items = [];
  const ptr = Object.fromEntries(feedData.paths.map((p) => [p.id, state.ptr[p.id] || 0]));
  // Recall cards missed on an earlier day come back first.
  Object.entries(state.recall).filter(([id, r]) => !r.ok && r.date < today() && byId[id]).slice(0, 2)
    .forEach(([id]) => items.push({ kind: 'card', review: true, ...byId[id] }));
  let stalled = 0;
  for (let i = 0; items.length < 80 && stalled < MIX_PATTERN.length; i++) {
    const p = feedData.paths[MIX_PATTERN[i % MIX_PATTERN.length] % feedData.paths.length];
    const entry = flat[p.id][ptr[p.id]];
    if (!entry) { stalled++; continue; }
    stalled = 0;
    items.push({ kind: 'card', path: p, idx: ptr[p.id]++, ...entry });
  }
  items.push({ kind: 'end', mix: true });
  return items;
}
function withPortion(items, startAt) {
  const left = PORTION - state.day.seen.length;
  if (left <= 0) return items;
  let count = 0;
  for (let i = startAt; i < items.length; i++) {
    if (items[i].kind !== 'card') continue;
    if (++count === left && items[i + 1]?.kind !== 'end') { items.splice(i + 1, 0, { kind: 'portion' }); break; }
  }
  return items;
}
function stopHtml(item) {
  switch (item.kind) {
    case 'card': return cardHtml(item.card);
    case 'part': return `<div class="slides"><div class="slide center" style="--accent: var(--${item.path.track})"><div class="inner"><div class="label">${esc(item.path.title)} · Part ${item.n}</div><h2>${esc(item.part.title)}</h2><p>${item.part.cards.length} cards</p></div></div></div>`;
    case 'portion': return `<div class="slides"><div class="slide center"><div class="inner"><div class="label">Today’s portion</div><h2>That’s today’s portion.</h2><p>${PORTION} cards read. A good place to stop and let it settle — or keep going if you have the time.</p><button class="pill" data-go="#/">Done for today</button><p style="margin-top:18px">or keep scrolling</p></div></div></div>`;
    case 'end': return `<div class="slides"><div class="slide center"><div class="inner"><div class="label">${item.mix ? 'All caught up' : 'Path complete'}</div><h2>${item.mix ? 'You’ve reached the end of today’s mix.' : esc(item.path.title) + ' — finished.'}</h2><p>${item.mix ? 'Come back tomorrow, or pick a path to go deeper.' : 'Well done. Pick another path, or come back to this one any time.'}</p><button class="pill" data-go="#/">Back to paths</button></div></div></div>`;
  }
}

// ---------- views ----------
function home() {
  const total = (p) => flat[p.id].length;
  const paths = feedData.paths.map((p) => {
    const done = Math.min(state.ptr[p.id] || 0, total(p));
    return `<button class="path" style="--accent: var(--${p.track})" data-go="#/p/${p.id}">
      <span class="kicker">${TRACK_NAMES[p.track]}</span><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p>
      <div class="bar"><i style="width:${total(p) ? (100 * done) / total(p) : 0}%"></i></div>
      <small>${done ? `${done} of ${total(p)} cards` : `${total(p)} cards · ${p.parts.length} part${p.parts.length === 1 ? '' : 's'}`}</small></button>`;
  }).join('');
  const seen = state.day.seen.length;
  app.innerHTML = `<div class="page">
    <h1 class="brand">Bible Scroll</h1>
    <p class="tagline">Put down the feed. Learn the faith, one swipe at a time.</p>
    <button class="mix-btn" data-go="#/mix"><b>Today’s mix</b><span>${seen ? `${seen} card${seen === 1 ? '' : 's'} read today · ` : ''}A blend of every path, picking up where you left off</span></button>
    <p class="section-label">Paths</p>${paths}
    <div class="links"><button data-go="#/saved">Saved (${state.saved.length})</button><button data-go="#/about">About</button></div>
  </div>`;
}
function saved() {
  const rows = state.saved.filter((id) => byId[id]).map((id) => {
    const { card, path } = byId[id];
    const s = card.slides[0];
    return `<button class="saved-item" style="--accent: var(--${ACCENT[s.type]})" data-go="#/p/${path.id}/${id}"><span class="kicker">${LABELS[s.type]} · ${esc(path.title)}</span><div>${esc(s.title || s.question || s.ref || s.text || s.body).slice(0, 90)}</div></button>`;
  }).join('');
  app.innerHTML = `<div class="page"><button class="back" data-go="#/">← Paths</button><h2>Saved</h2>${rows || '<p class="empty">Nothing saved yet. Tap the bookmark on any card to keep it here.</p>'}</div>`;
}
function about() {
  app.innerHTML = `<div class="page"><button class="back" data-go="#/">← Paths</button><h2>About</h2><div class="prose">
    <p>Bible Scroll is built to replace the endless feed with something worth your attention: Scripture read in context, the teachings of the Christian faith, honest answers to hard questions, and voices from two thousand years of the church.</p>
    <p>Swipe up for the next card. Swipe sideways on a card to go deeper. Tap any reference to read the passage. After ${PORTION} cards the app tells you that’s today’s portion — stopping is part of the design.</p>
    <p>Your progress and saved cards are stored only on this device.</p>
    <p>Scripture quotations taken from the (NASB®) New American Standard Bible®, Copyright © 1960, 1971, 1977, 1995 by The Lockman Foundation. Used by permission. All rights reserved. lockman.org</p>
  </div></div>`;
}

let cleanup = null;
function feed(items, startIndex, title) {
  app.innerHTML = `<div class="progress"><i></i></div>
    <div class="topbar"><button class="icon-btn" data-go="#/" aria-label="Back to paths">${ICONS.home}</button><div class="where"></div><button class="icon-btn" id="save" aria-label="Save card">${ICONS.save}</button></div>
    <div class="nav-arrows"><button data-nav="-1" aria-label="Previous card">↑</button><button data-nav="1" aria-label="Next card">↓</button></div>
    <div class="feed">${items.map((_, i) => `<section class="stop" data-i="${i}"></section>`).join('')}</div>`;
  const el = app.querySelector('.feed');
  const stops = [...el.children];
  const where = app.querySelector('.where');
  const bar = app.querySelector('.progress i');
  const saveBtn = app.querySelector('#save');
  let current = -1;

  const fill = (i) => {
    const stop = stops[i];
    if (!stop || stop.dataset.filled) return;
    stop.dataset.filled = '1';
    stop.innerHTML = stopHtml(items[i]);
    const slides = stop.querySelector('.slides');
    // On short screens, scale a slide's content down until it fits (to a floor; beyond that it scrolls).
    for (const sl of stop.querySelectorAll('.slide')) {
      const inner = sl.firstElementChild;
      for (let z = 0.95; sl.scrollHeight > sl.clientHeight + 1 && z >= 0.72; z -= 0.04) inner.style.zoom = z;
    }
    const dots = stop.querySelectorAll('.dots i');
    if (dots.length) slides.addEventListener('scroll', () => {
      const k = Math.round(slides.scrollLeft / slides.clientWidth);
      dots.forEach((d, j) => d.classList.toggle('on', j === k));
      stop.querySelector('.deeper').style.opacity = k ? 0 : 1;
    }, { passive: true });
  };
  const activate = (i) => {
    if (i === current) return;
    current = i;
    for (let j = i - 2; j <= i + 3; j++) if (j >= 0) fill(j);
    const item = items[i];
    const isCard = item.kind === 'card';
    saveBtn.style.visibility = isCard ? 'visible' : 'hidden';
    if (isCard) {
      saveBtn.classList.toggle('on', state.saved.includes(item.card.id));
      where.textContent = item.review ? 'From earlier' : `${item.path.title} · ${item.path.parts[item.partIdx].title}`;
      if (!item.review) state.ptr[item.path.id] = Math.max(state.ptr[item.path.id] || 0, item.idx + 1);
      if (!state.day.seen.includes(item.card.id)) state.day.seen.push(item.card.id);
      persist();
    } else where.textContent = title;
    bar.style.width = `${(100 * (i + 1)) / items.length}%`;
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) activate(+e.target.dataset.i);
  }, { root: el, threshold: 0.6 });
  stops.forEach((s) => io.observe(s));

  fill(startIndex);
  stops[startIndex].scrollIntoView();
  activate(startIndex);

  const go = (d) => stops[current + d]?.scrollIntoView({ behavior: 'smooth' });
  const side = (d) => { const s = stops[current].querySelector('.slides'); s?.scrollBy({ left: d * s.clientWidth, behavior: 'smooth' }); };
  const onKey = (e) => {
    if (!sheet.hidden) { if (e.key === 'Escape') sheet.hidden = true; return; }
    const map = { ArrowDown: () => go(1), ArrowUp: () => go(-1), ' ': () => go(1), ArrowRight: () => side(1), ArrowLeft: () => side(-1) };
    if (map[e.key]) { e.preventDefault(); map[e.key](); }
  };
  document.addEventListener('keydown', onKey);
  app.querySelector('.nav-arrows').addEventListener('click', (e) => { const d = e.target.dataset.nav; if (d) go(+d); });
  saveBtn.addEventListener('click', () => {
    const id = items[current].card?.id;
    if (!id) return;
    state.saved = state.saved.includes(id) ? state.saved.filter((x) => x !== id) : [id, ...state.saved];
    saveBtn.classList.toggle('on', state.saved.includes(id));
    persist();
  });
  cleanup = () => { io.disconnect(); document.removeEventListener('keydown', onKey); };
}

// ---------- global interactions ----------
app.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) { location.hash = go.dataset.go; return; }
  const ref = e.target.closest('.ref');
  if (ref) return openRef(ref);
  const opt = e.target.closest('.opt');
  if (opt && !opt.disabled) {
    const id = opt.parentElement.dataset.recall;
    const pick = +opt.dataset.i;
    const answer = byId[id].card.slides.find((s) => s.type === 'recall').answer;
    state.recall[id] = { ok: pick === answer, pick, date: today() };
    persist();
    revealRecall(id, pick);
  }
});
function openRef(btn) {
  const stop = btn.closest('.stop');
  const item = currentItems[+stop.dataset.i];
  const found = item.card.slides.flatMap((s) => s.refs || []).find((r) => r.ref === btn.dataset.ref);
  if (!found) return;
  sheet.querySelector('.sheet-body').innerHTML = `<h4>${esc(found.ref)}</h4>${scriptureHtml(found.verses).replace(/scripture [sml]/, 'scripture')}<div class="cite">New American Standard Bible (NASB 1995)</div>`;
  sheet.hidden = false;
}
sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('.sheet-close')) sheet.hidden = true; });

// ---------- router ----------
let currentItems = [];
function route() {
  cleanup?.(); cleanup = null; sheet.hidden = true;
  const [, view, a, b] = location.hash.split('/');
  if (view === 'p' && flat[a]) {
    const p = feedData.paths.find((x) => x.id === a);
    let items = pathItems(p);
    const target = b && byId[b] ? byId[b].idx : Math.min(state.ptr[a] ? state.ptr[a] - 1 : -1, flat[a].length - 1);
    let start = target < 0 ? 0 : items.findIndex((it) => it.kind === 'card' && it.idx === target);
    items = withPortion(items, start);
    currentItems = items;
    return feed(items, start, p.title);
  }
  if (view === 'mix') { currentItems = withPortion(mixItems(), 0); return feed(currentItems, 0, 'Today’s mix'); }
  if (view === 'saved') return saved();
  if (view === 'about') return about();
  home();
}

fetch('feed.json').then((r) => r.json()).then((data) => {
  feedData = data;
  for (const p of data.paths) {
    flat[p.id] = [];
    p.parts.forEach((part, partIdx) => part.cards.forEach((card) => {
      const entry = { card, partIdx, path: p, idx: flat[p.id].length };
      flat[p.id].push({ card, partIdx });
      byId[card.id] = entry;
    }));
  }
  window.addEventListener('hashchange', route);
  route();
}).catch(() => { app.innerHTML = '<div class="page"><p class="empty">Could not load content. Check your connection and reload.</p></div>'; });

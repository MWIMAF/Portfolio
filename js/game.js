// The game layer: exploration XP, achievements, the quest log tabs, level views, the balancing
// demo and the recruiter view. Progress is cosmetic and lives in localStorage; nothing is locked.

const KEY = 'wima-portfolio-v1';
const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// ---------------------------------------------------------------- state
const XP = { section: 10, quest: 10, level: 15, ach: 25 };
const SECTIONS = $$('[data-xp-section]').map((s) => s.id);
const QUESTS = $$('[data-quest]').map((b) => b.dataset.quest);
const LEVELS = $$('dialog.lv').map((d) => d.id.replace('lv-', ''));
const ACHS = $$('[data-ach]').map((li) => li.dataset.ach);
const MAX = SECTIONS.length * XP.section + QUESTS.length * XP.quest + LEVELS.length * XP.level + ACHS.length * XP.ach;

function load() {
  try { return Object.assign({ done: [] }, JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch { return { done: [] }; }
}
let state = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
const has = (id) => state.done.includes(id);

function xpOf(id) {
  const kind = id.split(':')[0];
  return XP[kind] || 0;
}
function total() { return state.done.reduce((n, id) => n + xpOf(id), 0); }

function render(gained) {
  const xp = total();
  const lv = Math.min(5, Math.floor(xp / 80) + 1);
  const pct = Math.round((xp / MAX) * 100) + '%';
  $$('[data-xp-level]').forEach((el) => { el.textContent = 'Lv ' + lv; });
  $$('[data-xp-fill]').forEach((el) => { el.style.setProperty('--xp', pct); });
  $$('[data-xp-text]').forEach((el) => { el.textContent = `${xp} of ${MAX} XP`; });
  const bar = $('[data-xp-bar]');
  if (bar) { bar.setAttribute('aria-valuemax', MAX); bar.setAttribute('aria-valuenow', xp); }
  $$('[data-ach]').forEach((li) => li.classList.toggle('is-on', has('ach:' + li.dataset.ach)));
  $$('[data-quest]').forEach((b) => b.classList.toggle('is-read', has('quest:' + b.dataset.quest)));
  $$('.level[data-open-level]').forEach((c) => c.classList.toggle('is-cleared', has('level:' + c.dataset.openLevel)));
  if (gained) {
    const pill = $('.xp-pill');
    if (pill) { pill.classList.remove('is-gain'); void pill.offsetWidth; pill.classList.add('is-gain'); }
  }
}

function announce(text) {
  const s = $('[data-xp-status]');
  if (s) s.textContent = text;
}

function earn(id) {
  if (has(id)) return false;
  state.done.push(id);
  checkAchievements();
  save();
  render(true);
  return true;
}

function unlock(ach) {
  const id = 'ach:' + ach;
  if (has(id)) return;
  state.done.push(id);
  const li = $(`[data-ach="${ach}"]`);
  announce('Achievement unlocked: ' + (li ? li.textContent.trim() : ach));
}

function checkAchievements() {
  if (state.done.filter((d) => d.startsWith('quest:')).length >= 3) unlock('quests');
  if (LEVELS.every((l) => has('level:' + l))) unlock('levels');
}

$('[data-xp-reset]')?.addEventListener('click', () => {
  state = { done: [] };
  save();
  render(false);
  announce('Progress reset.');
});

// ---------------------------------------------------------------- sections seen
if ('IntersectionObserver' in window) {
  const timers = new Map();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const id = e.target.id;
      if (e.isIntersecting) {
        timers.set(id, setTimeout(() => {
          earn('section:' + id);
          if (id === 'research' && !has('ach:research')) { unlock('research'); save(); render(true); }
        }, 1200));
      } else { clearTimeout(timers.get(id)); }
    }
  }, { threshold: 0.4 });
  SECTIONS.forEach((id) => io.observe(document.getElementById(id)));
}

// ---------------------------------------------------------------- quest log (tabs, click and arrow keys)
const tabs = $$('.quest-tab');
function selectQuest(tab, focus) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
  if (focus) tab.focus();
  earn('quest:' + tab.dataset.quest);
}
const scrollToEl = (el) => el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
// on a narrow screen the panel sits under the whole list, so a tap has to bring it into view
const questsStacked = () => $('.quests__panels').getBoundingClientRect().top >= $('.quests__list').getBoundingClientRect().bottom;
tabs.forEach((t, i) => {
  t.addEventListener('click', () => { selectQuest(t); if (questsStacked()) scrollToEl($('.quests__panels')); });
  t.addEventListener('keydown', (e) => {
    const k = e.key;
    let n = null;
    if (k === 'ArrowDown' || k === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
    if (k === 'ArrowUp' || k === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
    if (k === 'Home') n = tabs[0];
    if (k === 'End') n = tabs[tabs.length - 1];
    if (n) { e.preventDefault(); selectQuest(n, true); }
  });
});

function gotoQuest(id) {
  const tab = $(`[data-quest="${id}"]`);
  if (!tab) return;
  selectQuest(tab);
  scrollToEl(questsStacked() ? $('.quests__panels') : document.getElementById('quests'));
  setTimeout(() => tab.focus({ preventScroll: true }), 50);
}

// ---------------------------------------------------------------- level views
let opener = null;
function openLevel(id, from) {
  const d = document.getElementById('lv-' + id);
  if (!d || typeof d.showModal !== 'function') return;
  opener = from || document.activeElement;
  d.showModal();
  d.scrollTop = 0;
  earn('level:' + id);
  if (id === 'lms' && !has('ach:research')) { unlock('research'); save(); render(true); }
}
$$('dialog.lv').forEach((d) => {
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  $('[data-close]', d)?.addEventListener('click', () => d.close());
  d.addEventListener('close', () => { if (opener && document.contains(opener)) opener.focus({ preventScroll: true }); });
});

// ---------------------------------------------------------------- one click handler for the links between parts
document.addEventListener('click', (e) => {
  const lvl = e.target.closest('[data-open-level]');
  if (lvl) {
    e.preventDefault();
    if (lvl.closest('.nav__menu, .node__ev')) { /* from the nav or the tree */ }
    if (lvl.closest('.node__ev')) evidence();
    openLevel(lvl.dataset.openLevel, lvl);
    return;
  }
  const q = e.target.closest('[data-goto-quest]');
  if (q) { e.preventDefault(); evidence(); gotoQuest(q.dataset.gotoQuest); return; }
  // the recruiter view hides the sections the menu points to: go back to the game view, then follow the link
  if (root.dataset.view === 'cv' && e.target.closest('.nav__links a[href^="#"]')) setView(false, true);
  const sk = e.target.closest('[data-skill]');
  if (sk) {
    const node = document.getElementById('sk-' + sk.dataset.skill);
    const li = node && node.closest('.node');
    if (li) { li.classList.add('is-flash'); setTimeout(() => li.classList.remove('is-flash'), 1800); }
  }
  if (e.target.closest('.node__ev a')) evidence();
});
function evidence() {
  if (has('ach:evidence')) return;
  unlock('evidence'); save(); render(true);
}

// ---------------------------------------------------------------- recruiter view
function setView(cv, keepScroll) {
  if (cv) root.dataset.view = 'cv'; else delete root.dataset.view;
  $('#cv').hidden = !cv;
  $$('[data-view-toggle][aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', cv));
  $$('.view-toggle').forEach((b) => { b.textContent = cv ? 'Game view' : 'Recruiter view'; });
  try { localStorage.setItem('wima-view', cv ? 'cv' : 'game'); } catch {}
  if (!keepScroll) { window.scrollTo(0, 0); if (cv) $('#cv-h')?.focus({ preventScroll: true }); }
}
$$('[data-view-toggle]').forEach((b) => b.addEventListener('click', () => setView(root.dataset.view !== 'cv')));
$('[data-print]')?.addEventListener('click', () => window.print());
$('#cv-h')?.setAttribute('tabindex', '-1');
setView(root.dataset.view === 'cv', true);

// ---------------------------------------------------------------- the balancing demo
// 1,000 players, seven games. Each player has a skill z; each game score is
// mean_g * (1 + spread * (0.7 z + 0.7 e)), floored at 0. The hardest game's mean is cut by `hard`.
const toy = $('.toy');
if (toy) {
  const N = 1000, GAMES = 7, BINS = 40, MAXPTS = 200000, LO = 30000, HI = 100000;
  // a fixed seed, so the same sliders always draw the same crowd
  let seed = 20240701;
  const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const Z = Array.from({ length: N }, gauss);
  const E = Array.from({ length: N * GAMES }, gauss);

  const inputs = $$('[data-toy]', toy);
  const bars = $('[data-toy-bars]', toy);
  const band = $('[data-toy-band]', toy);
  const W = 640, H = 270, bw = W / BINS;
  const x = (v) => (v / MAXPTS) * W;
  band.setAttribute('x', x(LO)); band.setAttribute('width', x(HI) - x(LO));
  const rects = Array.from({ length: BINS }, (_, i) => {
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('class', 'toy__bar' + ((i + .5) * (MAXPTS / BINS) >= LO && (i + .5) * (MAXPTS / BINS) <= HI ? ' is-in' : ''));
    r.setAttribute('x', i * bw + 1); r.setAttribute('width', bw - 2); r.setAttribute('y', H); r.setAttribute('height', 0);
    bars.appendChild(r); return r;
  });
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  function run() {
    const v = Object.fromEntries(inputs.map((i) => [i.dataset.toy, +i.value]));
    $('[data-out="base"]', toy).textContent = fmt(v.base);
    $('[data-out="spread"]', toy).textContent = v.spread + '%';
    $('[data-out="hard"]', toy).textContent = v.hard + '%';
    const sp = v.spread / 100, totals = new Float64Array(N);
    for (let p = 0; p < N; p++) {
      let t = 0;
      for (let g = 0; g < GAMES; g++) {
        const mean = g === GAMES - 1 ? v.base * (1 - v.hard / 100) : v.base;
        t += Math.max(0, mean * (1 + sp * (0.7 * Z[p] + 0.7 * E[p * GAMES + g])));
      }
      totals[p] = t;
    }
    const counts = new Array(BINS).fill(0);
    let inBand = 0;
    totals.forEach((t) => { counts[Math.min(BINS - 1, Math.floor(t / (MAXPTS / BINS)))]++; if (t >= LO && t <= HI) inBand++; });
    const sorted = Array.from(totals).sort((a, b) => a - b);
    const median = sorted[N >> 1];
    const peak = Math.max(...counts, 1);
    rects.forEach((r, i) => { const h = (counts[i] / peak) * (H - 10); r.setAttribute('y', H - h); r.setAttribute('height', h); });
    const pct = Math.round((inBand / N) * 100);
    const ib = $('[data-read="inband"]', toy);
    ib.textContent = pct + '%';
    ib.classList.toggle('is-good', pct >= 90);
    $('[data-read="median"]', toy).textContent = fmt(median);
    $('[data-read="goal"]', toy).textContent = pct >= 90 ? 'Balanced' : '90% or more';
    $('[data-toy-chart]', toy).setAttribute('aria-label', `Histogram of total points for 1,000 simulated players: ${pct}% inside the 30,000 to 100,000 band, median ${fmt(median)}.`);
    return pct;
  }
  let touched = false;
  inputs.forEach((i) => i.addEventListener('input', () => {
    touched = true;
    const pct = run();
    if (touched && pct >= 90 && !has('ach:balanced')) { unlock('balanced'); save(); render(true); }
  }));
  run();
}

render(false);

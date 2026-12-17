// The balancing demo on work/arcade-balancing.html.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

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
  }
  inputs.forEach((i) => i.addEventListener('input', run));
  run();
}

// Home hero: 1,000 simulated players drop into a score curve, then rest.
// Light blocks landed inside the target range. Decorative, so the canvas is aria-hidden.
const canvas = document.querySelector('[data-sim]');

if (canvas) {
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const PLAYERS = 1000;
  const SPREAD = 2600; // ms between the first and the last drop
  const FALL = 900;
  let blocks = [], size = 14, narrow = false, width = 0, height = 0, frame = 0, start = 0;

  const seeded = (a) => () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  function layout() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    // narrow screens: the words sit above the curve, so it is lower, centred and wider
    narrow = !matchMedia('(min-width: 1024px)').matches;
    const spread = narrow ? 0.21 : 0.115;
    size = Math.round(Math.sqrt((height * (narrow ? 0.34 : 0.6) * spread * width) / 480));
    const columns = Math.ceil(width / size);
    const centre = columns * (narrow ? 0.5 : 0.77);
    const sigma = columns * spread;
    const stacks = new Array(columns).fill(0);
    const random = seeded(7);
    blocks = [];
    while (blocks.length < PLAYERS) {
      const z = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
      const column = Math.round(centre + z * sigma);
      const delay = random();
      if (column < 0 || column >= columns) continue;
      blocks.push({ column, row: stacks[column]++, inRange: Math.abs(z) < 0.85, delay });
    }
    // a block never lands before the one under it
    const order = blocks.map((b) => b.delay).sort((a, b) => a - b);
    blocks.forEach((b, i) => { b.delay = order[i] * SPREAD; });
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);
    for (const b of blocks) {
      const t = Math.min(1, Math.max(0, (time - b.delay) / FALL));
      if (!t) continue;
      const rest = height - (b.row + 1) * size;
      const from = narrow ? Math.min(rest, height * 0.6) : -size;
      ctx.globalAlpha = narrow ? Math.min(1, t * 3) : 1;
      ctx.fillStyle = b.inRange ? '#d1c9c1' : '#83957f';
      ctx.fillRect(b.column * size, from + (rest - from) * t * t, size - 2, size - 2);
    }
  }

  function tick(now) {
    start ||= now;
    draw(now - start);
    if (now - start < SPREAD + FALL) frame = requestAnimationFrame(tick);
  }

  layout();
  if (still.matches) draw(Infinity);
  else frame = requestAnimationFrame(tick);

  new ResizeObserver(() => {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    cancelAnimationFrame(frame);
    layout();
    draw(Infinity);
  }).observe(canvas);
}

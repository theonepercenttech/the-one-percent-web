// The hundred tiles: where each one stands in every scene. Units: a box 100 wide and 100 high.
const TILES = (() => {
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const span = (a, b) => a + (b - a) * rnd();
  const loose = Array.from({ length: 99 }, () => ({ x: span(-1, 1), y: span(-1, 1), r: span(-4.4, 4.4), shade: Math.floor(span(0, 4)) }));

  // Every scene gives 99 cells, plus the gap and the spot beside it where the piece waits.
  const square = () => {
    const cells = [];
    for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++)
      if (!(r === 0 && c === 9)) cells.push({ x: 8 + c * 8.2, y: 14 + r * 8.2, w: 8.2, h: 8.2 });
    return { cells, gap: { x: 8 + 9 * 8.2, y: 14, w: 8.2, h: 8.2 }, wait: { dx: 7, dy: -11, r: 13 }, sway: 1 };
  };
  const form = () => {                       // seven questions, a box beside each
    const cells = [], len = [8, 6, 7, 8, 7, 8, 6], len2 = [5, 7, 6, 4, 7, 6, 7];
    for (let q = 0; q < 7; q++) {
      const y = 8 + q * 12.6;
      for (let i = 0; i < len[q]; i++) cells.push({ x: 6 + i * 8, y, w: 8, h: 2.8 });
      for (let i = 0; i < len2[q]; i++) cells.push({ x: 6 + i * 8, y: y + 5, w: 8, h: 2.8 });
      if (q !== 4) cells.push({ x: 82, y: y - .6, w: 9, h: 9 });
    }
    while (cells.length < 99) cells.push({ ...cells[cells.length % 14] });
    return { cells: cells.slice(0, 99), gap: { x: 82, y: 8 + 4 * 12.6 - .6, w: 9, h: 9 }, wait: { dx: 11, dy: -9, r: 12 }, sway: .35 };
  };
  const field = () => {                      // nine rows of plants, nearer rows larger
    const cells = []; let gap, y = 10;
    for (let r = 0; r < 9; r++) {
      const k = r / 8, half = 26 + 24 * k, h = 4 + 5.4 * k, w = 2 + 2.6 * k;
      for (let c = 0; c < 11; c++) {
        const p = { x: 50 - half + (2 * half - w) * c / 10, y, w, h };
        if (r === 6 && c === 8) gap = p; else cells.push(p);
      }
      y += h + 2 + 2.6 * k;
    }
    while (cells.length < 99) cells.push({ ...cells[0] });
    return { cells, gap, wait: { dx: 14, dy: -27, r: 14 }, sway: .45 };
  };
  const word = () => {                       // "kind", with the dot of the i still to come
    const u = 4.3, x0 = .5, y0 = 30, cells = [], put = (c, r) => cells.push({ x: x0 + c * u, y: y0 + r * u, w: u, h: u });
    const art = {
      0: ['XX....', 'XX....', 'XX....', 'XX..XX', 'XX.XX.', 'XXXX..', 'XXXX..', 'XX.XX.', 'XX..XX'],
      7: ['..', '..', '..', 'XX', 'XX', 'XX', 'XX', 'XX', 'XX'],
      10: ['......', '......', '......', 'XXXXX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX'],
      17: ['....XX', '....XX', '....XX', '.XXXXX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', '.XXXXX']
    };
    for (const c in art) art[c].forEach((line, r) => [...line].forEach((ch, i) => { if (ch === 'X') put(+c + i, r); }));
    const n = cells.length;
    for (let i = 0; cells.length < 99; i++) cells.push({ ...cells[(i * 7) % n] });
    return { cells, gap: { x: x0 + 7 * u, y: y0, w: 2 * u, h: 2 * u }, wait: { dx: 4, dy: -13, r: 15 }, sway: .3, count: n };
  };
  const scenes = [square(), form(), field(), word()];
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  // Where everything should be for scroll position s (0 to 3), given how far each scene has settled.
  function target(s, homes) {
    const i = Math.min(scenes.length - 2, Math.floor(s)), f = s - i, A = scenes[i], B = scenes[i + 1];
    const at = (S, k, h) => {
      const c = S.cells[k], l = loose[k], o = S.sway * (1 - h);
      return { x: c.x + l.x * o, y: c.y + l.y * o, w: c.w, h: c.h, r: l.r * o };
    };
    const tiles = loose.map((l, k) => {
      const t = ease(Math.max(0, Math.min(1, f * 1.35 - (k % 11) * .035))), a = at(A, k, homes[i]), b = at(B, k, homes[i + 1]);
      return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t), r: mix(a.r, b.r, t) + Math.sin(t * Math.PI) * l.r * 5 };
    });
    const p = (S, h) => ({ x: S.gap.x + S.wait.dx * (1 - h), y: S.gap.y + S.wait.dy * (1 - h), w: S.gap.w, h: S.gap.h, r: S.wait.r * (1 - h) });
    const a = p(A, homes[i]), b = p(B, homes[i + 1]), t = ease(f), piece = {};
    for (const key in a) piece[key] = mix(a[key], b[key], t);
    return { tiles, piece };
  }
  return { scenes, loose, target };
})();
if (typeof module !== 'undefined') module.exports = TILES;

// What is still to come: put a link between the quotes and it appears under Lessons.
const LINKS = { Instagram: '', YouTube: '' };
const MAIL = 'theonepercent.tech@gmail.com';

{
const $ = id => document.getElementById(id), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), dark = matchMedia('(prefers-color-scheme: dark)');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---- Night: follows the device until someone chooses
const isNight = () => root.dataset.theme ? root.dataset.theme === 'dark' : dark.matches;
const shown = () => $('night').setAttribute('aria-pressed', isNight());
$('night').addEventListener('click', () => {
  const to = isNight() ? 'light' : 'dark';
  root.dataset.theme = to; shown(); wake();
  try { localStorage.setItem('top-look', to); } catch {}
});
dark.addEventListener('change', () => { shown(); wake(); }); shown();

document.querySelectorAll('[data-mail]').forEach(a => { a.href = 'mailto:' + MAIL; a.textContent = MAIL; });
const follow = document.querySelector('[data-follow]'), links = Object.entries(LINKS).filter(l => l[1]);
if (follow && links.length) {
  follow.hidden = false; follow.append('Follow along on ');
  links.forEach(([name, url], i) => { const a = document.createElement('a'); a.href = url; a.textContent = name; follow.append(i ? ' and ' : '', a); });
}

// ---- The OneList sketch: tick a task, add to a habit
const live = document.querySelector('.phone.live');
if (live) {
  const count = () => {
    const left = live.querySelectorAll('.tk[aria-pressed=false]').length + [...live.querySelectorAll('.add')].filter(b => +b.dataset.at < +b.dataset.of).length;
    $('left').textContent = left ? left + ' left' : 'All done for today';
    const n = live.querySelector('.n'); n.textContent = left; n.hidden = !left;
  };
  live.querySelectorAll('.tk').forEach(b => b.addEventListener('click', () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); count(); }));
  live.querySelectorAll('.add').forEach(b => b.addEventListener('click', () => {
    const of = +b.dataset.of, at = +b.dataset.at >= of ? 0 : +b.dataset.at + 1, row = b.parentNode;
    b.dataset.at = at; row.querySelector('.c').textContent = at + ' of ' + of; row.querySelector('.bar i').style.width = at / of * 100 + '%'; count();
  }));
}

// ---- The hundred blocks. They hold a shape, then build the next one. They rest when you can't see them
const cv = $('blocks'), ctx = cv && cv.getContext('2d'), HOLD = 2.3, MOVE = 1.9;
let W = 0, H = 0, unit = 1, ox = 0, oy = 0, shape = -1, clock = 0, seen = true, look = { x: 0, y: 0 }, pointer = null, red = null, hop = 0;
const size = () => {
  const b = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  if (!b.width || !b.height) return;
  W = b.width; H = b.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0);
  unit = Math.min(W, H) / 100; ox = (W - 100 * unit) / 2; oy = (H - 100 * unit) / 2;
};
const colours = { day: [[38, 44, 48], [247, 247, 244], [179, 32, 46]], night: [[205, 210, 206], [92, 101, 107], [216, 64, 75]] };
const build = dt => {
  const c = colours[isNight() ? 'night' : 'day'], still = calm.matches;
  clock += dt;
  if (still) { shape = -1; clock = MOVE; } else if (clock > MOVE + HOLD) { clock -= MOVE + HOLD; shape = (shape + 1) % BLOCKS.shapes.length; }
  const t = clamp(clock / MOVE), go = pointer || { x: 0, y: 0 };
  look.x += (go.x - look.x) * Math.min(1, dt * 5); look.y += (go.y - look.y) * Math.min(1, dt * 5);
  hop = Math.max(0, hop - dt * 1.6);
  const v = BLOCKS.view(shape, t, still ? 0 : look.x * .5 + Math.sin(last / 2600) * .05, still ? 0 : look.y * .2);
  ctx.clearRect(0, 0, W, H); ctx.save(); ctx.translate(ox, oy); ctx.scale(unit, unit);
  ctx.save(); ctx.translate(v.floor.x, v.floor.y); ctx.scale(v.floor.w, v.floor.h);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, isNight() ? 'rgba(0,0,0,.42)' : 'rgba(27,31,34,.26)'); g.addColorStop(1, 'rgba(27,31,34,0)');
  ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  for (const b of v.list) {
    const p = b.pale, base = p === 0 ? c[0] : p === 1 ? c[1] : c[0].map((q, i) => q + (c[1][i] - q) * p);
    for (const [k, pts] of b.faces) {
      ctx.fillStyle = 'rgb(' + BLOCKS.shade(base, k, b.tone) + ')'; ctx.beginPath();
      pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](b.x + q[0] * b.s, b.y + q[1] * b.s)); ctx.fill();
    }
  }
  ctx.restore();
  red = { x: ox + v.red.x * unit, y: oy + (v.red.y - Math.abs(Math.sin(hop * Math.PI * 2)) * hop * 7) * unit, w: v.red.w * unit, yaw: v.red.yaw, pitch: v.red.pitch };
  $('hum').style.transform = `translate(${cv.offsetLeft + red.x}px, ${cv.offsetTop + red.y}px)`;
};

// ---- The red block. It is the last of the hundred, and it goes ahead of you from stop to stop, down the right edge
const piece = $('piece');
let stops = [], cur = null, busy = false, last = 0, caught = false, drawn = '';
const at = el => {
  const b = el.getBoundingClientRect();
  if (el === cv) return red ? { x: b.left + red.x, y: b.top + red.y, w: red.w, r: 0, yaw: red.yaw, pitch: red.pitch } : { x: b.left + b.width / 2, y: b.top, w: 30, r: 0, yaw: 0, pitch: 0 };
  return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, r: 0, yaw: 0, pitch: 0 };
};
const plan = () => {
  const vh = innerHeight, all = [...document.querySelectorAll('[data-stop]')].map(el => { const b = el.getBoundingClientRect(); return { el, y: b.top + b.height / 2 + scrollY }; });
  all.forEach((s, i) => {                     // stay with each stop while it is in the middle of the screen, then move on
    const up = i ? s.y - all[i - 1].y : 1e9, down = i < all.length - 1 ? all[i + 1].y - s.y : 1e9;
    s.a = i ? s.y - Math.min(.2 * vh, up * .3) : -1e9; s.b = i < all.length - 1 ? s.y + Math.min((i ? .3 : .22) * vh, down * .45) : 1e9;
  });
  if (all.length) all[0].b = Math.max(all[0].b, .62 * vh);
  stops = all; wake();
};
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const goal = () => {
  const vh = innerHeight, vw = innerWidth, F = scrollY + .5 * vh, head = 60;
  let i = 0; while (i < stops.length - 1 && F >= stops[i + 1].a) i++;
  const A = stops[i], B = stops[i + 1], t = B && F > A.b ? clamp((F - A.b) / Math.max(1, B.a - A.b)) : 0;
  const keep = p => ({ ...p, y: clamp(p.y, head + p.w, vh - p.w) });
  if (!t) return { ...keep(at(A.el)), first: !i };
  if (calm.matches) return keep(at(t < .5 ? A.el : B.el));
  const a = i ? keep(at(A.el)) : at(A.el), b = keep(at(B.el)), w = vw > 860 ? 26 : 18, edge = vw - w / 2 - Math.max(4, Math.min(28, vw * .012)), out = smooth(t * 4), back = smooth((t - .75) * 4), mix = (p, q, k) => p + (q - p) * k;
  return keep({ x: mix(mix(a.x, edge, out), b.x, back), y: mix(a.y, b.y, smooth(t)), w: mix(mix(a.w, w, out), b.w, back), r: 90 * smooth(t), yaw: mix(a.yaw, 0, out), pitch: mix(a.pitch, 0, out) });
};
const tint = () => {
  if (!cur) return;
  let night = isNight(); for (const el of document.querySelectorAll('.think')) { const b = el.getBoundingClientRect(); if (b.top < cur.y && b.bottom > cur.y) night = true; }
  const pose = [cur.yaw.toFixed(2), cur.pitch.toFixed(2), night].join(); if (pose === drawn) return;
  drawn = pose;
  const faces = BLOCKS.cube(+cur.yaw.toFixed(2), +cur.pitch.toFixed(2), 0);
  [...piece.firstElementChild.children].forEach((el, i) => { const f = faces[i]; el.setAttribute('points', f ? f[1].map(p => p[0].toFixed(3) + ',' + p[1].toFixed(3)).join(' ') : ''); if (f) el.setAttribute('fill', 'rgb(' + BLOCKS.shade(colours[night ? 'night' : 'day'][2], f[0], 0) + ')'); });
};
const frame = time => {
  const dt = Math.min(.05, (time - last) / 1000 || .016); last = time;
  const playing = seen && W && !document.hidden;
  if (playing) build(dt);
  const { first, ...to } = goal();
  if (!cur || calm.matches) cur = { ...to };
  if (Math.abs(to.r - cur.r) > 60) cur.r = to.r;                       // a square turned by a quarter is the same square
  if (Math.abs(to.yaw - cur.yaw) > .9) cur.yaw += Math.round((to.yaw - cur.yaw) / (Math.PI / 2)) * Math.PI / 2;
  const k = 1 - Math.exp(-dt * 16); let far = 0;
  if (!first) caught = false;
  if (caught) cur = { ...to };
  else {
    for (const q in to) { cur[q] += (to[q] - cur[q]) * k; far = Math.max(far, Math.abs(to[q] - cur[q])); }
    if (first && Math.hypot(to.x - cur.x, to.y - cur.y) < 4) caught = true; else if (far < .3) cur = { ...to };
  }
  piece.style.width = piece.style.height = cur.w + 'px';
  piece.style.transform = `translate(${cur.x - cur.w / 2}px, ${cur.y - cur.w / 2}px) rotate(${cur.r}deg)`;
  tint();
  if (far >= .3 || (playing && !calm.matches)) requestAnimationFrame(frame); else busy = false;
};
const wake = () => { if (piece && !piece.hidden && stops.length && !busy) { busy = true; last = performance.now(); requestAnimationFrame(frame); } };

if (cv) {
  // The hum plays in one place only: when someone presses the red block in the first screen
  const Speaker = window.AudioContext || window.webkitAudioContext;
  let speaker = null, tune = null;
  $('hum').addEventListener('click', async () => {
    if (!calm.matches) hop = 1; wake();
    if (!Speaker) return;
    try {
      speaker = speaker || new Speaker(); const up = speaker.state === 'running' ? null : speaker.resume();       // inside the tap, or phones refuse
      if (!tune) { const r = await fetch('sound/close.mp3'); if (!r.ok) return; const b = await r.arrayBuffer(); tune = await new Promise((yes, no) => speaker.decodeAudioData(b, yes, no)); }
      if (up) await Promise.race([up, new Promise(r => setTimeout(r, 700))]);
      if (speaker.state !== 'running') return;
      const s = speaker.createBufferSource(); s.buffer = tune; s.connect(speaker.destination); s.start(0);
    } catch {}
  });
  if (matchMedia('(hover: hover)').matches) {
    const hero = document.querySelector('.hero');
    hero.addEventListener('pointermove', e => { pointer = { x: e.clientX / innerWidth - .5, y: e.clientY / innerHeight - .5 }; });
    hero.addEventListener('pointerleave', () => { pointer = null; });
  }
  if (window.IntersectionObserver) { const eye = new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; wake(); }); eye.observe(cv); }
  const again = () => { size(); plan(); };
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  calm.addEventListener('change', wake);
  addEventListener('resize', again); addEventListener('load', again);
  if (window.ResizeObserver) { const grown = new ResizeObserver(again); grown.observe($('main')); }
  again();
}

// ---- In the preview the small pages sit inside this one; on the site each has its own address
const views = [...document.querySelectorAll('.view')];
if (views.length > 1) {
  const turn = () => {
    const id = location.hash.slice(1), now = views.find(v => v.id === id && v.id !== 'main') || views[0], was = views.find(v => !v.hidden);
    views.forEach(v => { v.hidden = v !== now; }); piece.hidden = now !== views[0]; if (piece.hidden) cur = null;
    if (now !== was) { plan(); const el = now === views[0] && id && $(id); if (el) el.scrollIntoView(); else scrollTo(0, 0); }
  };
  addEventListener('hashchange', turn); turn();
}
}

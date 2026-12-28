{
const $ = id => document.getElementById(id), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

const atEnd = () => $('end').classList.contains('home');

// ---- Sound: one tune, once, when the last piece goes in at the end. Off until someone turns it on.
// Phones only let a page make sound after a tap, so the tap itself switches the speaker on and it stays ready for the end.
const Speaker = window.AudioContext || window.webkitAudioContext;
let speaker = null, tune = null, fetching = null, playing = null, loud = false, played = false;
const say = on => { loud = on; $('sound').setAttribute('aria-pressed', on); };
const unlock = () => {                       // call this inside a tap
  if (!Speaker) return;
  if (!speaker) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}      // an iPhone on silent still plays what someone asked to hear
    speaker = new Speaker();
    const blip = speaker.createBufferSource();
    blip.buffer = speaker.createBuffer(1, 1, 22050); blip.connect(speaker.destination); blip.start(0);
  }
  if (speaker.state !== 'running') { const p = speaker.resume(); if (p) p.catch(() => {}); }
  if (!tune && !fetching) fetching = fetch('sound/close.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
    .then(b => new Promise((yes, no) => speaker.decodeAudioData(b, yes, no))).then(t => { tune = t; }).catch(() => {}).then(() => { fetching = null; });
};
const hush = () => { if (playing) { try { playing.stop(); } catch {} playing = null; } };
const play = async () => {                   // true only when the tune has really started
  if (!speaker) return false;
  if (fetching) await fetching;
  if (!tune) return false;
  if (speaker.state !== 'running') await Promise.race([Promise.resolve(speaker.resume()).catch(() => {}), new Promise(r => setTimeout(r, 700))]);
  if (speaker.state !== 'running') return false;
  hush();
  playing = speaker.createBufferSource(); playing.buffer = tune; playing.connect(speaker.destination); playing.start(0);
  return true;
};
const sing = async () => {
  if (!loud || played) return;
  played = true;
  if (!await play() && loud) { say(false); played = false; }          // never say the sound is on when the phone won't play it
};
$('sound').addEventListener('click', () => {
  if (loud) { say(false); hush(); return; }
  if (!Speaker) return;
  unlock(); say(true); played = false;
  if (atEnd()) sing();
});
$('hear').addEventListener('click', async () => {
  played = true; unlock();
  $('hear').textContent = await play() ? 'Hear it again' : 'It won’t play here. Try once more';
});
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
document.addEventListener('click', () => { if (loud && speaker && speaker.state !== 'running') unlock(); });      // a call or another app can switch the speaker off

// ---- Night: follows the device until someone chooses
const dark = matchMedia('(prefers-color-scheme: dark)');
const isNight = () => root.dataset.theme ? root.dataset.theme === 'dark' : dark.matches;
$('night').addEventListener('click', () => {
  const to = isNight() ? 'light' : 'dark';
  root.dataset.theme = to;
  try { localStorage.setItem('top-look', to); } catch {}
});

// ---- The hundred tiles
const cv = $('tiles'), ctx = cv.getContext('2d'), handle = $('handle');
const steps = [...document.querySelectorAll('.step > div')];
const N = TILES.scenes.length, homes = Array(N).fill(0), want = Array(N).fill(false);
let W = 0, H = 0, unit = 1, ox = 0, oy = 0, s = 0, last = 0, busy = false, drag = null, colours = [], pointer = null;
const paint = () => {
  const c = getComputedStyle(root), v = n => c.getPropertyValue(n).trim();
  $('night').setAttribute('aria-pressed', isNight());
  colours = ['--mass', '--s1', '--s2', '--s3'].map(v);
};
const size = () => {
  const b = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  if (!b.width) return;
  W = b.width; H = b.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  ctx.setTransform(d, 0, 0, d, 0, 0);
  unit = Math.min(W / 112, H / 112); ox = (W - 100 * unit) / 2; oy = (H - 100 * unit) / 2;
  wake();
};
const read = () => {
  const vh = innerHeight, small = innerWidth <= 860, from = small ? 1.12 : 1.2, to = small ? .84 : .78, settle = small ? .74 : .62;
  let sum = 0;
  steps.forEach((el, i) => {
    if (!i) return;
    const r = el.getBoundingClientRect(), top = small ? el.parentNode.getBoundingClientRect().top + 20 : r.top, mid = (top + r.height / 2) / vh;
    sum += clamp((from - mid) / (from - to));
    want[i] = mid < settle;
  });
  s = clamp(sum, 0, N - 1);
};
const box = (t, colour, extra) => {
  const w = t.w * unit + extra, h = t.h * unit + extra;
  ctx.save();
  ctx.translate(ox + (t.x + t.w / 2) * unit, oy + (t.y + t.h / 2) * unit);
  ctx.rotate(t.r * Math.PI / 180);
  ctx.fillStyle = colour;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
};
const frame = time => {
  const dt = Math.min(.05, (time - last) / 1000 || .016); last = time;
  let moving = false;
  for (let i = 0; i < N; i++) {
    const goal = want[i] ? 1 : 0;
    if (calm.matches) homes[i] = goal;
    else if (Math.abs(goal - homes[i]) > .001) { homes[i] += (goal - homes[i]) * (1 - Math.exp(-dt * 9)); moving = true; }
    else homes[i] = goal;
  }
  const at = calm.matches ? Math.round(s) : s, now = TILES.target(at, homes);
  ctx.clearRect(0, 0, W, H);
  const near = Math.round(at), still = Math.abs(at - near) < .01 ? homes[near] : 0;
  now.tiles.forEach((t, k) => {
    if (pointer && !calm.matches && still < .5) {           // loose tiles make a little room for the pointer
      const dx = t.x + t.w / 2 - pointer.x, dy = t.y + t.h / 2 - pointer.y, d = Math.hypot(dx, dy) || 1, push = Math.max(0, 1 - d / 17) * 2.6 * (1 - still);
      t.x += dx / d * push; t.y += dy / d * push;
    }
    box(t, colours[still > .6 ? 0 : TILES.loose[k].shade], still > .6 ? 1.2 : .6);
  });
  const p = drag ? { ...now.piece, x: drag.x, y: drag.y } : now.piece;
  const at0 = cv.getBoundingClientRect();
  onStage = { x: at0.left + ox + (p.x + p.w / 2) * unit, y: at0.top + oy + (p.y + p.h / 2) * unit, w: p.w * unit + (drag ? 3 : .6), h: p.h * unit + (drag ? 3 : .6), r: p.r };
  if (follow(dt)) moving = true;
  handle.hidden = at > .25;
  handle.style.left = cv.offsetLeft + ox + (p.x + p.w / 2) * unit + 'px';
  handle.style.top = cv.offsetTop + oy + (p.y + p.h / 2) * unit + 'px';
  if (moving || drag) requestAnimationFrame(frame); else busy = false;
};

// ---- The red piece. There is one on the page. It leaves the tiles and goes ahead of you, from gap to gap
const piece = $('piece'), scene = $('scene'), smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const mid = (el, w, r) => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: w || b.width, h: w || b.height, r: r || 0 }; };
const corner = el => { const b = el.getBoundingClientRect(), shut = el.classList.contains('shut'); return shut ? { x: b.right - 17, y: b.top + 17, w: 35, h: 35, r: 0 } : { x: b.right - 3, y: b.top + 1, w: 30, h: 30, r: 10 }; };
const inHand = () => mid($('p-carry').classList.contains('on') ? $('held') : $('plank'));
const inMark = () => { const b = $('whole').getBoundingClientRect(), u = b.width / 100, home = $('end').classList.contains('home'); return { x: b.left + (home ? 95 : 102) * u, y: b.top + (home ? 5 : -8) * u, w: 10 * u + .6, h: 10 * u + .6, r: home ? 0 : 13 }; };
let onStage = null, cur = null, stops = [], held = -1;
const plan = () => {                         // where the piece stops, and how far down the page each stop lasts
  const vh = innerHeight, y0 = scrollY, doc = el => { const b = el.getBoundingClientRect(); return b.top + y0; };
  const J = document.querySelector('.journey').getBoundingClientRect(), S = document.querySelector('.stage').getBoundingClientRect(), K = $('kasar').getBoundingClientRect(), head = document.querySelector('header').offsetHeight || 60;
  const list = [{ at: () => onStage, a: -1e9, b: J.bottom + y0 - head - S.height + (S.height > .6 * vh ? .75 : .57) * vh, stage: true }];
  const spots = [...document.querySelectorAll('.slot, #panel, #card, #kasar, #end')];
  for (const el of spots) {
    if (el.id === 'kasar') { const a = K.top + y0 - head + .45 * vh; list.push({ at: inHand, a, b: Math.max(a, K.bottom + y0 - .45 * vh), scene: true }); continue; }
    if (el.classList.contains('last-slot')) {                       // on a small screen the square scrolls away, so the piece moves on
      const a = $('whole').getBoundingClientRect().top + y0 - head + .62 * vh;
      if (a < document.documentElement.scrollHeight - .45 * vh) list.push({ at: () => mid(el, 24, 8), a, b: 1e9, end: true, after: true });
      continue;
    }
    const y = el.id === 'end' ? doc($('whole')) : doc(el), before = list[list.length - 1];
    if (before.y !== undefined && y - before.y < 40) list.pop();    // side by side: only the last one is a stop
    list.push({ at: el.id === 'end' ? inMark : el.id ? () => corner(el) : () => mid(el, 24, 8), y, a: y, b: y, end: el.id === 'end', card: el.id === 'panel' || el.id === 'card' });
  }
  list.forEach((p, i) => {
    if (p.y === undefined) return;
    const up = p.y - list[i - 1].b, down = (list[i + 1] ? list[i + 1].a : p.y + 1e4) - p.y;
    p.a0 = p.y - Math.min(.16 * vh, Math.max(0, up) * .3); p.b0 = p.end && list[i + 1] ? list[i + 1].a - .09 * vh : p.y + Math.min((p.card ? .38 : .16) * vh, Math.max(0, down) * (p.card ? .7 : .3));   // a card is read in the middle of the screen, so stay with it longer
  });
  list.forEach(p => { if (p.a0 !== undefined) { p.a = p.a0; p.b = p.b0; } });
  list[list.length - 1].b = 1e9;
  stops = list; wake();
};
const follow = dt => {
  if (!stops.length) return false;
  const vh = innerHeight, vw = innerWidth, F = scrollY + .55 * vh;
  let i = 0; while (i < stops.length - 1 && F >= stops[i + 1].a) i++;
  const A = stops[i], B = stops[i + 1], gone = F > A.b && B ? (F - A.b) / Math.max(1, B.a - A.b) : 0, t = calm.matches ? Math.round(gone) : smooth(gone);
  let to = A.at();
  if (t > 0) { const b = B.at(), m = k => to[k] + (b[k] - to[k]) * t; to = { x: m('x'), y: m('y'), w: m('w'), h: m('h'), r: m('r') + Math.sin(t * Math.PI) * 26 }; }
  const free = gone > 0 || !(A.stage || A.scene);
  if (free) { to.x = clamp(to.x, to.w / 2 + 6, vw - to.w / 2 - 6); to.y = clamp(to.y, 60 + to.h * .8, vh - to.h * .8); }
  if (!cur || calm.matches) cur = { ...to };
  const stay = t === 0 && (A.stage || A.scene) ? i : -1;
  if (stay !== held) held = -1;
  if (held === stay && stay >= 0) cur = { ...to };
  else {
    const k = 1 - Math.exp(-dt * 15); for (const q in to) cur[q] += (to[q] - cur[q]) * k;
    if (Math.hypot(to.x - cur.x, to.y - cur.y) < 2.5 && stay >= 0) { held = stay; cur = { ...to }; }
  }
  const lent = held >= 0 && !!stops[held].scene;                  // while Kasar has it, the drawing shows it
  scene.classList.toggle('has', lent);
  scene.classList.toggle('past', stops.findIndex(s => s.scene) < i || !!A.scene && !lent && gone > 0);     // it moves on, and what it mended stays mended
  piece.style.opacity = lent ? 0 : 1;
  piece.classList.toggle('lit', !!(t > .5 ? B : A).end);
  piece.style.width = cur.w + 'px'; piece.style.height = cur.h + 'px';
  piece.style.transform = `translate(${cur.x - cur.w / 2}px, ${cur.y - cur.h / 2}px) rotate(${cur.r}deg)`;
  return Math.hypot(to.x - cur.x, to.y - cur.y) + Math.abs(to.w - cur.w) + Math.abs(to.r - cur.r) > .3;
};
const wake = () => { if (!busy && W) { busy = true; last = performance.now(); requestAnimationFrame(frame); } };

const put = home => {
  want[0] = home;
  $('put').textContent = home ? 'Take it out again' : 'Put the last piece in';
  $('count').textContent = home ? 'One hundred. Now it’s done.' : 'Ninety-nine of a hundred.';
  handle.setAttribute('aria-label', home ? 'Take the red piece out' : 'Put the red piece in');
  wake();
};
$('put').addEventListener('click', () => put(!want[0]));
const spot = e => { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left - ox) / unit, y: (e.clientY - b.top - oy) / unit }; };
let moved = false;
handle.addEventListener('pointerdown', e => {
  const p = spot(e), now = TILES.target(0, homes).piece;
  drag = { x: now.x, y: now.y, ox: p.x - now.x, oy: p.y - now.y }; moved = false;
  if (handle.setPointerCapture) handle.setPointerCapture(e.pointerId);
});
handle.addEventListener('pointermove', e => {
  if (!drag) return;
  const p = spot(e), x = clamp(p.x - drag.ox, -4, 96), y = clamp(p.y - drag.oy, -4, 96);
  if (!moved && Math.hypot(x - drag.x, y - drag.y) < 1) return;
  if (!moved) { moved = true; if (want[0]) put(false); }
  drag.x = x; drag.y = y; wake();
});
const drop = () => {
  if (!drag) return;
  const g = TILES.scenes[0].gap, close = Math.hypot(drag.x - g.x, drag.y - g.y) < 9;
  drag = null;
  if (moved) put(close); else wake();
};
handle.addEventListener('pointerup', drop);
handle.addEventListener('pointercancel', () => { drag = null; wake(); });
handle.addEventListener('click', () => { if (moved) moved = false; else put(!want[0]); });
if (matchMedia('(hover: hover)').matches) {
  cv.parentNode.addEventListener('pointermove', e => { pointer = spot(e); wake(); });
  cv.parentNode.addEventListener('pointerleave', () => { pointer = null; wake(); });
}

// ---- The bridge
const kasar = $('kasar'), beats = [...document.querySelectorAll('.said li')], who = $('who'), plank = $('plank'), folk = [...document.querySelectorAll('.folk')];
const poses = { carry: $('p-carry'), reach: $('p-reach'), done: $('p-done') };
const between = (p, a, b) => smooth((p - a) / (b - a));
let seen = '';
const bridge = () => {
  const r = kasar.getBoundingClientRect(), vh = innerHeight;
  if (r.top > vh || r.bottom < 0) return;
  const p = calm.matches ? .72 : clamp(-(r.top - 60) / (r.height - vh));
  const walk = between(p, .06, .36), tryit = between(p, .36, .44) - between(p, .46, .52), go = between(p, .52, .6), cross = between(p, .66, .96), leave = between(p, .72, 1);
  const from = Math.max(540, 800 - innerWidth / 2 / Math.max(innerWidth / 1600, (vh - 60) / 900) + 80), x = from + (700 - from) * walk - 330 * leave, step = Math.abs(Math.sin(p * 90)) * 3 * (walk > 0 && walk < 1 || leave > 0 && leave < 1 ? 1 : 0);
  who.setAttribute('transform', `translate(${x} ${700 - step}) scale(${leave > 0 && leave < 1 ? -1.1 : 1.1} 1.1)`);
  const pose = p < .37 ? 'carry' : go < 1 ? 'reach' : 'done';
  if (pose !== seen) { for (const k in poses) poses[k].classList.toggle('on', k === pose); seen = pose; }
  // The piece leaves the hand turned the wrong way, comes back, then lies down as a plank.
  const hx = x + 82 * 1.1, hy = 700 - 258 * 1.1, tx = 750.7, ty = 702, at = Math.max(go, tryit * .55), w = 64 + (98.7 - 64) * go, h = 64 + (34 - 64) * go;
  plank.style.display = pose === 'carry' ? 'none' : '';
  plank.setAttribute('width', w); plank.setAttribute('height', h);
  const px = go < 1 ? hx + (tx - hx) * at : tx, py = go < 1 ? hy + (ty - hy) * at : ty;
  plank.setAttribute('transform', `translate(${px} ${py}) rotate(${go ? 0 : tryit * 40} ${w / 2} ${h / 2})`);
  folk.forEach((f, i) => {
    const c = calm.matches ? 0 : between(p, .66 + i * .035, .93 + i * .035), bob = c > 0 && c < 1 ? Math.abs(Math.sin(p * 110 + i)) * 3 : 0;
    f.setAttribute('transform', `translate(${+f.dataset.x - 300 * c} ${700 - bob}) scale(${f.dataset.k})`);
    f.classList.toggle('glad', go >= 1);
  });
  $('light').setAttribute('transform', `translate(${-60 + 120 * p} 0)`);
  $('far').setAttribute('transform', `translate(${20 - 40 * p} 0)`);
  const beat = p < .34 ? 0 : p < .6 ? 1 : 2;
  beats.forEach((b, i) => b.classList.toggle('on', i === beat));
};

// ---- One message, four ways
const ways = {
  sent: ['Dear Patient, kindly be informed that your consultation dated 14/01 stands rescheduled owing to non-availability of the practitioner. You are requested to revert at the earliest.', 'Every word is correct. Try reading it on a crowded bus.', 'en'],
  plain: ['The doctor is away on Thursday. Can you come on Friday at 10 instead? Reply YES, or call us.', 'What happened, what to do, how to do it.', 'en'],
  marathi: ['डॉक्टर गुरुवारी नाहीत. त्याऐवजी शुक्रवारी सकाळी १० वाजता याल का? ‘हो’ असे उत्तर पाठवा किंवा फोन करा.', 'The same message, in the language someone thinks in.', 'mr'],
  signal: ['Dr away Thu. Come Fri 10am? Reply YES', 'Short enough for a text when nothing else will load.', 'en']
};
document.querySelectorAll('input[name=way]').forEach(el => el.addEventListener('change', () => {
  const [text, note, lang] = ways[el.value];
  $('bubble').textContent = text; $('bubble').lang = lang; $('why').textContent = note;
  $('panel').classList.toggle('shut', el.value !== 'sent'); wake();
}));

// ---- One small thing a day, kept only in this browser
const things = ['Text one person you’ve been meaning to.', 'Drink your tea without your phone.', 'Put one thing back where it lives.', 'Say thank you, and say what for.', 'Walk to the next stop.', 'Ask someone how to say their name.', 'Delete one app you don’t like using.', 'Write tomorrow’s first job on paper.', 'Let someone else finish their sentence.', 'Read one page of anything.', 'Fix the small thing you keep stepping around.', 'Call someone older than you.', 'Learn one word in a neighbour’s language.', 'Leave one place cleaner than you found it.', 'Open a window for ten minutes.', 'Tell someone what they’re good at.', 'Cook one thing slowly.', 'Say “I don’t know” once today.', 'Send the message you’ve half written.', 'Give away one thing you don’t use.', 'Look up at the sky for a full minute.', 'Teach someone one small trick you know.', 'Do the two-minute job first.', 'Ask a question you think is silly.', 'Water something.', 'Hold the door a second longer.', 'Write down one good thing about today.', 'Say sorry for the small thing.', 'Sit next to someone who’s alone.', 'Stop ten minutes earlier than usual.', 'Notice who does the work you never see.'];
const day = new Date(), key = [day.getFullYear(), day.getMonth() + 1, day.getDate()].join('-');
const number = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 864e5);
let kept = [];
try { const k = JSON.parse(localStorage.getItem('top-days')); if (Array.isArray(k)) kept = k.filter(d => typeof d === 'string'); } catch {}
$('thing').textContent = things[number % things.length];
const tally = () => {
  const n = kept.length % 100 || (kept.length ? 100 : 0), done = kept.includes(key);
  $('days').innerHTML = Array.from({ length: 100 }, (_, i) => { const c = i % 10, r = 9 - Math.floor(i / 10), at = r * 10 + c; return `<i class="${at < n ? 'on' : ''}"></i>`; }).join('');
  $('did').textContent = done ? 'Not yet, undo' : 'I did it';
  $('did').classList.toggle('plain', done);
  $('card').classList.toggle('shut', done); wake();
  $('sofar').textContent = !kept.length ? 'Your first tile is waiting.' : done ? `${n} so far. See you tomorrow.` : `${n} so far. Missing a day takes nothing away.`;
};
$('did').addEventListener('click', () => {
  if (kept.includes(key)) kept = kept.filter(d => d !== key); else kept.push(key);
  try { localStorage.setItem('top-days', JSON.stringify(kept)); } catch {}
  tally();
});
tally();

// ---- Say hello
const words = $('words'), send = $('send');
const ready = () => { const ok = words.value.trim().length > 0; send.disabled = !ok; send.textContent = ok ? 'Put it in an email' : 'Write a line first'; };
words.addEventListener('input', () => { ready(); $('sent').textContent = ''; });
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const text = words.value.trim();
  if (!text) return;
  const cut = text.length > 1200;                                  // some email apps drop very long links
  let copied = false;
  try { await navigator.clipboard.writeText(text); copied = true; } catch {}
  location.href = `${$('mail').getAttribute('href')}?subject=${encodeURIComponent('Something that nearly works')}&body=${encodeURIComponent(cut && copied ? '' : text)}`;
  $('sent').textContent = cut && copied ? 'It’s a long one, so we copied it. Paste it into the email.'
    : copied ? 'Your email should be open. If it isn’t, your words are copied, so paste them to the address below.'
    : 'Your email should be open. If it isn’t, copy your words and send them to the address below.';
});
ready();

// ---- The ending
const end = $('end'), ending = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting && !atEnd()) setTimeout(() => { end.classList.add('home'); wake(); setTimeout(sing, calm.matches ? 0 : 180); }, calm.matches ? 0 : 900);
  else if (e.isIntersecting) sing();
}), { threshold: .6 });
ending.observe(end);

const scrolled = () => { read(); bridge(); wake(); };
addEventListener('scroll', scrolled, { passive: true });
addEventListener('resize', () => { size(); plan(); scrolled(); });
addEventListener('load', () => plan());
calm.addEventListener('change', scrolled);
dark.addEventListener('change', () => { paint(); wake(); });
const themes = new MutationObserver(() => { paint(); wake(); });
themes.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
paint(); size(); plan(); scrolled();
if (window.ResizeObserver) { const grown = new ResizeObserver(() => plan()); grown.observe($('main')); }
}

// A hundred blocks: ninety-nine dark, one red. The same hundred keep rebuilding into something new, and the red one always lands last.
// Units: a box 100 wide and 100 high. x to the right, y down, z towards you.
const BLOCKS = (() => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const DARK = 0, PALE = 1;
  // Each shape: 99 blocks as [x, y, z, colour], where the red one goes, the size of a block, the middle of the shape, and the angle to see it from
  const shapes = [];
  const shape = (u, at, yaw, pitch, red, build) => {
    const b = []; build((x, y, z, c = DARK) => b.push([x, y, z, c]));
    if (b.length !== 99) throw Error('A shape needs 99 blocks, not ' + b.length);
    const place = p => [(p[0] - at[0]) * u, (p[1] - at[1]) * u, (p[2] - at[2]) * u, p[3]];
    shapes.push({ u, yaw, pitch, b: b.sort((p, q) => q[1] - p[1] || p[0] - q[0]).map(place), red: place(red), floor: (Math.max(...b.map(p => p[1])) + .5 - at[1]) * u });
  };
  // Our mark: a square with one corner still open
  shape(7.4, [4.5, 4.3, 0], -.5, .3, [9, 0, 0], put => { for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) if (x < 9 || y) put(x, y, 0); });
  // Steps, one block higher each time
  shape(7.6, [4.2, 4.2, .5], -.62, .38, [8, -1, .5], put => { for (let x = 0; x < 9; x++) { for (let y = 0; y <= x; y++) for (let z = 0; z < 2; z++) put(x, 8 - y, z); put(x, 8, 2); } });
  // An open book, for the lessons
  shape(6.9, [0, 3.8, 1.2], -.3, .42, [2, 8, .75], put => { for (let y = 0; y < 8; y++) for (let x = 1; x <= 6; x++) for (const s of [-1, 1]) put(s * x, y, x * .42, x > 1 && x < 6 && y % 2 && y < 7 && !(y === 5 && s * x > 3) ? DARK : PALE); for (let y = 2; y < 8; y += 2) put(0, y, 0); });
  // A phone, for the apps
  shape(6.6, [3, 6, .4], -.55, .26, [5, 9, 1.05], put => { for (let y = 0; y < 13; y++) for (let x = 0; x < 7; x++) put(x, y, 0); for (const y of [3, 6, 9]) for (const x of [1, 3, 5]) if (x < 5 || y < 9) put(x, y, 1.05, PALE); });

  const mess = Array.from({ length: 100 }, () => ({ a: rnd() * 6.283, d: 14 + rnd() * 22, z: rnd() * 2 - 1, turn: rnd() < .5 ? -1 : 1, late: rnd(), tone: rnd() * 2 - 1 }));
  const FAR = 330, mix = (a, b, t) => a + (b - a) * t, clamp = v => Math.max(0, Math.min(1, v));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const land = t => { t = clamp(t); return 1 + 2.1 * Math.pow(t - 1, 3) + 1.1 * Math.pow(t - 1, 2); };       // a small settle at the end
  const LIGHT = [[1, 0], [1.05, 30], [.62, 0]];                                                               // front, top, side: how much of the colour, and how much is added
  const shade = (c, k, tone) => c.map(v => Math.round(Math.max(0, Math.min(255, v * LIGHT[k][0] * (1 + tone * .05) + LIGHT[k][1]))));

  // Every face of a cube you can see from here. spin: its own turn, on top of the camera's
  const cube = (yaw, pitch, spin) => {
    const a = Math.cos(yaw + spin), b = Math.sin(yaw + spin), c = Math.cos(pitch), d = Math.sin(pitch), h = .5, out = [];
    const p = (x, y, z) => { const x1 = a * x + b * z, z1 = a * z - b * x; return [x1, c * y + d * z1]; };
    const side = (nx, nz, k) => { if (c * (a * nz - b * nx) > .001) { const tx = -nz, tz = nx; out.push([k, [p(nx * h - tx * -h, -h, nz * h - tz * -h), p(nx * h + tx * -h, -h, nz * h + tz * -h), p(nx * h + tx * -h, h, nz * h + tz * -h), p(nx * h - tx * -h, h, nz * h - tz * -h)]]); } };
    // the wall that faces you most is the front, whichever way the cube has turned
    const walls = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, z]) => [x, z, a * z - b * x]).filter(w => w[2] > .001).sort((q, r) => r[2] - q[2]);
    walls.forEach(([x, z], i) => side(x, z, i ? 2 : 0));
    if (d > .001) out.push([1, [p(-h, -h, -h), p(h, -h, -h), p(h, -h, h), p(-h, -h, h)]]);
    return out;
  };

  // The blocks on their way from shape i to the next, t from 0 to 1. sway: a little extra turn. From nothing (i < 0) they come in from all around
  const view = (i, t, sway = 0, tilt = 0) => {
    const n = shapes.length, B = shapes[(i + 1) % n], A = i < 0 ? { ...shapes[0], b: shapes[0].b.map((p, k) => [Math.cos(mess[k].a) * mess[k].d * 2.1, Math.sin(mess[k].a) * mess[k].d * 1.5, mess[k].z * 40, p[3]]), red: [44, -38, 30] } : shapes[i % n];
    const T = ease(clamp(t)), yaw = mix(A.yaw, B.yaw, T) + sway, pitch = mix(A.pitch, B.pitch, T) + tilt, ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    const cam = (x, y, z) => { const x1 = ca * x + sa * z, z1 = ca * z - sa * x, z2 = cb * z1 - sb * y, p = FAR / (FAR - z2); return [50 + x1 * p, 50 + (cb * y + sb * z1) * p, z2, p]; };
    const list = [], moving = t > 0 && t < 1, still = cube(yaw, pitch, 0);
    for (let k = 0; k < 99; k++) {
      const m = mess[k], a = A.b[k], b = B.b[k], q = moving ? ease(clamp(t * 1.55 - (k / 99 * .3 + m.late * .12))) : T, arc = Math.sin(q * Math.PI), u = mix(A.u, B.u, q);
      const c = cam(mix(a[0], b[0], q) + Math.cos(m.a) * m.d * arc * .55, mix(a[1], b[1], q) + (Math.sin(m.a) * m.d * .45 - 5) * arc, mix(a[2], b[2], q) + m.z * 26 * arc);
      list.push({ x: c[0], y: c[1], d: c[2], s: u * c[3] * .955, pale: mix(a[3], b[3], q), tone: m.tone, faces: q > 0 && q < 1 ? cube(yaw, pitch, m.turn * q * Math.PI / 2) : still });
    }
    list.sort((p, q) => p.d - q.d);
    const q = moving ? land((t - .3) / .7) : T, qq = clamp(q), arc = Math.sin(qq * Math.PI), a = A.red, b = B.red, c = cam(mix(a[0], b[0], q), mix(a[1], b[1], q) - 15 * arc, mix(a[2], b[2], q) + 34 * arc), f = cam(0, mix(A.floor, B.floor, T), 0);
    return { list, floor: { x: f[0], y: f[1], w: 40, h: 40 * sb + 2 }, red: { x: c[0], y: c[1], w: mix(A.u, B.u, qq) * c[3] * .955, yaw: yaw + (qq < 1 ? qq * Math.PI / 2 : 0), pitch } };
  };
  return { shapes, view, cube, shade };
})();
if (typeof module !== 'undefined') module.exports = BLOCKS;

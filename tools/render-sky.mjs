// Renders an original volumetric sky. Usage: node render-sky.mjs <width> <out.bmp>
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
const N = 96, GX = 400, GY = 250, GZ = 110, AX = 1.6, Z0 = -.45, ZL = .9;
let s = 41; const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function buildNoise(out) { // tiling inverted-Worley fbm: gives cauliflower billows
  for (const [f, w] of [[5, .6], [10, .28], [20, .12]]) {
    const pts = Array.from({ length: f * f * f }, () => [rnd(), rnd(), rnd()]);
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = x / N * f, py = y / N * f, pz = z / N * f, ix = px | 0, iy = py | 0, iz = pz | 0; let m = 9;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const q = pts[((iz + k + f) % f * f + (iy + j + f) % f) * f + (ix + i + f) % f];
        const dx = ix + i + q[0] - px, dy = iy + j + q[1] - py, dz = iz + k + q[2] - pz, d = dx * dx + dy * dy + dz * dz;
        if (d < m) m = d;
      }
      out[(z * N + y) * N + x] += w * (1 - Math.min(1, Math.sqrt(m)));
    }
  }
}
function buildShape(g) {
  g.fill(-.3);
  const clouds = [ // x, base y, half width, height, puffs, depth
    [1.42, .20, .33, .50, 60, .05], [1.02, .10, .26, .24, 34, -.05], [1.55, .02, .30, .26, 30, -.12],
    [.12, -.03, .30, .19, 40, 0], [.47, -.03, .28, .16, 30, -.05], [.80, -.06, .30, .15, 30, .05],
    [1.20, .80, .12, .07, 18, .1],
  ];
  for (const [cx, by, hw, h, n, cz] of clouds) for (let i = 0; i < n; i++) {
    const u = (rnd() + rnd()) - 1, env = Math.pow(1 - Math.abs(u), .75), t = Math.pow(rnd(), .8);
    const r = h * mix(.30, .15, t) * (.7 + .6 * rnd()) * (.55 + .45 * env);
    const x = cx + u * hw, y = by + r * .55 + t * Math.max(0, h * env - r), z = cz + (rnd() - .5) * Math.min(hw, .34) * 1.1;
    const R = r + .1;
    for (let k = Math.max(0, (z - R - Z0) / ZL * GZ | 0); k < Math.min(GZ, (z + R - Z0) / ZL * GZ); k++)
      for (let j = Math.max(0, (y - R + .15) / 1.3 * GY | 0); j < Math.min(GY, (y + R + .15) / 1.3 * GY); j++)
        for (let a = Math.max(0, (x - R + .1) / 1.8 * GX | 0); a < Math.min(GX, (x + R + .1) / 1.8 * GX); a++) {
          const X = a / GX * 1.8 - .1, Y = j / GY * 1.3 - .15, Z = k / GZ * ZL + Z0;
          let d = r - Math.hypot(X - x, Y - y, Z - z); d -= Math.max(0, by - Y) * 1.6;
          const q = (k * GY + j) * GX + a, o = g[q], K = .022, e = Math.max(K - Math.abs(o - d), 0) / K;
          g[q] = Math.max(o, d) + e * e * K * .25;
        }
  }
}
function render({ W, H, y0, y1, nb, gb }) {
  const noise = new Float32Array(nb), g = new Float32Array(gb), out = new Uint8Array((y1 - y0) * W * 3);
  const tex = (x, y, z) => {
    x = (x - Math.floor(x)) * N; y = (y - Math.floor(y)) * N; z = (z - Math.floor(z)) * N;
    const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k, a = i % N, b = (i + 1) % N, c = (j % N) * N, d = ((j + 1) % N) * N, e = (k % N) * N * N, f = ((k + 1) % N) * N * N;
    return mix(mix(mix(noise[e + c + a], noise[e + c + b], u), mix(noise[e + d + a], noise[e + d + b], u), v), mix(mix(noise[f + c + a], noise[f + c + b], u), mix(noise[f + d + a], noise[f + d + b], u), v), w);
  };
  const shape = (X, Y, Z) => {
    const x = (X + .1) / 1.8 * GX, y = (Y + .15) / 1.3 * GY, z = (Z - Z0) / ZL * GZ;
    if (x < 0 || y < 0 || z < 0 || x >= GX - 1 || y >= GY - 1 || z >= GZ - 1) return -.3;
    const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k, q = (k * GY + j) * GX + i, p = q + GX, r = q + GX * GY, t = r + GX;
    return mix(mix(mix(g[q], g[q + 1], u), mix(g[p], g[p + 1], u), v), mix(mix(g[r], g[r + 1], u), mix(g[t], g[t + 1], u), v), w);
  };
  const dens = (x, y, z, fine) => {
    const d = shape(x, y, z); if (d < -.05) return 0;
    let v = d + .085 * (tex(x * 2.3, y * 2.3, z * 2.3) - .52);
    if (v < -.03) return 0;
    v += .034 * (tex(x * 6.1 + .3, y * 6.1, z * 6.1) - .5);
    if (fine) v += .013 * (tex(x * 17, y * 17 + .2, z * 17) - .5);
    return clamp(v / .038);
  };
  const L = [-.55, .72, -.42], S = 100, dz = ZL / 150;
  for (let py = y0; py < y1; py++) for (let px = 0; px < W; px++) {
    const x = (px + .5) / W * AX, y = 1 - (py + .5) / H, h = clamp(y);
    let r = mix(.42, .02, sm(-.15, .85, h)), gr = mix(.72, .29, sm(-.2, 1, h)), b = mix(.93, .68, sm(0, 1.05, h));
    // high wisps
    const wx = x + .22 * tex(x * .5, y * .6, .3), wy = y - x * .28 + .12 * tex(x * .7, y * .9, .7);
    const c = tex(wx * .55, wy * 2.6, .15) * .6 + tex(wx * 1.6, wy * 8, .5) * .4;
    const ci = sm(.50, .82, c) * sm(.42, .75, y) * sm(.25, .7, x) * .5;
    r = mix(r, .92, ci); gr = mix(gr, .95, ci); b = mix(b, 1, ci);
    let T = 1, cr = 0, cg = 0, cb = 0;
    const j = ((Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1 + 1) % 1;
    for (let z = Z0 + j * dz; z < Z0 + ZL && T > .01;) {
      const d0 = shape(x, y, z);
      if (d0 < -.06) { z += Math.max(dz, (-d0 - .055) * .6); continue; }
      const d = dens(x, y, z, true);
      if (d > 0) {
        let tau = 0, st = .008, t = .004;
        for (let i = 0; i < 7; i++) { t += st; tau += dens(x + L[0] * t, y + L[1] * t, z + L[2] * t, i < 2) * st * S; st *= 1.45; }
        const li = .62 * Math.exp(-tau * .8) + .30 * Math.exp(-tau * .22) + .16 * Math.exp(-tau * .06);
        const am = .55 + .45 * clamp(1 - d0 * 7) ;
        const a = 1 - Math.exp(-d * S * dz), k = T * a;
        cr += k * (.90 * li + .38 * am); cg += k * (.89 * li + .48 * am); cb += k * (.86 * li + .62 * am);
        T *= 1 - a;
      }
      z += dz;
    }
    const hz = .16 * (1 - h); // distance haze
    const o = ((py - y0) * W + px) * 3, al = 1 - T;
    const F = (cl, sk) => { const v = mix(sk, al ? cl / al : 0, al * (1 - hz)); return Math.round(255 * clamp(v > .8 ? .8 + .2 * (1 - Math.exp(-(v - .8) / .2)) : v) + (j - .5)); };
    out[o] = clamp(F(cb, b), 0, 255); out[o + 1] = clamp(F(cg, gr), 0, 255); out[o + 2] = clamp(F(cr, r), 0, 255);
  }
  return out;
}
if (isMainThread) {
  const W = +process.argv[2] & ~3, H = Math.round(W / AX), nb = new SharedArrayBuffer(N ** 3 * 4), gb = new SharedArrayBuffer(GX * GY * GZ * 4);
  buildNoise(new Float32Array(nb)); buildShape(new Float32Array(gb));
  const bmp = Buffer.alloc(54 + W * H * 3); bmp.write('BM'); bmp.writeUInt32LE(bmp.length, 2); bmp.writeUInt32LE(54, 10); bmp.writeUInt32LE(40, 14); bmp.writeInt32LE(W, 18); bmp.writeInt32LE(H, 22); bmp.writeUInt16LE(1, 26); bmp.writeUInt16LE(24, 28);
  const B = 16; let next = 0;
  await Promise.all(Array.from({ length: cpus().length }, async () => {
    while (next < H) {
      const y0 = next, y1 = Math.min(H, next += B);
      const px = await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { W, H, y0, y1, nb, gb } }); w.once('message', ok); w.once('error', no); });
      for (let y = y0; y < y1; y++) bmp.set(px.subarray((y - y0) * W * 3, (y - y0 + 1) * W * 3), 54 + (H - 1 - y) * W * 3);
    }
  }));
  writeFileSync(process.argv[3], bmp);
} else parentPort.postMessage(render(workerData));

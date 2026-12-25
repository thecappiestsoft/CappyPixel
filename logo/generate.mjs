// Pikselowe logo CappyPixel: całość na jednej siatce 40x40. Kapibara to sylwetka i kolory z CappyPasta, próbkowane do pikseli i poprawione ręcznie.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
const N = 40, U = 1.5;
const grid = () => Array.from({ length: N }, () => Array(N).fill(null));
const el = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const box = (a, b, w, h, r = 0) => (x, y) => { if (x < a || y < b || x > a + w || y > b + h) return false; const dx = Math.max(a + r - x, x - a - w + r, 0), dy = Math.max(b + r - y, y - b - h + r, 0); return Math.hypot(dx, dy) <= r || r === 0; };
const C = { body: '#b98258', snout: '#a3714b', hi: '#cf9c70', sh: '#9a6842', leg: '#7a4f31', leg2: '#8a5c3b', ear: '#7a4f31', earIn: '#5d3a22', eye: '#2b1a10', nose: '#3b2414', blush: '#dc7f78' };
function capy() {
  const shapes = [[box(6, 24, 4.5, 8), C.leg], [box(12, 24, 4.5, 8), C.leg2], [box(21, 24, 4.5, 8), C.leg], [box(27, 24, 4.5, 8), C.leg2],
    [el(18, 19, 16, 10), C.body], [el(27, 13, 9, 8), C.body], [box(28, 8, 13.5, 13, 5), C.snout], [el(23, 6, 3.4, 3), C.ear]];
  const g = Array.from({ length: 22 }, () => Array(28).fill(null));
  for (let y = 0; y < 22; y++) for (let x = 0; x < 28; x++) for (const [f, c] of shapes) if (f((x + .5) * U, (y + .5) * U)) g[y][x] = c;
  // światło od góry, cień na brzuchu
  for (let x = 0; x < 28; x++) for (let y = 0; y < 22; y++) if (g[y][x] === C.body) { if (y >= 17 || (y >= 16 && x < 4)) g[y][x] = C.sh; }
  for (const [x, y, n] of [[5, 9, 8], [4, 10, 8], [6, 8, 5]]) for (let i = 0; i < n; i++) if (g[y][x + i] === C.body) g[y][x + i] = C.hi;
  const set = (x, y, c) => { g[y][x] = c; };
  set(15, 4, C.earIn); set(14, 4, C.earIn);
  set(19, 7, C.eye); set(20, 7, C.eye); set(19, 8, C.eye); set(20, 8, C.eye); set(20, 7, '#ffffff');
  set(26, 8, C.nose); set(26, 9, C.nose);
  set(20, 10, C.blush); set(21, 10, C.blush); set(20, 11, C.blush); set(21, 11, C.blush);
  set(24, 12, C.eye); set(25, 12, C.eye); set(23, 11, C.eye);
  return g;
}
const stamp = (g, s, ox, oy) => s.forEach((r, y) => r.forEach((c, x) => { if (c && g[y + oy]?.[x + ox] !== undefined) g[y + oy][x + ox] = c; }));
const put = (g, x, y, c, s = 1) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) if (g[y + j]?.[x + i] !== undefined) g[y + j][x + i] = c; };
const fill = (g, c) => g.forEach((r) => r.fill(c));
function water(g) { for (let x = 0; x < N; x++) { const t = 33 + [0, 0, 1, 1, 1, 0, 0, 1][x % 8]; for (let y = t; y < N; y++) g[y][x] = y === t ? '#7be0c4' : y < 37 ? '#2fa88c' : '#23806c'; } }
function pencil(g, tipX, tipY, len) { // ołówek pod kątem 45°, czubek w (tipX, tipY), rysuje do góry w prawo
  const row = (i) => i === 0 ? ['#14161f'] : i === 1 ? ['#f4d9b0', '#14161f', '#e0b98a'] : i === 2 ? ['#fff0d6', '#f4d9b0', '#e0b98a'] : i > len - 3 ? ['#ffb3c1', '#ff8fa3', '#d9607a'] : i > len - 5 ? ['#eef2f8', '#b8c2d6', '#7f8aa3'] : ['#fff1a8', '#ffcf5c', '#e59a2f'];
  for (let i = len - 1; i >= 0; i--) { const c = row(i), x = tipX + i, y = tipY - i; if (c.length === 1) put(g, x, y, c[0]); else { put(g, x, y, c[1]); put(g, x + 1, y, c[1]); put(g, x - 1, y, c[0]); put(g, x - 1, y - 1, c[0]); put(g, x, y + 1, c[2]); put(g, x + 1, y + 1, c[2]); } }
}
const dots = (g, l) => l.forEach(([x, y, c]) => put(g, x, y, c, 3));
const base = capy();

const a = grid(); fill(a, '#1f2330'); water(a);
dots(a, [[5, 4, '#4fc3f7'], [9, 8, '#ff7a59'], [5, 12, '#ffcf5c'], [13, 12, '#ff5d8f'], [17, 5, '#7c6cf2'], [21, 9, '#4fc3f7']]);
stamp(a, base, 6, 13);

const b = grid(); fill(b, '#6657e0');
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (x % 5 === 4 || y % 5 === 4) b[y][x] = '#7567e6';
for (let x = 3; x < 36; x++) { put(b, x, 34, '#ffcf5c'); put(b, x, 35, '#e59a2f'); }
stamp(b, base, 2, 13); pencil(b, 18, 13, 17); stamp(b, base.slice(0, 22).map((r, y) => r.map((c, x) => (x > 13 || y > 6 ? c : null))), 2, 13);

/** Gruby ołówek pod kątem 45°: grafit, drewniany stożek, trzy ścianki lakieru, skuwka z rowkiem i gumka. */
function bigPencil(g, tx, ty) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + .5 - tx, dy = y + .5 - ty, t = (dx - dy) / Math.SQRT2, s = (dx + dy) / Math.SQRT2;
    const half = t < 5.2 ? t * .62 : 2.9;
    if (t < 0 || t > 14.6 || Math.abs(s) > half) continue;
    if (t > 13.9 && Math.abs(s) > 2) continue; // zaokrąglona gumka
    const side = s < -1.1 ? 0 : s < 1.2 ? 1 : 2;
    g[y][x] = t < 2.4 ? '#14161f' : t < 5.2 + (side === 1 ? .9 : 0) ? ['#ffeccb', '#f0cf9f', '#cfa471'][side]
      : t < 9.6 ? ['#fff1a8', '#ffcf5c', '#e0912a'][side]
      : t < 11.8 ? (t > 10.3 && t < 11.1 ? '#7f8aa3' : ['#ffffff', '#c9d2e2', '#8b96ad'][side])
      : ['#ffc2cd', '#ff8fa3', '#d9607a'][side];
  }
}
const c = grid(); fill(c, '#1f2330'); water(c);
// ołówek stawia kolorowe piksele, które układają się w łuk nad grzbietem
dots(c, [[3, 14, '#4fc3f7'], [5, 10, '#7c6cf2'], [8, 7, '#ff5d8f'], [12, 7, '#ff7a59'], [16, 11, '#ffcf5c']]);
bigPencil(c, 18.5, 13.5);
stamp(c, base, 3, 13);

const d = grid(); fill(d, '#6657e0');
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (x % 5 === 4 || y % 5 === 4) d[y][x] = '#7567e6';
water(d); pencil(d, 23, 11, 15);
dots(d, [[4, 12, '#4fc3f7'], [7, 8, '#7be0c4'], [11, 5, '#ff8fa3'], [15, 7, '#ff7a59'], [19, 10, '#ffcf5c']]);
stamp(d, base, 5, 13);

const svg = (g) => { let s = ''; g.forEach((r, y) => { for (let x = 0; x < N;) { let n = 1; while (x + n < N && r[x + n] === r[x]) n++; if (r[x]) s += `<path fill="${r[x]}" d="M${x} ${y}h${n}v1h-${n}z"/>`; x += n; } });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" shape-rendering="crispEdges"><clipPath id="r"><path d="M8 0H32V1H35V2H37V3H38V5H39V8H40V32H39V35H38V37H37V38H35V39H32V40H8V39H5V38H3V37H2V35H1V32H0V8H1V5H2V3H3V2H5V1H8z"/></clipPath><g clip-path="url(#r)">${s}</g></svg>`; };
const all = { A: ['Piksele', a], B: ['Ołówek', b], C: ['Ołówek i staw, ciemne', c], D: ['Ołówek i staw, fioletowe', d] };
for (const k in all) { all[k][2] = svg(all[k][1]); writeFileSync(new URL(`./kapixel-${k}.svg`, import.meta.url), all[k][2]); }
const img = (k, s) => `<img src="data:image/svg+xml;base64,${Buffer.from(all[k][2]).toString('base64')}" width="${s}" height="${s}" alt="">`;
writeFileSync(new URL('./warianty.html', import.meta.url), `<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pikselowe logo CappyPixel</title><style>body{margin:0;font:600 16px "Segoe UI",sans-serif;background:#eef0f4;color:#1f2330}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;padding:16px}.r{display:flex;flex-wrap:wrap;gap:12px;align-items:end;margin:8px 0}.w{display:inline-flex;gap:8px;align-items:center;font-size:22px;padding:6px 10px;border-radius:8px;background:#15171d;color:#fff}</style><main>${Object.keys(all).map(k => `<section>${k} · ${all[k][0]}<div class="r">${img(k, 240)}</div><div class="r">${img(k, 80)}${img(k, 40)}${img(k, 20)}<span class="w">${img(k, 40)}CappyPixel</span></div></section>`).join('')}</main></html>`);

// Ikona PNG programu (wariant C), skalowana całkowitą wielokrotnością, więc piksele zostają ostre.

const K = 13, S = N * K, inset = [8, 5, 3, 2, 2, 1, 1, 1], raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const gx = Math.floor(x / K), gy = Math.floor(y / K), m = inset[Math.min(gy, N - 1 - gy)] ?? 0; if (gx < m || gx >= N - m) continue; const v = parseInt(c[gy][gx].slice(1), 16); raw.writeUInt32BE(((v << 8) | 255) >>> 0, y * (S * 4 + 1) + 1 + x * 4); }
const chunk = (t, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
writeFileSync(new URL('../build/icon.png', import.meta.url), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));

(function(){
/* Xử lý ảnh: nhận viền, nắn thẳng, bộ lọc, ghi PDF. Không dùng thư viện ngoài. */
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
const ctxOf = c => c.getContext('2d', { willReadFrequently: true });

function scaled(src, max) {
  const k = Math.min(1, max / Math.max(src.width, src.height));
  const c = makeCanvas(src.width * k, src.height * k);
  ctxOf(c).drawImage(src, 0, 0, c.width, c.height);
  return c;
}
function rotate90(src) {
  const c = makeCanvas(src.height, src.width), x = ctxOf(c);
  x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(src, 0, 0);
  return c;
}
const fullQuad = () => [[0, 0], [1, 0], [1, 1], [0, 1]];

/* Tìm tờ giấy (vùng sáng lớn nhất): Otsu -> vùng liên thông -> 4 điểm cực. Toạ độ 0..1 */
function detectQuad(src) {
  const c = scaled(src, 320), w = c.width, h = c.height, d = ctxOf(c).getImageData(0, 0, w, h).data;
  const g = new Uint8Array(w * h), hist = new Array(256).fill(0);
  for (let i = 0; i < w * h; i++) { g[i] = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000; hist[g[i]]++; }
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let nB = 0, sB = 0, best = 0, th = 128;
  for (let t = 0; t < 256; t++) {
    nB += hist[t]; sB += t * hist[t];
    const nF = w * h - nB; if (!nB || !nF) continue;
    const v = nB * nF * (sB / nB - (sum - sB) / nF) ** 2;
    if (v > best) { best = v; th = t; }
  }
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h);
  let top = null, size = 0;
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || g[s] <= th) continue;
    let n = 0, p = 0; stack[p++] = s; seen[s] = 1;
    const ex = [[1e9], [-1e9], [-1e9], [1e9]];
    while (p) {
      const i = stack[--p], x = i % w, y = (i / w) | 0; n++;
      const a = x + y, b = x - y;
      if (a < ex[0][0]) ex[0] = [a, x, y];
      if (b > ex[1][0]) ex[1] = [b, x, y];
      if (a > ex[2][0]) ex[2] = [a, x, y];
      if (b < ex[3][0]) ex[3] = [b, x, y];
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < w * h && !seen[j] && g[j] > th) { seen[j] = 1; stack[p++] = j; }
    }
    if (n > size) { size = n; top = ex; }
  }
  if (!top) return fullQuad();
  const q = top.map(e => [e[1] / (w - 1), e[2] / (h - 1)]);
  let area = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; area += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(area / 2) < 0.2 ? fullQuad() : q;
}

/* Nắn phối cảnh: ánh xạ hình chữ nhật đích -> tứ giác nguồn */
function warp(src, quad, max) {
  const p = quad.map(([x, y]) => [x * (src.width - 1), y * (src.height - 1)]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let W = Math.max(dist(p[0], p[1]), dist(p[3], p[2])), H = Math.max(dist(p[0], p[3]), dist(p[1], p[2]));
  const k = Math.min(1, max / Math.max(W, H)); W = Math.max(2, Math.round(W * k)); H = Math.max(2, Math.round(H * k));
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
  const sw = src.width, sh = src.height, s = ctxOf(src).getImageData(0, 0, sw, sh).data;
  const out = makeCanvas(W, H), ox = ctxOf(out), im = ox.createImageData(W, H), o = im.data;
  for (let y = 0, i = 0; y < H; y++) {
    const v = y / (H - 1);
    for (let x = 0; x < W; x++, i += 4) {
      const u = x / (W - 1), z = g * u + hh * v + 1;
      const X = Math.min(sw - 1.001, Math.max(0, (a * u + b * v + x0) / z)), Y = Math.min(sh - 1.001, Math.max(0, (d * u + e * v + y0) / z));
      const xi = X | 0, yi = Y | 0, fx = X - xi, fy = Y - yi, j = (yi * sw + xi) * 4;
      for (let n = 0; n < 3; n++)
        o[i + n] = (s[j + n] * (1 - fx) + s[j + 4 + n] * fx) * (1 - fy) + (s[j + sw * 4 + n] * (1 - fx) + s[j + sw * 4 + 4 + n] * fx) * fy;
      o[i + 3] = 255;
    }
  }
  ox.putImageData(im, 0, 0);
  return out;
}

/* Bộ lọc. clear / bw: ước lượng độ sáng nền giấy theo từng vùng để khử bóng */
function applyFilter(src, mode) {
  const c = makeCanvas(src.width, src.height), x = ctxOf(c);
  x.drawImage(src, 0, 0);
  if (mode === 'orig') return c;
  const W = c.width, H = c.height, im = x.getImageData(0, 0, W, H), d = im.data;
  const cell = Math.max(8, Math.round(Math.max(W, H) / 48)), gw = Math.ceil(W / cell), gh = Math.ceil(H / cell);
  const raw = new Float32Array(gw * gh);
  for (let y = 0; y < H; y += 2) for (let xx = 0; xx < W; xx += 2) {
    const i = (y * W + xx) * 4, l = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114, k = ((y / cell) | 0) * gw + ((xx / cell) | 0);
    if (l > raw[k]) raw[k] = l;
  }
  const bg = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let xx = 0; xx < gw; xx++) {
    let s = 0, n = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const a = y + j, b = xx + i; if (a >= 0 && a < gh && b >= 0 && b < gw) { s += raw[a * gw + b]; n++; }
    }
    bg[y * gw + xx] = Math.max(60, s / n);
  }
  const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
  for (let y = 0; y < H; y++) {
    const gy = Math.min(gh - 1, Math.max(0, y / cell - .5)), y0 = gy | 0, y1 = Math.min(gh - 1, y0 + 1), fy = gy - y0;
    for (let xx = 0; xx < W; xx++) {
      const gx = Math.min(gw - 1, Math.max(0, xx / cell - .5)), x0 = gx | 0, x1 = Math.min(gw - 1, x0 + 1), fx = gx - x0;
      const b = (bg[y0 * gw + x0] * (1 - fx) + bg[y0 * gw + x1] * fx) * (1 - fy) + (bg[y1 * gw + x0] * (1 - fx) + bg[y1 * gw + x1] * fx) * fy;
      const i = (y * W + xx) * 4, k = 255 / b;
      const r = d[i] * k, g = d[i + 1] * k, bl = d[i + 2] * k, l = r * .299 + g * .587 + bl * .114;
      if (mode === 'bw') d[i] = d[i + 1] = d[i + 2] = clamp((l - 150) * 3);
      else {
        const con = v => clamp((l + (v - l) * 1.35 - 128) * 1.3 + 122);
        d[i] = con(r); d[i + 1] = con(g); d[i + 2] = con(bl);
      }
    }
  }
  x.putImageData(im, 0, 0);
  return c;
}

/* PDF tối giản: mỗi trang một ảnh JPEG, khổ rộng A4 */
function buildPdf(pages) {
  const enc = new TextEncoder(), parts = [], offs = [];
  let len = 0;
  const put = v => { const b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
  put('%PDF-1.4\n');
  obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>'));
  obj(2, () => put(`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
  pages.forEach((p, i) => {
    const n = 3 + i * 3, land = p.w > p.h, pw = land ? 842 : 595, ph = +(pw * p.h / p.w).toFixed(2);
    const content = `q ${pw} 0 0 ${ph} 0 0 cm /I Do Q`;
    obj(n, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pw} ${ph}]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`));
    obj(n + 1, () => put(`<</Length ${content.length}>>stream\n${content}\nendstream`));
    obj(n + 2, () => { put(`<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.bytes.length}>>stream\n`); put(p.bytes); put('\nendstream'); });
  });
  const start = len, count = 3 + pages.length * 3;
  put(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) put(String(offs[n]).padStart(10, '0') + ' 00000 n \n');
  put(`trailer\n<</Size ${count}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

window.ScanImg = { makeCanvas, scaled, rotate90, detectQuad, warp, applyFilter, buildPdf };
})();

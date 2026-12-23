/* あみ（空の10等分）と、写真のぬり分け。写真はこの画面の中だけで計算する */
'use strict';
const Ami = {
  /* 空の所 M（1＝空。w×h）を、面積の同じ10ますに分ける。たてに5本、それぞれを上下に2つ */
  cells(M, w, h) {
    const col = new Float64Array(w); let tot = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (M[y * w + x]) { col[x]++; tot++ }
    if (tot < 50) return [];
    const X = [0]; let a = 0, k = 1; for (let x = 0; x < w && k < 5; x++) { while (k < 5 && a + col[x] >= tot * k / 5) { X.push(x + (tot * k / 5 - a) / (col[x] || 1)); k++ } a += col[x] } while (X.length < 5) X.push(w); X.push(w);
    const out = []; for (let i = 0; i < 5; i++) {
      const x0 = X[i], x1 = X[i + 1], row = new Float64Array(h); let t = 0;
      for (let y = 0; y < h; y++) for (let x = Math.floor(x0); x < Math.min(w, Math.ceil(x1)); x++) if (M[y * w + x]) { const f = Math.min(x + 1, x1) - Math.max(x, x0); row[y] += f; t += f }
      let s = 0, ym = h; for (let y = 0; y < h; y++) { if (s + row[y] >= t / 2) { ym = y + (t / 2 - s) / (row[y] || 1); break } s += row[y] }
      for (const [y0, y1] of [[0, ym], [ym, h]]) { let sx = 0, sy = 0, n = 0; for (let y = Math.floor(y0); y < Math.min(h, Math.ceil(y1)); y++) for (let x = Math.floor(x0); x < Math.min(w, Math.ceil(x1)); x++) if (M[y * w + x]) { sx += x + .5; sy += y + .5; n++ } out.push({ x0: x0 / w, x1: x1 / w, y0: y0 / h, y1: y1 / h, cx: n ? sx / n / w : (x0 + x1) / 2 / w, cy: n ? sy / n / h : (y0 + y1) / 2 / h, n }) }
    }
    return out;                                              /* 座標は 0〜1 */
  },
  hit: (C, x, y) => C.findIndex(c => x >= c.x0 && x < c.x1 && y >= c.y0 && y < c.y1),
  sum: v => v.reduce((a, b) => a + b, 0) / 2,                 /* v は 0＝なし 1＝半分 2＝全部 */
  mark(g, x, y, r, v) { g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fillStyle = 'rgba(255,255,255,.95)'; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); if (v) { g.beginPath(); g.arc(x, y, r, Math.PI / 2, v === 2 ? Math.PI * 2.5 : Math.PI * 1.5); g.closePath(); g.fillStyle = INK; g.fill() } },
  /* 絵の上に線と印をかく。clip は空の所の形（丸い空・外した所） */
  draw(g, C, v, W, H, clip) {
    g.save(); if (clip) clip(g); for (const [c, w] of [['rgba(20,24,28,.6)', 4], ['#fff', 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); C.forEach((q, i) => { if (i % 2) return; if (i) { g.moveTo(q.x0 * W, 0); g.lineTo(q.x0 * W, H) } g.moveTo(q.x0 * W, q.y1 * H); g.lineTo(q.x1 * W, q.y1 * H) }); g.stroke() } g.restore();
    C.forEach((q, i) => Ami.mark(g, q.cx * W, q.cy * H, Math.min(W, H) < 300 ? 9 : 11, v[i]));
  },

  /* ---------- 写真 ---------- */
  /* 青さ（0 に近いほど白や灰、大きいほど青い） */
  blue(D) { const n = D.length / 4, o = new Float32Array(n); for (let i = 0; i < n; i++) { const r = D[i * 4], b = D[i * 4 + 2]; o[i] = (b - r) / (b + r + 1) } return o },
  /* 境のはじめの位置。空の所の青さが2つの山に分かれていれば、その谷。分かれていなければ決まった値 */
  start(B, M) {
    const N = 90, H = new Float64Array(N); let n = 0; for (let i = 0; i < B.length; i++) if (M[i]) { H[clamp(Math.floor((B[i] + .2) / .9 * N), 0, N - 1)]++; n++ } if (!n) return { t: .14, ok: false, top: 0 };
    let sum = 0; for (let i = 0; i < N; i++) sum += i * H[i]; let w = 0, s = 0, best = 0, k = 0, gap = 0, part = 0; for (let i = 0; i < N - 1; i++) { w += H[i]; s += i * H[i]; if (!w || w === n) continue; const a = s / w, b = (sum - s) / (n - w), v = w * (n - w) * (a - b) ** 2; if (v > best) { best = v; k = i; gap = (b - a) / N * .9; part = w / n } }
    let q = 0, top = 0; for (let i = N - 1; i >= 0; i--) { q += H[i]; if (q >= n * .1) { top = (i + .5) / N * .9 - .2; break } }          /* 青いほうから1割の所の青さ */
    const t = (k + 1) / N * .9 - .2; return { t: gap > .1 && part > .03 && part < .97 ? clamp(t, .05, .3) : .14, ok: gap > .1, top };
  },
  share(B, M, t) { let a = 0, n = 0; for (let i = 0; i < B.length; i++) if (M[i]) { n++; if (B[i] < t) a++ } return n ? a / n : 0 },
  /* 空の所を 白＝雲・黒っぽい灰＝空、外した所はうすい写真 */
  paint(g, D, B, M, w, h, t) { const im = g.createImageData(w, h), P = im.data; for (let i = 0; i < w * h; i++) { const q = i * 4, y = (D[q] * .3 + D[q + 1] * .59 + D[q + 2] * .11); let v; if (!M[i]) v = (i % w + (i / w | 0)) % 9 < 2 ? 150 : 205; else if (B[i] < t) v = 225 + y * .117; else v = 40 + y * .22; P[q] = P[q + 1] = P[q + 2] = v; P[q + 3] = 255 } g.putImageData(im, 0, 0) },
};

'use strict';
shell('dan.html');
const GD = () => document.body.classList.contains('guide');
const S = { live: false, o: null, k: 0, line: null, mode: 'e', mid: 20, cloud: true, wind: true, bal: true, tool: 'look', view: 'sec', real: 0, pens: [], ruler: null, bg: 'sat', iso: true, stn: true, sec: null, hit: null, img: [], raw: [], z: 10, dt: 0, gmax: 24, mids: {}, pick: null };
const MODES = {
  e: ['絵', '', ''],
  s: ['下ろした気温', '海面の高さ（0 m）まで下ろしたときの気温（100 m で 1 ℃ 上がるとして、高さをそろえたもの）', '℃'],
  t: ['気温', 'その高さの気温', '℃'],
  rh: ['湿度', '水に対する湿度。かこみは雲がありそうな所で、0 ℃ より低い所は氷に対する湿度で決めている', '%'],
  g: ['水蒸気量', '空気 1 m³ にふくまれる水蒸気の量', 'g/m³'],
};
let TOP = 12;                                              /* 断面の高さ km */
const C = { map: $('#map'), sec: $('#sec'), gl: $('#gl') };
let dome = null, secPix = null, gm = null;
C.sec.style.touchAction = 'pan-y';                           /* 値を読むだけのときは、指でページを送れる */
const err = t => { $('#err').hidden = !t; $('#err').textContent = t || '' };
const isHot = () => S.mode === 's' || S.mode === 't' || S.mode === 'e', MK = () => S.mode === 'e' ? 's' : S.mode;

/* ---------- 値 ---------- */
const val = (m, z, t, rh) => m === 's' || m === 'e' ? t + z * 10 : m === 't' ? t : m === 'rh' ? rh : gm3(t, rh);
const colr = (m, v) => m === 's' || m === 't' || m === 'e' ? cDiv(v, S.mid) : m === 'rh' ? cWet(v, 100, 10) : cWet(v, S.gmax, S.gmax / 12);
const cloudRH = (t, rh) => rh * esat(t) / esatMix(t);        /* 0℃ より低い所は氷に対する湿度へ寄せる */
/* 1本の柱のふし（地面→上）。[高さkm, 気温, 湿度, 線にそう風 m/s, 上向き cm/s, 東向き m/s, 北向き m/s]。地面のふしは地上10 mの風 */
function nodes(r, i) {
  const a = [], g = r.gz[i]; let first = true;
  for (let l = 0; l < r.nl; l++) {
    const q = l * r.N + i, z = r.z[q]; if (!(z > g + .03)) continue;
    if (first) { a.push([g, r.t2[i], r.rh[q], r.al10[i], 0, r.u10[i], r.v10[i]]); first = false }
    a.push([z, r.t[q], r.rh[q], r.al[q], r.w[q], r.u[q], r.v[q]]);
  }
  return a;
}
function at(r, i, z) {
  const a = r.nd[i]; if (!a.length || z < a[0][0]) return null;
  for (let k = 1; k < a.length; k++) if (z <= a[k][0]) { const f = (z - a[k - 1][0]) / (a[k][0] - a[k - 1][0]); return a[k].map((v, j) => lerp(a[k - 1][j], v, f)) }
  return a[a.length - 1];
}
function calc() {
  if (!S.o || !S.o.section || !S.line) { S.sec = null; return }
  const r = S.o.live ? S.o.section(S.k, 241) : S.o.section(S.k, S.line, 241);
  r.nd = Array.from({ length: r.N }, (_, i) => nodes(r, i)); S.sec = r; secPix = null;
}

/* ---------- 断面の絵 ---------- */
const G = { l: 44, r: 14, t: 26, rain: 36, tmp: 56, gap: 18 };
function geo() {
  const W = C.sec.parentElement.clientWidth; if (S.mode === 'e') { const H = W < 560 ? 250 : clamp(innerHeight - C.sec.parentElement.getBoundingClientRect().top - scrollY - G.t - 58 - 46, 225, 480); return { W, H, pw: W - G.l - G.r, ht: G.t + H + 58 } }
  const H = W < 560 ? 230 : clamp(innerHeight - 440 - (S.live ? 64 : 0), S.live ? 160 : 230, 380); return { W, H, pw: W - G.l - G.r, ht: G.t + H + G.gap + G.rain + G.gap + G.tmp + 16 } }
const plotH = g => S.mode === 'e' ? g.H : Math.exp(lerp(Math.log(g.H), Math.log(g.pw / S.sec.km * TOP), S.real));

/* 「絵」は lib/e.js が描く */
const picture = g => Pic.draw(g.pw, g.H, { r: S.sec, mid: S.mid, img: S.o.live ? S.raw[S.k] || null : S.img[S.k], now: S.o.live, box: S.o.box, near: apart(g.pw / S.sec.km, 100).filter(s => s.v[3] != null).map(s => ({ km: s.km, rain: s.v[3] })), seed: +S.o.t[S.k].slice(4), cloud: S.cloud, wind: S.wind, pl: S.o.live ? 0 : (CASES.find(q => q.id === S.o.id) || {}).pl || 0, nm: S.o.live || S.line.some((v, i) => v !== S.o.line[i]) ? null : (CASES.find(q => q.id === S.o.id) || {}).umi });
function pixels(g) {
  if (S.mode === 'e') return picture(g);
  const d = grab && grab.on ? .5 : Math.min(devicePixelRatio || 1, 2), w = Math.round(g.pw * d), h = Math.round(g.H * d), r = S.sec, m = S.mode, hot = isHot();
  const cv = el('canvas', { width: w, height: h }), x2 = cv.getContext('2d'), im = x2.createImageData(w, h), D = im.data;
  const step = m === 'rh' ? 20 : m === 'g' ? S.gmax / 6 : 5, V = new Float32Array(w * h).fill(NaN), K = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    const f = x / (w - 1) * (r.N - 1), i = Math.min(f | 0, r.N - 2), a = f - i, A = r.nd[i], B = r.nd[i + 1], ga = r.gz[i], gb = r.gz[i + 1], gz = lerp(ga, gb, a);
    if (!A.length || !B.length) continue;
    let ka = 1, kb = 1;
    for (let y = h - 1; y >= 0; y--) {
      const z = (h - .5 - y) / h * TOP; if (z < gz) continue;
      const near = Math.max(0, 1 - (z - gz) / 1.5);          /* 地面の近くは、地面からの高さをそろえてとなりとつなぐ */
      const za = z + (ga - gz) * near, zb = z + (gb - gz) * near;
      while (ka < A.length - 1 && za > A[ka][0]) ka++; while (kb < B.length - 1 && zb > B[kb][0]) kb++;
      const p = A[ka - 1], q = A[ka], u = clamp((za - p[0]) / (q[0] - p[0]), 0, 1), p2 = B[kb - 1], q2 = B[kb], u2 = clamp((zb - p2[0]) / (q2[0] - p2[0]), 0, 1);
      const t = lerp(lerp(p[1], q[1], u), lerp(p2[1], q2[1], u2), a), rh = lerp(lerp(p[2], q[2], u), lerp(p2[2], q2[2], u2), a), o = y * w + x;
      V[o] = val(m, z, t, rh); if (cloudRH(t, rh) >= 90) K[o] = 1;
    }
  }
  const lw = d > 1.4 ? 2 : 1, ne = (a, b, f) => !Number.isNaN(b) && f(a) !== f(b), fs = v => Math.floor(v / step), fm = v => v < S.mid;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * w + x, v = V[o], q = o * 4; D[q + 3] = 255;
    if (Number.isNaN(v)) { D[q] = 70; D[q + 1] = 74; D[q + 2] = 78; continue }
    let [R, GG, B] = colr(m, v);
    if (S.cloud && K[o] && hot) { R = lerp(R, 255, .66); GG = lerp(GG, 255, .66); B = lerp(B, 255, .66) }
    const vr = x + lw < w ? V[o + lw] : NaN, vd = y + lw < h ? V[o + lw * w] : NaN; let e = 0;
    if (ne(v, vr, fs) || ne(v, vd, fs)) e = .4;
    if (S.cloud && ((x + lw < w && !Number.isNaN(vr) && K[o + lw] !== K[o]) || (y + lw < h && !Number.isNaN(vd) && K[o + lw * w] !== K[o]))) e = Math.max(e, .55);
    if (hot && (ne(v, vr, fm) || ne(v, vd, fm))) e = 1;
    D[q] = lerp(R, 20, e); D[q + 1] = lerp(GG, 24, e); D[q + 2] = lerp(B, 28, e);
  }
  x2.putImageData(im, 0, 0);
  if (hot) {                                                /* 境目の線は太く */
    x2.fillStyle = INK;
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const v = V[y * w + x]; if (!Number.isNaN(v) && (ne(v, V[y * w + x + 1], fm) || ne(v, V[(y + 1) * w + x], fm))) x2.fillRect(x - d * .5, y - d * .5, d * 2, d * 2) }
  }
  const lab = [];                                           /* 等値線の数字 */
  for (const fr of [.12, .5, .88]) {
    const x = Math.round(fr * w); let last = 1e9;
    for (let y = h - 2; y > 10 * d; y--) { const a = V[y * w + x], b = V[(y - 1) * w + x]; if (Number.isNaN(a) || Number.isNaN(b)) continue; if (fs(a) !== fs(b) && last - y > 17 * d) { lab.push([x / d, y / d, Math.max(fs(a), fs(b)) * step]); last = y } }
  }
  return { cv, lab };
}

const ring = (x, a, b) => { x.beginPath(); x.arc(a, b, 5.5, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 2.4; x.strokeStyle = INK; x.stroke() };
function drawSec() {
  if (S.view !== 'sec') return; TOP = S.mode === 'e' ? Pic.TOP : S.z;
  const g = geo(), x = fitCanvas(C.sec, g.W, g.ht); x.font = '12px ' + FONT; x.textBaseline = 'middle';
  if (!S.sec) { S.geo = null; x.fillStyle = INK2; x.textAlign = 'center'; x.font = '15px ' + FONT; x.fillText(S.live ? S.o ? '地図をなぞって A–B を決め、「この線で切る」' : '日付を選んで「この日の地図」' : '読みこみ中', g.W / 2, g.H / 2); return }
  const r = S.sec, X = km => G.l + km / r.km * g.pw, ph = plotH(g), y0 = G.t + g.H, Y = S.mode === 'e' ? z => y0 - Pic.f(z) * ph : z => y0 - z / TOP * ph; S.geo = { g, X, Y, ph, y0 };
  if (!secPix) secPix = pixels(g);
  x.fillStyle = '#fff'; x.fillRect(0, 0, g.W, g.ht); x.drawImage(secPix.cv, G.l, y0 - ph, g.pw, ph);
  const big = ph > 120;
  /* 軸 */
  x.strokeStyle = INK; x.lineWidth = 1; x.beginPath(); x.moveTo(G.l + .5, y0 - ph); x.lineTo(G.l + .5, y0 + .5); x.lineTo(G.l + g.pw, y0 + .5); x.stroke();
  x.fillStyle = INK; x.textAlign = 'right'; if (big) for (const z of S.mode === 'e' ? [0, 1, 2, 3, 5, 7, 9, 12] : Array.from({ length: TOP > 5 ? 6 : 5 }, (_, i) => i * (TOP > 5 ? 2 : 1))) { x.fillText(z, G.l - 7, Y(z)); x.fillRect(G.l - 4, Y(z) - .5, 4, 1) }
  x.textAlign = 'left'; if (big) x.fillText('高さ km', 4, y0 - ph - 14);
  const st = r.km > 1200 ? 200 : r.km > 500 ? 100 : 50; x.textAlign = 'center';
  for (let k = 0; k <= r.km; k += st) { x.fillRect(X(k) - .5, y0, 1, 4); if (X(k) < g.W - 36) x.fillText(k, X(k), y0 + 12) }
  x.textAlign = 'right'; x.fillText('km', g.W - 2, y0 + 12);
  if (big) { x.font = '11px ' + FONT; x.textAlign = 'center'; for (const [a, b, v] of secPix.lab) halo(x, String(v).replace('-', '−'), G.l + a, y0 - ph + b * ph / g.H, INK2) }
  x.font = '12px ' + FONT; x.fillStyle = INK2; x.textAlign = 'right'; const ex = ph / TOP / (g.pw / r.km);
  x.fillText(S.mode === 'e' ? '低い所ほど大きくかいた絵' : ex > 1.5 ? `たてを横の ${Math.round(ex)} 倍に引きのばした図` : 'たても横も同じ縮尺（実物の形）', G.l + g.pw, y0 - ph - 14);
  x.save(); x.beginPath(); x.rect(G.l, y0 - ph, g.pw, ph); x.clip();
  /* 風。軸と同じ縮尺で、決まった時間に空気が進む道のりを描く */
  if (S.wind && big && S.mode !== 'e') {
    const mpp = r.km / g.pw, dt = [10, 15, 20, 30, 60].reduce((a, b) => 25 * b * .06 / mpp <= 46 ? b : a, 10), nx = Math.max(8, Math.round(g.pw / 54)); S.dt = dt;
    for (let a = 0; a < nx; a++) for (const z of [.35, .9, 1.6, 2.4, 3.3, 4.3, 5.4, 6.6, 7.9, 9.2]) {
      const km = (a + .5) / nx * r.km, i = Math.round(km / r.km * (r.N - 1)), n = at(r, i, z); if (!n || z < r.gz[i] + .1) continue;
      const dx = n[3] * dt * .06 / r.km * g.pw, dy = -n[4] * .01 * dt * .06 / TOP * ph; arrow(x, X(km) - dx / 2, Y(z) - dy / 2, dx, dy, 'rgba(20,24,28,.82)', 1.3);
    }
  } else S.dt = 0;
  /* 気球の実測 */
  S.balPts = [];
  if (S.bal && S.mode !== 'e') for (const b of nearBal()) {
    for (const v of b.d) {
      const z = v[1] / 1000; if (z > TOP) continue; const w = val(S.mode, z, v[2], v[3] ?? NaN); if (Number.isNaN(w)) continue; const px = X(b.km), py = Y(z);
      x.beginPath(); x.arc(px, py, 7, 0, 7); x.fillStyle = '#fff'; x.fill(); x.beginPath(); x.arc(px, py, 5.2, 0, 7); x.fillStyle = `rgb(${colr(S.mode, w)})`; x.fill(); x.lineWidth = 1.2; x.strokeStyle = INK; x.stroke(); S.balPts.push({ x: px, y: py, b, v });
    }
    x.font = '700 12px ' + FONT; x.textAlign = 'center'; if (big) halo(x, b.n + 'の気球', clamp(X(b.km), G.l + 50, G.l + g.pw - 50), y0 - ph + 12);
  }
  /* 書いた線（いまの時刻＝太い線、ほかの時刻＝点線） */
  const names = [];
  for (const p of S.pens) {
    const now = p.k === S.k, path = () => { x.beginPath(); p.pt.forEach((q, i) => i ? x.lineTo(X(q[0]), Y(q[1])) : x.moveTo(X(q[0]), Y(q[1]))); x.stroke() }; x.lineCap = x.lineJoin = 'round';
    x.setLineDash([]); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = now ? 8 : 6; path(); x.setLineDash(now ? [] : [7, 7]); x.strokeStyle = now ? INK : '#5a6166'; x.lineWidth = now ? 4.5 : 3; path(); x.setLineDash([]);
    if (p.pt.length > 1) { const q = p.pt.reduce((a, b) => b[1] > a[1] ? b : a); x.font = '700 12px ' + FONT; x.textAlign = 'center'; const t = S.o.t, w = (t[0].slice(0, 8) === t[t.length - 1].slice(0, 8) ? '' : +t[p.k].slice(6, 8) + '日') + +t[p.k].slice(8) + '時の線', tx = clamp(X(q[0]), G.l + 52, G.l + g.pw - 52); let ty = Math.max(y0 - ph + 26, Y(q[1]) - 11); while (names.some(n => Math.abs(n[0] - tx) < 76 && Math.abs(n[1] - ty) < 15) && ty > y0 - ph + 12) ty -= 15; names.push([tx, ty]); halo(x, w, tx, ty) }
  }
  if (S.ruler) {
    const [a, b] = S.ruler; x.beginPath(); x.moveTo(X(a[0]), Y(a[1])); x.lineTo(X(b[0]), Y(b[1])); x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke(); x.strokeStyle = INK; x.lineWidth = 2; x.stroke();
    for (const p of [a, b]) { x.beginPath(); x.arc(X(p[0]), Y(p[1]), 5, 0, 7); x.fillStyle = '#fff'; x.fill(); x.stroke() }
  }
  if (S.hit) { x.strokeStyle = 'rgba(20,24,28,.6)'; x.lineWidth = 1; x.beginPath(); x.moveTo(X(S.hit[0]), y0 - ph); x.lineTo(X(S.hit[0]), y0); x.moveTo(G.l, Y(S.hit[1])); x.lineTo(G.l + g.pw, Y(S.hit[1])); x.stroke() }
  if (S.mode !== 'e' && !S.o.live && S.line.every((v, i) => v === S.o.line[i])) { const nm = (CASES.find(q => q.id === S.o.id) || {}).umi; if (nm) { x.font = '700 12px ' + FONT; x.textAlign = 'center'; for (const [t, f] of nm) halo(x, t, X(f * r.km), y0 - 9) } }
  x.restore();
  x.font = '700 15px ' + FONT; x.textAlign = 'left'; halo(x, 'A', G.l + 5, y0 - 12); x.textAlign = 'right'; halo(x, 'B', G.l + g.pw - 5, y0 - 12);
  /* 雨（1時間） */
  if (S.mode === 'e') {                                      /* 絵では、家の下に観測した値を書く */
    x.textAlign = 'center'; for (const s of apart(g.pw / r.km, 100)) { const a = clamp(X(s.km), G.l + 34, G.l + g.pw - 34); x.fillStyle = INK; x.font = '700 13px ' + FONT; x.fillText(s.n, a, y0 + 30); x.font = '13px ' + FONT; x.fillText(`${fx(s.v[0], 0)} ℃` + (s.v[3] ? `　雨 ${fx(s.v[3], s.v[3] < 10 ? 1 : 0)}` : ''), a, y0 + 47) }
    return;
  }
  const near = apart(g.pw / r.km, 46);
  const ry = y0 + G.gap + G.rain + 4, rh = G.rain - 8, rm = Math.max(5, ...r.r, ...near.map(s => s.v[3] || 0)), rx = [5, 10, 20, 30, 50, 80, 120].find(v => v >= rm) || Math.ceil(rm);
  x.font = '12px ' + FONT; x.fillStyle = LN; x.fillRect(G.l, ry, g.pw, 1); x.fillRect(G.l, ry - rh, g.pw, 1); x.fillStyle = INK; x.textAlign = 'right'; x.fillText(rx, G.l - 6, ry - rh); x.fillText('0', G.l - 6, ry - 2);
  x.fillStyle = '#157f63'; for (let i = 0; i < r.N; i++) { const h = Math.min(1, r.r[i] / rx) * rh; if (h > .4) x.fillRect(G.l + (i - .5) / (r.N - 1) * g.pw, ry - h, g.pw / (r.N - 1) + .6, h) }
  for (const s of near) if (s.v[3] != null) ring(x, X(s.km), ry - Math.min(1, s.v[3] / rx) * rh);
  x.textAlign = 'left'; halo(x, '1時間の雨　mm', G.l + 6, ry - rh + 10);
  /* 地上の気温 */
  const ty = ry + G.gap + G.tmp - 8, tv = [...r.t2, ...near.map(s => s.v[0]).filter(v => v != null)].filter(v => !Number.isNaN(v)), lo = Math.floor((Math.min(...tv) - 1) / 5) * 5, hi = Math.ceil((Math.max(...tv) + 1) / 5) * 5, TY = v => ty - (v - lo) / (hi - lo) * (G.tmp - 12), sp = hi - lo > 15 ? 10 : 5;
  x.textAlign = 'right'; for (let v = Math.ceil(lo / sp) * sp; v <= hi; v += sp) { x.fillStyle = LN; x.fillRect(G.l, Math.round(TY(v)), g.pw, 1); x.fillStyle = INK; x.fillText(String(v).replace('-', '−'), G.l - 6, TY(v)) }
  x.strokeStyle = INK2; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < r.N; i++) { const a = G.l + i / (r.N - 1) * g.pw, b = TY(r.t2[i]); i ? x.lineTo(a, b) : x.moveTo(a, b) } x.stroke();
  for (const s of near) if (s.v[0] != null) { ring(x, X(s.km), TY(s.v[0])); x.textAlign = 'center'; x.fillStyle = INK; x.fillText(s.n, clamp(X(s.km), G.l + 16, G.l + g.pw - 16), ty + 14) }
  x.textAlign = 'left'; halo(x, '地上の気温　℃', G.l + 6, ty - G.tmp + 18);
}

/* 線のそばの観測。km=Aからの道のり、off=線からのずれkm */
function onLine(la, lo) { const [a, b, c, d] = S.line, k = Math.cos((a + c) / 2 * Math.PI / 180), ux = (d - b) * k, uy = c - a, L = Math.hypot(ux, uy), px = (lo - b) * k, py = la - a, f = (px * ux + py * uy) / L / L; return { f, km: f * hav(a, b, c, d), off: Math.abs(px * uy - py * ux) / L * 111.2 } }
/* 横の位置が重なる観測所は、線に近いほうだけを出す（丸や家と、名前を1対1にする） */
const apart = (pp, gap) => { const o = []; for (const s of nearStn().sort((a, b) => a.off - b.off)) if (o.every(n => Math.abs(n.km - s.km) * pp > gap)) o.push(s); return o };
const nearStn = () => { const k = S.o.t[S.k]; return Object.entries(S.o.obs).map(([id, s]) => ({ id, n: s.n, v: s.d[k], ...onLine(s.la, s.lo) })).filter(s => s.v && s.f >= 0 && s.f <= 1 && s.off <= 45).sort((a, b) => a.km - b.km) };
const nearBal = () => { const k = S.o.t[S.k]; return Object.entries(S.o.snd).map(([id, s]) => ({ id, n: s.n, d: s.d[k], ...onLine(s.la, s.lo) })).filter(s => s.d && s.f >= 0 && s.f <= 1 && s.off <= 90) };

/* ---------- 地図 ---------- */
function field(o, k, name) {                                /* 気温・雨の色の地図 */
  const cv = el('canvas', { width: o.nx * 4, height: o.ny * 4 }), q = cv.getContext('2d'), I = q.createImageData(cv.width, cv.height), D = I.data, mid = S.mid;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const px = clamp((x + .5) / cv.width * (o.nx - 1), 0, o.nx - 1.001), py = clamp((y + .5) / cv.height * (o.ny - 1), 0, o.ny - 1.001), i = px | 0, j = py | 0, a = px - i, b = py - j, n = j * o.nx + i, f = m => o.sfc(name, k, m);
    const v = lerp(lerp(f(n), f(n + 1), a), lerp(f(n + o.nx), f(n + o.nx + 1), a), b), p = (y * cv.width + x) * 4, c = name === 't2' ? cDiv(v, mid) : v < .2 ? [238, 241, 242] : WET(.15 + .85 * Math.min(1, Math.sqrt(v / 30)));
    D[p] = c[0]; D[p + 1] = c[1]; D[p + 2] = c[2]; D[p + 3] = 255;
  }
  q.putImageData(I, 0, 0); return cv;
}
const LAND = {}; /* 陸の形（海岸線をつないだもの）は ugoki と同じ作り。色だけの地図にする */
function colorMap(m, im) {
  const c = el('canvas', { width: m.W, height: m.H }), g = c.getContext('2d'); g.fillStyle = '#86b4d1'; g.fillRect(0, 0, m.W, m.H); g.fillStyle = '#a9bf88'; g.fill(landOf(m), 'evenodd');
  const w = Math.min(im.width, 700), h = Math.round(w * im.height / im.width), k = el('canvas', { width: w, height: h }), q = k.getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0, w, h); const I = q.getImageData(0, 0, w, h), D = I.data;
  for (let i = 0; i < D.length; i += 4) { const a = clamp((D[i] - 70) / 110, 0, 1); D[i] = D[i + 1] = D[i + 2] = 226 + 29 * a; D[i + 3] = 250 * Math.pow(a, .8) } q.putImageData(I, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(k, 0, 0, m.W, m.H); return c;
}
function drawMap() {
  const o = S.o; if (!o) return;
  gm = new GMap(o.box).fit($('#mwrap').clientWidth, innerWidth <= 900 ? 420 : Math.max(280, innerHeight - $('#mwrap').getBoundingClientRect().top - scrollY - 46)); const g = fitCanvas(C.map, Math.round(gm.W), Math.round(gm.H)), k = o.t[S.k];
  const im = S.img[S.k], sat = S.bg === 'sat' && im; g.fillStyle = '#eef1f2'; g.fillRect(0, 0, gm.W, gm.H); g.imageSmoothingEnabled = true;
  if (sat) { const key = [S.o.id, S.o.title, S.k, gm.W].join(); if (LAND.key !== key || LAND.im !== im) Object.assign(LAND, { key, im, c: colorMap(gm, im) }); g.drawImage(LAND.c, 0, 0) } else if (S.bg !== 'sat') g.drawImage(field(o, S.k, S.bg), 0, 0, gm.W, gm.H);
  gm.grid(g, 'rgba(20,24,28,.14)', INK2);
  gm.coast(g, '#4d6b4a', 1);
  g.textBaseline = 'middle';
  C.map.style.touchAction = NW() && S.line ? 'pan-y' : 'none';
  if (S.iso) {
    const X = x => x * o.res * gm.kx, Y = y => y * o.res * gm.ky, lab = [];
    for (let lv = 920; lv <= 1068; lv += 4) {
      let one = null; g.beginPath();
      contour(o.nx, o.ny, i => o.sfc('p', S.k, i), lv, (a, b) => { g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); if (!one && a[0] > o.nx * .15 && a[0] < o.nx * .85 && a[1] > o.ny * .1 && a[1] < o.ny * .9) one = a });
      g.strokeStyle = 'rgba(20,24,28,.8)'; g.lineWidth = lv % 20 ? 1 : 2.2; g.stroke(); if (one && lv % 8 === 0 && !lab.some(l => Math.hypot(l[1] - X(one[0]), l[2] - Y(one[1])) < 24)) lab.push([lv, X(one[0]), Y(one[1])]);
    }
    g.font = '11px ' + FONT; g.textAlign = 'center'; for (const l of lab) halo(g, l[0], l[1], l[2]);
  }
  if (S.bg !== 'sat') { const T = S.bg === 'r' ? [1, 3, 10, 30] : [-16, -8, 0, 8, 16].map(v => S.mid + v); g.font = '11px ' + FONT; g.textAlign = 'center'; T.forEach((v, i) => { const x = gm.W - 8 - (T.length - i) * 30; g.fillStyle = `rgb(${S.bg === 'r' ? WET(.15 + .85 * Math.min(1, Math.sqrt(v / 30))) : cDiv(v, S.mid)})`; g.fillRect(x, gm.H - 40, 30, 10); halo(g, fx(v, 0), x + 15, gm.H - 23) }); g.textAlign = 'right'; halo(g, S.bg === 'r' ? '雨 mm' : '気温 ℃', gm.W - 14 - T.length * 30, gm.H - 35) }
  if (S.stn) {
    const used = [];
    for (const s of Object.values(o.obs)) {
      const v = s.d[k], [x, y] = gm.xy(s.la, s.lo); if (!v || v[0] == null) continue;
      g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke();
      if (used.some(u => Math.abs(u[0] - x) < 30 && Math.abs(u[1] - y) < 15)) continue; used.push([x, y]); g.font = '700 13px ' + FONT; g.textAlign = 'left'; halo(g, fx(v[0], 0), x + 6, y - 1);
    }
  }
  if (S.bal && S.mode !== 'e' && !GD()) for (const s of Object.values(o.snd)) { if (!s.d[k]) continue; const [x, y] = gm.xy(s.la, s.lo); g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x, y + 2); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(x, y - 9, 5.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke() }
  if (S.bg === 'sat' && !im && o.live) { g.font = '13px ' + FONT; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; halo(g, im === null ? '雲画像は、いまから1日半前まで' : im === false ? 'この時刻の雲画像は読めない' : '雲画像を読みこみ中', gm.W - 8, 18, INK2) }
  if (S.line) {
    const a = gm.xy(S.line[0], S.line[1]), b = gm.xy(S.line[2], S.line[3]); g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    if (S.hit && S.sec) { const f = S.hit[0] / S.sec.km; g.beginPath(); g.arc(lerp(a[0], b[0], f), lerp(a[1], b[1], f), 5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.stroke() }
    for (const [u, t] of [[a, 'A'], [b, 'B']]) { const p = [clamp(u[0], 13, gm.W - 13), clamp(u[1], 13, gm.H - 13)]; g.beginPath(); g.arc(p[0], p[1], 12, 0, 7); g.fillStyle = INK; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '700 14px ' + FONT; g.textAlign = 'center'; g.fillText(t, p[0], p[1] + .5) }
  }
}
let grab = null;
const NW = () => innerWidth <= 900;                          /* 地図が断面の上に来る幅 */
const hold = p => { const L = S.line; if (!L) return 2; const f = q => Math.hypot(q[0] - p[0], q[1] - p[1]), a = f(gm.xy(L[0], L[1])), b = f(gm.xy(L[2], L[3])), o = onLine(...gm.inv(...p)); return Math.min(a, b) < 28 ? (a < b ? 0 : 2) : o.f > 0 && o.f < 1 && o.off / 111.2 * gm.ky < 13 ? 9 : -1 };
C.map.addEventListener('touchstart', e => { if (!gm || !S.o) return; const r = C.map.getBoundingClientRect(), t = e.touches[0]; if (hold([t.clientX - r.left, t.clientY - r.top]) >= 0) e.preventDefault() }, { passive: false });
drag(C.map, e => {
  if (!gm || !S.o) return; const p = [e.x, e.y], q = gm.inv(...p);
  if (e.type === 'down') { const h = hold(p); grab = { p, q, i: h < 0 ? 2 : h, nw: h < 0 || !S.line, lock: h < 0 && NW() && e.e.pointerType === 'touch', L: S.line && [...S.line], pens: S.pens, ruler: S.ruler }; return }
  if (!grab) return;
  if (e.type === 'move' && !grab.lock) {
    if (!grab.on) { if (Math.hypot(p[0] - grab.p[0], p[1] - grab.p[1]) < 6) return; grab.on = true; if (grab.nw) S.line = [...grab.q, ...grab.q] }
    const [n, s, w, ee] = S.o.box, cl = (a, b) => [clamp(a, s + .05, n - .05), clamp(b, w + .05, ee - .05)];
    if (grab.i === 9) { const y = q[0] - grab.q[0], x = q[1] - grab.q[1]; S.line = [...cl(grab.L[0] + y, grab.L[1] + x), ...cl(grab.L[2] + y, grab.L[3] + x)] } else [S.line[grab.i], S.line[grab.i + 1]] = cl(...q);
    lineMoved();
  }
  if (e.type === 'up') {
    const h = grab; grab = null;
    if (!h.on) { const s = e.e.type === 'pointerup' && pickStn(p); if (s) showStn(s); return }
    if (hav(...S.line) < 120) { S.line = h.L; lineMoved(); S.pens = h.pens; S.ruler = h.ruler }
    secPix = null; later();
  }
});
function lineMoved() { S.pens = []; S.ruler = null; S.hit = null; if (S.live) { S.o.section = null; S.sec = null; $('#lsec').disabled = !S.line } later() }
function pickStn(p) { let b = null, m = 15; for (const [id, s] of Object.entries(S.o.obs)) { const q = gm.xy(s.la, s.lo), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < m) { m = d; b = [id, s] } } return b }
function showStn([id, s]) {
  S.pick = id;
  const v = s.d[S.o.t[S.k]], e = $('#mread'); e.textContent = ''; if (!v) return; const f = S.o.t[0].slice(0, 8), n = clamp(Math.ceil((T10.date(S.o.t[S.o.t.length - 1]) - T10.date(f + '00')) / 864e5), 1, 3);
  e.append(el('b', {}, s.n), `（観測）　${fx(v[0])} ℃　湿度 ${fx(v[1], 0)} %　海面の気圧 ${fx(v[2])} hPa　雨 ${fx(v[3])} mm　${v[4] || ''} ${fx(v[5])} m/s　${v[6] || ''}　`, el('a', { href: `teiten.html?st=${id}&d=${f}&n=${n}` }, '1時間ごとに見る'));
}

/* ---------- 断面の上での操作 ---------- */
drag(C.sec, e => {
  if (e.type === 'leave' && e.e.pointerType !== 'mouse') return;
  if (!S.sec || !S.geo || S.view !== 'sec') return; const { g, ph, y0 } = S.geo, r = S.sec, pt = [clamp((e.x - G.l) / g.pw, 0, 1) * r.km, S.mode === 'e' ? Pic.inv((y0 - e.y) / ph) : clamp((y0 - e.y) / ph, 0, 1) * TOP];
  if (S.tool === 'pen') { if (e.type === 'down') S.pens.push({ k: S.k, pt: [pt] }); else if (e.type === 'move' && S.pens.length) S.pens[S.pens.length - 1].pt.push(pt); else if (e.type === 'up') S.pens = S.pens.filter(p => p.pt.length > 3) }
  else if (S.tool === 'ruler') { if (e.type === 'down') S.ruler = [pt, pt]; else if (e.type === 'move' && S.ruler) S.ruler[1] = pt }
  S.hit = e.type === 'leave' || e.e.type === 'pointercancel' || (S.tool === 'pen' && e.type !== 'hover') ? null : pt; readout(e); drawSec();
  if (performance.now() - (drawMap.t || 0) > 60 || e.type === 'leave' || e.type === 'up') { drawMap.t = performance.now(); drawMap() }
});
const slope = ([a, b]) => { const dx = Math.abs(a[0] - b[0]), dz = Math.abs(a[1] - b[1]); return dz > .05 && dx > 1 ? '1/' + Math.round(dx / dz) : '—' };
/* 立体の絵に A・B を書き足した写し */
function glAB() { const c = el('canvas', { width: C.gl.width, height: C.gl.height }), g = c.getContext('2d'), k = c.width / C.gl.clientWidth, [a, b, c2, d] = dome.line; g.drawImage(C.gl, 0, 0); g.scale(k, k); g.font = '700 14px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [t, y, x] of [['A', a, b], ['B', c2, d]]) { const p = dome.proj(dome.P(y, x, .1)); g.beginPath(); g.arc(p[0], p[1], 11, 0, 7); g.fillStyle = INK; g.fill(); g.fillStyle = '#fff'; g.fillText(t, p[0], p[1] + .5) } return c }
function readout(e) {
  const r = S.sec, o = $('#read'); if (!r) { o.textContent = ''; return }
  if (S.tool === 'ruler' && S.ruler) { const [a, b] = S.ruler, dx = Math.abs(a[0] - b[0]), dz = Math.abs(a[1] - b[1]); o.textContent = `横 ${fx(dx, 0)} km　高さ ${fx(dz)} km　かたむき ${slope(S.ruler)}`; return }
  if (!S.hit) { o.textContent = S.mode === 'e' && S.view !== '3d' ? '' : `${MODES[MK()][0]}＝${MODES[MK()][1]}`; return }
  const i = Math.round(S.hit[0] / r.km * (r.N - 1)), bp = e && (S.balPts || []).find(p => Math.hypot(p.x - e.x, p.y - e.y) < 10);
  if (bp) { const v = bp.v, m = at(r, i, v[1] / 1000); o.textContent = `${bp.b.n}の気球（観測）　高さ ${fx(v[1] / 1000, 2)} km　${fx(v[2])} ℃　湿度 ${fx(v[3], 0)} %　｜　同じ高さの計算の値　${m ? fx(m[1]) : '—'} ℃　湿度 ${m ? fx(m[2], 0) : '—'} %`; return }
  const n = at(r, i, S.hit[1]), [km, z] = S.hit; if (!n) { o.textContent = `Aから ${fx(km, 0)} km　地面の中（標高 ${fx(r.gz[i] * 1000, 0)} m）`; return }
  if (S.mode === 'e') { o.textContent = `Aから ${fx(km, 0)} km　高さ ${fx(z)} km　気温 ${fx(n[1])} ℃　風 ${dirName(Math.atan2(-n[5], -n[6]) * 180 / Math.PI)} ${fx(Math.hypot(n[5], n[6]), 0)} m/s`; return }
  o.textContent = `Aから ${fx(km, 0)} km　高さ ${fx(z)} km　気温 ${fx(n[1])} ℃（海面まで下ろすと ${fx(n[1] + z * 10)} ℃）　湿度 ${fx(n[2], 0)} %${n[1] < 0 ? `（氷に対して ${fx(Math.min(100, n[2] * esat(n[1]) / (6.112 * Math.exp(22.46 * n[1] / (n[1] + 272.62)))), 0)} %）` : ''}　水蒸気 ${fx(gm3(n[1], n[2]))} g/m³　風 ${dirName(Math.atan2(-n[5], -n[6]) * 180 / Math.PI)} ${fx(Math.hypot(n[5], n[6]), 0)} m/s（線にそって ${n[3] >= 0 ? 'B' : 'A'} へ ${fx(Math.abs(n[3]), 0)} m/s）・${n[4] >= 0 ? '上' : '下'}へ ${fx(Math.abs(n[4]), 0)} cm/s`;
}

/* ---------- 凡例と出どころ ---------- */
function legend() {
  const hot = isHot(), w = 160, g = fitCanvas($('#lgc'), w, 34), a = hot ? S.mid - 24 : 0, b = hot ? S.mid + 24 : S.mode === 'rh' ? 100 : S.gmax, st = hot ? 10 : S.mode === 'rh' ? 20 : S.gmax / 3; g.font = '11px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'top';
  for (let i = 0; i < w - 20; i++) { g.fillStyle = `rgb(${colr(S.mode, lerp(a, b, (i + .5) / (w - 20)))})`; g.fillRect(10 + i, 2, 1.2, 13) }
  g.fillStyle = INK; for (let v = Math.ceil(a / st) * st; v <= b; v += st) { const x = 10 + (v - a) / (b - a) * (w - 20); g.fillRect(x - .5, 15, 1, 4); g.fillText(String(v).replace('-', '−'), x, 20) }
  $('#lgc').style.display = S.view === '3d' || S.mode === 'e' ? 'none' : ''; $('#midw').style.display = S.mode === 'e' && S.view !== '3d' ? 'none' : '';
  $('#midw').style.visibility = hot || S.view === '3d' ? 'visible' : 'hidden'; $('#mid').value = S.mid; $('#midv').textContent = String(S.mid).replace('-', '−') + ' ℃';
  $('#lgt').textContent = S.view === '3d' ? `青い山＝下ろした気温が ${S.mid} ℃ より低い空気。すじは高さ 1 km ごと。高さは横の ${dome ? dome.ex : 110} 倍` : S.mode === 'e' ? (S.o && S.o.live && !S.raw[S.k] ? '雲は計算の湿度から' : '雲の高さはひまわりの観測から') + '、冷たい空気・雨・矢印は計算と観測からかいた絵。雲のこまかい形は本物とちがう。家の下の数は観測した気温と1時間の雨（mm）' : `色＝${MODES[S.mode][0]} ${MODES[S.mode][2]}` + (S.cloud ? (isHot() ? '　白' : '　線でかこんだ所') + '＝雲がありそうな所' : '') + (S.dt ? `　矢印＝${S.dt} 分間に線にそって進む道のり` : '') + '　○＝観測した値';
}
function src() {
  const e = $('#src'), A = (t, u) => el('a', { href: u, target: '_blank', rel: 'noopener' }, t); e.textContent = '';
  if (S.live) e.append('断面の色・矢印・等圧線・雨・地上の気温の線＝数値予報モデルの計算（NOAA GFS）。観測した値ではない。', A('Weather data by Open-Meteo.com', 'https://open-meteo.com/'), '（', A('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), '・加工して表示）。○（線から40 km以内の観測所）・気球（90 km以内）・雲画像（ひまわり・赤外）＝観測。', A('気象庁ホームページ', 'https://www.jma.go.jp/'), 'のデータを加工して作成。海岸線: Natural Earth。');
  else e.append('○（線から45 km以内の観測所）・気球（90 km以内）・雲画像（ひまわり・赤外）＝観測。', A('気象庁', 'https://www.data.jma.go.jp/stats/etrn/index.php'), 'のデータを加工して作成（雲画像は NOAA Open Data から取得）。断面の色・矢印・雨のぼう・等圧線＝観測をもとに計算で作り直した大気の記録（ERA5）で、約 28 km おきの値。せまい範囲の強い雨や細かい地形は出ない。Contains modified Copernicus Climate Change Service information（', A('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), '）。海岸線: Natural Earth。');
}

/* ---------- 全体 ---------- */
let raf = 0; const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; all() }) };
function all() { if (!S.o) return; if (S.line && S.o.section) calc(); $('#when').textContent = T10.ja(S.o.t[S.k]); $('#tm').max = S.o.t.length - 1; $('#tm').value = S.k; drawMap(); paint(); legend(); readout(); src(); const p = S.pick && S.o.obs[S.pick]; if (p) showStn([S.pick, p]); else $('#mread').textContent = S.line ? GD() ? (S.stn ? '丸の横の数は、観測した気温（℃）' : '') : '丸の横の数は、観測した気温（℃）。A と B は動かせる。丸を押すと、ほかの値も出る' : '' }
function paint() {
  $('#rec').disabled = !S.sec;
  const d3 = S.view === '3d'; C.sec.style.display = d3 ? 'none' : 'block'; C.gl.style.display = d3 ? 'block' : 'none'; $('#ga').hidden = $('#gb').hidden = !d3; if (!d3) { drawSec(); return }
  C.gl.style.height = Math.max(320, geo().ht - 40) + 'px';
  if (!dome) { dome = new Dome(C.gl); if (!dome.g) { err('この端末では立体が表示できない'); return } dome.on = () => { const [a, b, c, d] = dome.line; for (const [q, y, x] of [['#ga', a, b], ['#gb', c, d]]) { const p = dome.proj(dome.P(y, x, .1)); $(q).style.left = p[0] + 'px'; $(q).style.top = p[1] + 'px' } } }
  dome.set(S.o, S.k, S.mid, S.img[S.k], S.line);
}
function setMid() {
  if (!S.sec) return; let g = 0; for (let i = 0; i < S.sec.nl * S.sec.N; i++) g = Math.max(g, gm3(S.sec.t[i], S.sec.rh[i])); S.gmax = [6, 12, 18, 24].find(v => v >= g) || 30;
  let a = 1e9, b = -1e9; for (let i = 0; i < S.sec.N; i++) { const v = S.sec.t2[i] + (S.mode === 't' ? 0 : S.sec.gz[i] * 10); a = Math.min(a, v); b = Math.max(b, v) } S.mid = S.mids[MK()] ?? clamp(Math.round((a + b) / 2), -30, 45) }
async function openCase(id) {
  err(''); S.live = false; $('#livebar').hidden = true; $('#when').textContent = '読みこみ中'; stop();
  try {
    const o = await KK.open(id); if (sel.value !== id) return;
    const q0 = CASES.find(q => q.id === id), img = await Promise.all(o.sat.map(b => b ? new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'data:image/webp;base64,' + b }) : null));
    if (sel.value !== id) return;
    Object.assign(S, { o, img, line: [...o.line], pens: [], ruler: null, hit: null, pick: null, mids: q0.mid != null ? { s: q0.mid } : {}, k: q0.k0 ?? Math.floor((o.t.length - 1) / 2) }); calc(); setMid(); all();
  } catch (x) { if (sel.value !== id) return; S.o = S.sec = null; C.map.width = C.map.width; $('#mread').textContent = $('#when').textContent = ''; paint(); err('事例を読みこめない: ' + x.message) }
}
const ymd = k => `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`, busy = t => { $('#lmsg').textContent = t; $('#lgo').disabled = !!t };
function openLive() {
  stop(); err(''); Object.assign(S, { live: true, o: null, sec: null, line: null, img: [], raw: [], view: 'sec', pens: [], ruler: null, pick: null }); C.map.width = C.map.width; $('#mread').textContent = $('#read').textContent = ''; look('e'); $('#livebar').hidden = false; $('#ld').min = Live.FROM; $('#ld').max = ymd(T10.now()); if (!$('#ld').value) $('#ld').value = ymd(T10.add(T10.now(), -24)); $('#when').textContent = ''; paint(); src();
}
async function liveMap() {
  const d = $('#ld').value; if (!d) return; if (d < Live.FROM || d > ymd(T10.now())) { err('取りよせられるのは 2021年3月25日から今日まで'); return }
  err(''); busy('地図を取りよせている（昔の日は1分ほどかかる）');
  try { const o = await Live.map(d); if (!S.live) return; Object.assign(S, { o, sec: null, img: [], raw: [], pens: [], ruler: null, hit: null, pick: null, k: Math.min(o.t.length - 1, 9) }); all(); $('#lsec').disabled = !S.line; busy(''); liveSat(o) } catch (x) { busy(''); err(x.message) }
}
/* いまのひまわりの画像は暗いので、明るさをのばす（どの時刻も同じ式） */
function bright(c) { const o = el('canvas', { width: c.width, height: c.height }), g = o.getContext('2d'); g.drawImage(c, 0, 0); const I = g.getImageData(0, 0, o.width, o.height), D = I.data; for (let i = 0; i < D.length; i += 4) D[i] = D[i + 1] = D[i + 2] = (D[i] - 28) / 177 * 255; g.putImageData(I, 0, 0); return o }
async function liveSat(o) {
  let T; try { T = new Set(await Hima.times()) } catch (_) { if (S.o === o) { S.img = o.t.map(() => false); drawMap() } return }
  if (S.o !== o) return; S.img = o.t.map(t => T.has(Hima.utc(t)) ? undefined : null); drawMap();
  for (const i of [...o.t.keys()].filter(i => S.img[i] === undefined).sort((a, b) => Math.abs(a - S.k) - Math.abs(b - S.k))) {
    let f, w; try { w = await Hima.frame(Hima.utc(o.t[i]), o.box, 760); f = bright(w) } catch (_) { f = false }
    if (S.o !== o) return; S.img[i] = f; S.raw[i] = f ? w : null; if (i === S.k) { drawMap(); if (S.mode === 'e') { secPix = null; drawSec(); legend() } }
  }
}
async function liveSec() {
  if (!S.o || !S.line) return; if ($('#ld').value !== S.o.title) { err('日付を変えたときは、先に「この日の地図」を押す'); return } const o = S.o, d = o.title, L = [...S.line]; busy('断面を取りよせている（昔の日は1分ほどかかる）'); $('#lsec').disabled = true; err('');
  try {
    o.obs = {}; o.snd = {}; const f = await Live.line(d, L); if (S.o !== o || L.some((v, i) => v !== S.line[i])) { busy(''); return } o.section = f; S.mids = {}; calc(); setMid(); all(); busy('');
    /* 線のそばの観測所を6か所まで（たがいに60 km以上はなす） */
    const pick = []; for (const q of STN.filter(q => q[2] === 's').map(q => ({ q, ...onLine(q[4], q[5]) })).filter(q => q.f >= 0 && q.f <= 1 && q.off <= 40 && q.q[6] < 900).sort((a, b) => a.off - b.off)) if (pick.length < 6 && pick.every(z => Math.abs(z.km - q.km) > 60)) pick.push(q);
    for (const { q } of pick) try { const v = await JMA.day(q[0], q[1], 's', d.replace(/-/g, '')); if (S.o !== o) return; o.obs[q[1]] = { n: q[3].replace(/（.*/, ''), la: q[4], lo: q[5], d: Object.fromEntries(v.map(h => [h.k, [h.t, h.rh, h.p, h.r, h.wd, h.ws, h.wx]])) }; later() } catch (_) { /* その日の値がまだ無い所 */ }
    for (const [id, n, la, lo] of JMA.UP) {                 /* そばの気球の観測（9時・21時） */
      const p = onLine(la, lo); if (p.f < 0 || p.f > 1 || p.off > 90) continue;
      for (const t of o.t.filter(t => /(09|21)$/.test(t))) try { const v = await JMA.sonde(id, t); if (S.o !== o) return; (o.snd[id] = o.snd[id] || { n, la, lo, d: {} }).d[t] = v.filter(r => r[0] >= 250); later() } catch (_) { /* まだ出ていない日もある */ }
    }
  } catch (x) { busy(''); err(x.message); $('#lsec').disabled = false }
}
$('#lgo').onclick = liveMap; $('#lsec').onclick = liveSec;

/* 時刻 */
let timer = 0; const go = k => { if (!S.o) return; S.k = clamp(k, 0, S.o.t.length - 1); S.hit = null; later() }, stop = () => { clearInterval(timer); timer = 0; $('#play').textContent = '再生' };
$('#prev').onclick = () => { stop(); go(S.k - 1) }; $('#next').onclick = () => { stop(); go(S.k + 1) }; $('#tm').oninput = e => { stop(); go(+e.target.value) };
$('#play').onclick = () => { if (timer) return stop(); if (!S.o) return; if (S.k === S.o.t.length - 1) go(0); $('#play').textContent = '止める'; timer = setInterval(() => S.k >= S.o.t.length - 1 ? stop() : go(S.k + 1), S.live ? 450 : 900) };
$('#mid').oninput = e => { S.mid = S.mids[MK()] = +e.target.value; secPix = null; paint(); legend(); if (S.bg === 't2') drawMap() };

/* 操作の部品 */
const mb = seg([['sat', '雲画像'], ['t2', '気温'], ['r', '雨']], S.bg, k => { S.bg = k; drawMap() }), isoC = ck('等圧線', S.iso, v => { S.iso = v; drawMap() }), stnC = ck('観測した気温', S.stn, v => { S.stn = v; drawMap() });
$('#mctl').append(mb, isoC, stnC);
/* 見方は3つ。絵（はじめ）・色の図・立体。色の図のときだけ、こまかい操作を出す */
let look3 = 'e';
function look(k) {
  if (k === '3d' && (S.live || !S.o)) { vw.set(look3); err('立体は、用意してある事例だけで見られる'); return } err(''); look3 = k; vw.set(k); S.view = k === '3d' ? '3d' : 'sec';
  if (k === 'e' || k === '3d') S.mode = 'e'; else if (S.mode === 'e') { S.mode = 's'; md.set('s') } setMid(); secPix = null; parts(); S.o ? all() : paint();
}
function parts() { const c = look3 === 'c' && !GD(), d3 = look3 === '3d'; for (const n of [md, cks, tr]) n.style.display = c ? '' : 'none'; tl.style.display = d3 || (GD() && look3 === 'c') ? 'none' : ''; undo.style.visibility = !d3 && S.tool === 'pen' ? '' : 'hidden' }
const vw = seg([['e', '絵'], ['c', '色の図'], ['3d', '立体']], 'e', look);
const md = seg(Object.entries(MODES).filter(([k]) => k !== 'e').map(([k, v]) => [k, v[0]]), S.mode, k => { S.mode = k; if (k === 's' || k === 't') setMid(); secPix = null; all() });
const cks = el('span', { class: 'row' }, ck('雲', S.cloud, v => { S.cloud = v; secPix = null; all() }), ck('風', S.wind, v => { S.wind = v; all() }), ck('気球', S.bal, v => { S.bal = v; all() }));
const tl = seg([['look', '値を読む'], ['ruler', 'はかる'], ['pen', '線をかく']], S.tool, k => { S.tool = k; C.sec.style.touchAction = k === 'look' ? 'pan-y' : 'none'; if (k !== 'ruler') S.ruler = null; S.hit = null; undo.style.visibility = k === 'pen' ? '' : 'hidden'; drawSec(); readout() });
const tr = seg([['10', '10 km'], ['4', '4 km'], ['real', '実物']], '10', k => { const to = k === 'real' ? 1 : 0, f = S.real, t0 = performance.now(); S.z = k === '4' ? 4 : 10; secPix = null; if (!S.sec || f === to) { S.real = to; drawSec(); legend(); return } const st = t => { const u = clamp((t - t0) / 1400, 0, 1); S.real = lerp(f, to, u * u * (3 - 2 * u)); drawSec(); u < 1 ? requestAnimationFrame(st) : legend() }; requestAnimationFrame(st) });
const undo = el('button', { type: 'button', style: 'visibility:hidden', on: { click() { S.pens.pop(); drawSec() } } }, '1つ消す');
vw.dataset.u = 'view'; tl.dataset.u = undo.dataset.u = 'tool'; $('#sctl').append(vw, md, tl, undo); $('.lg').append(cks, tr); parts();
$('#rec').onclick = () => {
  if (!S.o || !S.sec) return; const L = S.line, r = S.ruler; S.hit = null; all();
  record({ title: `空の断面　${T10.ja(S.o.t[S.k])}`, lines: [`A 北緯${fx(L[0])}° 東経${fx(L[1])}°　→　B 北緯${fx(L[2])}° 東経${fx(L[3])}°（${fx(S.sec.km, 0)} km）`, (S.view === '3d' ? '立体' : S.mode === 'e' ? '絵' : '色: ' + MODES[S.mode][0]) + (isHot() ? `　境目 ${S.mid} ℃` : '') + (r ? `　はかった長さ: 横 ${fx(Math.abs(r[0][0] - r[1][0]), 0)} km・高さ ${fx(Math.abs(r[0][1] - r[1][1]))} km・かたむき ${slope(r)}` : ''), $('#lgt').textContent], images: [C.map, S.view === '3d' ? glAB() : C.sec], src: $('#src').textContent, file: '断面_' + S.o.t[S.k] });
};

/* 事例の一覧 */
const sel = $('#case'), grp = {};
for (const q of window.CASES) (grp[q.grp] = grp[q.grp] || el('optgroup', { label: q.grp })).append(el('option', { value: q.id }, q.title));
sel.append(...Object.values(grp), el('optgroup', { label: '自分で選ぶ' }, el('option', { value: 'live' }, '好きな日を取りよせる（2021年3月25日〜今日）')));
sel.onchange = () => { try { const u = new URL(location); u.searchParams.set('c', sel.value); history.replaceState(null, '', u) } catch (_) { } sel.value === 'live' ? openLive() : openCase(sel.value) };
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { secPix = null; S.o ? later() : paint() }, 120) });
addEventListener('keydown', e => { if (e.target.matches('select,textarea,input:not([type=checkbox])') || $('dialog[open]')) return; if (e.key === 'ArrowLeft') { stop(); go(S.k - 1) } if (e.key === 'ArrowRight') { stop(); go(S.k + 1) } });
/* おすすめの手順から場面を作る。{c:事例, k:時刻の番号, view:'e'|'c'|'3d', mode, tool, bg, iso, stn, play, line} */
async function setScene(a) {
  stop(); if (a.c && (!S.o || S.o.id !== a.c || S.live)) { sel.value = a.c; await openCase(a.c) }
  if (a.line) { S.line = [...a.line]; S.pens = [] } if (a.k != null) S.k = clamp(a.k, 0, S.o.t.length - 1);
  if (a.view) look(a.view); if (a.mode) { S.mode = a.mode; md.set(a.mode); setMid(); secPix = null }
  S.z = a.z || 10; S.wind = a.wind !== false; secPix = null;
  if (a.tool) tl.querySelector(`[data-k="${a.tool}"]`).click(); if (a.bg) mb.querySelector(`[data-k="${a.bg}"]`).click();
  for (const [k, e] of [['iso', isoC], ['stn', stnC]]) if (a[k] != null) { S[k] = a[k]; $('input', e).checked = a[k] }
  all(); if (a.play) $('#play').click();
}
(async () => { const q = new URL(location).searchParams, r = q.get('r'), c = q.get('c'); if (!r) { sel.value = [...sel.options].some(o => o.value === c) ? c : window.CASES[0].id; sel.onchange() } await Guide.run({ set: setScene, rec: () => $('#rec').click() }) })();

'use strict';
/* 雲のできる高さ。気球の観測（本物）の横で、地上の空気のかたまり（計算）を持ち上げる */
shell('kumo.html');
const ZMAX = 13000, DZ = 10, NZ = ZMAX / DZ + 1;
const S = { id: '', name: '', k: '', b: null, T0: 0, R0: 0, P: null, h: 0, max: 0, pre: null, rd: [null, null], seen: false, real: false, ex: false, cmp: false, auto: false, view: 4000, hit: null, vh: null, say: '', pic: true, hold: false, res: [], hum: [], base: null,
  get read() { return this.rd[+this.ex] }, set read(v) { this.rd[+this.ex] = v } };      /* 図から読んだ高さは、計算ごとに別に持つ */
const C = { sky: $('#sky'), vap: $('#vap') };
const GRN = '#157f63', GRN1 = '#cfe9df';
const mi = s => String(s).replace('-', '−'), r10 = v => Math.round(v / 10) * 10;
const err = t => { $('#err').hidden = !t; $('#err').textContent = t || '' };

/* ---------- 気球の値 ---------- */
/* 気象庁の表は海面からの高さ。地上（いちばん下の観測）からの高さにそろえる */
function balloon(raw) {
  const a = raw.filter(v => v[1] != null && v[2] != null).sort((p, q) => p[1] - q[1]), z0 = a[0][1];
  return a.map(v => ({ h: v[1] - z0, p: v[0], t: v[2], rh: v[3] ?? null }));
}
/* 点と点のあいだは直線でつなぐ。観測の無い高さは null */
function env(h, key) {
  const b = S.b; if (h < 0 || h > b[b.length - 1].h) return null;
  for (let i = 1; i < b.length; i++) if (h <= b[i].h) { const p = b[i - 1], q = b[i]; return p[key] == null || q[key] == null ? null : lerp(p[key], q[key], (h - p.h) / (q.h - p.h || 1)) }
  return b[b.length - 1][key];
}
/* 気圧（ふくらむ大きさの計算に使う）。観測より上は同じ割合でのばす */
function pAt(b, h) {
  let i = 1; while (i < b.length - 1 && h > b[i].h) i++;
  const p = b[i - 1], q = b[i]; return Math.exp(lerp(Math.log(p.p), Math.log(q.p), (h - p.h) / (q.h - p.h || 1)));
}
/* 湿度 90 % 以上の高さ [[下,上]…]。「前線の断面」の白い所と同じく、0 ℃ より低い所は氷に対する湿度に直してからくらべる */
const LIM = 90, limAt = t => LIM * (esatMix(t) / esat(t));      /* 気球の湿度が、これ以上なら直すと 90 % 以上 */
function moist() {
  const out = []; for (let h = 0; h <= Math.min(ZMAX, S.b[S.b.length - 1].h); h += DZ) {
    const rh = env(h, 'rh'); if (rh == null || rh < limAt(env(h, 't'))) continue;
    const l = out[out.length - 1]; l && h - l[1] <= DZ ? l[1] = h : out.push([h, h]);
  }
  return out;
}
const THIN = 50;                                               /* これよりうすい帯は出さない（点が1つだけ 90 % にふれた所） */

/* ---------- かたまりの計算 ----------
   10 m ごとに 気温 T、1 m³ の中の水の合計 G・水蒸気 V・水滴 W（g）、体積 X（はじめ＝1）
   はじめの計算: 100 m で 1 ℃ 下がる（評価問題 問6 と同じ）。1 m³ の水蒸気量は変わらない。水滴ができたあとは 100 m で 0.5 ℃（おおよその値。教科書には無い）
   ふくらむ分も入れる: 気球の気圧から、うすまる水蒸気と、水滴ができたあとの下がり方を出す */
function profile(b, T0, R0, ex) {
  const T = new Float64Array(NZ), G = new Float64Array(NZ), V = new Float64Array(NZ), W = new Float64Array(NZ), X = new Float64Array(NZ), g0 = gm3(T0, R0), p0 = pAt(b, 0); let hc = null;
  if (!ex) {
    const td = R0 >= 100 ? T0 : Math.min(T0, dewOfG(g0)); hc = (T0 - td) * 100;
    for (let i = 0; i < NZ; i++) { const h = i * DZ; T[i] = h <= hc ? T0 - h / 100 : td - (h - hc) / 200; G[i] = g0; W[i] = h > hc + 1e-6 ? Math.max(0, g0 - satg(T[i])) : 0; V[i] = g0 - W[i] }
  } else {
    const e0 = esat(T0) * R0 / 100, w = .622 * e0 / (p0 - e0); let t = T0;
    for (let i = 0; i < NZ; i++) {
      const p = pAt(b, i * DZ), K = t + 273.15, e = w * p / (.622 + w), es = esat(t); T[i] = t;
      if (hc == null && e > es * (1 - 1e-9)) hc = i * DZ;
      if (hc == null) { V[i] = G[i] = 216.68 * e / K; t -= DZ / 100 }
      else { V[i] = satg(t); G[i] = Math.max(V[i], w * (p - es) * 1e5 / (287.05 * K)); W[i] = G[i] - V[i]; const rs = .622 * es / (p - es), Lv = 2.501e6 - 2370 * t; t -= (287.05 * K + Lv * rs) / (1005 + Lv * Lv * rs * .622 / (287.05 * K * K)) * Math.log(p / pAt(b, (i + 1) * DZ)) }
    }
  }
  for (let i = 0; i < NZ; i++) X[i] = p0 / pAt(b, i * DZ) * (T[i] + 273.15) / (T0 + 273.15);
  return { T, G, V, W, X, g0, hc, ic: hc == null ? NZ : Math.ceil(hc / DZ - 1e-6) };      /* ic＝水滴が出はじめる目（露点に着いた所） */
}
const at = h => { const i = clamp(Math.round(h / DZ), 0, NZ - 1), P = S.P; return { t: P.T[i], g: P.G[i], v: P.V[i], w: P.W[i], x: P.X[i], sat: satg(P.T[i]), wet: i >= P.ic } };

/* ---------- 左の図 ---------- */
const M = { l: 56, r: 12, t: 24, b: 38 }, HOT = '#f4c0ab', CLD = '#a9caf0';
const small = () => innerWidth <= 900;
const canH = c => small() ? (c === C.sky ? 330 : 230) : clamp(Math.floor(innerHeight - ($('#skyw').getBoundingClientRect().top + scrollY) - (Guide.r ? 62 : 74)), 190, 640);   /* 左右で同じ高さ */
const ring = (x, a, b, r = 5.5) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 2.4; x.strokeStyle = INK; x.stroke() };
const dia = (x, a, b, r = 7) => { x.beginPath(); x.moveTo(a, b - r); x.lineTo(a + r, b); x.lineTo(a, b + r); x.lineTo(a - r, b); x.closePath(); x.lineWidth = 3; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = INK; x.fill() };
const RND = Array.from({ length: 200 }, (_, i) => Math.abs(Math.sin(i * 12.9898 + 4) * 43758.5453) % 1);

/* ふくろ。中の丸は 1個 0.5 g（はじめに 1 m³ の空気をとったとして） */
function bag(x, cx, cy, r, s) {
  const n = Math.max(1, Math.round(S.P.g0 * 2)), nw = s.wet ? clamp(Math.round(s.w / s.g * S.P.g0 * 2), 1, n) : 0, order = [...Array(n).keys()].sort((a, b) => RND[a % 200] - RND[b % 200]), wet = new Set(order.slice(0, nw)), q = clamp(r * .5 / Math.sqrt(n), 1.4, 3.2);
  x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = nw ? '#dfe4e5' : 'rgba(255,255,255,.94)'; x.fill(); x.lineWidth = 2; x.strokeStyle = INK; x.stroke();
  for (let i = 0; i < n; i++) { const a = i * 2.39996, d = r * .84 * Math.sqrt((i + .5) / n); x.beginPath(); x.arc(cx + d * Math.cos(a), cy + d * Math.sin(a), q, 0, 7); if (wet.has(i)) { x.fillStyle = GRN; x.fill() } else { x.fillStyle = '#fff'; x.fill(); x.lineWidth = 1.1; x.strokeStyle = GRN; x.stroke() } }
}

/* 「絵」は kumo.e.js が描く */
function drawSky() {
  if (!S.b) return; if (S.pic) return picSky(); const W = $('#skyw').clientWidth, H = canH(C.sky), x = fitCanvas(C.sky, W, H), b = S.b, top = S.view, P = S.P, nar = W < 560; M.t = S.cmp && nar ? 42 : 24;
  const hw = S.real ? (nar ? 76 : 120) : 0, gap = S.real ? 26 : 0, pw = W - M.l - M.r - hw - gap, ph = H - M.t - M.b, y0 = M.t + ph, R0 = nar ? 17 : 21, Y = h => y0 - h / top * ph;
  const vis = b.filter(v => v.h <= top).map(v => v.t).concat(P.T[0], P.T[top / DZ], env(top, 't') ?? P.T[0]);
  const lo = Math.floor((Math.min(...vis) - 1) / 5) * 5; let hi = Math.ceil((Math.max(...vis) + 1) / 5) * 5; while ((hi - S.T0) / (hi - lo) * pw < 2 * R0 + 26) hi += 5;
  const X = t => M.l + (t - lo) / (hi - lo) * pw; S.geo = { X, Y, y0, ph, pw, top, R0, H: y => clamp((y0 - y) / ph * top, 0, top) };
  x.font = '12px ' + FONT; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  /* 湿度 90 % 以上の帯 */
  const bd = S.real ? S.bd.filter(v => v[0] < top) : [];
  x.fillStyle = '#e2f1ea'; for (const [a, c] of bd) x.fillRect(M.l, Y(Math.min(c, top)), pw + gap + hw, Math.max(2, Y(a) - Y(Math.min(c, top))));
  x.fillStyle = '#93d1ba'; for (const [a, c] of bd) { x.fillRect(M.l, Math.round(Y(a)) - 1, pw + gap + hw, 1); if (c < top) x.fillRect(M.l, Math.round(Y(c)), pw + gap + hw, 1) }
  /* 目盛り */
  const span = hi - lo, ts = span > 45 || (nar && span > 30) ? 10 : 5; x.textAlign = 'center';
  for (let t = Math.ceil(lo / ts) * ts; t <= hi; t += ts) { x.fillStyle = t === 0 ? '#aab0b3' : LN; x.fillRect(Math.round(X(t)), M.t, 1, ph); x.fillStyle = INK; x.fillText(mi(t), X(t), y0 + 15) }
  x.textAlign = 'right'; const hs = top === 4000 ? [0, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000] : [0, 2000, 4000, 6000, 8000, 10000, 12000, 13000];
  for (const h of hs) { x.fillStyle = INK; x.fillText(h, M.l - 8, Y(h)); x.fillRect(M.l - 5, Math.round(Y(h)), 5, 1) }
  x.textAlign = 'left'; x.fillText('地上からの高さ m', 4, 9); x.textAlign = 'right'; x.fillText('気温 ℃', M.l + pw, y0 + 30);
  if (S.cmp) { x.textAlign = 'left'; let q = nar ? 4 : M.l + 74; for (const [c, t] of [[HOT, '赤 まわりよりあたたかい'], [CLD, '青 まわりより冷たい']]) { const y = nar ? 27 : 9; x.fillStyle = c; x.fillRect(q, y - 6, 12, 11); x.fillStyle = INK; x.fillText(t, q + 16, y); q += 30 + x.measureText(t).width } }
  /* 上層雲・中層雲・下層雲の境（教科書 p.185） */
  x.strokeStyle = '#8d9499'; x.lineWidth = 1; x.setLineDash([6, 5]); x.beginPath(); for (const h of [2000, 7000]) if (h < top) { x.moveTo(M.l, Math.round(Y(h)) + .5); x.lineTo(M.l + pw, Math.round(Y(h)) + .5) } x.stroke(); x.setLineDash([]);
  x.textAlign = 'left'; for (const [h, up, dn] of [[2000, '中層雲', '下層雲'], [7000, '上層雲', '中層雲']]) if (h < top) { halo(x, up, M.l + 8, Y(h) - 10, INK2); halo(x, dn, M.l + 8, Y(h) + 11, INK2) }
  /* 観測の終わり */
  const end = b[b.length - 1].h; if (end < top) { x.fillStyle = '#eceeee'; x.fillRect(M.l, M.t, pw, Y(end) - M.t); x.textAlign = 'left'; if (Y(end) - M.t > 16) halo(x, '気球の観測はここまで', M.l + 8, Y(end) - 10, INK2, '#eceeee') }
  x.fillStyle = '#464a4e'; x.fillRect(M.l, y0, pw + gap + hw, 4); x.fillStyle = INK; x.fillRect(M.l, M.t, 1, ph);
  x.save(); x.beginPath(); x.rect(M.l, M.t, pw, ph + 8); x.clip();
  /* まわりの気温とくらべる: 通った高さだけ、右＝あたたかい・左＝冷たい */
  if (S.cmp) for (let y = Math.floor(Y(S.max)); y < y0; y++) { const h = (y0 - y - .5) / ph * top, e = env(h, 't'); if (h < 0 || h > S.max || e == null) continue; const t = at(h).t; x.fillStyle = t >= e ? HOT : CLD; x.fillRect(Math.min(X(t), X(e)), y, Math.abs(X(t) - X(e)), 1.2) }
  /* 気球 */
  x.beginPath(); let on = 0; for (const v of b) { if (v.h > top * 1.4) break; on++ ? x.lineTo(X(v.t), Y(v.h)) : x.moveTo(X(v.t), Y(v.h)) } x.strokeStyle = S.cmp ? INK : '#8d9499'; x.lineWidth = S.cmp ? 1.8 : 1.2; x.stroke();
  /* 通った跡 */
  const n = Math.round(S.max / DZ), c0 = P.ic;
  x.lineCap = 'round'; x.lineJoin = 'round'; if (n) { x.beginPath(); for (let i = 0; i <= n; i++) i ? x.lineTo(X(P.T[i]), Y(i * DZ)) : x.moveTo(X(P.T[0]), y0); x.strokeStyle = INK; x.lineWidth = 2.6; x.stroke() }
  if (c0 <= n) { x.beginPath(); for (let i = c0; i <= n; i++) i > c0 ? x.lineTo(X(P.T[i]), Y(i * DZ)) : x.moveTo(X(P.T[i]), Y(i * DZ)); x.strokeStyle = GRN; x.lineWidth = 6; x.stroke() }
  for (const v of b) if (v.h <= top) ring(x, X(v.t), Y(v.h));
  /* 自分で決めた高さ。名前は左に置く（低い所の左は、いつも空いている） */
  const own = [[S.pre, '予想', [8, 6]], [S.read, '雲ができた高さ', []]].filter(v => v[0] != null && v[0] <= top).sort((p, q) => p[0] - q[0]); let ly = 1e9; x.font = '700 13px ' + FONT; x.textAlign = 'left';
  for (const [h, , d] of own) { const y = Math.round(Y(h)) + .5; x.setLineDash(d); x.strokeStyle = INK; x.lineWidth = 1.6; x.beginPath(); x.moveTo(M.l, y); x.lineTo(M.l + pw, y); x.stroke() } x.setLineDash([]);
  own.forEach(([h, t], i) => { const y = Y(h); ly = !i && own[1] && y - Y(own[1][0]) < 18 && y0 - y > 20 ? y + 12 : Math.min(y - 11, ly - 16); halo(x, `${t} ${h} m`, M.l + (nar ? 8 : 62), ly) }); x.font = '12px ' + FONT;
  /* ふくろ */
  const s = at(S.h), mx = X(s.t), my = Y(S.h), r = R0 * Math.cbrt(s.x); let cx = mx + (r + 13) * .8; if (cx + r > M.l + pw - 2) cx = mx - (r + 13) * .8; const cy = clamp(my - (r + 13) * .6, M.t + r - 6, y0 - r - 8); S.bag = { x: cx, y: cy, r, mx, my };
  x.setLineDash([2, 4]); x.strokeStyle = INK2; x.lineWidth = 1.2; x.beginPath(); x.moveTo(M.l, my); x.lineTo(mx, my); x.lineTo(mx, y0); x.stroke(); x.setLineDash([]);
  x.strokeStyle = INK; x.lineWidth = 1.4; x.beginPath(); x.moveTo(mx, my); x.lineTo(cx, cy); x.stroke(); bag(x, cx, cy, r, s); dia(x, mx, my);
  if (S.hit && S.hit.h <= top) { x.beginPath(); x.arc(X(S.hit.t), Y(S.hit.h), 10, 0, 7); x.strokeStyle = INK; x.lineWidth = 1.5; x.stroke() }
  x.restore();
  /* 湿度の段（「実際の空」のあと） */
  if (S.real) {
    const xl = M.l + pw + gap, HX = v => xl + v / 100 * (hw - 8), rh = b.filter(v => v.rh != null), re = rh[rh.length - 1].h;
    if (re < top) { x.fillStyle = '#eceeee'; x.fillRect(xl, M.t, hw, Y(re) - M.t); if (Y(re) - M.t > 16) { x.textAlign = 'center'; halo(x, '観測なし', xl + hw / 2, (M.t + Y(re)) / 2, INK2, '#eceeee') } }
    x.textAlign = 'center'; for (const v of [0, 50, 100]) { x.fillStyle = LN; x.fillRect(Math.round(HX(v)), M.t, 1, ph); x.fillStyle = INK; x.fillText(v, HX(v), y0 + 15) }
    x.fillStyle = INK; x.fillRect(xl, M.t, 1, ph); x.textAlign = 'right'; x.fillText('湿度 %', xl + hw, y0 + 30);
    x.setLineDash([4, 4]); x.strokeStyle = GRN; x.lineWidth = 1.4; x.beginPath(); let up = 0; for (let y = y0; y >= Math.max(M.t, Y(re)); y -= 2) { const t = env((y0 - y) / ph * top, 't'); if (t == null) break; up++ ? x.lineTo(HX(limAt(t)), y) : x.moveTo(HX(limAt(t)), y) } x.stroke(); x.setLineDash([]); x.textAlign = 'right'; halo(x, '90 % の境', xl + hw, S.cmp ? 9 : M.t - 9, GRN);
    x.save(); x.beginPath(); x.rect(xl - 8, M.t, hw + 14, ph + 8); x.clip(); x.beginPath(); rh.forEach((v, i) => i ? x.lineTo(HX(v.rh), Y(v.h)) : x.moveTo(HX(v.rh), Y(v.h))); x.strokeStyle = GRN; x.lineWidth = 1.8; x.stroke(); for (const v of rh) if (v.h <= top) ring(x, HX(v.rh), Y(v.h), nar ? 4 : 5); x.restore();
    x.textAlign = 'right'; for (const [a, c] of bd) { const u = Y(Math.min(c, top)), d = Y(a) - u; if (d > 15) halo(x, '湿度 90 % 以上', M.l + pw - 6, d > 34 ? u + 12 : u + d / 2, GRN) }
  }
}

/* ---------- 右の図（教科書 p.190 図1 と同じ形） ---------- */
function drawVap() {
  if (!S.b) return; if (S.pic) return picVap(); const W = $('#vapw').clientWidth, H = canH(C.vap), x = fitCanvas(C.vap, W, H), L = 40, R = 14, T = 24, B = 38, pw = W - L - R, ph = H - T - B, y0 = T + ph, P = S.P, s = at(S.h);
  const hi = Math.ceil((S.T0 + 3) / 5) * 5, lo = Math.min(hi - 30, Math.floor(Math.min(P.T[S.view / DZ], S.T0 - 20) / 10) * 10), my = Math.max(P.g0 * 1.3, Math.min(satg(S.T0) * 1.1, P.g0 * 4), .5), st = [.1, .2, .5, 1, 2, 5, 10].find(v => my / v <= 7) || 10, ym = Math.ceil(my / st) * st;
  const X = t => L + (t - lo) / (hi - lo) * pw, Y = g => y0 - g / ym * ph; S.vgeo = { X, Y, lo, hi, L, pw, T: v => lerp(lo, hi, clamp((v - L) / pw, 0, 1)) };
  x.font = '12px ' + FONT; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.textAlign = 'right'; for (let i = 0; i <= Math.round(ym / st); i++) { const g = i * st; x.fillStyle = LN; if (i) x.fillRect(L, Math.round(Y(g)), pw, 1); x.fillStyle = INK; x.fillText(st < 1 ? g.toFixed(1) : g, L - 7, Y(g)) }
  const ts = hi - lo > 45 || W < 420 ? 10 : 5; x.textAlign = 'center'; for (let t = Math.ceil(lo / ts) * ts; t <= hi; t += ts) { x.fillStyle = INK; x.fillRect(Math.round(X(t)), y0, 1, 5); x.fillText(mi(t), X(t), y0 + 15) }
  x.textAlign = 'left'; x.fillText('1 m³ の空気にふくまれる水蒸気 g/m³', 4, 9); x.textAlign = 'right'; x.fillText('気温 ℃', L + pw, y0 + 30);
  x.save(); x.beginPath(); x.rect(L, T - 6, pw + R, ph + 6); x.clip();
  /* 棒: 下＝水蒸気、上＝水滴、点線＝まだふくめる分 */
  const bw = 26, bx = clamp(X(s.t) - bw / 2, L + 1, L + pw - bw), wet = s.wet;
  x.fillStyle = GRN1; x.fillRect(bx, Y(s.v), bw, y0 - Y(s.v)); x.strokeStyle = GRN; x.lineWidth = 1.4;
  if (wet) { x.fillStyle = GRN; x.fillRect(bx, Y(s.g), bw, Math.max(1.5, Y(s.v) - Y(s.g))) } else { x.setLineDash([4, 3]); x.strokeRect(bx, Math.max(T - 20, Y(s.sat)), bw, Y(s.v) - Math.max(T - 20, Y(s.sat))); x.setLineDash([]) }
  x.strokeRect(bx, Y(s.v), bw, y0 - Y(s.v));
  /* 曲線 */
  x.beginPath(); for (let i = 0; i <= 160; i++) { const t = lerp(lo, hi, i / 160); i ? x.lineTo(X(t), Y(satg(t))) : x.moveTo(X(t), Y(satg(t))) } x.strokeStyle = INK; x.lineWidth = 3; x.stroke();
  /* 通った跡 */
  const n = Math.round(S.max / DZ); if (n) { x.beginPath(); for (let i = 0; i <= n; i++) i ? x.lineTo(X(P.T[i]), Y(P.V[i])) : x.moveTo(X(P.T[0]), Y(P.V[0])); x.strokeStyle = GRN; x.lineWidth = 4; x.lineJoin = 'round'; x.stroke() }
  dia(x, X(s.t), Y(s.v));
  /* 名前 */
  const rt = bx + bw + 74 < L + pw, lx = rt ? bx + bw + 7 : bx - 7, wn = s.t < 0 ? '水滴・氷の粒' : '水滴'; x.textAlign = rt ? 'left' : 'right';
  if (y0 - Y(s.v) > 14) halo(x, '水蒸気', lx, y0 - Math.min(16, (y0 - Y(s.v)) / 2), GRN);
  if (wet && Y(s.v) - Y(s.g) > 3) { x.textAlign = 'left'; const w = x.measureText(wn).width; halo(x, wn, clamp(bx + bw + 7, L, L + pw - w), Math.max(T + 4, Y(s.g) - 16), GRN) }
  x.restore();
  /* 曲線の名前は、棒から遠い所に置く */
  const tn = [.93, .8, .66, .52].map(f => lerp(lo, hi, f)).find(t => Y(satg(t)) > T + 14 && Math.abs(X(t) - X(s.t)) > 60) ?? lerp(lo, hi, .3); x.textAlign = 'right'; x.font = '700 12px ' + FONT; halo(x, '飽和水蒸気量', X(tn) - 10, Math.max(T + 8, Y(satg(tn)) - 10)); x.font = '12px ' + FONT;
  if (S.vh != null) { const g = satg(S.vh); x.setLineDash([3, 3]); x.strokeStyle = INK2; x.lineWidth = 1; x.beginPath(); x.moveTo(X(S.vh), y0); if (g <= ym) { x.lineTo(X(S.vh), Y(g)); x.lineTo(L, Y(g)) } else x.lineTo(X(S.vh), T); x.stroke(); x.setLineDash([]) }
}

/* ---------- 文 ---------- */
const CALC = ['100 m で 1 ℃、水滴ができたあとは 0.5 ℃ 下がる', '100 m で 1 ℃、水滴ができたあとは気圧から計算'];
function words() {
  if (!S.b) return; const s = at(S.h), e = env(S.h, 't'), rh = s.wet ? 100 : Math.min(99, Math.round(s.v / s.sat * 100));
  $('#when').textContent = `${S.name}の気球　${T10.ja(S.k)}`; const nr = $('#near'); if (nr) nr.textContent = Guide.r && Place.chosen() && Guide.r.id === 'kumo1' ? `気球を上げているのは全国で15か所くらい。${Place.get()[3]}に近い所を出している` : '';
  $('#read').textContent = S.hit ? `気球（観測）　地上から ${fx(S.hit.h, 0)} m　気温 ${fx(S.hit.t)} ℃` + (S.real ? `　湿度 ${fx(S.hit.rh, 0)}${S.hit.rh == null ? '（観測なし）' : ' %'}` : '')
    : `${S.pic ? 'ふくろ' : '空気のかたまり'}　地上から ${S.h} m　気温 ${fx(s.t)} ℃　湿度 ${rh} %` + (S.cmp ? `　｜　まわりの気温（気球）${e == null ? '観測なし' : fx(e) + ' ℃'}` : '');
  for (const e of $$('.fig')) e.hidden = S.pic; $('#lgw').hidden = S.pic || S.max < S.P.ic * DZ; $('#wname').textContent = s.t < 0 ? '水滴・氷の粒' : '水滴';
  $('#vread').textContent = S.vh != null ? `気温 ${fx(S.vh)} ℃ の飽和水蒸気量 ${fx(satg(S.vh))} g/m³` : `空気 1 m³ に　水蒸気 ${fx(s.v)} g　${s.t < 0 ? '水滴・氷の粒' : '水滴'} ${fx(s.w)} g`;
  $('#calc').textContent = CALC[+S.ex];
  const nt = $('#note'); nt.hidden = S.pic && !(S.ex && S.h > 0); if (S.pic) nt.textContent = nt.hidden ? '' : `ふくろは ${fx(s.x)} 倍にふくらんだ。だから、空気 1 m³ の中の水（水蒸気と水滴）は、${fx(S.P.g0)} g から ${fx(s.g)} g にへった。`; else nt.textContent = S.ex ? 'ふくらむと、1 m³ の中の水蒸気は少なくなる' : S.cmp ? '本当は、あたたかい空気では 0.5 ℃ より小さく、冷たい空気では大きい' : '';
  const st = S.pre == null ? 0 : S.read == null ? 1 : S.real ? 3 : 2, use = Guide.r ? Guide.r.steps[Guide.i].use || [] : [], lock = S.pre == null && !S.hold;      /* lock＝予想がまだなので、ふくろは上げられない */
  const lo = S.bd.length && S.bd[0][0] < THIN, over = S.bd.some(v => v[1] > S.view), mt = '図より上に';
  const sky = !S.bd.length ? `この回は、湿度 90 % 以上の高さが${S.thin ? 'ほとんど' : ''}無い` : S.bd[0][0] >= S.view ? `湿度 90 % 以上の高さは、${mt}ある` : `${S.pic ? '右の雲' : '緑の帯'}は湿度 90 % 以上` + (lo ? '。地面の近くから続' + (over ? `き、${mt}もある` : 'いている') : over ? `。${mt}もある` : 'の高さ');
  $('#guide').textContent = S.say || (Guide.r ? S.real ? sky : lock && use.includes('lift') ? FIRST() : use.includes('rd') && !S.max ? use.includes('lift') ? '高さを書くのは、ふくろを上げてから' : '高さを書くのは、手順2でふくろを上げてから' : '' : 0) || (Guide.r ? '' : ['水滴ができる高さを予想する。図をさわるか、数字を入れる', '丸いふくろを引っぱり上げる。水滴ができはじめた高さを読んで入れる', '「実際の空」を押して、気球の湿度とくらべる', sky][st]);
  $('#step').hidden = !!Guide.r && !$('#guide').textContent && !$$('#step>[data-u]').some(e => !e.classList.contains('gh0'));
  $('#fpre').classList.toggle('now', st === 0); const rl = use.includes('real') && !S.real; $('#fread').classList.toggle('now', st === 1 && S.max > 0 && !rl); $('#real').classList.toggle('now', st === 2 || rl);
  const set = (q, v) => { if (document.activeElement !== $(q)) $(q).value = v ?? '' }; set('#t0', S.T0.toFixed(1)); set('#r0', Math.round(S.R0)); set('#pre', S.pre); set('#rd', S.read);
  $('#pre').disabled = S.seen; $('#rd').disabled = !S.max; $('#real').disabled = !Guide.r && S.read == null && !S.real; $('#real').setAttribute('aria-pressed', String(S.real)); $('#real').classList.toggle('pri', S.real);
  $('#obs').disabled = S.T0 === S.b[0].t && S.R0 === S.R1; $('#go').hidden = !S.cmp; const rs = $('#res'), RW = [...(Guide.r ? S.hum.map(h => [`湿度 ${h.R} %`, `　→　雲ができた高さ ${h.rd} m` + (h.pre == null ? '' : `（予想 ${h.pre} m）`)]) : []), ...S.res.map(r => [r[0], `　${r[1]} m ではなすと　→　${r[2]}`])]; rs.hidden = !RW.length; rs.replaceChildren(...RW.map(r => el('div', {}, el('b', {}, r[0]), r[1]))); $('#up').disabled = lock || S.h >= S.view; $('#down').disabled = S.h <= 0;
}
function src() {
  const e = $('#src'), A = (t, u) => el('a', { href: u, target: '_blank', rel: 'noopener' }, t); e.textContent = '';
  e.append('○＝気球の観測した値。', A('気象庁（過去の気象データ検索・高層）', 'https://www.data.jma.go.jp/stats/etrn/upper/index.php'), 'の値を加工して作成。気象庁の表は海面からの高さなので、観測所の地面からの高さに直した。点と点のあいだは直線でつないだ。ふくろ（◆）の気温、水蒸気・水滴の量、ふくろがつくる雲の底の高さは計算した値で、観測した値ではない。雲の形・丘・家は飾り。100 m で 0.5 ℃ は、おおよその値。気球は雲を写していないので、湿度 90 % 以上の高さを、雲がありそうな所とした。雨がふっているときは、雲の下でも 90 % をこえることがある。0 ℃ より低い所は、氷に対する湿度に直してくらべた（点の湿度は直していない）。');
}
let raf = 0; const all = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; now() }) }, now = () => { words(); drawSky(); drawVap() };

/* ---------- 動かす ---------- */
let run = 0; const halt = () => { cancelAnimationFrame(run); run = 0 };
const calc = () => { S.P = profile(S.b, S.T0, S.R0, S.ex); raise(S.h) };
const raise = h => { S.h = h; S.max = Math.max(S.max, h); if (S.max && S.max >= S.P.ic * DZ) S.seen = true };      /* 水滴を1回でも見たら、予想は直せない */
/* 計算を切りかえる。前の計算で読んだ高さは持ちこまない（もどすと、また出る） */
function setEx(v, t = '') { const old = S.read; halt(); S.ex = v; exBox.checked = v; calc(); S.say = [t, old != null && S.read == null ? '雲ができた高さを読み直す' : ''].filter(Boolean).join('。'); all() }
function again() { halt(); Object.assign(S, { h: 0, max: 0, pre: null, rd: [null, null], seen: false, real: false, hit: null, vh: null, say: '' }); $('#pre').value = $('#rd').value = ''; all() }
/* 地上の空気を変える前のようす（予想・読んだ高さ・ふくろの高さ）をとっておき、観測の値にもどすときに、いっしょにもどす */
const own = () => S.T0 !== S.b[0].t || S.R0 !== S.R1, air = (T, R) => { if (!own()) S.base = { h: S.h, max: S.max, pre: S.pre, rd: [...S.rd], seen: S.seen, real: S.real }; S.T0 = T; S.R0 = R; calc(); again() };
function toObs() { if (!own()) return; S.T0 = S.b[0].t; S.R0 = S.R1; calc(); again(); if (S.base) { Object.assign(S, S.base, { rd: [...S.base.rd] }); raise(S.h) } }
/* 湿度ごとの、読んだ高さ（おすすめで見くらべる） */
const keepHum = () => { const R = Math.round(S.R0); S.hum = S.hum.filter(q => q.R !== R || q.T !== S.T0); if (S.read != null) S.hum.push({ R, T: S.T0, pre: S.pre, rd: S.read }); S.hum.sort((a, b) => b.R - a.R) };
function lift(h) { raise(clamp(r10(h), 0, S.view)); S.hit = S.vh = null; S.say = ''; all() }
const FIRST = () => Guide.r ? '先に予想の線を引く。絵をさわると引ける' : '先に予想の高さを決める。図をさわるか、数字を入れる', first = () => { S.say = FIRST(); all() };
/* 予想を置いてよいか。おすすめでは、予想かふくろを使う手順だけ */
const canPre = () => !S.hold && (!Guide.r || (Guide.r.steps[Guide.i].use || []).some(u => u === 'pre' || u === 'lift'));
/* 手をはなす: まわりよりあたたかければ上へ、冷たければ下へ。動く速さは図のための速さ */
function release() {
  halt(); const dT = h => { const e = env(h, 't'); return e == null ? null : at(h).t - e }, d = dT(S.h), h0 = S.h, stop = t => { halt(); S.say = t; if (S.h !== h0) { const n = Guide.r ? T10.ja(S.k, false) : `${S.name}　${T10.ja(S.k)}`; S.res = [...S.res.filter(r => r[0] !== n), [n, h0, !S.h ? '地上まで下がった' : `${S.h} m${/終わって/.test(t) ? '（気球の観測はここまで）' : /はしまで/.test(t) ? '（図の上のはし）' : ''}`]].slice(-3) } all() };
  if (d == null) return stop('この高さは気球の観測が無いので、くらべられない');
  if (Math.abs(d) < .05) return stop('まわりと同じ気温なので動かない');
  const dir = Math.sign(d); let last = performance.now(), m = 0; S.say = '';
  const tick = t => {
    m += Math.min(60, t - last) / 1000 * clamp(350 + 350 * Math.abs(dT(S.h) || 0), 350, 1800) * (S.view > 4000 ? 2 : 1); last = t;
    while (m >= DZ) {
      m -= DZ; const h = S.h + dir * DZ; if (h < 0) return stop('地上まで下がった'); if (h > ZMAX) return stop('図の上のはしまで上がった');
      const e = dT(h); if (e == null) return stop('気球の観測がここで終わっている');
      if (h > S.view) { S.view = ZMAX; vw.set('13000') }
      raise(h); if (e * dir <= 0) return stop(!h ? '地上まで下がった' : `地上から ${h} m で、まわりと同じ気温になって止まった`);
    }
    now(); run = requestAnimationFrame(tick);
  };
  run = requestAnimationFrame(tick);
}
/* 上がるのは、ふくろか◆をつかんだときだけ。指のときは、動かさずにさわると予想を置く。ほかの所から始まる指の動きは、ページ送りにまわす */
let grab = null;
drag(C.sky, e => {
  const q = S.geo; if (!q || !S.b) return; const tch = e.e.pointerType === 'touch', cut = e.e.type === 'pointercancel', far = tch ? 8 : 0, g = S.bag;
  if (e.type === 'leave' && tch) return;              /* 指をはなしても、読んだ値は残す */
  const onBag = Math.hypot(e.x - g.x, e.y - g.y) < g.r + 14 + far || Math.hypot(e.x - g.mx, e.y - g.my) < 16 + far, onPre = S.pre != null && !S.seen && !onBag && Math.abs(e.y - q.Y(S.pre)) < 12 + far;
  if (e.type === 'down') {
    halt(); S.vh = null; C.sky.focus({ preventScroll: true }); if (S.pre == null && onBag && canPre()) { grab = null; first(); return }
    grab = S.pre == null && canPre() ? (tch ? { tap: true, x: e.x, y: e.y } : { pre: true, off: 0, moved: true }) : onPre ? { pre: true, off: q.Y(S.pre) - e.y, y: e.y } : onBag && (S.pre != null || S.hold) ? { y: e.y, h: S.h } : null;
  }
  if (grab && !grab.tap && !grab.moved && Math.abs(e.y - grab.y) > 2) grab.moved = true;
  let hit = null, d = 14; if (e.type !== 'leave' && !cut && !(grab && (grab.moved || grab.tap))) for (const v of S.b) if (v.h <= q.top) { const m = Math.hypot(q.X(v.t) - e.x, q.Y(v.h) - e.y); if (m < d) { d = m; hit = v } }
  if (grab && grab.tap) { if (cut || Math.hypot(e.x - grab.x, e.y - grab.y) > 8) grab = null; else if (e.type === 'up') { S.pre = r10(q.H(e.y)); S.say = ''; grab = null } }
  else if (grab && e.type === 'up') { const up = !grab.pre && grab.moved && !cut; grab = null; if (up && S.cmp && !S.hold) release() }
  else if (grab && grab.moved) { S.say = ''; if (grab.pre) S.pre = r10(q.H(e.y + grab.off)); else raise(clamp(r10(grab.h + (grab.y - e.y) / q.ph * q.top), 0, q.top)) }
  S.hit = hit; C.sky.style.cursor = grab ? 'grabbing' : onBag ? 'grab' : (S.pre == null && canPre()) || onPre ? 'ns-resize' : 'default'; all();
});
C.sky.addEventListener('touchstart', e => { if (grab && !grab.tap) e.preventDefault() }, { passive: false });      /* つかんだときだけ、ページを止める */
drag(C.vap, e => { if (!S.vgeo || (e.type === 'leave' && e.e.pointerType === 'touch')) return; S.vh = e.type === 'leave' ? null : r10(S.vgeo.T(e.x) * 100) / 100; all() });
C.sky.addEventListener('keydown', e => { const k = { ArrowUp: 10, ArrowDown: -10, PageUp: 100, PageDown: -100 }[e.key]; if (!k) return; e.preventDefault(); if (S.pre == null && !S.hold) return first(); halt(); lift(S.h + k) });

/* ---------- 部品 ---------- */
const vw = seg([['4000', '4000 m'], ['13000', '13000 m']], '4000', k => { S.view = +k; if (S.h > S.view) { halt(); S.h = S.view } all() });
const bt = (id, t, a, f) => el('button', { type: 'button', id, 'aria-label': a, on: { click: f } }, t);
const pc = seg([['e', '絵'], ['c', '図']], 'e', k => look(k)), look = k => { S.pic = k === 'e'; pc.set(k); if (!Guide.r) try { sessionStorage.setItem('kk_kumo_look', k) } catch (_) { } S.hit = S.vh = null; all() }; pc.dataset.u = 'look'; pc.classList.add('kw');
const more = $('#more'), setMore = v => { document.body.classList.toggle('more', v); more.setAttribute('aria-pressed', String(v)); try { sessionStorage.setItem('kk_kumo_more', v ? '1' : '') } catch (_) { } if (!v && !S.pic) S.pic = true, pc.set('e'); if (S.b) all() }; more.onclick = () => setMore(!document.body.classList.contains('more'));
let cmpC; $('#sctl').append(pc, vw, bt('down', '▼ 100 m', '100 m 下げる', () => { halt(); lift(S.h - 100) }), bt('up', '▲ 100 m', '100 m 上げる', () => { halt(); lift(S.h + 100) }),
  cmpC = ck('まわりの気温とくらべる', false, v => {      /* 0.5 ℃ のままでは、夏と冬で反対の答えになるので、計算もいっしょに切りかえる */
    halt(); S.cmp = v; S.say = ''; if (v && !S.ex) { setEx(true, '計算も「ふくらむ分も入れる」に変えた'); S.auto = true } else if (!v && S.auto) { S.auto = false; setEx(false) } else all() }), bt('go', '手をはなす', '手をはなす', () => { S.pre == null ? first() : release() }));
vw.dataset.u = 'view'; $('#up').dataset.u = $('#down').dataset.u = 'lift'; cmpC.dataset.u = 'cmp'; $('#go').dataset.u = 'go';
$('#vctl').append(ck('ふくらむ分も入れる', false, v => { S.auto = false; setEx(v) })); const exBox = $('#vctl input');
const num = (q, a, b, f) => { const i = $(q), g = fin => { const v = i.value === '' ? null : +i.value; if (v == null || Number.isNaN(v) || v < a || v > b) { if (fin) { i.blur(); all() } return } f(v, fin) }; i.addEventListener('input', () => g(false)); i.addEventListener('change', () => g(true)); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur() }) };
num('#t0', -40, 45, (v, fin) => { if (fin && v !== S.T0) air(v, S.R0) });
num('#r0', 1, 100, (v, fin) => { if (fin && v !== S.R0) air(S.T0, v) });
num('#pre', 0, ZMAX, v => { S.pre = v; S.say = ''; if (v > S.view) { S.view = ZMAX; vw.set('13000') } all() });
num('#rd', 0, ZMAX, v => { S.read = v; keepHum(); S.say = ''; all() });
for (const q of ['#pre', '#rd']) $(q).addEventListener('input', () => { if ($(q).value === '') { S[q === '#pre' ? 'pre' : 'read'] = null; if (q === '#rd') { S.real = false; keepHum() } S.say = ''; all() } });
$('#obs').onclick = () => { if (Guide.r) return toObs(), all(); S.T0 = S.b[0].t; S.R0 = S.R1; calc(); again() };
$('#again').onclick = again;
$('#real').onclick = () => { S.real = !S.real; S.say = ''; all() };

/* 表と記録 */
const HOW = ['1 ℃ と 0.5 ℃', 'ふくらむ分も入れる'], how = () => HOW[+S.ex];
let rows = store.get('kumo_rows', []); if (!Array.isArray(rows)) rows = [];
function table() {
  const e = $('#tbl'); e.textContent = ''; e.hidden = !rows.length; if (!rows.length) return; const H = ['気球の場所と日時', '地上の気温 ℃', '湿度 %', '予想 m', '雲ができた高さ m', '計算', ''];
  e.append(el('table', {}, el('tr', {}, ...H.map(t => el('th', {}, t))), ...rows.map((r, i) => el('tr', {}, ...r.map(t => el('td', {}, t)), el('td', {}, el('button', { type: 'button', on: { click() { rows.splice(i, 1); store.set('kumo_rows', rows); table() } } }, '消す'))))));
}
$('#add').onclick = () => { if (!S.b) return; rows.push([`${S.name}　${T10.ja(S.k)}`, fx(S.T0) + (own() ? '（自分で決めた）' : ''), fx(S.R0, 0), S.pre == null ? '—' : String(S.pre), S.read == null ? '—' : String(S.read), how()]); store.set('kumo_rows', rows); table(); S.say = `下の表に足した（${rows.length} 行）`; all() };
$('#rec').onclick = () => {
  if (!S.b) return; halt(); S.hit = S.vh = null; now(); const s = at(S.h);
  record({ title: `雲のできる高さ　${S.name}の気球　${T10.ja(S.k)}`, lines: [
    `地上の空気　気温 ${fx(S.T0)} ℃　湿度 ${fx(S.R0, 0)} %（${own() ? '自分で決めた値' : '気球の観測の値'}）　予想 ${S.pre == null ? '—' : S.pre + ' m'}　雲ができた高さ（図から読んだ値） ${S.read == null ? '—' : S.read + ' m'}`,
    `計算　${CALC[+S.ex]}${S.ex ? '（ふくらむ分も入れる）' : ''}`,
    ...(S.rd[+!S.ex] == null ? [] : [`もう1つの計算（${HOW[+!S.ex]}）で読んだ、雲ができた高さ ${S.rd[+!S.ex]} m`]),
    `${S.pic ? 'ふくろの空気' : '空気のかたまり'}（計算した値）　地上から ${S.h} m　気温 ${fx(s.t)} ℃　水蒸気 ${fx(s.v)} g/m³　水滴 ${fx(s.w)} g/m³`, ...(Guide.r && S.hum.length ? ['湿度と、雲ができた高さ（図から読んだ値）　' + S.hum.map(h => `湿度 ${h.R} % → ${h.rd} m`).join('　')] : []), ...S.res.map(r => `${r[0]}　${r[1]} m で手をはなすと ${r[2]}`)],
  images: [C.sky, C.vap], src: S.pic ? '○＝気球の観測した値。気象庁（過去の気象データ検索・高層）の値を加工して作成。ふくろの気温、水蒸気・水滴の量、ふくろがつくる雲の底の高さは計算した値。雲の形・丘・家は飾り。' + (S.real ? '「実際の空」の雲＝気球の湿度が 90 % 以上の高さ（0 ℃ より低い所は、氷に対する湿度に直した）。' : '') : `○＝気球の観測した値。気象庁（過去の気象データ検索・高層）の値を加工して作成。◆と、水蒸気・水滴の量は計算した値。` + (S.max && S.max >= S.P.ic * DZ ? '緑の太い線＝水滴がある間。' : '') + (S.cmp ? '赤＝まわりよりあたたかい高さ、青＝まわりより冷たい高さ。' : '') + (S.real ? '緑の帯＝気球の湿度が 90 % 以上の高さ（0 ℃ より低い所は、氷に対する湿度に直した）。' : ''), file: `雲のできる高さ_${S.name}_${S.k}` });
};

/* ---------- 気球を開く ---------- */
function show(id, name, k, raw) {
  const b = balloon(raw), r = b.find(v => v.rh != null); if (b.length < 3 || !r) throw new Error('この回は湿度の観測が無い');
  Object.assign(S, { id, name, k, b, T0: b[0].t, R0: r.rh, R1: r.rh, view: 4000, h: 0, max: 0, hum: [], base: null }); const m = moist(); S.bd = m.filter(v => v[1] - v[0] >= THIN); S.thin = b.some(v => v.rh != null && v.rh >= limAt(v.t)); vw.set('4000'); calc(); again();
  try { const u = new URL(location); if (u.searchParams.get('r')) return; u.searchParams.set('u', id + '_' + k); history.replaceState(null, '', u) } catch (_) { }
}
const nameOf = id => (JMA.UP.find(v => v[0] === id) || ['', id])[1];
let job = 0;
async function fetchOne(id, k) {
  const me = ++job; err(''); $('#lgo').disabled = true; $('#lmsg').textContent = '取りよせている';
  try { const raw = await JMA.sonde(id, k); if (me !== job) return; show(id, nameOf(id), k, raw) }
  catch (x) { if (me === job) err(/観測が無い/.test(x.message) ? `${nameOf(id)}　${T10.ja(k)}　${x.message}。ほかの日か、もう1つの時刻を選ぶ` : x.message + '。見本は、つながらなくても使える') }
  if (me === job) { $('#lgo').disabled = false; $('#lmsg').textContent = '' }
}
/* 見本。右の言葉は、その日に何があったかだけ */
const NOTE = { '47600_2021122609': '日本海側で雪の日', '47741_2024092109': '能登で大雨の日', '47646_2026081309': '千葉で大雨の日', '47646_2026081321': '千葉で大雨の日' };
const ORDER = ['47646_2026121509', '47600_2021122609', '47646_2021122609', '47741_2022042609', '47741_2022042621', '47646_2026050109', '47741_2024101909', '47741_2024101921', '47646_2026072509', '47646_2026081309', '47646_2026081321', '47741_2024092109'];
window.SND = window.SND || {}; const KAKU = Object.keys(window.SNDK || {}).filter(k => !SND[k]).map(k => k.slice(1)); for (const k of KAKU) SND['u' + k] = SNDK['u' + k];
const have = Object.keys(SND).map(k => k.slice(1)).filter(k => !KAKU.includes(k)), base = [...ORDER.filter(k => have.includes(k)), ...have.filter(k => !ORDER.includes(k))], list = [...base, ...KAKU];
/* えらんだ場所にいちばん近い気球。雲のできる高さがくらべやすい日（KAKU）から */
const nearK = () => { const p = Place.get(), d = k => { const u = JMA.UP.find(v => v[0] === k.slice(0, 5)); return hav(p[4], p[5], u[2], u[3]) }, a = KAKU.length ? KAKU : ['47600_2021122609']; return a.slice().sort((x, y) => d(x) - d(y))[0] };
const op = k => { const [id, t] = k.split('_'); return el('option', { value: k }, `${nameOf(id)}　${T10.ja(t)}` + (NOTE[k] ? `　${NOTE[k]}` : '')) };
const sel = $('#case'); sel.append(...(KAKU.length ? [el('optgroup', { label: '各地の朝' }, ...KAKU.map(op))] : []), el('optgroup', { label: 'ほかの日' }, ...base.map(op)), el('optgroup', { label: '自分で選ぶ' }, el('option', { value: 'live' }, '好きな日を取りよせる（1988年〜今日）')));
$('#lp').append(...JMA.UP.map(v => el('option', { value: v[0] }, v[1]))); const lpNear = () => { const p = Place.get(); $('#lp').value = JMA.UP.slice().sort((a, b) => hav(p[4], p[5], a[2], a[3]) - hav(p[4], p[5], b[2], b[3]))[0][0] }; lpNear(); let lh = '09'; const hs = seg([['09', '9時'], ['21', '21時']], lh, k => { lh = k }); $('#lh').append(hs);
const ymd = k => `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`; $('#ld').min = '1988-01-01'; $('#ld').max = ymd(T10.now()); $('#ld').value = ymd(T10.add(T10.now(), -24));
sel.onchange = () => { job++; $('#lgo').disabled = false; $('#lmsg').textContent = ''; err(''); const live = sel.value === 'live'; $('#livebar').hidden = !live; if (live) { all(); return } const [id, k] = sel.value.split('_'); show(id, nameOf(id), k, SND['u' + sel.value]) };
$('#lgo').onclick = () => { const d = $('#ld').value.replace(/-/g, ''), k = d + lh; if (d.length !== 8 || d < '19880101') return err('1988年1月1日から今日までの日付を選ぶ'); if (k > T10.now()) return err('まだその時刻になっていない'); fetchOne($('#lp').value, k) };
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(all, 120) });
src(); table();
/* ---------- おすすめの手順から場面を作る ----------
   u 気球（near＝えらんだ場所に近い所）・view 図の上のはし・cmp まわりとくらべる・h ふくろをその高さに置く（はなしても動かない）
   reset 予想から始める（地上の空気も観測の値にもどす）・obs 地上の空気を観測の値にもどす・ground ふくろを地上に置く（予想は残す）・real 実際の空を出すか・clear 結果を消す */
async function setScene(s) {
  halt(); if (s.u) { const k = s.u === 'near' ? nearK() : s.u; if (S.id + '_' + S.k !== k) { if (S.cmp) $('input', cmpC).click(); sel.value = k; sel.onchange() } }
  if (s.reset || s.obs) toObs(); if (s.reset) again(); if (s.ground) { S.h = S.max = 0; S.seen = false; S.rd = [null, null] } if (s.real != null) S.real = s.real;
  look('e'); if (s.view) { S.view = s.view; vw.set(String(s.view)); if (S.h > S.view) S.h = S.view } if (s.cmp != null && s.cmp !== S.cmp) $('input', cmpC).click(); if (s.clear) S.res = [], S.hum = []; S.hold = !!s.h; if (s.h) { S.max = 0; raise(s.h) } S.say = ''; now(); scrollTo(0, 0);
}
addEventListener('place', () => { lpNear(); if (Guide.r) { if (Guide.box && Guide.r.steps.some(q => q.set && q.set.u === 'near')) Guide.go(0) } else {      /* 近くの気球を使うおすすめは、場所が変わったらはじめから */
   sel.value = nearK(); sel.onchange() } });
try { if (sessionStorage.getItem('kk_kumo_more') && !new URL(location).searchParams.get('r')) { setMore(true); if (sessionStorage.getItem('kk_kumo_look') === 'c') { S.pic = false; pc.set('c') } } } catch (_) { }
{ const q = new URL(location).searchParams.get('u') || '', m = /^(\d{5})_(\d{8})(09|21)$/.exec(q); sel.value = list.includes(q) ? q : Place.chosen() ? nearK() : KAKU[0] ? nearK() : list[0]; sel.onchange(); if (m && !list.includes(q) && JMA.UP.some(v => v[0] === m[1])) { sel.value = 'live'; sel.onchange(); $('#lp').value = m[1]; $('#ld').value = ymd(m[2] + '00'); lh = m[3]; hs.set(lh); $('#lgo').click() } }
Guide.run({ set: setScene, rec: () => $('#rec').click() });

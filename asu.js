/* 明日の天気: 過去の本物の3日間を見て、4日目を予想し、本当の4日目とくらべる
   データは data/yohou_<場面>.js（bake/bake_yohou.py）。YOHOU[場面] = { d:4日の日付, sat:3時間ごとの雲, p:気圧, hl:高・低の場所, st:{観測所:{n,la,lo,h:1〜96時の値,d:日ごとの値}} } */
'use strict';
shell('asu.html');
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h) };
const SCN = [['haru', '春'], ['tsuyu', 'つゆ'], ['aki', '秋'], ['huyu', '冬']], VIEW = [46, 24, 113, 150], REL = ['おととい', 'きのう', 'きょう', 'あした'];
/* h の中の順番 */
const T = 0, R = 1, WS = 2, WD = 3, WX = 4, SUN = 5, PR = 6, SNOW = 7, CC = 8, RH = 9;
const S = { s: '', o: null, pt: '', two: null, t: 12, open: false, rev: null, more: false, cloud: true, iso: true, num: false, names: false, look: null, plc: '', town: true, fix: false, y: {} };
const C = { map: $('#map'), gr: $('#gr') }, YEL = '#f4bd3a', CL = '#6d8292';
const err = t => { $('#err').hidden = !t; $('#err').textContent = t || '' };
const dayN = i => { const d = S.o.d[i]; return `${+d.slice(4, 6)}月${+d.slice(6)}日` }, dayY = i => S.o.d[i].slice(0, 4) + '年' + dayN(i), st = (b = S.pt) => S.o.st[b], tmax = () => S.open ? 96 : 72;
const hname = h => h === 24 ? '24時' : h + '時', clockJa = t => { const h = Math.max(1, Math.round(t)), d = Math.floor((h - 1) / 24); return `${dayN(d)} ${hname(h - d * 24)}` };

/* ---------- 天気の種類 ----------  0 晴れ・1 うすぐもり・2 くもり・3 雨・4 雪 */
const NAME = ['晴れ', 'うすぐもり', 'くもり', '雨', '雪'], kind = w => /雪|あられ|みぞれ/.test(w) ? 4 : /雨/.test(w) ? 3 : /晴/.test(w) ? 0 : w === '薄曇' ? 1 : 2;
/* 観測した天気。「雷電」は雨のことを言わないので、その1時間の雨で決める */
const kindO = h => !/雷/.test(h[WX]) ? kind(h[WX]) : h[R] == null ? 2 : h[T] < 1 ? 4 : 3;
const nameAt = (s, i) => { const k = kindAt(s, i); return /雷/.test(s.h[i][WX]) ? (k > 2 ? '雷と' + NAME[k] : '雷') : NAME[k] };
/* こまの絵の天気。その時刻はくもりでも、前の1時間に 1 mm 以上ふっていれば雨をかく */
const kindE = (s, i) => { const k = kindAt(s, i), h = s.h[i]; return k < 3 && h[R] >= 1 ? (h[T] < 1 ? 4 : 3) : k };
/* 気象庁の天気の書き方を、ボタンと同じ言葉にする */
const ja = t => t.replace(/快晴|薄曇|晴れ?|曇|後|伴う/g, a => ({ 薄曇: 'うすぐもり', 晴: '晴れ', 曇: 'くもり', 後: 'のち', 伴う: 'ともなう' })[a] || a);
/* i 番目（0=1時）の天気。観測が3時間おきの所は、近い時刻の観測と、その時刻の雨から決める */
function kindAt(s, i) {
  const h = s.h[i]; if (h[WX]) return kindO(h); let k = -1;
  for (const j of [-1, 1, -2, 2, -3, 3]) if (s.h[i + j] && s.h[i + j][WX]) { k = kindO(s.h[i + j]); break }
  if (h[R] != null) return h[R] >= .5 || k > 2 ? (k === 4 || h[T] < 1 ? 4 : 3) : k < 0 ? 2 : k;
  if (k > 2) k = 2; if (h[SUN] != null) return h[SUN] >= .5 ? 0 : k < 0 || (h[SUN] < .1 && k === 0) ? 2 : k; return k < 0 ? 2 : k;
}
/* 雲の多さ 0〜1。雲量の観測、天気、日照から */
function coverAt(s, i) {
  const h = s.h[i], k = kindAt(s, i), hr = i % 24 + 1; let c = h[CC] != null ? h[CC] / 10 : /快晴/.test(h[WX]) ? .02 : [.32, .5, 1, 1, 1][k];
  if (h[CC] == null && k < 3 && h[SUN] != null && hr > 8 && hr < 17) c = clamp((c + 1 - h[SUN]) / 2 - .12 * h[SUN], 0, 1); return h[R] >= .5 ? 1 : c;
}

/* ---------- 小さな絵 ---------- */
const mk = (w, h) => { const d = Math.min(devicePixelRatio || 1, 2), c = el('canvas', { width: Math.round(w * d), height: Math.round(h * d) }), g = c.getContext('2d'); g.scale(d, d); c.style.width = w + 'px'; c.style.height = h + 'px'; return [c, g] };
const ell = (g, x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7) };
function sun(g, x, y, r) { g.lineCap = 'round'; g.strokeStyle = '#d99a1c'; g.lineWidth = Math.max(1.4, r * .16); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 1.28, y + Math.sin(a) * r * 1.28); g.lineTo(x + Math.cos(a) * r * 1.62, y + Math.sin(a) * r * 1.62); g.stroke() } ell(g, x, y, r, r); g.fillStyle = '#ffd257'; g.fill(); g.lineWidth = Math.max(1, r * .1); g.stroke() }
function moon(g, x, y, r) { g.beginPath(); g.arc(x, y, r, .9, 5.4); g.quadraticCurveTo(x - r * .5, y + r * .1, x + Math.cos(.9) * r, y + Math.sin(.9) * r); g.closePath(); g.fillStyle = '#ffe39a'; g.fill(); g.strokeStyle = '#a07a1e'; g.lineWidth = Math.max(1, r * .12); g.lineJoin = 'round'; g.stroke() }
/* もくもくの丸を、外がわのふちだけ見えるようにかく。b = [[x,y,横,縦]…] または [x,y,幅,高さ,'r'] */
function puff(g, b, line = CL, fill = '#fff', w = 1.5) { for (const [c, e] of [[line, w], [fill, 0]]) { g.fillStyle = c; for (const q of b) if (q[4]) g.fillRect(q[0] - e, q[1] - e, q[2] + 2 * e, q[3] + 2 * e); else { ell(g, q[0], q[1], q[2] + e, q[3] + e); g.fill() } } }
const cloudB = (x, y, r) => [[x - r * .72, y + r * .12, r * .55, r * .42], [x - r * .1, y - r * .25, r * .62, r * .58], [x + r * .68, y + r * .08, r * .55, r * .46], [x, y + r * .26, r * 1.15, r * .3]];
function cloud(g, x, y, r, dark) { puff(g, cloudB(x, y, r), CL, dark ? '#dfe5ea' : '#fff', Math.max(1.1, r * .09)) }
function kasa(g, x, y, r) { g.lineCap = 'round'; g.strokeStyle = INK2; g.lineWidth = Math.max(1.3, r * .13); g.beginPath(); g.moveTo(x, y - r); g.lineTo(x, y + r * .72); g.arc(x + r * .2, y + r * .72, r * .2, Math.PI, 0, true); g.stroke();
  g.beginPath(); g.arc(x, y, r * .98, Math.PI, 0); for (let i = 2; i >= 0; i--) g.arc(x + (i - 1) * r * .655, y, r * .327, 0, Math.PI, true); g.closePath(); g.fillStyle = YEL; g.fill(); g.strokeStyle = '#8a6410'; g.lineWidth = Math.max(1, r * .1); g.lineJoin = 'round'; g.stroke() }
function yuki(g, x, y, r) { g.strokeStyle = CL; g.lineWidth = Math.max(1.1, r * .1); g.fillStyle = '#fff'; ell(g, x, y + r * .42, r * .66, r * .58); g.fill(); g.stroke(); ell(g, x, y - r * .42, r * .47, r * .45); g.fill(); g.stroke(); g.fillStyle = INK; for (const a of [-.17, .17]) { ell(g, x + a * r, y - r * .48, r * .075, r * .075); g.fill() } ell(g, x, y + r * .3, r * .07, r * .07); g.fill() }
function icon(g, k, x, y, r, night) { if (k === 0) night ? moon(g, x, y, r * .82) : sun(g, x, y, r * .6); else if (k === 1) { night ? moon(g, x - r * .3, y - r * .3, r * .6) : sun(g, x - r * .3, y - r * .35, r * .42); cloud(g, x + r * .12, y + r * .3, r * .68) } else [0, 0, () => cloud(g, x, y, r * .86), () => kasa(g, x, y, r * .86), () => yuki(g, x, y, r * .94)][k]() }
const iconC = (k, w, h, r) => { const [c, g] = mk(w, h); icon(g, k, w / 2, h / 2, r); return c };

/* ---------- 絵日記の1こま ---------- */
const HA = 6, HB = 18;                                       /* 絵の左はし＝朝6時、右はし＝夕方18時 */
/* 空・雲・雨・地面。値は全部その日の観測。家と木と人は飾り */
function sky(w, h, s, di) {
  const [cv, x] = mk(w, h), q = Pic.rnd(+S.o.d[di].slice(2) * 7 + Math.round(s.la * 100)), X = t => (t - HA) / (HB - HA) * w, sw = w / (HB - HA), u = clamp(h / 150, .75, 1.35), I = k => di * 24 + k - 1;
  const ks = Array.from({ length: 13 }, (_, i) => i + HA), cov = ks.map(k => coverAt(s, I(k))), kd = ks.map(k => kindE(s, I(k))), rn = ks.map(k => s.h[I(k)][R]), at = (a, t) => { const f = clamp(t - HA, 0, 11.999), i = f | 0; return lerp(a[i], a[i + 1], f - i) }, hr = t => clamp(Math.ceil(t) - HA, 1, 12);
  const wet0 = ks.map((_, i) => kd[i] > 2 ? (rn[i] >= 5 ? 1 : .72) : 0), soft = a => a.map((v, i) => (2 * v + (a[i - 1] ?? v) + (a[i + 1] ?? v)) / 4), wet = soft(soft(wet0)), covS = soft(soft(cov)), gy = h - 22 * u, cb = h * .4, ct = h * .1;
  /* 空の色 */
  const A = [[116, 180, 230], [226, 241, 250]], B = [[178, 190, 200], [226, 231, 234]], D = [[140, 154, 168], [205, 213, 219]];
  for (let px = 0; px < w; px += 2) { const t = HA + px / w * 12, c = clamp((at(covS, t) - .25) / .7, 0, 1), d = at(wet, t), m = i => A[i].map((v, j) => Math.round(lerp(lerp(v, B[i][j], c), D[i][j], d))), g = x.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, `rgb(${m(0)})`); g.addColorStop(1, `rgb(${m(1)})`); x.fillStyle = g; x.fillRect(px, 0, 2, h) }
  /* 太陽: いちばん長く日がさした3時間の所 */
  const noSun = ks.every(k => s.h[I(k)][SUN] == null), sn = ks.map((k, i) => s.h[I(k)][SUN] ?? (noSun && kd[i] === 0 ? .6 : 0)); let best = 0, bi = 0; for (let i = 1; i < 12; i++) { const v = sn[i - 1] + sn[i] + sn[i + 1] - Math.abs(i - 6) * .012; if (v > best) { best = v; bi = i } }
  let sx = -99, sy = 0; if (best >= .9) { sx = clamp(X(ks[bi] - .5), 26 * u, w - 26 * u); sy = h * (.47 - .21 * Math.sin(Math.PI * (sx / w * .8 + .1))); const g = x.createRadialGradient(sx, sy, 4, sx, sy, 46 * u); g.addColorStop(0, 'rgba(255,244,196,.9)'); g.addColorStop(1, 'rgba(255,244,196,0)'); x.fillStyle = g; x.fillRect(sx - 50 * u, sy - 50 * u, 100 * u, 100 * u); sun(x, sx, sy, 12.5 * u) }
  /* うすい雲 */
  kd.forEach((k, i) => { if (k === 1 && i) { x.fillStyle = 'rgba(255,255,255,.72)'; for (let a = 0; a < 2; a++) { ell(x, X(ks[i] - .5) + (q() - .5) * sw, h * (.13 + a * .1 + q() * .04), sw * (.9 + q() * .5), 3.2 * u); x.fill() } } });
  /* 雲: つづいてくもっている所は1枚の雲、晴れ間のある所はちぎれ雲 */
  const body = [], run = [], covD = px => Math.abs(px - sx) < 31 * u ? .6 : at(cov, HA + px / w * 12); let a = -1; for (let px = 0; px <= w + 4; px += 4) { const on = px <= w && covD(px) >= .74; if (on && a < 0) a = px; if (!on && a >= 0) { run.push([a, px - 4]); a = -1 } }
  for (let [p, e] of run) {
    if (sx > 0 && e - p < 26 * u && p > 0 && e < w - 4) continue; if (e - p < sw * .7) { const m = (p + e) / 2; p = m - sw * .35; e = m + sw * .35 } if (p <= 0) p = -26; if (e >= w - 4) e = w + 26; body.push([p, ct + 10 * u, e - p, cb - ct - 14 * u, 'r']);
    for (let px = p; px <= e; px += 13 * u) { const r = (11 + q() * 8) * u; body.push([px, ct + 11 * u + (q() - .4) * 6 * u, r, r * .72], [px, cb - 7 * u + q() * 2, r, 6.5 * u]) } for (const m of [p, e]) body.push([m, (ct + cb) / 2, 13 * u, (cb - ct) * .42]);
  }
  for (let i = 1; i < 13; i++) { const c = cov[i]; if (c >= .74 || c < .12 || kd[i] === 1 || q() > c * 1.5 || (run.length && Math.abs(X(ks[i] - .5) - sx) < 40 * u)) continue; let cx = X(ks[i] - .5) + (q() - .5) * sw * .8, cy = h * (.2 + q() * .2); const r = (9 + 13 * c) * u; if (Math.hypot(cx - sx, cy - sy) < 13 * u + r) cy = sy + 13 * u + r * .75; body.push(...cloudB(cx, cy, r)) }
  if (body.length) {
    const [c2, g] = mk(w, h); puff(g, body, '#8397a6', '#fff', 1.6); g.globalCompositeOperation = 'source-atop';
    for (let px = 0; px < w; px += 2) { const t = HA + px / w * 12, d = at(wet, t), v = clamp(at(covS, t), 0, 1), m = g.createLinearGradient(0, ct, 0, cb + 6), k = .1 + v * .2 + d * .32; m.addColorStop(0, `rgba(98,118,136,${d * .16})`); m.addColorStop(1, `rgba(88,106,124,${k})`); g.fillStyle = m; g.fillRect(px, 0, 2, h) }
    for (const [p, e] of run) for (let px = p + 16; px < e - 10; px += (26 + q() * 26) * u) { const y = ct + (cb - ct) * (.35 + q() * .35), r = (7 + q() * 6) * u; g.strokeStyle = 'rgba(104,125,143,.5)'; g.lineWidth = 1.4; g.lineCap = 'round'; g.beginPath(); g.ellipse(px, y, r, r * .62, 0, Math.PI * 1.08, Math.PI * 1.85); g.stroke() }
    x.drawImage(c2, 0, 0, w, h);
  }
  /* 遠くの山 */
  x.fillStyle = 'rgba(122,146,150,.45)'; x.beginPath(); x.moveTo(0, gy + 4); for (let px = 0; px <= w; px += 6) x.lineTo(px, gy - (9 + 8 * Math.sin(px / w * 7 + s.la) + 5 * Math.sin(px / w * 17 + s.lo)) * u); x.lineTo(w, gy + 4); x.fill();
  /* 雨と雪 */
  for (let px = 3; px < w; px += 5.5) {
    const i = hr(HA + px / w * 12), k = kd[i], r = rn[i]; if (k < 3 || q() > (r == null ? .2 : r < .5 ? .34 : Math.min(1, .55 + Math.sqrt(r) * .16))) continue; const y0 = cb - 2 + q() * 9;
    if (k === 4) { x.fillStyle = '#fff'; x.strokeStyle = '#7d8f9c'; x.lineWidth = .8; for (let y = y0 + 3; y < gy; y += 12 * u) { ell(x, px + (q() - .5) * 6, y, 2.4 * u, 2.4 * u); x.fill(); x.stroke() } }
    else { const big = r >= 5, L = (big ? 11 : 6.5) * u; x.strokeStyle = '#3f5d76'; x.lineCap = 'round'; x.lineWidth = big ? 2.2 : 1.4; for (let y = y0; y < gy - 2; y += L + 7 * u) { x.beginPath(); x.moveTo(px, y); x.lineTo(px - L * .28, Math.min(y + L, gy)); x.stroke() } }
  }
  ks.forEach((k, i) => { if (i && /雷/.test(s.h[I(k)][WX])) { const a = X(k - .5), b = cb + 2; x.beginPath(); [[0, 0], [-6, 13], [-1, 13], [-5, 26], [7, 9], [1, 9], [6, 0]].forEach((p, j) => x[j ? 'lineTo' : 'moveTo'](a + p[0] * u, b + p[1] * u)); x.closePath(); x.fillStyle = '#ffd257'; x.fill(); x.strokeStyle = '#8a6410'; x.lineWidth = 1; x.stroke() } });
  /* 地面。積雪があれば白 */
  const white = (s.h[I(12)][SNOW] || 0) >= 1; x.fillStyle = '#b3a585'; x.fillRect(0, gy, w, h - gy); x.fillStyle = white ? '#fff' : '#7c9460'; x.fillRect(0, gy, w, 4 * u); if (white) { x.fillStyle = '#9fb0bc'; x.fillRect(0, gy + 4 * u, w, 1) }
  const tree = (a, z) => { x.fillStyle = '#54713f'; for (const [b, c] of [[0, 1], [.42, .78]]) { x.beginPath(); x.moveTo(a, gy - z * (1.1 + b)); x.lineTo(a + z * .46 * c, gy - z * (.2 + b)); x.lineTo(a - z * .46 * c, gy - z * (.2 + b)); x.fill() } x.fillStyle = '#6d5a42'; x.fillRect(a - 1.4 * u, gy - z * .22, 2.8 * u, z * .24); if (white) { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(a, gy - z * 1.55); x.lineTo(a + z * .17, gy - z * 1.16); x.lineTo(a - z * .17, gy - z * 1.16); x.fill() } };
  const house = (a, b) => { const y = gy + 1; x.fillStyle = '#fff'; x.strokeStyle = INK2; x.lineWidth = 1.2; x.beginPath(); x.rect(a, y - b * .62, b, b * .62); x.fill(); x.stroke(); x.beginPath(); x.moveTo(a - 2.5, y - b * .6); x.lineTo(a + b / 2, y - b * 1.12); x.lineTo(a + b + 2.5, y - b * .6); x.closePath(); x.fillStyle = white ? '#fff' : '#8d979e'; x.fill(); x.stroke(); x.fillStyle = '#c9d6de'; x.fillRect(a + b * .32, y - b * .42, b * .28, b * .22) };
  tree(w * .055, 21 * u); house(w * .115, 23 * u); house(w * .115 + 27 * u, 17 * u); tree(w * .86, 25 * u); tree(w * .95, 18 * u);
  /* 旗: 昼12時の風。右へなびけば西の風（地図と同じで、右が東） */
  { const n = s.h[I(12)], fx0 = w * .5, top = gy - 44 * u, f = clamp((n[WS] || 0) / 9, 0, 1) ** .6, sd = n[WD] < 0 ? 0 : -Math.sin(n[WD] * Math.PI / 8), L = 25 * u * (n[WD] < 0 ? .3 : Math.max(.4, Math.abs(sd))), dir = sd < -.05 ? -1 : 1, an = lerp(1.35, .04, f), H = 13 * u; x.strokeStyle = INK2; x.lineWidth = 2; x.lineCap = 'round'; x.beginPath(); x.moveTo(fx0, gy + 2); x.lineTo(fx0, top); x.stroke();
    const P = (l, v) => [fx0 + dir * (Math.cos(an) * l + (an > .7 ? v * .35 : 0)), top + 1 + Math.sin(an) * l + v + Math.sin(l / L * 5) * 1.8 * u * f], e = []; for (let i = 0; i <= 6; i++) e.push(P(L * i / 6, 0)); for (let i = 6; i >= 0; i--) e.push(P(L * i / 6, H)); x.beginPath(); e.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.closePath(); x.fillStyle = YEL; x.fill(); x.strokeStyle = '#8a6410'; x.lineWidth = 1.1; x.lineJoin = 'round'; x.stroke() }
  /* 人: 雨や雪の時間にいるときは、かさをさす */
  { const th = ks.filter((k, i) => i && /雷/.test(s.h[I(k)][WX])).map(k => X(k - .5)), near = a => th.some(t => Math.abs(t - a) < 27 * u); let b = -1, bv = 0; for (let i = 3; i < 12; i++) if (kd[i] > 2 && !near(X(ks[i] - .5))) { const v = (rn[i] || .1) + (kd[i] === 4 ? .2 : 0); if (v > bv) { bv = v; b = i } } let a = b < 0 ? w * .68 : clamp(X(ks[b] - .5), w * .34, w * .76); /* 旗といなずまをよけて、その天気の所のいちばん近くに立つ */
    const nd = s.h[I(12)][WD], fs = nd >= 0 && Math.sin(nd * Math.PI / 8) > .05 ? -1 : 1, ok = c => { const e = (c - w * .5) * fs; return c > w * .33 && c < w * .78 && !near(c) && (e <= -24 * u || e >= m0 * u) && (!rq || b < 0 || kd[hr(HA + c / w * 12)] > 2) }; let m0, rq;
    const a0 = a; for ([m0, rq] of [[38, 1], [25, 1], [38, 0], [25, 0]]) { let c = null; for (let d = 0; d < w && c == null; d += 2) c = [a0 + d, a0 - d].find(ok); if (c != null) { a = c; break } } const y = gy + 3 * u; x.strokeStyle = INK2; x.lineCap = 'round'; x.lineWidth = 2.6 * u; for (const m of [-2.2, 2.2]) { x.beginPath(); x.moveTo(a + m * u, y - 8 * u); x.lineTo(a + m * u, y); x.stroke() } x.fillStyle = '#5f6d77'; x.beginPath(); x.roundRect(a - 4.6 * u, y - 18 * u, 9.2 * u, 11.5 * u, 3 * u); x.fill(); ell(x, a, y - 21.5 * u, 4 * u, 4.2 * u); x.fillStyle = '#f3dcc3'; x.fill(); x.fillStyle = INK2; x.beginPath(); x.arc(a, y - 22.6 * u, 4.2 * u, Math.PI, 0); x.fill(); if (b >= 0) { kasa(x, a + 2 * u, y - 24 * u, 12 * u); } }
  x.font = '700 12px ' + FONT; x.textBaseline = 'middle'; x.fillStyle = '#fff'; const ty = h - (22 * u - 4 * u) / 2 + .5; x.textAlign = 'left'; x.fillText('朝', 6, ty); x.textAlign = 'center'; x.fillText('昼', w / 2, ty); x.textAlign = 'right'; x.fillText('夕方', w - 6, ty); return cv;
}
/* 上から見た風向き。deg = 風がふいてくる方 */
function rose(g, x, y, r, deg, ms, c = INK) { ell(g, x, y, r, r); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#9aa1a6'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = INK2; g.beginPath(); g.moveTo(x, y - r - 5); g.lineTo(x + 4, y - r + 1); g.lineTo(x - 4, y - r + 1); g.fill(); if (deg == null) return; const a = deg * Math.PI / 180, L = r * (ms == null ? 1.62 : lerp(1.05, 1.75, clamp(ms / 8, 0, 1))); Pic.arrow(g, x + Math.sin(a) * L / 2, y - Math.cos(a) * L / 2, -Math.sin(a) * L, Math.cos(a) * L, c) }
/* 8方位 */
const D8 = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'], TMP = { up: '上がる', eq: '同じくらい', dn: '下がる' };
const Y = (b = S.pt) => S.y[S.s + b] || (S.y[S.s + b] = { w: null, t: null, d: null, why: [], txt: '', at: performance.now() });     /* at = 決めた順 */
const FT = 66, HD = 23;                                       /* こまの下（気温と風）と、上（日付）の高さ */
/* こま1つ。o = { b:町, di:日, mode:'real'|'yoso', name:町の名前も出す, sc:温度計の目盛りをそろえる町, cut:0〜1（左から本物が出てくる分） } */
function koma(w, h, o) {
  const s = st(o.b), [cv, g] = mk(w, h), ph = h - FT - HD, real = o.mode === 'real', y = Y(o.b), base = HD + ph;
  g.beginPath(); g.roundRect(0, 0, w, h, 6); g.clip(); g.fillStyle = real ? '#fff' : '#fbf8ef'; g.fillRect(0, 0, w, h);
  if (real || o.cut > 0) { const c = o.pic || sky(w, ph, s, o.di); g.save(); g.beginPath(); g.rect(0, HD, real ? w : w * o.cut, ph); g.clip(); g.drawImage(c, 0, HD, w, ph); g.restore(); o.pic = c }
  if (!real && !(o.cut > 0)) { const cy = HD + ph / 2; if (y.w == null) { g.fillStyle = '#b9bec1'; g.font = `700 ${Math.round(ph * .55)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('？', w / 2, cy) } else icon(g, y.w, w / 2, cy, Math.min(46, ph * .38)) }
  g.fillStyle = INK; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '700 13px ' + FONT; const nm = o.name ? s.n + '　' : ''; let hd = `${nm}${REL[o.di]}　${dayN(o.di)}`; if (g.measureText(hd).width > w - 14) hd = `${nm}${dayN(o.di)}`; g.fillText(hd, 8, HD / 2 + 1); if (!real) { g.textAlign = 'right'; g.fillStyle = INK2; g.font = '12px ' + FONT; if (g.measureText(hd).width * 1.1 + 50 < w) g.fillText('予想', w - 8, HD / 2 + 1) }
  /* 気温: 見えている日の最高気温に合わせた高さ。町をならべるときは、両方の町で同じ目盛り（4日目の気温は、見る前には使わない） */
  const m = (o.sc || [o.b]).flatMap(b => st(b).d.slice(0, S.open ? 4 : 3).map(d => d[0])), pd = S.open || o.sc && o.sc.length > 1 ? 4 : 7, lo = Math.min(...m) - pd, hi = Math.max(...m) + pd, tx = 20, by = h - 15, tp = base + 7, yy = v => lerp(by - 8, tp + 4, clamp((v - lo) / (hi - lo), 0, 1)), full = real || o.cut >= 1, v = full ? s.d[o.di][0] : null;
  g.lineWidth = 1.3; g.strokeStyle = INK2; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(tx - 4.5, tp, 9, by - tp, 4.5); g.fill(); g.stroke(); ell(g, tx, by, 7.5, 7.5); g.fill(); g.stroke(); g.fillStyle = v == null ? '#d5d8da' : '#d04a34'; ell(g, tx, by, 5.6, 5.6); g.fill(); if (v != null) { g.fillRect(tx - 2.4, yy(v), 4.8, by - yy(v)) }
  g.textAlign = 'left'; g.fillStyle = INK; if (v != null) { g.font = '700 15px ' + FONT; g.fillText(fx(v) + '℃', tx + 11, clamp(yy(v) + 2, base + 12, h - 28)); g.font = '12px ' + FONT; g.fillStyle = INK2; g.fillText('最高', tx + 12, h - 11) } else if (y.t) { g.font = '700 13px ' + FONT; g.fillText(TMP[y.t], tx + 11, h - 11); const c = [tx + 30, base + 24]; g.strokeStyle = INK; const e = { up: [10, -20], eq: [26, 0], dn: [10, 20] }[y.t]; Pic.arrow(g, c[0] - e[0] / 2, c[1] - e[1] / 2, ...e, INK) }
  const n = s.h[o.di * 24 + 11], cx = Math.max(w - 44, w * .72), dg = full ? (n[WD] < 0 ? null : n[WD] * 22.5) : y.d == null ? null : y.d * 45, nmw = full ? (n[WD] < 0 ? '風は弱い' : DIR16[n[WD]] + 'の風') : y.d == null ? '' : D8[y.d] + 'の風';
  rose(g, cx, h - 25, 18, dg, full ? n[WS] : null); g.fillStyle = INK; g.font = '12px ' + FONT; g.textAlign = 'center'; g.fillText(nmw, Math.min(cx, w - g.measureText(nmw).width / 2 - 5), base + 9);
  return cv;
}

/* ---------- 読みこみ ---------- */
const need = id => new Promise((ok, ng) => { if (window.YOHOU && YOHOU[id]) return ok(YOHOU[id]); const s = el('script', { src: `data/yohou_${id}.js` }); s.onload = () => window.YOHOU && YOHOU[id] ? ok(YOHOU[id]) : ng(new Error()); s.onerror = () => ng(new Error()); document.head.append(s) });
const pic = src => new Promise(ok => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src });
let land = null; pic(window.RIKU && RIKU.img ? 'data:image/webp;base64,' + RIKU.img : '').then(i => { land = i; base = null; later() });
async function load(id) {
  const o = await need(id); if (o.ready) return o; const p = o.p, n = p.nx * p.ny, F = o.d.length * 24 / o.step;
  try {
    const u = new Int8Array(await new Response(new Blob([Uint8Array.from(atob(p.z), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); o.P = [];
    for (let f = 0; f < F; f++) { const a = new Float32Array(n), q = u.subarray(f * n, (f + 1) * n); for (let y = 0; y < p.ny; y++) for (let x = 0; x < p.nx; x++) { const i = y * p.nx + x; a[i] = x ? a[i - 1] + q[i] : y ? a[i - p.nx] + q[i] : p.b[f] } for (let i = 0; i < n; i++) a[i] /= 10; o.P.push(a) }
  } catch (_) { o.P = null }                                  /* 古いブラウザーでは等圧線だけ出ない */
  o.img = await Promise.all(o.sat.map(s => pic(s && 'data:image/webp;base64,' + s))); o.ready = true; return o;
}

/* ---------- 地図 ---------- */
let gm = null, base = null, spots = [];
/* 町の印をずらす分（近い町どうしが重ならないように。1＝印1つ分） */
const OFF = { 47412: [.2, 0], 47590: [1.5, .2], 47604: [-1.1, -1.1], 47605: [-1.2, -1.9], 47662: [1.7, .5], 47636: [.9, 1.8], 47772: [-1.1, -2], 47765: [-2.8, -1.2], 47891: [-.7, 2.1], 47807: [-2.3, .3], 47827: [-1.4, 1.2], 47936: [0, 0] };
/* 名前を印の左に書く町。ほかは印の下（ずらした印が上にあるときは上） */
const LEFT = ['47605', '47765', '47772', '47807', '47827'];
const labXY = (z, r, f = 12) => LEFT.includes(z.b) ? [z.q[0] - r - 5 - z.s.n.length * f / 2, z.q[1] + 1] : [clamp(z.q[0], 26, gm.W - 26), z.q[1] + (z.q[1] < z.p[1] || z.q[1] > gm.H - 34 ? -r - 9 : r + 10)];
function seaLand() {
  const [c, g] = mk(gm.W, gm.H); g.fillStyle = '#7ba4bf'; g.fillRect(0, 0, gm.W, gm.H); if (land) { const [n, s, w, e] = RIKU.box, [N, B, L, E] = VIEW, W = land.width, H = land.height, [t, tg] = mk(gm.W, gm.H), D = () => tg.drawImage(land, (L - w) / (e - w) * W, (n - N) / (n - s) * H, (E - L) / (e - w) * W, (N - B) / (n - s) * H, 0, 0, gm.W, gm.H); D(); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = '#5b7350'; tg.fillRect(0, 0, gm.W, gm.H);
    for (const [a, b] of [[-.8, 0], [.8, 0], [0, -.8], [0, .8]]) g.drawImage(t, a, b, gm.W, gm.H); tg.fillStyle = '#93a873'; tg.fillRect(0, 0, gm.W, gm.H); g.drawImage(t, 0, 0, gm.W, gm.H) } return c;
}
function lines(g, a, b, f) {                                  /* 等圧線 4 hPa ごと */
  const { nx, ny, res } = S.o.p, [N, , W] = S.o.box, n = nx * ny, P = new Float32Array(n); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const v = P[i] = a[i] + (b[i] - a[i]) * f; if (v < lo) lo = v; if (v > hi) hi = v }
  const px = c => gm.xy(N - c[1] * res, W + c[0] * res), lab = []; g.lineJoin = g.lineCap = 'round';
  for (let v = Math.ceil(lo / 4) * 4; v <= hi; v += 4) { let bs = 1e9, bp = null; g.beginPath(); contour(nx, ny, i => P[i], v, (p, q) => { const A = px(p), B = px(q); g.moveTo(...A); g.lineTo(...B); const d = Math.abs(A[1] / gm.H - .35 - (A[0] / gm.W - .5) * .5) * 100; if (d < bs && A[0] > 20 && A[0] < gm.W - 20 && A[1] > 12 && A[1] < gm.H - 12) { bs = d; bp = A } }); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = v % 20 ? 2.6 : 3.6; g.stroke(); g.strokeStyle = 'rgba(20,24,28,.78)'; g.lineWidth = v % 20 ? .9 : 1.9; g.stroke(); if (bp && bs < 6) lab.push([v, bp]) }
  if (S.num) { g.font = '12px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [v, p] of lab) halo(g, v, ...p) }
}
function marks(f) {                                           /* 高・低の中心。前後の時刻で同じものは、なめらかに動かす */
  const i = Math.floor(f), k = f - i, A = S.o.hl[i], B = S.o.hl[Math.min(i + 1, S.o.hl.length - 1)], o = [], used = new Set();
  for (const a of A) { let b = null, bd = 6.5; B.forEach((q, j) => { const d = Math.hypot(q[1] - a[1], (q[2] - a[2]) * .82); if (q[0] === a[0] && d < bd && !used.has(j)) { bd = d; b = j } }); if (b != null) { used.add(b); const q = B[b]; o.push([a[0], lerp(a[1], q[1], k), lerp(a[2], q[2], k), Math.round(lerp(a[3], q[3], k))]) } else if (k < .5) o.push(a) }
  B.forEach((q, j) => { if (!used.has(j) && k >= .5) o.push(q) }); return o;
}
/* 地図の外にある高・低。中心は地図に入らなくても、どちら側が高いかを、いちばん高い（低い）ふちの所に出す
   気圧の差が 30 hPa 以上あって、地図の中に、それと並ぶ中心が無い時刻だけ。戻り値は時刻ごとの [北緯, 東経, 横の向き, たての向き] */
function edges() {
  if (S.o.eg) return S.o.eg; const { nx, ny, res } = S.o.p, [BN, , BW] = S.o.box, [N, B, L, E] = VIEW;
  return S.o.eg = S.o.P.map((P, f) => {
    const m = { H: [-1e9], L: [1e9] }; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const la = BN - y * res, lo = BW + x * res, a = P[y * nx + x]; if (la > N || la < B || lo < L || lo > E) continue; if (a > m.H[0]) m.H = [a, la, lo]; if (a < m.L[0]) m.L = [a, la, lo] }
    const o = {}, wide = m.H[0] - m.L[0] >= 30; for (const t of ['H', 'L']) { const [v, la, lo] = m[t], dx = lo - L < 1.6 ? -1 : E - lo < 1.6 ? 1 : 0, dy = N - la < 1.6 ? -1 : la - B < 1.6 ? 1 : 0; o[t] = wide && (dx || dy) && !S.o.hl[f].some(q => q[0] === t && q[1] <= N && q[1] >= B && q[2] >= L && q[2] <= E && Math.abs(q[3] - v) < 8) ? [la, lo, dx, dy] : null } return o;
  });
}
function drawEdge(g, i, j, k, r) {
  const q = r * .98, eg = edges(); for (const t of ['H', 'L']) {
    const a = eg[i][t], b = eg[j][t], z = a && b ? a.map((v, n) => lerp(v, b[n], k)) : a || b, al = a && b ? 1 : a ? 1 - k : b ? k : 0; if (al < .02) continue;
    const w = Math.hypot(z[2], z[3]) || 1, ux = z[2] / w, uy = z[3] / w, p = gm.xy(z[0], z[1]), x = clamp(p[0], q + 13, gm.W - q - 13), y = clamp(p[1], q + 13, gm.H - q - 13), c = (q + 11) / Math.max(Math.abs(ux), Math.abs(uy)), tx = x + ux * c, ty = y + uy * c, h = 9; g.globalAlpha = al;
    g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx - ux * h - uy * h * .8, ty - uy * h + ux * h * .8); g.lineTo(tx - ux * h + uy * h * .8, ty - uy * h - ux * h * .8); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 3.2; g.stroke(); g.fillStyle = INK; g.fill(); badge(g, t, x, y, q); g.globalAlpha = 1;
  }
}
const badge = (g, t, x, y, q) => { g.beginPath(); g.roundRect(x - q, y - q, q * 2, q * 2, 4); g.fillStyle = INK; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.stroke(); g.fillStyle = '#fff'; g.font = `700 ${Math.round(q * 1.35)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t === 'H' ? '高' : '低', x, y + 1) };
function drawMap() {
  if (!gm || !S.o) return; const g = fitCanvas(C.map, Math.round(gm.W), Math.round(gm.H)), f = clamp(S.t / S.o.step - 1, 0, S.o.hl.length - 1), i = Math.floor(f), k = f - i, j = Math.min(i + 1, S.o.hl.length - 1); if (!base) base = seaLand(); g.drawImage(base, 0, 0, gm.W, gm.H);
  if (S.cloud) { const [n, s, w, e] = S.o.box, [N, B, L, E] = VIEW, D = (im, a) => { if (!im || a <= .01) return; g.globalAlpha = a; g.drawImage(im, (L - w) / (e - w) * im.width, (n - N) / (n - s) * im.height, (E - L) / (e - w) * im.width, (N - B) / (n - s) * im.height, 0, 0, gm.W, gm.H) }; g.globalCompositeOperation = 'screen'; g.imageSmoothingQuality = 'high'; const a = S.o.img[i], b = S.o.img[j]; D(a, b ? 1 - k : 1); D(b, a ? k : 1); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
  if (S.iso && S.o.P) lines(g, S.o.P[i], S.o.P[j], k);
  const r = clamp(gm.W / 42, 9, 14), hr = clamp(Math.round(S.t), 1, 96) - 1, c24 = (hr % 24) + 1, night = c24 < 6 || c24 > 18, nm = b => S.num || S.names || b === S.pt || b === S.look; spots = [];
  if (S.town) for (const [b, s] of Object.entries(S.o.st)) { const p = gm.xy(s.la, s.lo), o = OFF[b] || [0, 0]; spots.push({ b, s, p, q: [p[0] + o[0] * r * 1.08, p[1] + o[1] * r * 1.08] }) }
  if (S.iso) for (const [t, la, lo, v] of marks(f)) { const [x0, y0] = gm.xy(la, lo); if (x0 < 0 || y0 < 0 || x0 > gm.W || y0 > gm.H) continue; const q = r * .98, ok = (a, b) => a > 16 && b > 16 && a < gm.W - 16 && b < gm.H - 24 && !spots.some(z => Math.hypot(z.q[0] - a, z.q[1] - b - 5) < r * 2.15 || [0, .5].some(v => Math.hypot(lerp(z.p[0], z.q[0], v) - a, lerp(z.p[1], z.q[1], v) - b - 4) < r * 1.6) || (Math.abs(z.q[0] - a) < r + 17 && Math.abs(z.q[1] - b - q - 9) < r + 6) || (nm(z.b) && (([c, e]) => Math.abs(c - a) < 32 && Math.abs(e - b - 5) < 26)(labXY(z, r)))); let x = x0, y = y0; for (let d = 0; d < 11 && !ok(x, y); d++) for (const an of [0, .8, -.8, 1.57, -1.57, 2.4, -2.4, 3.14]) { x = x0 + Math.cos(an) * r * (1 + d) * .8; y = y0 + Math.sin(an) * r * (1 + d) * .8; if (ok(x, y)) break } if (!ok(x, y)) continue; if (Math.hypot(x - x0, y - y0) > r * .7) for (const [c, w] of [['#fff', 4], [INK, 2]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (const m of [-1, 1]) { g.moveTo(x0 - 4, y0 - 4 * m); g.lineTo(x0 + 4, y0 + 4 * m) } g.stroke(); g.lineWidth = w / 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke() } badge(g, t, x, y, q); g.font = '700 12px ' + FONT; halo(g, v, x, y + q + 9) }
  if (S.iso && S.o.P) drawEdge(g, i, j, k, r);
  for (const z of spots) if (Math.hypot(z.q[0] - z.p[0], z.q[1] - z.p[1]) > r) { for (const [c, w] of [['#fff', 3], [INK, 1.1]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...z.p); g.lineTo(...z.q); g.stroke() } ell(g, ...z.p, 2.4, 2.4); g.fillStyle = INK; g.fill() }
  for (const z of spots.sort((a, b) => (a.b === S.pt) - (b.b === S.pt))) { const on = z.b === S.pt; ell(g, ...z.q, r, r); g.fillStyle = night ? '#dfe5ec' : '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = on ? 3 : 1.1; g.stroke(); icon(g, kindAt(z.s, hr), z.q[0], z.q[1], r * .8, night); if (nm(z.b)) { const f = on || z.b === S.look ? 14 : 12; g.font = `700 ${f}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'center'; halo(g, z.s.n, ...labXY(z, r, f)) } }
  $('#when').textContent = clockJa(S.t); $('#tm').max = S.rev != null ? 96 : tmax(); $('#tm').value = S.t; const s = st(S.look || S.pt), h = s.h[hr]; $('#mread').textContent = `${s.n}　${nameAt(s, hr)}　${fx(h[T])}℃${h[WD] < 0 ? '' : '　' + DIR16[h[WD]] + 'の風'}${h[R] ? `　${kindAt(s, hr) > 2 ? '雨' : '1時間に雨'} ${fx(h[R])} mm` : ''}`;
}
/* 「町」の欄が出ていない手順では、町は変えない。さわった町の名前と天気だけ出す */
C.map.addEventListener('click', e => { const r = C.map.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = null, d = 24; for (const z of spots) { const v = Math.hypot(z.q[0] - x, z.q[1] - y); if (v < d) { d = v; b = z.b } } if (!b) return; if (vis($('#townl'))) return town(b); S.look = b === S.pt ? null : b; drawMap() });

/* ---------- こまの列 ---------- */
let cells = [], kw = 0, kh = 0;
/* 作った絵はとっておく（時刻を動かすたびに、かき直さない） */
const memo = new Map(), pics = (b, di, w, h) => { const k = [S.s, b, di, w, h, devicePixelRatio].join(); if (!memo.has(k)) { if (memo.size > 48) memo.clear(); memo.set(k, sky(w, h, st(b), di)) } return memo.get(k) };
function strip() {
  cells = []; for (const [id, b] of [['#k1', S.pt], ['#k2', S.two]]) { const box = $(id); box.hidden = !b; if (!b) continue; while (box.children.length < 4) box.append(el('canvas', { role: 'img', tabindex: 0 })); [...box.children].forEach((c, di) => cells.push({ c, b, di })) } cells.forEach(paintK);
}
function paintK(q) {
  const real = q.di < 3 || S.open, w = Math.round(kw), h = Math.round(kh), cut = q.di === 3 && S.rev != null ? clamp((S.rev - 72 - HA) / 12, 0, 1) : 0, g = fitCanvas(q.c, w, h), s = st(q.b), y = Y(q.b);
  g.drawImage(koma(w, h, { b: q.b, di: q.di, mode: real ? 'real' : 'yoso', name: !!S.two, sc: S.two && [S.pt, S.two], cut, pic: real || cut ? pics(q.b, q.di, w, h - FT - HD) : null }), 0, 0, w, h);
  const t = Math.max(1, Math.round(S.t)), on = !$('#mapc').classList.contains('gh0') && Math.floor((t - 1) / 24) === q.di, hh = S.t - q.di * 24; g.beginPath(); g.roundRect(on ? 1.25 : .5, on ? 1.25 : .5, w - (on ? 2.5 : 1), h - (on ? 2.5 : 1), 6); g.lineWidth = on ? 2.5 : 1; g.strokeStyle = on ? INK : '#b9bec1'; if (!real) g.setLineDash([6, 4]); g.stroke(); g.setLineDash([]);
  if (on && (real || cut) && hh >= HA && hh <= HB) { const x = (hh - HA) / 12 * w; g.beginPath(); g.moveTo(x, HD + 6); g.lineTo(x, h - FT); g.strokeStyle = 'rgba(20,24,28,.38)'; g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.moveTo(x - 7, HD - 1); g.lineTo(x + 7, HD - 1); g.lineTo(x, HD + 9); g.closePath(); g.fillStyle = INK; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke() }
  q.c.setAttribute('aria-label', real ? `${s.n} ${dayN(q.di)} ${ja(s.d[q.di][3])} 最高${fx(s.d[q.di][0])}℃` : `${s.n} ${dayN(3)} 予想 ${y.w == null ? 'まだ' : NAME[y.w]}`);
}
for (const id of ['#k1', '#k2']) $(id).addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.click() } }), $(id).addEventListener('click', e => { const i = [...$(id).children].indexOf(e.target); if (i < 0 || (i === 3 && !S.open)) return; stop(); S.t = i * 24 + 12; draw() });

/* ---------- 予想 ---------- */
const YW = [0, 2, 3, 4].map(k => { const b = el('button', { type: 'button', class: 'tg', 'data-k': k, on: { click() { Y().w = k; Y().at = performance.now(); mada(false); form() } } }, iconC(k, 36, 36, 16), NAME[k]); $('#yw').append(b); return b });
const ye = seg(Object.entries(TMP), null, k => { Y().t = k; form() }), yel = el('b'); $('#ye').append(yel, ye);
const YK = [7, 0, 1, 6, null, 2, 5, 4, 3].map(k => { const b = k == null ? el('canvas') : el('button', { type: 'button', class: 'tg', 'data-k': k, on: { click() { Y().d = k; form() } } }, D8[k]); $('#yk').append(b); return b });
const YY = ['西の町の天気', '雲の動き', '高気圧と低気圧', '等圧線の形', '気温と風'].map(t => { const b = el('button', { type: 'button', class: 'tg', on: { click() { const a = Y().why, i = a.indexOf(t); i < 0 ? a.push(t) : a.splice(i, 1); form() } } }, t); b.k = t; $('#why').append(b); return b });
const yt = el('input', { type: 'text', placeholder: 'ひとこと', 'aria-label': '決めたわけ', maxlength: 60, on: { input() { Y().txt = yt.value } } }); $('#op').prepend(yt);
/* 天気を決めないで「つぎへ」をおしたとき。手順の文のうしろと、天気のボタンのまわりで知らせる */
function mada(on) { $$('.mada').forEach(e => e.tagName === 'B' ? e.remove() : e.classList.remove('mada')); if (on) { $('.gs p', Guide.box).append(el('b', { class: 'mada' }, ' 先に、あしたの天気を決める。')); $('#yw').classList.add('mada') } }
function form() {
  if (!S.o) return; const y = Y(), s = st(), P = (b, v) => b.setAttribute('aria-pressed', String(v)); $('#yt').textContent = `${s.n}の、あした（${dayY(3)}）を予想する`; yel.textContent = `最高気温は、きょう（${fx(s.d[2][0])}℃）より`;
  YW.forEach(b => P(b, +b.dataset.k === y.w)); ye.set(y.t); YK.forEach(b => b.tagName === 'BUTTON' && P(b, +b.dataset.k === y.d)); YY.forEach(b => P(b, y.why.includes(b.k))); if (yt.value !== y.txt) yt.value = y.txt;
  const g = fitCanvas(YK[4], 32, 32); if (y.d != null) { const a = y.d * Math.PI / 4; Pic.arrow(g, 16 + Math.sin(a) * 15, 16 - Math.cos(a) * 15, -Math.sin(a) * 30, Math.cos(a) * 30, INK) }
  $('#go').disabled = y.w == null || S.rev != null; $('#gm').textContent = y.w == null ? '天気をえらぶと、おせる' : ''; cells.forEach(q => q.di === 3 && paintK(q));
}
const diff = v => (v > .04 ? '＋' : v < -.04 ? '−' : '±') + Math.abs(v).toFixed(1);
const yosoed = y => !!y && (y.w != null || !!y.t || y.d != null);
function hikaku() {
  if (!S.o || !S.open) return; const s = st(), y = Y(), d = s.d[3], n = s.h[72 + 11], td = (...c) => el('td', {}, el('span', {}, ...c)), no = 'なし', nb = t => el('span', { style: 'white-space:nowrap' }, t), arrow = deg => { const [c, g] = mk(34, 34); rose(g, 17, 19, 13, deg, null); return c }; $('#kt').textContent = `${s.n}の${dayY(3)}`; const yo = yosoed(y);     /* 予想していない町では、予想の列を出さない */
  $('#kb').replaceChildren(el('tr', {}, el('th'), yo ? el('th', {}, '予想') : null, el('th', {}, '本当')),
    el('tr', {}, el('th', {}, '天気'), !yo ? null : y.w == null ? td(no) : td(iconC(y.w, 30, 30, 14), NAME[y.w]), td(el('b', {}, ja(d[3])), ...[9, 12, 15].map(h => el('small', {}, h + '時', iconC(kindAt(s, 72 + h - 1), 26, 26, 12))))),
    el('tr', {}, el('th', {}, '最高気温'), yo ? td(y.t ? TMP[y.t] : no) : null, td(nb(fx(d[0]) + '℃'), nb(`（きょうより ${diff(d[0] - s.d[2][0])}℃）`))),
    el('tr', {}, el('th', {}, '風'), !yo ? null : y.d == null ? td(no) : td(arrow(y.d * 45), D8[y.d]), n[WD] < 0 ? td('弱い（昼12時）') : td(arrow(n[WD] * 22.5), DIR16[n[WD]] + '（昼12時）')));
  $('#kw').textContent = y.why.length || y.txt ? '見て決めたこと: ' + [...y.why, y.txt].filter(Boolean).join('・') : '';
}
/* 次の日を見る: 地図は4日目へ進み、4こま目は朝から順に出てくる */
/* 画面がせまいときは、次に見る所まで送る */
const see = (e, block = 'start') => { if (e && innerWidth <= 900) e.scrollIntoView({ block, behavior: 'smooth' }) };
$('#go').onclick = () => {
  if (S.rev != null || S.open) return; stop(); const end = async () => { S.rev = null; S.open = true; S.t = 84; const r = Guide.r, n = r && r.steps[Guide.i + 1]; layout(); if (n && n.set && n.set.open) await Guide.go(Guide.i + 1); see(Guide.box || $('#ku')) }; see($('#k1').children[3], 'center'); if (matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
  const t0 = performance.now(), s0 = S.s; S.rev = 72; form(); const f = t => { if (S.rev == null || S.s !== s0) return; S.rev = S.t = Math.min(96, 72 + (t - t0) / 1000 * 5.5); drawMap(); cells.forEach(q => q.di > 1 && paintK(q)); S.rev >= 96 ? end() : requestAnimationFrame(f) }; requestAnimationFrame(f);
};
$('#again').onclick = () => { stop(); if (Guide.r) return Guide.go(Guide.i - 1); S.open = false; S.t = 69; layout() };

/* ---------- くわしく ---------- */
const mix = [ck('雲', S.cloud, v => { S.cloud = v; drawMap() }), ck('等圧線', S.iso, v => { S.iso = v; drawMap() }), ck('町の天気', S.town, v => { S.town = v; drawMap() }), ck('数字と名前', S.num, v => { S.num = v; drawMap() })]; $('#mx').append(...mix);
$('#more').onclick = () => { S.more = !S.more; $('#more').setAttribute('aria-pressed', String(S.more)); if (!S.more) S.two = null; layout() };
let gx = null;
function graph() {
  if ($('#gc').hidden || !S.o) return; const s = st(), w = $('#gc').clientWidth - 20, n = tmax(), L = 46, rw = w - L - 8, X = h => L + h / 96 * rw, rows = [['気温 ℃', T, 104, 5], ['海面の気圧 hPa', PR, 84, 5], ['1時間の雨 mm', R, 60, 5], ['日がさした時間', SUN, 40, 1]], H = rows.reduce((a, r) => a + r[2] + 24, 0) + 20, g = fitCanvas(C.gr, w, H); $('#gt').textContent = `${s.n}の1時間ごとの値`; g.textBaseline = 'middle'; let y = 0;
  const hx = Math.round(S.t);
  for (const [t, k, hh, stp] of rows) {
    const v = s.h.slice(0, n).map(a => a[k]), z = v.filter(a => a != null); let lo = Math.min(...z), hi = Math.max(...z); if (k === R) { lo = 0; hi = Math.max(5, hi) } else if (k === SUN) { lo = 0; hi = 1 } else { lo = Math.floor(lo / stp) * stp; hi = Math.ceil(hi / stp) * stp } const st2 = k === SUN ? 1 : k === R ? (hi > 30 ? 20 : hi > 12 ? 10 : 5) : hi - lo > 25 ? 10 : 5, Yv = a => y + 22 + (hi - a) / (hi - lo || 1) * hh; if (k === R) hi = Math.ceil(hi / st2) * st2;
    g.font = '12px ' + FONT; g.textAlign = 'left'; g.fillStyle = INK2; g.fillText(t, L + 4, y + 12); g.textAlign = 'right'; for (let a = Math.ceil(lo / st2) * st2; a <= hi + .01; a += st2) { g.strokeStyle = LN; g.lineWidth = 1; g.beginPath(); g.moveTo(L, Yv(a)); g.lineTo(L + rw, Yv(a)); g.stroke(); g.fillStyle = INK2; g.fillText(fx(a, 0), L - 6, Yv(a)) }
    if (k === R || k === SUN) { g.fillStyle = k === R ? '#157f63' : YEL; v.forEach((a, i) => { if (a) g.fillRect(X(i) + .5, Yv(a), rw / 96 - 1, Yv(0) - Yv(a)) }) } else { g.strokeStyle = INK; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); let on = false; v.forEach((a, i) => { if (a == null) { on = false; return } g[on ? 'lineTo' : 'moveTo'](X(i + 1), Yv(a)); on = true }); g.stroke(); const a = v[hx - 1]; if (a != null) { ell(g, X(hx), Yv(a), 4.5, 4.5); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.stroke() } }
    y += hh + 24;
  }
  g.strokeStyle = '#9aa1a6'; g.lineWidth = 1; for (let d = 0; d <= 4; d++) { g.beginPath(); g.moveTo(X(d * 24), 6); g.lineTo(X(d * 24), y + 4); g.stroke(); if (d < 4) { g.font = '12px ' + FONT; g.textAlign = 'center'; g.fillStyle = INK2; g.fillText(dayN(d), X(d * 24 + 12), y + 13) } }
  if (!S.open) { g.fillStyle = '#f0f2f2'; g.fillRect(X(72) + 1, 6, rw / 4 - 1, y - 6); g.fillStyle = '#9aa1a6'; g.font = '700 40px ' + FONT; g.textAlign = 'center'; g.fillText('？', X(84), y / 2) }
  if (hx <= n) { g.strokeStyle = INK; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(hx), 6); g.lineTo(X(hx), y); g.stroke(); g.setLineDash([]); const h = s.h[hx - 1]; $('#gread').textContent = `${clockJa(hx)}　${nameAt(s, hx - 1)}　気温 ${fx(h[T])}℃　しつ度 ${fx(h[RH], 0)}%　海面の気圧 ${fx(h[PR])} hPa　1時間の雨 ${h[R] == null ? 'なし' : fx(h[R]) + ' mm'}　風 ${h[WD] < 0 ? '弱い' : DIR16[h[WD]] + ' ' + fx(h[WS]) + ' m/s（風力' + force(h[WS]) + '）'}`.replace('しつ度', '湿度') } gx = { L, rw };
}
drag(C.gr, e => { if (!gx || !S.o || (e.type !== 'down' && e.type !== 'move')) return; stop(); S.t = clamp(Math.round((e.x - gx.L) / gx.rw * 96), 3, tmax()); draw() });

/* ---------- 時刻 ---------- */
let anim = 0; const stop = () => { if (anim) cancelAnimationFrame(anim); anim = 0; $('#play').textContent = '再生'; if (S.rev != null) { S.rev = null; S.t = 69; form() } };
$('#play').onclick = () => { if (anim) return stop(); if (!S.o || S.rev != null) return; if (S.t >= tmax() - .5) S.t = 3; $('#play').textContent = '止める'; let l = performance.now(); const f = t => { S.t = Math.min(tmax(), S.t + Math.min(.1, (t - l) / 1000) * 6); l = t; drawMap(); cells.forEach(paintK); if (S.t >= tmax()) { stop(); draw() } else anim = requestAnimationFrame(f) }; anim = requestAnimationFrame(f) };
$('#tm').oninput = e => { stop(); S.t = +e.target.value; draw() };
function draw() { if (!S.o) return; S.t = clamp(S.t, 3, S.rev != null ? 96 : tmax()); drawMap(); cells.forEach(paintK); graph() }

/* ---------- 並べ方 ---------- */
const vis = e => !e.hidden && !e.classList.contains('gh0'), ttl = () => `${SCN.find(a => a[0] === S.s)[1]}　${S.o.title}の本当の天気`;
function layout() {
  if (!S.o) return; const free = !Guide.r, yo = $('#yo'), ku = $('#ku'), G = $('#grid'), wide = innerWidth > 900; yo.hidden = S.open; ku.hidden = !S.open; $('#mx').hidden = $('#gc').hidden = !(free && S.more); hikaku(); form(); $('#pick').classList.contains('gh0') || pick.set(S.s); $('#ttl').textContent = ttl();
  const nr = towns()[0][0], pl = Place.get(); $('#near').textContent = S.plc ? S.plc : vis($('#townl')) && !S.fix && S.pt === nr && pl[2] !== nr ? `12の町から、${pl[3]}に近い所を出している` : ''; $('#near').classList.toggle('msg', !!S.plc);
  /* せまい画面では、決める欄とくらべる表を、手順の枠のすぐ下に出す */
  G.classList.toggle('ue', !wide && !free && (vis(yo) || vis(ku)));
  const mapOn = vis($('#mapc')), W = $('#bar').clientWidth, H = Math.max(380, innerHeight - (G.getBoundingClientRect().top + scrollY) - 10), pan = vis(yo) || vis(ku), rows = S.two ? 2 : 1, asp = (VIEW[3] - VIEW[2]) * Math.cos((VIEW[0] + VIEW[1]) / 2 * Math.PI / 180) / (VIEW[0] - VIEW[1]);
  let R = W, cols = 4;
  if (mapOn) { const ex = $('#mapc').offsetHeight && gm ? $('#mapc').offsetHeight - C.map.offsetHeight : 100, mw = wide ? Math.min((H - ex) * asp, W * (pan ? .43 : .56)) : W - 22; gm = new GMap(VIEW).fit(mw, 2000); gm.W = Math.round(gm.W); gm.H = Math.round(gm.H); base = base && base.w === Math.round(gm.W) ? base : null; if (!base) { base = seaLand(); base.w = Math.round(gm.W) } G.style.gridTemplateColumns = wide ? `${Math.round(mw) + 22}px minmax(0,1fr)` : ''; if (wide) R = W - Math.round(mw) - 30 } else { G.style.gridTemplateColumns = ''; gm = null }
  if (!wide || (mapOn && !pan)) cols = 2; const gap = 8; kw = Math.floor((R - gap * (cols - 1)) / cols);
  for (const id of ['#k1', '#k2']) $(id).style.gridTemplateColumns = `repeat(${cols},${kw}px)`;
  if (!wide) kh = clamp(kw * 1.12, 190, 330); else { const ph = pan ? (vis(yo) ? yo : ku).offsetHeight + gap : 0, n = rows * (4 / cols); kh = clamp((H - ph - gap * (n - 1)) / n, 178, Math.max(200, kw * (cols === 4 && !mapOn ? .95 : 1.35))) }
  strip(); draw();
}
function towns() {
  const p = Place.get(), L = Object.entries(S.o.st).map(([b, s]) => [b, s, hav(p[4], p[5], s.la, s.lo)]).sort((a, b) => a[2] - b[2]), F = (e, v, no) => { e.replaceChildren(...(no ? [el('option', { value: '' }, 'なし')] : []), ...L.map(([b, s]) => el('option', { value: b }, s.n))); e.value = v || '' }; F($('#town'), S.pt); F($('#town2'), S.two, true); return L;
}
function town(b) { if (!S.o || b === S.pt) return; if (S.rev != null) stop(); S.pt = b; if (S.two === b) S.two = null; layout() }
$('#town').onchange = e => town(e.target.value); $('#town2').onchange = e => { S.two = e.target.value || null; if (S.two === S.pt) S.two = null; layout() };
addEventListener('place', () => {
  if (!S.o) return; if (!S.fix) { stop(); S.pt = towns()[0][0]; return layout() }
  const n = Guide.r ? [...new Set(Guide.r.steps.flatMap(s => s.set ? [s.set.pt, s.set.two] : []))].filter(b => b && st(b)).map(b => st(b).n) : [st().n]; S.plc = `このおすすめは、${n.join('と')}で見る`; layout();
});
const pick = seg(SCN, 'haru', k => set({ s: k, t: 12, open: false })); $('#pick').append(pick);

let tok = 0;
async function set(q) {
  /* 「つぎへ」で答えの手順へ来たとき: 「次の日を見る」と同じに動く。天気が決まっていなければ、手順はそのまま。
     4日目が出てくるとちゅうでもう一度おしたら、すぐに出す */
  if (q.open && !S.open && S.rev == null && S.o && Guide.r && Guide.i) { await Guide.go(Guide.i - 1); Y().w == null ? mada(true) : $('#go').click(); return }
  stop(); mada(false); const my = ++tok; err(''); S.look = null; S.plc = ''; S.names = !!q.names;
  if (q.s && q.s !== S.s) { try { const o = await load(q.s); if (my !== tok) return; S.s = q.s; S.o = o; for (const k in YOHOU) if (k !== q.s) Object.assign(YOHOU[k], { ready: false, img: null, P: null }) } catch (_) { if (my === tok) err('データのファイルが読めない。もう一度開く'); return } }
  if (!S.o) return; S.fix = !!q.pt; if (q.pt) S.pt = q.pt; else if (!S.pt) S.pt = Place.chosen() ? towns()[0][0] : '47662'; S.two = q.two || null;
  if (q.open != null) { if (q.open && !S.open) S.t = 84; S.open = q.open } if (q.t != null) S.t = q.t; layout();
}
/* 記録。この場面で予想を決めた町は全部、予想と本当を書く。いま見ている町が予想していない町なら、絵を足す */
function rec() {
  if (!S.o) return; if (!gm) { gm = new GMap(VIEW).fit(560, 2000); gm.W = Math.round(gm.W); gm.H = Math.round(gm.H); base = null; drawMap() }
  const done = Object.keys(S.o.st).filter(b => yosoed(S.y[S.s + b])).sort((a, b) => Y(a).at - Y(b).at), L = [ttl()];
  const hon = b => { const s = st(b), d = s.d[3], n = s.h[83]; return `${s.n}　本当　天気: ${ja(d[3])}　最高気温: ${fx(d[0])}℃（きょうより ${diff(d[0] - s.d[2][0])}℃）　風: ${n[WD] < 0 ? '弱い' : DIR16[n[WD]]}（昼12時）` };
  for (const b of done) { const y = Y(b); L.push(`${st(b).n}　予想　天気: ${y.w == null ? '—' : NAME[y.w]}　最高気温: ${y.t ? (y.t === 'eq' ? 'きょうと' : 'きょうより') + TMP[y.t] : '—'}　風: ${y.d == null ? '—' : D8[y.d]}`); if (S.open) L.push(hon(b)); if (y.why.length || y.txt) L.push('見て決めたこと: ' + [...y.why, y.txt].filter(Boolean).join('・')) }
  if (!done.includes(S.pt)) L.push(S.open ? hon(S.pt) : `${st().n}　予想は、まだ決めていない`); L.push(`地図は ${clockJa(S.t)}`);
  const bs = !done.length || done.includes(S.pt) ? [S.pt] : [done[done.length - 1], S.pt], pic4 = b => {
    const [c, g] = mk(616, 556); g.fillStyle = '#fff'; g.fillRect(0, 0, 616, 556); for (let i = 0; i < 4; i++) { const x = (i % 2) * 312 + 2, z = (i >> 1) * 280 + 2; g.drawImage(koma(300, 270, { b, di: i, mode: i < 3 || S.open ? 'real' : 'yoso', name: true, sc: bs }), x, z, 300, 270); g.strokeStyle = '#9aa1a6'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x, z, 300, 270, 6); g.stroke() } return c;
  };
  record({ title: '次の日の天気の予想', lines: L, images: [...bs.map(pic4), C.map], src: $('#src').textContent, file: `予想_${st(bs[0]).n}_${S.o.d[3]}` });
}
$('#rec').onclick = rec;
{ const A = (t, u) => el('a', { href: u, target: '_blank', rel: 'noopener' }, t); $('#src').append('太陽・雲の多さ・雨・雪・旗・気温は、本物の観測からかいた。雲の形と、家・木・人は飾り。地図の白い所は、ひまわりが見た雲で、冷たい雲ほど白い。町の天気・気温・風: ', A('気象庁（過去の気象データ検索）', 'https://www.data.jma.go.jp/stats/etrn/index.php'), 'の値を加工して作成。雲: 気象衛星ひまわり（赤外）・気象庁（NOAA Open Data から取得して加工）。等圧線・高・低: 観測をもとに計算で作り直した大気の記録（ERA5）。Contains modified Copernicus Climate Change Service information（', A('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), '）。陸の形: Natural Earth。') }
let raf = 0; const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw() }) };
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 60) });
Guide.run({ set, rec }); if (!Guide.r) { const q = new URL(location).searchParams, m = new Date().getMonth() + 1, s = q.get('s'); if (q.get('pt')) S.pt = q.get('pt'); set({ s: SCN.some(a => a[0] === s) ? s : m < 3 || m > 11 ? 'huyu' : m < 6 ? 'haru' : m < 8 ? 'tsuyu' : 'aki', t: 12, open: false }) }
document.fonts && document.fonts.ready.then(() => S.o && later());

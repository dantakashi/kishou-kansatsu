/* 定点観測の「絵」の見方。けしき・晴れの日と雨の日・海のそばの風・天気図の記号を自分でかく・おすすめの場面。
   teiten.js より先に読む（中では teiten.js の S や graph などを、呼ばれたときに使う） */
'use strict';

/* ---------- けしきにわたす値 ---------- */
const WET_K = ['雨', '雪', '霧雨', 'みぞれ', 'あられ', 'ひょう'];
/* 雲量と天気は3時間ごとにしか観測しない所がある。無い時刻は、前の3時間までの観測を使う（その日の1〜2時だけは、すぐあとの観測） */
function skyOf(R, i) {
  const ok = r => r && (r.wx || /\d/.test(r.cc)); let q = null; for (let j = i; j >= Math.max(0, i - 3) && !q; j--) if (ok(R[j])) q = R[j]; if (!q && i < 3) q = R.slice(0, 4).find(ok) || null;
  const r = R[i], k = q ? wxKind(q.wx) : '', wet = r.r >= .5 || (WET_K.includes(k) && (q === r || r.r > 0)), n = q && /\d/.test(q.cc) ? parseInt(q.cc) : { 快晴: 1, 晴れ: 4, くもり: 10, 霧: 10, 雷: 10, 煙霧: 5 }[k] ?? (WET_K.includes(k) || wet ? 10 : null);
  return { cc: n, thin: !!q && /薄/.test(q.wx) && !wet, wet, fog: k === '霧', wet3: R.slice(Math.max(0, i - 2), i + 1).reduce((a, r) => a + (r.r || 0), 0) };
}
const sceneOf = (R, i, st, o = {}) => { const r = R[i]; return { k: r.k, la: st[4], lo: st[5], t: r.t, r: r.r || 0, ws: r.ws, deg: r.ws != null && r.ws < .3 ? null : dirDeg(r.wd), ...skyOf(R, i), ...o } };
function look() {                                            /* 「絵とグラフ」の左の絵 */
  const h = S.hit != null ? S.rows.findIndex(r => hr(r.k) === S.hit) : -1, i = h >= 0 ? h : S.lim, c = $('#sc'), W = Math.floor($('#scw').clientWidth), y = c.getBoundingClientRect().top + scrollY, H = Math.round(innerWidth > 900 ? clamp(innerHeight - y - 74, 250, 440) : clamp(W * .66, 200, 300));
  const g = fitCanvas(c, W, H), one = (i, y, h, name) => { g.save(); g.translate(0, y); Ke.scene(g, W, h, sceneOf(S.rows, i, S.st, { therm: true, rose: true, name })); g.restore() }, t = i => ja24(S.rows[i].k, false), m = S.two && h < 0 ? marks().map(m => S.rows.findIndex(r => r.k === m.k)).filter(i => i >= 0) : null;
  const none = (n, y, h) => { g.fillStyle = '#f0f2f2'; g.fillRect(0, y, W, h); g.setLineDash([6, 5]); g.strokeStyle = '#8d9499'; g.lineWidth = 1.4; g.strokeRect(1, y + 1, W - 2, h - 2); g.setLineDash([]); txt(g, `印${n + 1}が、まだ無い`, W / 2, y + h / 2 - 13, 17, 'center', INK, '700'); txt(g, '手順2にもどって、グラフに印を2つ置く', W / 2, y + h / 2 + 13, 14, 'center', INK2) };
  if (m) { const q = Math.floor((H - 6) / 2); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); for (const n of [0, 1]) m[n] == null ? none(n, n * (q + 6), q) : one(m[n], n * (q + 6), q, `印${n + 1}　${t(m[n])}`) } else one(i, 0, H, t(i)); look.at = i; look.none = m ? [0, 1].filter(n => m[n] == null).length : 0;
}

/* ---------- 晴れの日と雨の日 ---------- */
const K = { el: 't', show: false, tool: 'look', pen: [], hit: null, st: null, A: null, B: null, d: [] };
const near2 = (o, la, lo) => { const L = (window.KEN || []).filter(k => o && o[k[2]] && o[k[2]].length); return L.sort((a, b) => hav(la, lo, a[4], a[5]) - hav(la, lo, b[4], b[5]))[0] };   /* 観測が同梱してある、いちばん近い県 */
async function openKura() {
  const p = Place.get(), k = near2(window.HARE, p[4], p[5]); if (!k) { await openSmp(1); return err('この県の晴れの日と雨の日は、まだ用意していない。') }
  const [a, b] = HARE[k[2]], st = STN.find(s => s[0] === k[1] && s[1] === k[2]); bring(k[2] + '_' + b); Object.assign(K, { st, B: OBS[k[2] + '_' + b], d: [a, b], show: false, pen: [], hit: null, tool: 'look' }); toView('kura'); $('#pick').hidden = true; sel.value = 'kura'; await load(st, a, 1, 'ps', { keep: 5 });
}
const KE = { t: ['気温', '℃', 1], rh: ['湿度', '%', 0] }, dJa = y => md(y);
function kura() { if (K.B && S.rows.length) { kscene(); kgra() } }
/* 1日ぶん出ているときの絵は、昼の12時。グラフをさわると、その時刻の絵になる */
function kscene() {
  const i = K.hit ? K.hit - 1 : S.lim >= 23 ? 11 : S.lim, hh = `　${i + 1}時`, W = Math.floor($('#ks1').parentElement.clientWidth - 20), top = $('#ks1').getBoundingClientRect().top + scrollY, H = Math.round(innerWidth > 900 ? clamp((innerHeight - top - 40) / 2, 150, 300) : clamp(W * .46, 140, 220));
  Ke.scene(fitCanvas($('#ks1'), W, H), W, H, sceneOf(S.rows, i, K.st, { name: `晴れの日　${dJa(K.d[0])}${hh}`, seed: 1 })); Ke.scene(fitCanvas($('#ks2'), W, H), W, H, sceneOf(K.B, i, K.st, { name: `雨の日　${dJa(K.d[1])}${hh}`, seed: 2 }));
}
function kgra() {
  const c = $('#kg'), W = Math.floor(c.parentElement.clientWidth - 20), y = c.getBoundingClientRect().top + scrollY, H = Math.round(innerWidth > 900 ? clamp(innerHeight - y - 52, 260, 520) : 300), g = fitCanvas(c, W, H), L = 44, R = 20, T = 28, B = 30, pw = W - L - R, ph = H - T - B, e = KE[K.el], v = [...S.rows, ...K.B].map(r => r[K.el]).filter(has), lo = K.el === 'rh' ? 0 : Math.floor((Math.min(...v) - 2) / 5) * 5, hi = K.el === 'rh' ? 100 : Math.ceil((Math.max(...v) + 2) / 5) * 5;
  const X = h => L + h / 24 * pw, Y = q => T + (1 - (q - lo) / (hi - lo)) * ph, lim = Math.min(S.lim, 23) + 1; K.geo = { X, Y, L, T, pw, ph, lo, hi, H: x => clamp((x - L) / pw * 24, 0, 24), V: q => lo + (1 - (q - T) / ph) * (hi - lo) }; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  for (let q = lo; q <= hi; q += K.el === 'rh' ? 20 : 5) { g.fillStyle = LN; g.fillRect(L, Math.round(Y(q)), pw, 1); txt(g, String(q).replace('-', '−'), L - 7, Y(q), 12, 'right') }
  for (let h = 0; h <= 24; h += W < 420 ? 6 : 3) { g.fillStyle = '#eceeee'; g.fillRect(Math.round(X(h)), T, 1, ph); g.fillStyle = INK2; g.fillRect(Math.round(X(h)), T + ph, 1, 5); txt(g, h, X(h), T + ph + 15, 12) } txt(g, '時', L + pw + 9, T + ph + 15, 11, 'left'); g.textAlign = 'left'; txt(g, `${e[0]} ${e[1]}`, 6, 11, 13, 'left', INK, '700');
  g.strokeStyle = INK2; g.setLineDash([4, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(X(lim), T); g.lineTo(X(lim), T + ph); g.stroke(); g.setLineDash([]);
  const draw1 = (Rw, col, fillDot, name, dy) => { const P = Rw.slice(0, lim).map((r, i) => [i + 1, r[K.el]]).filter(p => has(p[1])); if (!P.length) return; g.strokeStyle = col; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); for (const p of P) { g.beginPath(); g.arc(X(p[0]), Y(p[1]), 3.6, 0, 7); g.fillStyle = fillDot ? col : '#fff'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = col; g.stroke() } const q = P[P.length - 1]; g.font = '700 14px ' + FONT; g.textAlign = q[0] > 18 ? 'right' : 'left'; g.textBaseline = 'middle'; halo(g, name, X(q[0]) + (q[0] > 18 ? 6 : 8), clamp(Y(q[1]) + dy, T + 9, T + ph - 9), col) };
  const a = S.rows[lim - 1][K.el], b = K.B[lim - 1][K.el], up = a >= b ? -1 : 1; draw1(S.rows, K.el === 't' ? RED : GRN, false, '晴れの日', K.show ? up * 18 : -18); if (K.show) draw1(K.B, INK, true, '雨の日', -up * 18);
  if (K.pen.length) { g.lineCap = g.lineJoin = 'round'; for (const [q, w] of [['#fff', 6], [INK2, 3.2]]) { g.strokeStyle = q; g.lineWidth = w; g.setLineDash(q === '#fff' ? [] : [9, 7]); for (const s of K.pen) { if (s.e !== K.el) continue; g.beginPath(); s.p.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke() } } g.setLineDash([]); const s = K.pen.find(s => s.e === K.el && s.p.length > 2); if (s) { const p = s.p[Math.floor(s.p.length / 2)]; g.font = '700 14px ' + FONT; g.textAlign = 'center'; halo(g, '自分の予想', X(p[0]), Y(p[1]) + 18, INK2) } }
  if (K.hit != null && K.tool === 'look') { const h = K.hit; g.strokeStyle = 'rgba(20,24,28,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(h), T); g.lineTo(X(h), T + ph); g.stroke() }
  c.style.touchAction = K.tool === 'pen' ? 'none' : 'pan-y'; c.style.cursor = K.tool === 'pen' ? 'crosshair' : 'default'; const h = K.hit ?? lim, f = r => `${fx(r[K.el], e[2])} ${e[1]}`; $('#kread').textContent = K.tool === 'pen' && !K.pen.length ? 'グラフの上を、左から右へ指でなぞる。' : `${h}時　晴れの日 ${f(S.rows[h - 1])}` + (K.show ? `　雨の日 ${f(K.B[h - 1])}　雨 ${fx(K.B[h - 1].r)} mm` : '');
}
const kck = ck('雨の日も出す', false, v => { K.show = v; kgra() }), kel = seg([['t', '気温'], ['rh', '湿度']], 't', k => { K.el = k; kgra() }), ktl = seg([['look', '値を読む'], ['pen', '予想をかく']], 'look', k => { K.tool = k; kgra() }), kcl = el('button', { type: 'button', on: { click() { K.pen = K.pen.filter(s => s.e !== K.el); kgra() } } }, 'かき直す');
$('#kctl').append(...[[kel, 'el'], [ktl, 'pen'], [kcl, 'pen'], [kck, 'show']].map(([e, u]) => { e.dataset.u = u; return e }));
drag($('#kg'), e => {
  const q = K.geo; if (!q || !S.rows.length) return; if (e.type === 'leave') { if (e.e.pointerType === 'mouse' && K.hit) { K.hit = null; kura() } return } const lim = Math.min(S.lim, 23) + 1;
  if (K.tool === 'pen') { const p = [q.H(e.x), clamp(q.V(e.y), q.lo, q.hi)]; if (e.type === 'down') K.pen.push({ e: K.el, p: [p] }); else if (e.type === 'move' && K.pen.length) K.pen[K.pen.length - 1].p.push(p); else if (e.type === 'up') K.pen = K.pen.filter(s => s.p.length > 2) }
  else { const h = clamp(Math.round(q.H(e.x)), 1, lim); if (h !== K.hit) { K.hit = h; kscene() } } kgra();
});

/* ---------- 海のそばの風 ---------- */
const U = { L: [], i: 0, ans: {}, hit: null }, UQ = [['u', '海から'], ['r', '陸から'], ['s', 'どちらでもない']];
const umiList = () => { const p = Place.get(); return (window.UMI || []).slice().sort((a, b) => Place.chosen() ? hav(p[4], p[5], a[3], a[4]) - hav(p[4], p[5], b[3], b[4]) : 0).slice(0, 3) };
async function openUmi(i) {
  U.L = umiList(); const u = U.L[i]; if (!u) { await openSmp(0); return err('海のそばの観測所の値が読めない。') } U.i = i; U.hit = null; $('#uctl').replaceChildren('場所', seg(U.L.map((q, j) => [String(j), q[0]]), String(i), k => openUmi(+k)));
  toView('umi'); $('#pick').hidden = true; sel.value = 'umi'; await load(STN.find(s => s[0] === u[1] && s[1] === u[2]), u[6], 1, 'ps', { keep: 2 });
}
const uans = seg(UQ, '', k => { const u = U.L[U.i], a = U.ans[u[2]] = U.ans[u[2]] || {}, h = Math.min(S.lim, 23) + 1; a[h] = a[h] === k ? '' : k; uans.set(a[h]); ugra() }), uq = el('b', { class: 'num' }); $('#uans').append(uq, uans);
function umi() {
  const u = U.L[U.i]; if (!u || !S.rows.length) return; const fol = U.hit && $('#uans').classList.contains('gh0'), i = fol ? U.hit - 1 : Math.min(S.lim, 23), r = S.rows[i], c = $('#um'), W = Math.floor(c.parentElement.clientWidth - 20), y = c.getBoundingClientRect().top + scrollY, H = Math.round(innerWidth > 900 ? clamp(innerHeight - y - 78, 250, 460) : clamp(W * .8, 240, 330)), g = fitCanvas(c, W, H);
  const la = u[3], lo = u[4], dy = .16, dx = dy * W / H / Math.cos(la * Math.PI / 180), m = new GMap([la + dy, la - dy, lo - dx, lo + dx]).fit(W, H), p = Ke.land(g, m), X = m.W / 2, Y = m.H / 2, D = Math.min(devicePixelRatio || 1, 2), isL = (a, b) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const q = g.isPointInPath(p, a, b, 'evenodd'); g.restore(); return q }, s = Ke.sun(r.k, la, lo), day = clamp((s.alt + 7) / 15, 0, 1), Q = Pic.rnd(U.i * 991 + 7);
  /* 波・家・木は飾り */
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.4; g.lineCap = 'round'; const used = [[X, Y]]; for (let n = 0; n < 60; n++) { const a = Q() * W, b = Q() * H; if (isL(a, b) || isL(a + 14, b) || used.some(q => Math.hypot(q[0] - a, q[1] - b) < 34)) continue; used.push([a, b]); g.beginPath(); g.moveTo(a - 9, b); g.quadraticCurveTo(a - 4.5, b - 5, a, b); g.quadraticCurveTo(a + 4.5, b + 5, a + 9, b); g.stroke() }
  for (let n = 0, z = 0; n < 220 && z < 20; n++) { const a = 12 + Q() * (W - 24), b = 22 + Q() * (H - 34); if (![[0, 0], [12, 0], [-12, 0], [0, -14], [0, 8]].every(o => isL(a + o[0], b + o[1])) || used.some(q => Math.hypot(q[0] - a, q[1] - b) < (q[0] === X ? 46 : 30))) continue; used.push([a, b]); z++; z % 2 ? Ke.house(g, a, b, 14, day < .35) : Ke.tree(g, a, b, 17) }
  if (day < 1) { g.fillStyle = `rgba(22,34,58,${.46 * (1 - day)})`; g.fillRect(0, 0, W, H) }
  g.font = '700 20px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; const R = u[5] * Math.PI / 180; for (const [t, q, want] of [['海', 1, false], ['陸', -1, true]]) for (let d = Math.min(W, H) * .4; d > 40; d -= 8) { const a = clamp(X + Math.sin(R) * d * q * 1.15, 24, W - 24), b = clamp(Y - Math.cos(R) * d * q, 20, H - 20); if (isL(a, b) === want) { halo(g, t, a, b, INK, 'rgba(255,255,255,.95)', 5); break } }
  Ke.house(g, X, Y + 9, 24, day < .35); g.font = '700 14px ' + FONT;
  if (r.ws >= .3 && dirDeg(r.wd) != null) { const L = clamp(52 + r.ws * 13, 58, 150), a = dirDeg(r.wd) * Math.PI / 180, q = 1.7, vx = -Math.sin(a) * L, vy = Math.cos(a) * L; g.save(); g.translate(X, Y); g.scale(q, q); Pic.arrow(g, -vx / 2 / q, -vy / 2 / q, vx / q, vy / q, INK); g.restore() } else halo(g, '風が弱くて、向きが定まらない', X, Y + 34);
  g.font = '700 14px ' + FONT; g.textAlign = 'left'; halo(g, `${u[0]}　${i + 1}時`, 10, 16, INK, 'rgba(255,255,255,.95)', 4.5); g.textAlign = 'center'; halo(g, '北', W - 18, 13); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(W - 18, 46); g.lineTo(W - 18, 24); g.stroke(); arrow(g, W - 18, 46, 0, -23, INK, 1.8);
  { const k = m.kx * 10 / (111.32 * Math.cos(la * Math.PI / 180)); g.fillStyle = '#fff'; g.fillRect(W - 14 - k, H - 14, k + 2, 5); g.fillStyle = INK; g.fillRect(W - 13 - k, H - 13, k, 3); halo(g, '10 km', W - 13 - k / 2, H - 23) }
  const h = i + 1, q = (U.ans[u[2]] || {})[h] || ''; uq.textContent = `${h}時の風は`; uans.set(q); ugra();
}
function ugra() {
  const u = U.L[U.i], c = $('#ug'), W = Math.floor(c.parentElement.clientWidth - 20), y = c.getBoundingClientRect().top + scrollY, H = Math.round(innerWidth > 900 ? clamp(innerHeight - y - 50, 260, 430) : 300), g = fitCanvas(c, W, H), L = 46, R = 18, T = 40, B = 26, pw = W - L - R, r1 = 40, r2 = 38, ph = H - T - B - r1 - r2, lim = Math.min(S.lim, 23) + 1, X = h => L + h / 24.4 * pw, v = S.rows.map(r => r.t).filter(has), lo = Math.floor((Math.min(...v) - 2) / 5) * 5, hi = Math.ceil((Math.max(...v) + 1) / 5) * 5, Y = q => T + (1 - (q - lo) / (hi - lo)) * ph; U.geo = { X, L, pw };
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); /* 夜 */ let a0 = null; const night = h => Ke.sun(T10.add(S.d + '00', h), u[3], u[4]).alt < -.8; g.fillStyle = '#e6eaee'; for (let h = 0; h < 24; h += .25) { const t = T10.date(S.d + '00'), k = new Date(+t + h * 36e5); const al = Ke.sun(k.toISOString().slice(0, 13).replace(/[-T]/g, ''), u[3], u[4]).alt, a2 = Ke.sun(new Date(+k + 36e5).toISOString().slice(0, 13).replace(/[-T]/g, ''), u[3], u[4]).alt; if (lerp(al, a2, h % 1) < -.8) g.fillRect(X(h), 20, X(h + .25) - X(h) + .5, H - 20 - B) }
  txt(g, '夜', X(2), 30, 12, 'center', INK2); txt(g, '昼', X(12), 30, 12, 'center', INK2); txt(g, '夜', X(22), 30, 12, 'center', INK2);
  for (let q = lo; q <= hi; q += 5) { g.fillStyle = '#cfd4d6'; g.fillRect(L, Math.round(Y(q)), pw, 1); txt(g, q, L - 7, Y(q), 12, 'right') } txt(g, '気温 ℃', 4, 10, 13, 'left', INK, '700'); for (let h = 0; h <= 24; h += 3) { g.fillStyle = INK2; g.fillRect(Math.round(X(h)), H - B, 1, 4); txt(g, h, X(h), H - B + 14, 12) } txt(g, '時', W - 4, H - B + 14, 11, 'right');
  const P = S.rows.slice(0, lim).map((r, i) => [i + 1, r.t]).filter(p => has(p[1])); g.strokeStyle = RED; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); for (const p of P) ringS(g, X(p[0]), Y(p[1]), 3);
  const y1 = T + ph + r1 / 2 + 2, y2 = y1 + r1 / 2 + r2 / 2; g.fillStyle = LN; g.fillRect(L, T + ph + 1, pw, 1); g.fillRect(L, y1 + r1 / 2, pw, 1); txt(g, '風', L - 9, y1, 12, 'right'); txt(g, '自分', L - 6, y2 - 6, 11, 'right'); txt(g, 'の答え', L - 4, y2 + 7, 11, 'right'); const ev = pw / 24 >= 17 ? 1 : pw / 24 >= 10 ? 2 : 3;
  S.rows.slice(0, lim).forEach((r, i) => { const h = i + 1; if (ev > 1 && h % 3) return; if (r.ws != null) wind(g, X(h), y1, r.ws < .3 ? null : dirDeg(r.wd), r.ws) });
  const A = U.ans[u[2]] || {}; for (let h = 3; h <= 24; h += 3) { const k = A[h], q = X(h); g.beginPath(); g.arc(q, y2, 11.5, 0, 7); g.fillStyle = k === 'u' ? '#9cc3da' : k === 'r' ? '#b7ca98' : '#fff'; g.fill(); g.lineWidth = h === lim ? 2.6 : 1.2; g.setLineDash(k || h === lim ? [] : [3, 3]); g.strokeStyle = h === lim ? INK : INK2; g.stroke(); g.setLineDash([]); if (k) txt(g, { u: '海', r: '陸', s: '−' }[k], q, y2 + .5, 13, 'center', INK, '700') }
  const x = X(lim); g.strokeStyle = INK2; g.setLineDash([4, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(x, T); g.lineTo(x, T + ph); g.stroke(); g.setLineDash([]); const h = U.hit && U.hit <= lim ? U.hit : lim, r = S.rows[h - 1]; if (U.hit && U.hit <= lim) { g.fillStyle = 'rgba(20,24,28,.55)'; g.fillRect(X(h), T, 1, ph) }
  $('#uread').textContent = `${h}時　気温 ${fx(r.t)} ℃　${r.ws < .3 ? '風はほとんど無い' : `${r.wd}の風　${fx(r.ws)} m/s`}`;
}
drag($('#ug'), e => { if (!U.geo) return; if (e.type === 'leave') { if (e.e.pointerType === 'mouse') { U.hit = null; umi() } return } const h = clamp(Math.round((e.x - U.geo.L) / U.geo.pw * 24.4), 1, Math.min(S.lim, 23) + 1); if (h !== U.hit) { U.hit = h; umi() } });

/* ---------- 天気図の記号を自分でかく ---------- */
const SY = { at: '', wx: '', deg: null, f: 0, cmp: false };
function symBig(c, w, o) {                                   /* 方位の目盛りの中に、記号を大きくかく */
  const g = fitCanvas(c, w, w), q = w / 2, R = q - 22, sc = R / 38; g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.beginPath(); g.arc(q, q, R, 0, 7); g.strokeStyle = LN; g.lineWidth = 1.5; g.stroke();
  DIR16.forEach((n, i) => { const a = i * 22.5; line(g, ...polar(q, q, R, a), ...polar(q, q, R - (i % 4 ? i % 2 ? 6 : 10 : 14), a), i % 4 ? 1 : 2, INK2); if (i % 2 === 0) { const p = polar(q, q, R + 12, a); txt(g, n, p[0], p[1], i % 4 ? 12 : 15, 'center', i % 4 ? INK2 : INK, i % 4 ? '' : '700') } });
  if (o.deg != null || o.wx) symbol(g, q, q, o.wx, o.deg, o.f, sc); else { g.setLineDash([4, 4]); g.beginPath(); g.arc(q, q, 5.5 * sc, 0, 7); g.strokeStyle = '#9aa1a6'; g.stroke(); g.setLineDash([]) }
}
const symJa = o => `天気 ${o.wx || '—'}　風向 ${o.deg == null ? o.f ? '—' : 'なし' : DIR16[Math.round(o.deg / 22.5)]}　風力 ${o.f}`;
const symTruth = () => { const r = S.rows[S.k]; return { wx: wxKind(r.wx), deg: r.ws != null && r.ws < .3 ? null : dirDeg(r.wd), f: force(r.ws) || 0 } };
function symEditor(size) {
  const r = S.rows[S.k], id = S.st[1] + r.k; if (SY.at !== id) Object.assign(SY, { at: id, wx: '', deg: null, f: 0, cmp: false });
  const cv = el('canvas', { class: 'cv' }), cv2 = el('canvas'), num = el('b', { class: 'num', style: 'min-width:1.6em;text-align:center;font-size:20px' }), t1 = el('p', { class: 'cap num' }), t2 = el('p', { class: 'cap num' }), right = el('div', {}, el('p', { class: 'cap' }, '気象庁の値'), cv2, t2), cmp = el('button', { type: 'button', class: 'pri', 'data-u': 'cmp', on: { click() { SY.cmp = !SY.cmp; up(); if (Guide.r) draw() } } }, 'くらべる');
  const wxs = el('div', { class: 'wxs' }, ...WX5.map(w => { const c = el('canvas'), b = el('button', { type: 'button', 'data-w': w, on: { click() { SY.wx = SY.wx === w ? '' : w; up() } } }, c, w); symbol(fitCanvas(c, 26, 26), 13, 13, w, null, 0, 1.9); return b }));
  const up = () => { symBig(cv, size, SY); num.textContent = SY.f; t1.textContent = symJa(SY); $$('button', wxs).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.w === SY.wx))); cmp.setAttribute('aria-pressed', String(SY.cmp)); right.hidden = !SY.cmp; if (SY.cmp) { const T = symTruth(); symBig(cv2, size, T); t2.textContent = symJa(T) } }, st = d => el('button', { type: 'button', 'aria-label': d > 0 ? '矢ばねを1本ふやす' : '矢ばねを1本へらす', style: 'min-width:44px;font-size:20px;line-height:1', on: { click() { SY.f = clamp(SY.f + d, 0, 12); if (SY.f && SY.deg == null) SY.deg = 0; up() } } }, d > 0 ? '＋' : '−');
  cv.style.touchAction = 'none'; let on = false; drag(cv, e => { if (e.type === 'down') on = true; if (on && (e.type === 'down' || e.type === 'move')) { const x = e.x - size / 2, y = e.y - size / 2; if (Math.hypot(x, y) > size * .1) { SY.deg = Math.round(((Math.atan2(x, -y) * 180 / Math.PI + 360) % 360) / 22.5) % 16 * 22.5; if (!SY.f) SY.f = 1; up() } } if (e.type === 'up') on = false });
  const v = cur(), read = [has(v.wd) ? `風向 ${v.wd}` : '', has(v.f) ? `風力 ${v.f}` : ''].filter(Boolean).join('　');
  up(); const sy = el('div', { class: 'sy' }, el('div', {}, el('p', { class: 'cap' }, '自分の記号'), cv, t1), el('div', { class: 'side' }, el('div', {}, el('p', { class: 'sub' }, 'まるの中＝天気'), wxs), el('div', {}, el('p', { class: 'sub' }, '矢＝風のふいてくるほうへ出す。図をさわって向きを決める。')), el('div', { class: 'row' }, el('span', { class: 'sub' }, '矢ばねの数＝風力'), st(-1), num, st(1)), read ? el('p', { class: 'num' }, '読んだ値　' + read) : null, el('div', {}, cmp)), right);
  return Guide.r && SY.cmp ? el('div', {}, sy, readCmp(r, v)) : sy;
}
/* おすすめの「くらべる」で出す、読んだ値と気象庁の値の表。気象庁の値は、読んで書いたものだけ */
function readCmp(r, v) {
  const C = COL.filter(c => ['dry', 'wet', 'rh', 'wd', 'f'].includes(c[0])), T = truth(r), un = { dry: ' ℃', wet: ' ℃', rh: ' %' }, tr = (h, f) => el('tr', {}, el('th', {}, h), ...C.map(c => el('td', {}, f(c)))); if (!C.some(c => has(v[c[0]]))) return el('p', { class: 'sub rc' }, '温度計・湿度・風の読んだ値は、手順1〜3で書くと、ここで気象庁の値とならぶ。');
  return el('div', { class: 'scr rc' }, el('table', { class: 'num' }, el('thead', {}, el('tr', {}, el('th', {}, ''), ...C.map(c => el('th', {}, c[1] + (un[c[0]] || ''))))), el('tbody', {}, tr('読んだ値', c => show(c, v[c[0]])), tr('気象庁', c => has(v[c[0]]) ? show(c, T[c[0]]) : '—'), tr('ちがい', c => dif(c, v[c[0]], T[c[0]])))), has(v.wet) ? el('p', { class: 'sub' }, '湿球の「気象庁」は、湿度から計算した値。') : null);
}
$('#b-sym').onclick = () => { if (S.rows.length) popup('天気図の記号　' + T10.ja(S.rows[S.k].k), '', symEditor(Math.min(300, Math.floor(innerWidth * .9) - 40))) };
function symPic() { const a = [SY, ...(SY.cmp ? [symTruth()] : [])], c = el('canvas'), g = fitCanvas(c, 330 * a.length, 360); g.fillStyle = '#fff'; g.fillRect(0, 0, 999, 360); a.forEach((o, i) => { const q = el('canvas'); symBig(q, 300, o); g.drawImage(q, 330 * i + 15, 28, 300, 300); txt(g, i ? '気象庁の値' : '自分の記号', 330 * i + 165, 14, 16, 'center', INK, '700'); txt(g, symJa(o), 330 * i + 165, 344, 15) }); return c }

/* おすすめのときの「計器」。見せる部品だけを、窓に合わせて大きく出す */
function keiG() {
  const M = meters(), W = Math.floor($('main').clientWidth - ($('main').clientWidth > 760 ? 24 : 16)), nar = innerWidth <= 760, seen = q => !$(q).classList.contains('gh0'), y0 = $('#v-kei').getBoundingClientRect().top + scrollY, av = clamp(innerHeight - y0 - 14, 320, 560), n = ['#c-w', '#c-f', '#c-p', '#c-r'].filter(seen).length, full = W - 18;
  const dw = nar ? Math.min(full, 300) : Math.min(av - 78, 340), hw = nar ? full : 430, rh = seen('#b-rh') && !$('#b-rh').parentElement.classList.contains('gh0'), D = { hyg: [hw, nar ? 400 : av - (rh ? 112 : 68)], p: [dw, dw], w: [dw, dw], f: [dw, dw], r: [dw, nar ? 200 : dw] };
  for (const b of $$('.met')) { const k = b.dataset.m, [w, h] = D[k], card = b.closest('.card'); if (card.classList.contains('gh0')) continue; card.style.width = (nar ? W : w + 18) + 'px'; b.style.width = w + 'px'; b.style.margin = 'auto'; M[k](fitCanvas(b.firstElementChild, w, h), w, h) }
  if (seen('#c-sc')) { const used = (seen('#c-hyg') ? hw + 26 : 0) + n * (dw + 26), sy = seen('#c-sym'), w = nar ? full : clamp(W - used - (sy ? 700 : 0) - 20, 260, 660), h = Math.round(nar ? w * .6 : Math.min(av - 50, w * .72)); $('#c-sc').style.width = (nar ? W : w + 18) + 'px'; Ke.scene(fitCanvas($('#ksc'), w, h), w, h, sceneOf(S.rows, S.k, S.st, { name: `${S.st[3]}　${+S.rows[S.k].k.slice(8)}時` })) }
  if (seen('#c-sym')) { const s = nar ? Math.min(full, 300) : clamp(av - (SY.cmp ? 215 : 90), 220, 330); const box = $('#c-sym'), v = cur(), can = (Guide.r.steps[Guide.i].use || []).includes('cmp'), key = [s, S.st[1], S.rows[S.k].k, v.wd, v.f, SY.cmp, SY.at].join(); if (box.dataset.key !== key) { box.replaceChildren(symEditor(s)); box.dataset.key = [s, S.st[1], S.rows[S.k].k, v.wd, v.f, SY.cmp, SY.at].join() } /* かいている途中で作り直さない */ $('[data-u=cmp]', box).classList.toggle('gh0', !can) }
}
/* 計器を読むのに向いた時刻: 天気の観測があり、風向と風力がはっきりしていて、昼に近い */
function pickHour(R) { let b = [-1e9, 0]; R.forEach((r, i) => { const h = +r.k.slice(8), f = force(r.ws); if (!WX5.includes(wxKind(r.wx)) || !(f >= 1) || dirDeg(r.wd) == null || r.rh == null || r.t == null || r.t < 1) return; const s = -Math.abs(h - 12) * .6 - Math.abs(f - 3) * 2 - (r.rh > 88 ? 5 : 0) - (r.rh < 30 ? 3 : 0) + (r.t > 8 ? 2 : 0) - (dirDeg(r.wd) % 45 ? 0 : -1.5); if (s > b[0]) b = [s, i] }); return b[1] }

/* ---------- その県の「天気が急に変わった日」 ---------- */
const HL = { st: null, days: [], i: 0 };
function hiSet() { const p = Place.get(), k = near2(window.HI, p[4], p[5]); HL.st = k ? STN.find(s => s[0] === k[1] && s[1] === k[2]) : null; HL.days = k ? HI[k[2]].slice().sort((a, b) => (a[2] === 'c' ? 0 : 1) - (b[2] === 'c' ? 0 : 1)) : [] }
async function openHi(i) { HL.i = i; const d = HL.days[i]; if (!d) return openSmp(3); if (spec()) toView('e'); sel.value = 'hi' + i; $('#pick').hidden = true; await load(HL.st, d[0], d[1], 'p', { oth: HL.days.length > 1 }) }
$('#oth').onclick = async () => { await openHi((HL.i + 1) % HL.days.length); if (Guide.r) { const s = Guide.r.steps[Guide.i].set || {}; S.lim = s.end ? S.rows.length - 1 : s.lim ?? S.lim; draw() } };

/* ---------- おすすめの手順から場面を作る ----------
   day: kei 計器を読む日・hi 急に変わった日・kura 晴れの日と雨の日・umi 海のそば（どれも、えらんだ県にいちばん近い所）
   v 見方・lim ここまで見せる（0 からの番号）・end 全部見せる・only 出す段・tool look/mark・el/ktool/show 晴れの日と雨の日・clear 印を消す・two 印1と印2の時刻の絵をならべる */
let DAY = '';
async function openDay(d) {
  const key = d + Place.get()[2]; if (DAY === key && S.rows.length) return; DAY = key; if (d === 'kura') return openKura(); if (d === 'umi') return openUmi(0); toView(d === 'kei' ? 'kei' : 'e'); if (d === 'hi' || (d === 'kei' && Place.chosen() && HL.days.length)) await openHi(0); else await openSmp(0);
  if (d === 'kei') { S.k = pickHour(S.rows); SY.at = '' }
}
async function setScene(s) {
  stop(); if (s.day) await openDay(s.day); if (!S.rows.length) return; if (s.v) toView(s.v); S.hit = null; if (s.only) S.only = s.only; if (s.lim != null) S.lim = clamp(s.lim, 0, S.rows.length - 1); if (s.end) S.lim = S.rows.length - 1;
  if (s.clear) saveMarks([]); S.two = !!s.two; if (s.tool) toolSet(s.tool); if (s.el) { K.el = s.el; kel.set(s.el) } if (s.ktool) { K.tool = s.ktool; ktl.set(s.ktool) } if (s.show != null) { K.show = s.show; $('input', kck).checked = s.show } K.hit = U.hit = null; if (s.cmp != null) SY.cmp = s.cmp; draw(); scrollTo(0, 0);
}

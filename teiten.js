'use strict';
shell('teiten.html');
/* 見本: [県, 観測所, はじめの日, 日数, 教科書のページ（画面には出さない）, 気圧の出し方（その図に合わせる）] */
const SMP = [
  ['62', '47772', '20220425', 3, 'p.201', 'ps'], ['56', '47605', '20220519', 3, 'p.186', 'p'], ['62', '47772', '20220428', 2, 'p.215', 'ps'],
  ['56', '47605', '20241018', 3], ['56', '47605', '20260409', 2], ['46', '47670', '20261205', 3], ['46', '0392', '20261205', 3], ['45', '47682', '20260813', 2],
];
const S = { view: 'e', only: null, src: '', st: null, d: '', n: 0, rows: [], k: 0, lim: 0, step: 3, pm: 'ps', jma: true, yomi: true, own: true, tool: 'look', hit: null, cmp: false, wname: false };
const READ = store.get('teiten_read', {}), MARK = store.get('teiten_mark', {});   /* {観測所:{時刻:{dry,wet,rh,p,wd,f,r}}}・{観測所:[{k,t}]} */
let OWN = store.get('teiten_own', []);                                              /* [{t:'2026-12-05T12:45',temp,rh,p,wd,f,wx,pl}] */
/* 1時間値を小さくたたんだもの（teiten.hi.js・data/umi.js）を、使うときに OBS へひろげる */
const PACK = () => [window.HIOBS, window.UMIOBS, window.HAREOBS], bring = key => { window.OBS = window.OBS || {}; if (OBS[key]) return true; for (const P of PACK()) if (P && P[key]) { const d = key.split('_')[1] + '00'; OBS[key] = P[key].map((v, i) => ({ k: T10.add(d, i + 1), t: v[0], td: v[1], rh: v[2], p: v[3], ps: v[4], r: v[5], ws: v[6], wd: v[7] >= 0 ? DIR16[v[7]] : '', wx: v[8] || '', cc: v[9] || '' })); return true } return false };
const isG = () => S.view === 'gra' || S.view === 'e', spec = () => S.view === 'kura' || S.view === 'umi';
const err = t => { const e = $('#err'), h = e.hidden; e.hidden = !t; e.textContent = t || ''; if (h !== e.hidden && S.rows.length) draw() };   /* 帯が出たり消えたりしたら、図の高さを合わせなおす */
const LIM = { temp: ['気温', -60, 60], rh: ['湿度', 0, 100], p: ['気圧', 500, 1100], f: ['風力', 0, 12], dry: ['乾球', -60, 60], wet: ['湿球', -60, 60], r: ['雨量', 0, 200] };   /* 入れてよい範囲 */
const out = (k, v) => LIM[k] && !(v >= LIM[k][1] && v <= LIM[k][2]);
for (const a of Object.values(READ)) for (const o of Object.values(a)) for (const k in o) if (out(k, o[k])) delete o[k];
const RED = `rgb(${WARM(.62)})`, GRN = `rgb(${WET(.62)})`;
const has = v => v != null && v !== '' && !Number.isNaN(v), sg = (v, d = 1) => +v.toFixed(d) === 0 ? fx(0, d) : (v > 0 ? '+' : '') + fx(v, d);
const hr = k => (T10.date(k) - T10.date(S.d + '00')) / 36e5;                       /* はじめの日の0時から何時間目か */
const hOwn = t => (Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10), +t.slice(11, 13), +t.slice(14, 16)) - T10.date(S.d + '00')) / 36e5;
const at = h => T10.add(S.d + '00', h), rowAt = h => S.rows.find(r => hr(r.k) === h), md = y => `${+y.slice(4, 6)}月${+y.slice(6, 8)}日`;
/* 日時の字。出している日の終わりは、次の日の0時でなく「24時」と書く */
const ja24 = (k, y = true) => hr(k) === S.n * 24 ? T10.ja(T10.add(k, -1), y).replace(/\d+時$/, '24時') : T10.ja(k, y);
const stName = st => `${st[3]}（${PREF[st[0]]}）`, wxJa = w => w === '曇' ? 'くもり' : w === '薄曇' ? 'くもり（薄曇）' : w || '';
const span = () => { const e = at((S.n - 1) * 24); return `${T10.date(S.d + '00').getUTCFullYear()}年${md(S.d)}${S.n > 1 ? '〜' + (e.slice(4, 6) === S.d.slice(4, 6) ? +e.slice(6, 8) + '日' : md(e)) : ''}` };
const own1 = () => (Guide.r ? 'os_' : '') + S.st[1], reads = () => READ[own1()] = READ[own1()] || {}, readList = () => Object.entries(reads()).filter(([k]) => hr(k) > 0 && hr(k) <= S.n * 24).sort();
const marks = () => (MARK[own1()] || []).filter(m => hr(m.k) >= 0 && hr(m.k) <= S.n * 24).sort((a, b) => a.k < b.k ? -1 : 1);
const ownIn = () => OWN.filter(o => { const h = hOwn(o.t); return h >= 0 && h <= S.n * 24 });
const limH = () => S.rows.length ? hr(S.rows[S.lim].k) : 0;

/* ---------- 湿度（教科書 p.182 の湿度表と同じになる式） ---------- */
const rhOf = (dry, wet, P = 1013) => 100 * (esat(wet) - .0008 * P * (dry - wet)) / esat(dry);
function wetOf(t, rh, P) { if (t == null || rh == null) return null; let a = t - 45, b = t; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; rhOf(t, m, P ?? 1013) < rh ? a = m : b = m } return (a + b) / 2 }

/* ---------- 天気図の記号（教科書 p.180。矢は風のふいてくるほうへ出し、矢ばねは丸から見て右側、7からは左側にも） ---------- */
const CHAR = [['みぞれ', 'みぞれ'], ['煙霧', '煙霧'], ['霧雨', '霧雨'], ['霧', '霧'], ['雷', '雷'], ['あられ', 'あられ'], ['ひょう', 'ひょう'], ['砂', '砂'], ['ふぶき', '雪'], ['雪', '雪'], ['雨', '雨'], ['曇', 'くもり'], ['くもり', 'くもり'], ['快晴', '快晴'], ['晴', '晴れ']];
const WX5 = ['快晴', '晴れ', 'くもり', '雨', '雪'], wxKind = w => { const q = CHAR.find(c => (w || '').includes(c[0])); return q ? q[1] : '' };
const symLen = (f, s = 1) => f ? 5.5 * s + (Math.min(f, 6) + (f < 2 ? 1 : 0)) * 4.7 * s : 5.5 * s;
/* 記号が中心から上と下へどれだけ出るか */
const symExt = (deg, f, s, wx) => { const r = 5.5 * s + 1, o = [-r, WX5.includes(wxKind(wx)) || !wx ? r : r + 15]; if (f > 0 && deg != null) { const a = (deg - 90) * Math.PI / 180, uy = Math.sin(a), ux = Math.cos(a), L = symLen(f, s); for (const d of [uy * L, uy * L + (uy * .5 + ux * .87) * 8.6 * s, f > 6 ? uy * L + (uy * .5 - ux * .87) * 8.6 * s : 0]) { o[0] = Math.min(o[0], d); o[1] = Math.max(o[1], d) } } return o };
function symbol(g, x, y, wx, deg, f, s = 1) {
  const r = 5.5 * s, st = 4.7 * s, lw = Math.max(1, 1.15 * s), k = wxKind(wx); g.save(); g.strokeStyle = g.fillStyle = INK; g.lineWidth = lw; g.lineCap = 'round'; g.setLineDash([]);
  if (f > 0 && deg != null) {
    const a = (deg - 90) * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), L = symLen(f, s), n = Math.min(f, 6);
    const barb = (d, side, long) => { const l = (long ? 8.6 : 6) * s, px = x + ux * d, py = y + uy * d; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (ux * .5 - uy * .87 * side) * l, py + (uy * .5 + ux * .87 * side) * l); g.stroke() };
    g.beginPath(); g.moveTo(x + ux * r, y + uy * r); g.lineTo(x + ux * L, y + uy * L); g.stroke();
    if (f === 1) barb(r + st, 1, false); else for (let i = 0; i < n; i++) barb(L - i * st, 1, i === 0);
    for (let i = 0; i < f - 6; i++) barb(L - i * st, -1, i === 0);
  }
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = k === '雨' || k === '霧雨' ? INK : '#fff'; g.fill(); if (!k) g.setLineDash([1.8 * s, 1.8 * s]); g.stroke(); g.setLineDash([]);
  if (k === '晴れ') { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke() }
  else if (k === 'くもり') { g.beginPath(); g.arc(x, y, r * .5, 0, 7); g.stroke() }
  else if (k === '雪') { g.beginPath(); for (const q of [0, 60, 120]) { const c = Math.cos(q * Math.PI / 180) * r, d = Math.sin(q * Math.PI / 180) * r; g.moveTo(x - c, y - d); g.lineTo(x + c, y + d) } g.stroke() }
  else if (k && !['快晴', '雨'].includes(k)) { g.font = '11px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; halo(g, k, x, y + r + 8) }   /* 教科書の5つに無い天気は字でそえる */
  g.restore();
}

/* ---------- 計器の絵（数字は出さない） ---------- */
const txt = (g, t, x, y, f = 12, al = 'center', c = INK, b = '') => { g.font = `${b} ${f}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y) };
const line = (g, a, b, c, d, w = 1, col = INK) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineWidth = w; g.strokeStyle = col; g.stroke() };
function hygro(g, w, h, m) {
  const LO = Math.min(-20, Math.floor(Math.min(m.t ?? 0, m.tw ?? 0) / 10) * 10), HI = 50, top = 34, bot = h - 58, y = v => bot - (v - LO) / (HI - LO) * (bot - top), X = [30, 74];
  txt(g, '乾湿計', 4, 11, 13, 'left', INK, '700'); g.fillStyle = '#f3f4f3'; g.fillRect(4, 22, 96, h - 26); g.strokeStyle = '#b9bec1'; g.lineWidth = 1; g.strokeRect(4.5, 22.5, 95, h - 27);
  g.fillStyle = '#fff'; g.strokeStyle = INK2; g.beginPath(); g.moveTo(66, bot + 14); g.lineTo(66, bot + 40); g.lineTo(82, bot + 40); g.lineTo(82, bot + 14); g.fill(); g.stroke();        /* 湿球の水入れ */
  for (let v = LO; v <= HI; v += 2) { const q = v % 10 === 0; for (const s of [0, 1]) line(g, X[s] + (s ? -4 : 4), y(v), X[s] + (s ? -(q ? 10 : 7) : q ? 10 : 7), y(v), 1, INK2); if (q) txt(g, String(v).replace('-', '−'), 52, y(v), 11) }
  [m.t, m.tw].forEach((v, i) => { g.fillStyle = '#fff'; g.strokeStyle = INK2; g.lineWidth = 1; g.fillRect(X[i] - 3, top - 5, 6, bot - top + 8); g.strokeRect(X[i] - 3, top - 5, 6, bot - top + 8); g.beginPath(); g.arc(X[i], bot + 9, 6.5, 0, 7); g.fillStyle = v == null ? '#fff' : RED; g.fill(); g.stroke(); if (v != null) { g.fillStyle = RED; g.fillRect(X[i] - 2, y(v), 4, bot + 5 - y(v)) } txt(g, i ? '湿球' : '乾球', X[i], h - 13, 12) });
  g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(67, bot + 4, 14, 22); g.strokeRect(67, bot + 4, 14, 22);                                                                          /* ガーゼ */
  const zx = 116, zw = w - zx - 4, zt = 26, zb = h - 28; g.fillStyle = '#fff'; g.fillRect(zx, zt, zw, zb - zt);
  if (m.t == null) { g.strokeStyle = '#b9bec1'; g.strokeRect(zx, zt, zw, zb - zt); txt(g, '観測なし', zx + zw / 2, h / 2, 15, 'center', INK2); return }
  const lowest = m.tw ?? m.t; let b = 5 * Math.ceil((m.t + 1.5) / 5), a = b - 15; if (lowest < a + 1) a = 5 * Math.floor((lowest - 1) / 5);
  const Y = v => zb - (v - a) / (b - a) * (zb - zt), ya = clamp(y(a), top, bot), yb = clamp(y(b), top, bot);
  g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(7, yb, 90, ya - yb); line(g, 97, yb, zx, zt, 1, '#9aa1a6'); line(g, 97, ya, zx, zb, 1, '#9aa1a6');
  [m.t, m.tw].forEach((v, i) => {
    const c = zx + zw * (i ? .85 : .35), e = c - 7; txt(g, i ? '湿球' : '乾球', c - 14, h - 13, 13);
    if (v == null) { txt(g, '観測', c - 10, h / 2 - 9, 13, 'center', INK2); txt(g, 'なし', c - 10, h / 2 + 9, 13, 'center', INK2); return }
    for (let q = a; q <= b; q++) { const five = q % 5 === 0; line(g, e - (five ? 15 : 9), Y(q), e, Y(q), five ? 1.4 : 1); if (five) txt(g, String(q).replace('-', '−'), e - 18, clamp(Y(q), zt + 7, zb - 7), 12, 'right') }
    g.fillStyle = '#fff'; g.fillRect(c - 7, zt, 14, zb - zt); g.fillStyle = RED; g.fillRect(c - 5, Y(v), 10, zb - Y(v)); g.strokeStyle = INK2; g.lineWidth = 1.2; g.strokeRect(c - 7, zt, 14, zb - zt);
  });
  g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(zx, zt, zw, zb - zt);
}
const polar = (cx, cy, r, deg) => { const a = (deg - 90) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] };
function dial(g, w, h, o) {                                  /* 丸い計器。角度は真上から時計まわり */
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 3, z = clamp(R / 115, 1, 1.7), every = o.hi > 500 && R < 100 ? 20 : o.lab, A = v => lerp(o.a0, o.a1, (v - o.lo) / (o.hi - o.lo)); txt(g, o.name, 4, 11, 13, 'left', INK, '700');
  g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
  for (let i = 0; i <= Math.round((o.hi - o.lo) / o.minor); i++) { const v = +(o.lo + i * o.minor).toFixed(3), q = v % o.mid === 0, l = v % o.lab === 0; line(g, ...polar(cx, cy, R - 4, A(v)), ...polar(cx, cy, R - 4 - (l ? 12 : q ? 9 : 5) * z, A(v)), l ? 1.8 : 1); if (l && v % every === 0) { const p = polar(cx, cy, R - 4 - 27 * z, A(v)); txt(g, v, p[0], p[1], (o.lab === 10 && o.hi > 500 ? 11 : 13) * z) } }
  txt(g, o.unit, cx, cy + R * .42, 12 * z, 'center', INK2);
  if (o.v == null) { txt(g, '観測なし', cx, cy - 14, 14, 'center', INK2); return }
  const a = A(clamp(o.v, o.lo - 2, o.hi + 2)), p = polar(cx, cy, R - 6, a), q = polar(cx, cy, 16, a + 180); line(g, q[0], q[1], p[0], p[1], 1.8); g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fillStyle = INK; g.fill();
}
function vane(g, w, h, m) {
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 3; txt(g, '風向計', 4, 11, 13, 'left', INK, '700'); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
  DIR16.forEach((n, i) => {
    const a = i * 22.5, big = i % 4 === 0; line(g, ...polar(cx, cy, R - 4, a), ...polar(cx, cy, R - (big ? 13 : i % 2 ? 9 : 12), a), big ? 2 : 1);
    if (big) { const p = polar(cx, cy, R - 24, a); txt(g, n, p[0], p[1], 15, 'center', INK, '700') }
    else if (S.wname) { g.save(); g.translate(cx, cy); g.rotate(a * Math.PI / 180);[...n].forEach((ch, j) => txt(g, ch, 0, -(R - 19 - j * 11.5), 11, 'center', INK2)); g.restore() }
  });
  if (m.deg == null) { txt(g, m.calm ? '向きが定まらない' : '観測なし', cx, cy, 13, 'center', INK2); return }
  const L = R - (S.wname ? 56 : 44); g.save(); g.translate(cx, cy); g.rotate(m.deg * Math.PI / 180); g.fillStyle = g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -L + 10); g.lineTo(0, L - 4); g.stroke();
  g.beginPath(); g.moveTo(0, -L - 4); g.lineTo(-8, -L + 13); g.lineTo(8, -L + 13); g.fill();
  g.beginPath(); g.moveTo(0, L - 26); g.lineTo(-13, L - 10); g.lineTo(-13, L + 6); g.lineTo(0, L - 8); g.lineTo(13, L + 6); g.lineTo(13, L - 10); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.8; g.stroke();   /* 風をうける羽 */
  g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fillStyle = INK; g.fill(); g.restore();
}
function rain(g, w, h, m) {
  txt(g, '雨量計', 4, 11, 13, 'left', INK, '700'); const x0 = 32, cw = Math.min(58, w * .28), top = 46, bot = h - 12, Y = v => bot - v / m.max * (bot - top), mi = m.max > 50 ? 2 : m.max > 20 ? 1 : .5, la = m.max > 50 ? 20 : m.max > 20 ? 10 : m.max > 10 ? 5 : 2;
  g.fillStyle = '#fff'; g.fillRect(x0, top - 8, cw, bot - top + 8); if (m.r > 0) { g.fillStyle = GRN; g.fillRect(x0, Y(Math.min(m.r, m.max)), cw, bot - Y(Math.min(m.r, m.max))) }
  for (let i = 0; i <= m.max / mi; i++) { const v = i * mi, l = v % la === 0; line(g, x0, Y(v), x0 + (l ? cw * .5 : v % 1 === 0 ? cw * .3 : cw * .16), Y(v), l ? 1.4 : 1); if (l) txt(g, v, x0 - 6, Y(v), 12, 'right') }
  g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 - 4, top - 12); g.lineTo(x0, top - 8); g.lineTo(x0, bot); g.lineTo(x0 + cw, bot); g.lineTo(x0 + cw, top - 8); g.lineTo(x0 + cw + 4, top - 12); g.stroke(); txt(g, 'mm', x0 + cw + 8, top, 12, 'left', INK2);
  const tx = x0 + cw + 14, W = w - tx, cy = h * .5; if (m.r == null) { g.fillStyle = '#fff'; g.fillRect(x0 + 2, h * .62 - 11, cw - 4, 22); txt(g, '観測なし', x0 + cw / 2, h * .62, 12, 'center', INK2) }
  txt(g, '天気', tx, cy - 24, 13, 'left', INK, '700');
  if (m.wx) { const t = wxJa(m.wx); let f = 20; g.font = `700 ${f}px ${FONT}`; if (g.measureText(t).width > W) f = 13; if (f === 13 && t.includes('（')) { const [a, b] = t.split('（'); txt(g, a, tx, cy, 20, 'left', INK, '700'); txt(g, '（' + b, tx - 6, cy + 20, 13, 'left', INK) } else txt(g, t, tx, cy, f, 'left', INK, '700') } else txt(g, '観測なし', tx, cy, 14, 'left', INK2);
  if (m.cc) txt(g, '雲量 ' + m.cc.replace(/[^\d]/g, ''), tx, cy + 44, 14, 'left');
}
/* いまの時刻の計器にわたす値 */
function meters() {
  /* 目盛りは、いまの時刻までの値だけで決める（先の雨や風が目盛りから読めないように） */
  const r = S.rows[S.k] || {}, past = S.rows.slice(0, S.k + 1), col = k => past.map(q => q[k]).filter(has), ps = col('ps'), alt = (S.st && S.st[6]) || 0; let lo = alt < 150 ? 960 : Math.round(1010 * Math.exp(-alt / 8430) / 10) * 10 - 50;
  if (ps.length) { while (Math.min(...ps) < lo + 2) lo -= 20; while (Math.max(...ps) > lo + 98) lo += 20 } const mw = Math.max(0, ...col('ws')), mr = Math.max(0, ...col('r')), sp = mw < 19.5 ? 20 : mw < 39 ? 40 : 80;
  return {
    hyg: (g, w, h) => hygro(g, w, h, { t: r.t, tw: wetOf(r.t, r.rh, r.ps) }),
    p: (g, w, h) => dial(g, w, h, { name: '気圧計', lo, hi: lo + 100, a0: -150, a1: 150, minor: 1, mid: 5, lab: 10, unit: 'hPa', v: r.ps }),
    w: (g, w, h) => vane(g, w, h, { deg: r.ws != null && r.ws < .3 ? null : dirDeg(r.wd), calm: r.ws != null && r.ws < .3 }),
    f: (g, w, h) => dial(g, w, h, { name: '風速計', lo: 0, hi: sp, a0: -135, a1: 135, minor: sp > 20 ? 1 : .5, mid: sp > 20 ? 5 : 1, lab: sp > 40 ? 10 : 5, unit: 'm/s', v: r.ws }),
    r: (g, w, h) => rain(g, w, h, { r: r.r, max: [20, 50, 100].find(v => v >= mr) || 150, wx: r.wx, cc: r.cc }),
  };
}

/* ---------- 計器を読む ---------- */
const COL = [['dry', '乾球', 1], ['wet', '湿球', 1], ['rh', '湿度', 0], ['p', '気圧', 1], ['wd', '風向'], ['f', '風力', 0], ['r', '雨量', 1]];
const truth = r => ({ dry: r.t, wet: wetOf(r.t, r.rh, r.ps), rh: r.rh, p: r.ps, wd: r.ws != null && r.ws < .3 ? 'なし' : r.wd || null, f: force(r.ws), r: r.r });
const show = (c, v) => !has(v) ? '—' : c[0] === 'wd' ? v : fx(+v, c[2]);
const cur = () => S.rows[S.k] ? reads()[S.rows[S.k].k] || {} : {};
function kei() {
  const r = S.rows[S.k]; if (!r) return; if (Guide.r) { keiG(); keiIn(r); return } const M = meters(), wide = innerWidth > 1000, y0 = $('#v-kei').getBoundingClientRect().top + scrollY, av = clamp(innerHeight - y0 - 10, 400, 780);
  for (const b of $$('.met')) { const c = b.firstElementChild, w = Math.floor(b.clientWidth), k = b.dataset.m, h = wide ? Math.floor(k === 'hyg' ? av - 106 : av - 254) : k === 'hyg' ? 400 : k === 'p' ? Math.min(w, 330) : k === 'r' ? 190 : Math.min(w, 300); M[k](fitCanvas(c, w, h), w, h) }
  keiIn(r);
}
function keiIn(r) {                                           /* 読んだ値の欄 */
  const v = cur(), T = truth(r); $$('.in .bad').forEach(x => x.remove()); for (const [k] of COL) { const i = $('#r-' + k), q = has(v[k]) ? String(v[k]) : ''; if (document.activeElement !== i || i.value === '' || i.dataset.at !== r.k) i.value = q; i.dataset.at = r.k; i.disabled = !has(T[k]) }
  $('#nx').disabled = nextK() < 0; sheet();
}
const head = t => el('thead', {}, el('tr', {}, el('th', {}, t), ...COL.map(c => el('th', {}, c[1]))));
function dif(c, a, b) { if (!has(a) || !has(b)) return '—'; if (c[0] === 'wd') { const i = DIR16.indexOf(a), j = DIR16.indexOf(b); if (a === b) return '同じ'; if (i < 0 || j < 0) return '—'; const d = Math.abs(i - j); return Math.min(d, 16 - d) + '方位' } return sg(a - b, c[2]) }
function sheet() {
  const r = S.rows[S.k], v = cur(), T = truth(r), L = readList(), box = $('#rd'), tr = (h, f) => el('tr', {}, el('th', {}, h), ...COL.map(c => el('td', {}, f(c)))), any = COL.some(c => has(v[c[0]])); box.textContent = '';
  box.append(L.length ? el('table', {}, head('読んだ値'), el('tbody', {}, ...L.map(([k, q]) => el('tr', {}, el('th', {}, el('button', { class: 'lnk', type: 'button', on: { click() { const i = S.rows.findIndex(x => x.k === k); if (i >= 0) goK(i) } } }, `${+k.slice(6, 8)}日 ${+k.slice(8)}時`)), ...COL.map(c => el('td', {}, show(c, q[c[0]]))))))) : el('span', { class: 'sub' }, '読んだ値を計器の下に書くと、ここにたまる。'));
  $('#cmp').setAttribute('aria-pressed', S.cmp); const cp = $('#cp'); cp.hidden = !S.cmp; cp.textContent = ''; $('#cn').textContent = S.cmp && has(v.wet) ? '湿球の「気象庁」は、湿度から計算した値' : '';
  if (S.cmp) cp.append(any ? el('table', {}, head(`${+r.k.slice(8)}時`), el('tbody', {}, tr('読んだ値', c => show(c, v[c[0]])), tr('気象庁', c => has(v[c[0]]) ? show(c, T[c[0]]) : '—'), tr('ちがい', c => dif(c, v[c[0]], T[c[0]])))) : el('span', { class: 'sub' }, '先に計器を読んで、値を書く。'));
  const g = fitCanvas($('#sym'), 104, 104), ok = has(v.wd) && has(v.f); if (ok) symbol(g, 52, 52, r.wx, v.wd === 'なし' ? null : dirDeg(v.wd), +v.f, 1.35); else { g.setLineDash([3, 3]); g.strokeStyle = '#9aa1a6'; g.beginPath(); g.arc(52, 52, 8, 0, 7); g.stroke(); g.setLineDash([]) }
}
function put(k, val) {
  const r = S.rows[S.k], R = reads(), o = R[r.k] = { ...(R[r.k] || {}) }; if (val === '' || val == null || out(k, +val)) delete o[k]; else o[k] = k === 'wd' ? val : +val; if (!Object.keys(o).length) delete R[r.k]; store.set('teiten_read', READ);
  const L = readList(); if (L.length) { const i = S.rows.findIndex(q => q.k === L[L.length - 1][0]); if (i >= 0) S.lim = i; if (k === 'p') S.pm = 'ps' } sheet();   /* 読んだ所までをグラフで見せる */
}
const nextK = () => { const r = S.rows[S.k]; if (!r) return -1; const h = hr(r.k) + S.step; return S.rows.findIndex(q => hr(q.k) >= h) };
/* 範囲の外の数はためない。打っている途中（1→10→100）では言わず、書きおわったときか、大きすぎるときに言う */
function warn(i, end) {
  const row = i.closest('.in'), k = x => x.id.slice(2); i.dataset.end = end ? 1 : ''; $$('.bad', row).forEach(x => x.remove());
  const ng = $$('input[type=number]', row).filter(x => x.value !== '' && out(k(x), +x.value) && (x.dataset.end || +x.value > LIM[k(x)][2])).map(x => LIM[k(x)][0]); if (ng.length) row.append(el('span', { class: 'bad', role: 'status' }, ng.join('と') + 'の値がおかしい'));
}
for (const [k] of COL) { const i = $('#r-' + k); i.addEventListener('input', () => { put(k, i.value); warn(i) }); i.addEventListener('change', () => warn(i, true)) }
$('#r-wd').append(...['', ...DIR16, 'なし'].map(v => el('option', { value: v }, v || '—'))); $('#r-f').append(...['', ...Array(13).keys()].map(v => el('option', { value: v }, v === '' ? '—' : v)));
$('#stp').append(seg([['1', '1時間'], ['3', '3時間']], String(S.step), k => { S.step = +k; $('#nx').disabled = nextK() < 0 }));
$('#wn').append(ck('16方位', S.wname, v => { S.wname = v; kei() }));
$('#nx').onclick = () => { stop(); goK(nextK()); if (innerWidth <= 1000) $('#what').scrollIntoView() }; $('#cmp').onclick = () => { S.cmp = !S.cmp; sheet() };
$('#clr').onclick = () => { if (!readList().length || !confirm('この期間の読んだ値を全部消す')) return; for (const [k] of readList()) delete reads()[k]; store.set('teiten_read', READ); S.lim = S.rows.length - 1; S.cmp = false; kei() };
for (const b of $$('.met')) b.onclick = () => { const w = Math.min(640, Math.floor(innerWidth * .96) - 40), h = Math.min(w, Math.floor(innerHeight * .94) - 100), c = el('canvas'), dl = el('dialog', { 'aria-label': '計器' }, el('div', { class: 'row', style: 'margin-bottom:8px' }, el('b', {}, stName(S.st) + '　' + T10.ja(S.rows[S.k].k)), el('span', { style: 'flex:1' }), el('button', { type: 'button', on: { click() { dl.close() } } }, 'とじる')), c); c.style.margin = 'auto'; dl.onclose = () => dl.remove(); document.body.append(dl); meters()[b.dataset.m](fitCanvas(c, w, h), w, h); dl.showModal() };
const popup = (t, ...c) => { const dl = el('dialog', { 'aria-label': t }, el('div', { class: 'row', style: 'margin-bottom:8px' }, el('b', {}, t), ...c.splice(0, 1), el('span', { style: 'flex:1' }), el('button', { type: 'button', on: { click() { dl.close() } } }, 'とじる')), ...c); dl.onclose = () => dl.remove(); document.body.append(dl); dl.showModal(); return dl };
/* 式で出した数を四捨五入すると教科書 p.182 の表と1ちがう10か所。表に出す数だけ教科書に合わせる [乾球_差]（492か所のうち、ほかの482か所は同じ） */
const T182 = { '27_7.5': 47, '24_9.5': 29, '23_7': 45, '20_1': 90, '14_4': 56, '14_7.5': 22, '12_3': 64, '12_5': 42, '11_7.5': 13, '10_7': 15 }, rhTab = (t, d) => T182[t + '_' + d] ?? Math.round(rhOf(t, t - d));
$('#b-rh').onclick = () => {                                 /* 湿度表。教科書 p.182 と同じ並び（上ほど高い）。さわった段と列がこくなる */
  const v = cur(), ts = [...S.rows.slice(0, S.k + 1).map(r => r.t), v.dry].filter(has), hi = Math.max(30, Math.ceil(Math.max(...ts))), lo = Math.min(6, Math.floor(Math.min(...ts))), D = Array.from({ length: 21 }, (_, i) => i / 2), tb = el('tbody');
  for (let t = hi; t >= lo; t--) tb.append(el('tr', {}, el('th', {}, String(t).replace('-', '−')), ...D.map(d => { const q = rhTab(t, d); return el('td', {}, q > 0 ? q : '') })));
  const T = el('table', { id: 't-rhd' }, el('thead', {}, el('tr', {}, el('th', {}, '乾球 ℃'),...D.map(d => el('th', {}, d.toFixed(1))))), tb);
  tb.onclick = e => { const td = e.target.closest('td'); if (!td) return; $$('.on,.on2', T).forEach(x => x.classList.remove('on', 'on2')); const i = td.cellIndex;[...td.parentElement.cells].forEach(x => x.classList.add('on')); $$('tr', tb).forEach(r => r.cells[i].classList.add('on')); td.classList.add('on2') };
  const dl = popup('湿度表', el('span', { class: 'num' }, `読んだ値　乾球 ${has(v.dry) ? fx(v.dry) : '—'} ℃　湿球 ${has(v.wet) ? fx(v.wet) : '—'} ℃`), el('div', { class: 'sub', style: 'margin-bottom:4px' }, 'たては乾球の温度、横は乾球と湿球の差（℃）。いちばん近い段と列で読む。数字が湿度（%）。'), el('div', { class: 'scr', style: 'max-height:calc(94vh - 140px)' }, T));
  if (has(v.dry)) { const q = $$('tr', tb)[hi - Math.round(v.dry)]; if (q) { const s = $('.scr', dl); s.scrollTop = q.offsetTop - s.clientHeight / 2 } }
};
$('#b-f').onclick = () => popup('風力表', '', el('div', { class: 'scr' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, '風力'), el('th', {}, '風速 m/s'))), el('tbody', {}, ...Array.from({ length: 13 }, (_, i) => el('tr', {}, el('td', {}, i), el('td', {}, i === 0 ? '0.3 未満' : i === 12 ? '32.7 以上' : `${FORCE[i - 1].toFixed(1)} 〜 ${FORCE[i].toFixed(1)} 未満`)))))));

/* ---------- グラフ ---------- */
const ringS = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke() };
const cross = (g, x, y) => { for (const [c, w] of [['#fff', 5.5], [INK, 2.4]]) { line(g, x - 5, y - 5, x + 5, y + 5, w, c); line(g, x - 5, y + 5, x + 5, y - 5, w, c) } };
const box = (g, x, y) => { g.fillStyle = '#fff'; g.fillRect(x - 6, y - 6, 12, 12); g.fillStyle = INK; g.fillRect(x - 4.5, y - 4.5, 9, 9) };
const tick = (lo, hi, h, st) => { const s = st.find(q => h / ((hi - lo) / q) >= 15) || st[st.length - 1], a = []; for (let v = Math.ceil(lo / s) * s; v <= hi + 1e-6; v += s) a.push(+v.toFixed(2)); return a };
/* 横の割りつけ。右は、最後の時刻の矢がはみ出さないだけあける。3時間おきの記号が並ばない幅では6時間おきにして、天気の観測が多いほうの時刻（0・6・12・18時か 3・9・15・21時）をとる */
function axisX(W) {
  const nar = W < 560, L = nar ? 38 : 50, R = nar ? 36 : 44, pw = W - L - R, N = S.n * 24, px = pw / N, ev = 3 * px >= 29.5 ? 3 : 6, n = q => S.rows.filter(r => hr(r.k) % 6 === q && r.wx).length;
  return { nar, L, pw, N, px, ev, ph: ev === 6 && n(3) > n(0) ? 3 : 0 };
}
/* 記号を段に分ける。となりとぶつかるものは次の段へ。段が足りなければ出さない */
function rowsOf(a, px, max) { const o = []; for (const q of a) { const r = o.find(r => (q.h - r[r.length - 1].h) * px >= 28.5); if (r) r.push(q); else if (o.length < max) o.push([q]) } return o }
const noRain = () => { if (!S.rows.some(r => has(r.r))) return []; const m = new Map(S.rows.map(r => [hr(r.k), r.r])), a = []; for (let h = 1; h <= limH(); h++) if (!has(m.get(h))) a.push(h); return a };   /* 雨の観測が無い時刻（0とはちがう） */
function graph(c, W, H, hit = null, o = S.view === 'e' ? { only: S.only || ['t', 'p', 'r'], arw: true } : {}) {
  const g = fitCanvas(c, W, H), { nar, L, pw, N, px, ev, ph } = axisX(W), X = h => L + h * px, hl = limH(), all = S.rows, vis = all.slice(0, S.lim + 1), hid = S.lim < all.length - 1; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const rd = S.yomi ? readList().map(([k, v]) => ({ h: hr(k), t: v.dry, rh: v.rh, p: v.p, r: v.r, wd: v.wd, f: v.f, wx: (all.find(q => q.k === k) || {}).wx })) : [], ow = S.own ? ownIn().map(o => ({ h: hOwn(o.t), t: o.temp, rh: o.rh, p: o.p, wd: o.wd, f: o.f, wx: o.wx })) : [];
  const only = o.only, arw = o.arw, nr = ev === 3 ? 1 : 3, sc = clamp(ev * px / 44, .9, 1.1), lab = [1, 3, 6, 12, 24].find(e => e * px >= (nar ? 22 : 24)) || 24, lp = lab >= 6 ? ph : 0, dot = [1, 3, 6].find(e => e * px >= 9) || 6;
  const syms = [];                                          /* 記号の段。気象庁・読んだ値・自分の観測 */
  if (arw) syms.push(['風', all.filter(r => hr(r.k) % arwEv(px) === 0 && r.ws != null && (r.ws < .3 || dirDeg(r.wd) != null)).map(r => ({ h: hr(r.k), deg: r.ws < .3 ? null : dirDeg(r.wd), ws: r.ws, arw: true }))]);
  else if (S.jma) rowsOf(all.filter(r => hr(r.k) % ev === ph && r.ws != null && (r.ws < .3 || dirDeg(r.wd) != null)).map(r => ({ h: hr(r.k), wx: r.wx, deg: r.ws < .3 ? null : dirDeg(r.wd), f: force(r.ws) })), px, nr).forEach((q, i, A) => syms.push([i ? '' : '記号', q, A.length > 1]));
  if (!arw) for (const [n, a] of [['×', rd], ['■', ow]]) rowsOf(a.filter(o => has(o.f) && has(o.wd)).map(o => ({ h: o.h, wx: o.wx, deg: o.wd === 'なし' ? null : dirDeg(o.wd), f: +o.f })), px, nar ? 2 : 1).forEach((q, i) => syms.push([i ? '' : n, q]));
  const sx = syms.map(([, a]) => arw && a[0] && a[0].arw ? [-15, 15] : a.filter(q => q.h <= hl + .5).map(q => symExt(q.deg, q.f, sc, q.wx)).reduce((p, q) => [Math.min(p[0], q[0]), Math.max(p[1], q[1])], [-8, 8])), sh = sx.map(q => q[1] - q[0] + 7);
  const usep = S.pm === 'ps', P = [
    { n: '気温 ℃', w: 1.5, k: 't', col: RED, st: [5, 10, 20] }, { n: '湿度 %', w: 1, k: 'rh', col: '#157f63', lo: 0, hi: 100, st: [20, 50, 100] },
    { n: nar ? '気圧 hPa' : `気圧 hPa（${usep ? '現地' : '海面'}）`, w: 1, k: usep ? 'ps' : 'p', q: 'p', off: !usep, col: INK, st: [5, 10, 20, 50] }, { n: '雨 mm', w: .55, k: 'r', bar: true },
  ].filter(p => !only || only.includes(p.q || p.k));
  for (const p of P) {
    const val = (rs, os) => [...(S.jma ? rs.map(r => r[p.k]) : []), ...(p.off ? [] : os.map(r => r[p.q || p.k]))].filter(has); p.a = val(all, [...rd, ...ow]); if (!p.a.length) { p.none = !S.jma && all.some(r => has(r[p.k])) ? '' : '観測なし'; continue }
    /* 目盛りは、見せている所の値だけで決める。先をかくしている間は上下に5ずつ広げておく */
    const a = val(vis, [...rd, ...ow].filter(o => o.h <= hl + .5)), m = hid ? 5 : .5; if (p.bar) { const v = Math.max(0, ...a); p.lo = 0; p.hi = [10, 20, 30, 50, 80, 120].find(q => q >= v) || Math.ceil(v) }
    else if (p.k !== 'rh') { if (!a.length) a.push(p.k === 't' ? 15 : 1010); p.lo = Math.floor((Math.min(...a) - m) / 5) * 5; p.hi = Math.ceil((Math.max(...a) + m) / 5) * 5 }
  }
  const top = nar || pw / S.n < 220 ? 35 : 25, gap = 17, empty = 18, body = H - top - 20 - sh.reduce((a, b) => a + b, 0) - gap * (P.length - 1) - 3, sw = P.reduce((a, p) => a + (p.a.length ? p.w : 0), 0), free = body - P.filter(p => !p.a.length).length * empty; let y = top;
  for (const p of P) { p.y0 = y; p.h = p.a.length ? free * p.w / sw : empty; p.y1 = y + p.h; y = p.y1 + gap; p.Y = v => p.y1 - (v - p.lo) / (p.hi - p.lo) * p.h }
  const pb = P[P.length - 1].y1, sy = pb + 20;
  /* 目盛り */
  for (const p of P) {
    if (!p.a.length) { txt(g, `${p.n.split(/[ （]/)[0]}　${p.none}`, L + 6, p.y0 + 7, 12, 'left', INK2); g.fillStyle = LN; g.fillRect(L, p.y1, pw, 1); continue }
    for (let h = 0; h <= N; h += 3) if (3 * px > 5 || h % 6 === 0) { g.fillStyle = '#eceeee'; g.fillRect(Math.round(X(h)), p.y0, 1, p.h) }
    for (const v of p.bar ? [0, p.hi] : tick(p.lo, p.hi, p.h, p.st)) { g.fillStyle = v === 0 && p.k === 't' ? '#8b9297' : LN; g.fillRect(L, Math.round(p.Y(v)), pw, 1); txt(g, String(v).replace('-', '−'), L - 5, p.bar && v === 0 ? p.Y(v) - 3 : p.Y(v), 11, 'right') }
  }
  for (let d = 0; d <= S.n; d++) { g.fillStyle = INK2; g.fillRect(Math.round(X(d * 24)), 2, 1, pb - 2); if (d < S.n) { const k = at(d * 24); txt(g, (d || nar ? '' : k.slice(0, 4) + '年') + md(k), X(d * 24 + 12), 8, 12, 'center', INK, '700') } }
  for (let h = lp; h <= N; h += lab) { g.fillStyle = INK2; g.fillRect(Math.round(X(h)), pb, 1, 4); if (h < N) txt(g, h % 24, X(h), pb + 12, 11) } txt(g, '時', L + pw + 4, pb + 12, 11, 'left');
  if (S.lim < all.length - 1) { const x = X(hl) + px / 2; g.fillStyle = '#eceeee'; g.fillRect(x, top, L + pw - x, pb - top); g.fillRect(x, sy, L + pw - x, sh.reduce((a, b) => a + b, 0)) }   /* まだ見せない所 */
  /* 気象庁の値 */
  if (S.jma) for (const p of P) {
    if (!p.a.length) continue;
    if (p.bar) {
      g.fillStyle = '#157f63'; for (const r of vis) if (r.r > 0) { const h = hr(r.k), t = Math.max(2, p.y1 - p.Y(r.r)); g.fillRect(X(h - 1) + .5, p.y1 - t, Math.max(px - 1, 1.5), t) }
      for (const h of noRain()) { const x = X(h - 1), t = Math.min(p.h, 16); g.save(); g.beginPath(); g.rect(x, p.y1 - t, px, t); g.clip(); for (let q = Math.floor((x - t) / 5) * 5; q < x + px; q += 5) line(g, q, p.y1, q + t, p.y1 - t, 1, '#7b8288'); g.restore() }   /* 観測が無い時刻は斜線 */
      continue;
    }
    g.beginPath(); let q = null; for (const r of vis) { if (!has(r[p.k])) continue; const h = hr(r.k); q != null && h - q <= 6 ? g.lineTo(X(h), p.Y(r[p.k])) : g.moveTo(X(h), p.Y(r[p.k])); q = h } g.strokeStyle = p.col; g.lineWidth = 1.8; g.lineJoin = 'round'; g.stroke();
    for (const r of vis) { const h = hr(r.k); if (has(r[p.k]) && (h % dot === 0)) ringS(g, X(h), p.Y(r[p.k]), px >= 13 ? 3.2 : 2.7) }
  }
  /* 読んだ値・自分の観測 */
  for (const [a, f] of [[rd, cross], [ow, box]]) for (const o of a) if (o.h <= hl + .5) for (const p of P) if (p.a.length && !p.off && has(o[p.q || p.k])) f(g, X(o.h), Math.min(p.Y(clamp(o[p.q || p.k], p.lo, p.hi)), p.bar ? p.y1 - 4 : 1e9));
  { let q = sy; syms.forEach(([, a, tie], i) => { const cy = q + 3 - sx[i][0]; q += sh[i]; if (tie) for (const o of a) if (o.h <= hl + .5) line(g, X(o.h), sy - 1, X(o.h), cy - 6, 1, '#c3c8ca') }) }   /* 記号が2段以上になるときは、どの時刻のものかを細い線で上の目盛りにつなぐ */
  let yy = sy; syms.forEach(([n, a], i) => { const cy = yy + 3 - sx[i][0]; txt(g, n, L - 10, cy, n === '記号' ? 11 : arw ? 12 : 14, 'right', INK2); for (const q of a) if (q.h <= hl + .5) q.arw ? wind(g, X(q.h), cy, q.deg, q.ws) : symbol(g, X(q.h), cy, q.wx, q.deg, q.f, sc); yy += sh[i] });
  for (const p of P) if (p.a.length) { g.font = '700 12px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; halo(g, p.n, L + 6, p.y0 - 9.5) }
  /* 印 */
  marks().forEach((m, i) => {
    const h = hr(m.k); if (h > hl) return; const x = X(h), p = P[0]; line(g, x, top - 4, x, pb, 5, 'rgba(255,255,255,.8)'); line(g, x, top - 6, x, pb + 4, 2); g.beginPath(); g.arc(x, pb + 11, 8.5, 0, 7); g.fillStyle = INK; g.fill(); txt(g, i + 1, x, pb + 11.5, 12, 'center', '#fff', '700'); if (!m.t) return;
    g.font = '700 13px ' + FONT; const w = g.measureText(m.t).width, l = x + 8 + w > L + pw, xs = [x + (l ? -7 - w : 7), x + (l ? -7 : 7 + w)], high = p.a.length && vis.some(r => has(r.t) && X(hr(r.k)) > xs[0] - 6 && X(hr(r.k)) < xs[1] + 6 && p.Y(r.t) < p.y0 + 24);   /* 線にかぶらないほうへ書く */
    g.textAlign = 'left'; halo(g, m.t, xs[0], high ? p.y1 - 9 : p.y0 + 10);
  });
  if (hit != null && hit <= hl) { const x = X(hit), r = rowAt(hit); line(g, x, top, x, pb, 1, 'rgba(20,24,28,.6)'); if (r && S.jma) for (const p of P) if (p.a.length && !p.bar && has(r[p.k])) ringS(g, x, p.Y(r[p.k]), 5) }
  return { X, px, L, pw, N, pb, top, free };
}
/* 風の矢印。上が北。風がふいていくほうへ向ける。長いほど強い */
const arwEv = px => [1, 2, 3, 6].find(e => e * px >= 19) || 6;
function wind(g, x, y, deg, ws) { if (deg == null) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fillStyle = INK2; g.fill(); return } const L = clamp(11 + ws * 1.7, 12, 27), r = Math.PI / 180, dx = -Math.sin(deg * r) * L, dy = Math.cos(deg * r) * L; arrow(g, x - dx / 2, y - dy / 2, dx, dy, INK, ws >= 5.5 ? 2.4 : 1.7) }
let geo = null;
function legend(W) {
  if (S.view === 'e') return ['風の矢印＝上が北。風がふいていくほうへ向く。長いほど強い', S.yomi && readList().length ? '×＝計器から読んだ値' : '', S.own && ownIn().length ? '■＝自分の観測' : ''].filter(Boolean).join('　');
  const { ev, ph } = axisX(W); return ['○＝気象庁の観測', S.yomi && readList().length ? '×＝計器から読んだ値' : '', S.own && ownIn().length ? '■＝自分の観測' : '', (S.jma && S.rows.some(r => r.ws != null && hr(r.k) % ev === ph && !r.wx)) || (S.own && ownIn().some(o => has(o.wd) && has(o.f) && !o.wx)) ? '点線の丸＝天気の観測が無い時刻' : '', S.jma && noRain().length ? '斜線＝雨の観測が無い時刻' : '', S.pm === 'p' && (readList().some(q => has(q[1].p)) || ownIn().some(o => has(o.p))) ? '×と■の気圧は現地の値なので、「現地」で重なる' : ''].filter(Boolean).join('　');
}
const graW = () => $('#gra').parentElement.clientWidth;
function gra() {
  const c = $('#gra'); $('#v-gra').classList.toggle('sc', S.view === 'e'); const W = graW(); if (S.view === 'e') look(); $('#gcap').textContent = `${stName(S.st)}　${span()}`;
  $('#glg').textContent = legend(W);
  notes(); const y0 = c.getBoundingClientRect().top + scrollY, H = innerWidth > 900 ? clamp(innerHeight - y0 - (S.tool === 'mark' || marks().length ? S.view === 'e' ? 132 : 96 : 44), S.view === 'e' ? 250 : 330, 720) : S.view === 'e' ? 360 : 470; $('#mk').hidden = !(S.tool === 'mark' || marks().length); geo = graph(c, W, H, S.hit); if (geo.free < 160) geo = graph(c, W, Math.ceil(H + 160 - geo.free), S.hit); gread();
}
function gread() {
  const o = $('#gread'); if (full) { o.textContent = '印は3本まで。動かすか、1本消す。'; return } if (S.hit == null) { o.textContent = S.tool === 'mark' ? 'グラフの上をさわると、その時刻に印が付く。' : 'グラフの上をさわると、その時刻の値が出る。'; return }
  const r = rowAt(S.hit); if (!r || !S.jma) { o.textContent = `${ja24(at(S.hit), false)}　${r ? '' : '気象庁の値は無い'}`; return }
  const f = force(r.ws), p = r[S.pm]; o.textContent = `${ja24(r.k, false)}　気温 ${fx(r.t)} ℃　湿度 ${fx(r.rh, 0)} %　気圧 ${fx(p)} hPa${has(p) ? `（${S.pm === 'ps' ? '現地' : '海面'}）` : ''}　雨 ${fx(r.r)} mm　${r.ws == null ? '風 —' : f === 0 ? '風力 0' : `${r.wd || '—'}の風　風力 ${f}（${fx(r.ws)} m/s）`}　天気 ${wxJa(r.wx) || '—'}`;
}
const saveMarks = a => { MARK[own1()] = [...(MARK[own1()] || []).filter(m => hr(m.k) < 0 || hr(m.k) > S.n * 24), ...a]; store.set('teiten_mark', MARK) };
function notes() {                                           /* 印の一覧と、印のあいだの変わり方 */
  const b = $('#mk'), a = marks(); if (!b.contains(document.activeElement) || b.dataset.n !== String(a.length)) { const md = $('#mdif'); b.textContent = ''; b.append(md); b.dataset.n = a.length; a.forEach((m, i) => b.append(el('span', { class: 'm' }, el('b', {}, i + 1), el('span', { class: 'num' }, ja24(m.k, false)), (() => { const q = el('input', { type: 'text', maxlength: 12, 'aria-label': `印${i + 1}のことば`, on: { input(e) { m.t = e.target.value; saveMarks(a); geo = graph($('#gra'), graW(), parseFloat($('#gra').style.height), S.hit) } } }); q.value = m.t || ''; return q })(), el('button', { type: 'button', on: { click() { saveMarks(a.filter(x => x !== m)); gra() } } }, '消す')))) }
  $('#mdif').textContent = diffs().join('　／　'); $('#mk').append($('#mdif'));
}
function diffs() { const a = marks().filter(m => hr(m.k) <= limH()), o = []; for (let i = 1; i < a.length; i++) { const p = rowAt(hr(a[i - 1].k)), q = rowAt(hr(a[i].k)); if (!p || !q || p === q) continue; const d = (k, n, u, e) => has(p[k]) && has(q[k]) ? `${n} ${sg(q[k] - p[k], e)} ${u}` : ''; o.push([`${i}→${i + 1} の変化（${hr(q.k) - hr(p.k)}時間）`, d('t', '気温', '℃', 1), d('rh', '湿度', '%', 0), d(S.pm, '気圧', 'hPa', 1)].filter(Boolean).join('　')) } return o }
let grab = null, full = false;
drag($('#gra'), e => {
  if (!geo) return; const h = clamp(Math.round((e.x - geo.L) / geo.px), 0, limH());
  if (e.type === 'leave') { if (e.e.pointerType === 'mouse') { S.hit = null; geo = graph($('#gra'), graW(), parseFloat($('#gra').style.height)); gread(); if (S.view === 'e') look() } return }
  if (S.tool === 'mark') {
    const a = marks(); if (e.type === 'down') { const n = a.filter(m => Math.abs(geo.X(hr(m.k)) - e.x) < 13).sort((p, q) => Math.abs(geo.X(hr(p.k)) - e.x) - Math.abs(geo.X(hr(q.k)) - e.x))[0]; if (n) grab = n; else if (a.length < 3) { grab = { k: at(h), t: '' }; saveMarks([...a, grab]) } else grab = null; full = !n && a.length >= 3 }
    if (grab && (e.type === 'move' || e.type === 'down')) { grab.k = at(h); saveMarks(a.includes(grab) || e.type === 'move' ? [...a.filter(m => m !== grab), grab] : marks()); $('#mk').dataset.n = '' } if (e.type === 'up') { grab = null }
  }
  S.hit = h; if (e.type === 'hover') full = false; if (S.tool === 'mark' && e.type !== 'hover') gra(); else { geo = graph($('#gra'), graW(), parseFloat($('#gra').style.height), h); gread(); if (S.view === 'e' && S.rows[look.at] && hr(S.rows[look.at].k) !== h) look() }
});

/* ---------- 自分の観測 ---------- */
const nowT = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 16), jaT = t => `${+t.slice(0, 4)}年${+t.slice(5, 7)}月${+t.slice(8, 10)}日 ${+t.slice(11, 13)}:${t.slice(14, 16)}`;
function bad(o) {                                            /* 入れられない理由（無ければ空） */
  if (!o.t) return '日時が読めない'; if (o.t > nowT()) return '先の日時になっている'; for (const k in LIM) if (o[k] != null && out(k, o[k])) return LIM[k][0] + 'の値がおかしい';
  return ['temp', 'rh', 'p', 'f', 'wd', 'wx'].some(k => has(o[k])) ? '' : '値が1つも無い';
}
const OC = [['temp', '気温', v => fx(v)], ['rh', '湿度', v => fx(v, 0)], ['p', '気圧', v => fx(v)], ['wd', '風向', v => v], ['f', '風力', v => v], ['wx', '天気', v => v]];
/* 足す。同じ日時と場所の観測がもうあれば、値のある項目だけ重ねる。返すのは [新しい行の数, 重ねた行の数, 変わった値の文] */
function addOwn(a) {
  let add = 0, mix = 0; const chg = [];
  for (const o of a) { const q = OWN.find(q => q.t === o.t && (q.pl || '') === (o.pl || '')); if (!q) { OWN.push(o); add++; continue } mix++; for (const [k, n, f] of OC) if (has(o[k])) { if (has(q[k]) && q[k] !== o[k]) chg.push(`${n} ${f(q[k])} → ${f(o[k])}`); q[k] = o[k] } }
  OWN.sort((p, q) => p.t < q.t ? -1 : 1); store.set('teiten_own', OWN); if (a.some(o => has(o.p))) S.pm = 'ps';
  return [add, mix, chg.length ? `書きかえた値は、${chg.slice(0, 4).join('、')}${chg.length > 4 ? ' ほか' : ''}。` : ''];
}
const norm = s => String(s ?? '').normalize('NFKC').replace(/[−–‐]/g, '-').trim();
/* 時刻を、0時からの分にする。「9:00」「9:00:00」「9時」「9時5分」「午後1:30」「1:30 PM」。数だけの「9」は、時刻の列だと分かっているとき（bare）だけ読む */
function pClock(s, bare) {
  const m = norm(s).toUpperCase().match(/^(午前|午後|AM|PM)?\s*(\d{1,2})(?:(:|時)\s*(?:(\d{1,2})\s*分?(?::\d{1,2}(?:\.\d+)?)?|(半))?)?\s*(AM|PM)?$/); if (!m || (m[3] === ':' && m[4] == null) || !(m[1] || m[3] || m[6] || bare)) return null;
  const ap = (m[1] || '') + (m[6] || ''), pm = /午後|PM/.test(ap), am = /午前|AM/.test(ap), mi = m[5] ? 30 : +(m[4] || 0); let h = +m[2]; if ((am && h > 12) || h > 24 || mi > 59 || (h === 24 && mi)) return null; if (pm && h < 12) h += 12; if (am && h === 12) h = 0; return h * 60 + mi;
}
/* 日時を読む。返すのは { t, y（こちらで付けた年）, why（読めない理由） }。clock は時刻の列の中身。年が書いていなければ、今日から見ていちばん近い過去の年にする */
function pTime(s, clock) {
  const m = norm(s).match(/^(?:(\d{4})\s*[\/\-.年]\s*)?(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})(?!\d)(\s*日)?(\s*\([^)]{1,3}\))?(.*)$/), rest = m ? m[6] : ''; if (!m || (rest && !m[4] && !m[5] && !/^(T|\s)/.test(rest))) return { why: '日時が読めない' };
  const mo = +m[2], d = +m[3], real = y => { const q = new Date(Date.UTC(y, mo - 1, d)); return q.getUTCMonth() === mo - 1 && q.getUTCDate() === d ? q : null }, now = nowT().slice(0, 10), y1 = +now.slice(0, 4); let y = +m[1]; if (!m[1]) for (y = y1; y > y1 - 8; y--) { const q = real(y); if (q && q.toISOString().slice(0, 10) <= now) break }
  const D = real(y), a = rest.replace(/^T/, '').trim(), b = norm(clock), c = b ? pClock(b, true) : a ? pClock(a) : null; if (!D) return { why: '日時が読めない' }; if (c == null) return { why: a || b ? '時刻が読めない' : '時刻が無い' };
  return { t: new Date(+D + c * 6e4).toISOString().slice(0, 16), y: m[1] ? null : y };
}
const pNum = s => { const q = norm(s).replace(/[^\d.\-]/g, ''); return q === '' || Number.isNaN(+q) ? null : +q };
const pDir = s => { const q = norm(s).toUpperCase().replace(/の風$/, ''), i = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'].indexOf(q); return i >= 0 ? DIR16[i] : DIR16.includes(q) ? q : /静穏|なし|無/.test(q) ? 'なし' : null };
const pWx = s => { const k = wxKind(norm(s)); return WX5.includes(k) ? k : null };
function pTable(text) {                                      /* 表計算からの貼りつけ。見出しがあればそれに合わせる */
  const KEY = [['日時', 't'], ['日付', 't'], ['月日', 't'], ['時刻', 'h'], ['時間', 'h'], ['気温', 'temp'], ['湿度', 'rh'], ['気圧', 'p'], ['風向', 'wd'], ['風力', 'f'], ['風速', 'ws'], ['天気', 'wx'], ['場所', 'pl']]; let map = null; const ok = [], ng = [], ys = new Set();
  text.replace(/\r/g, '').split('\n').forEach((ln, i) => {
    if (!ln.trim()) return; const c = ln.split(ln.includes('\t') ? '\t' : ','), hd = c.map(x => { const q = KEY.find(k => norm(x).startsWith(k[0])); return q ? q[1] : null }); if (!map && hd.filter(Boolean).length >= 2) { map = hd; return }
    const m = map || [...(pClock(c[1]) != null ? ['t', 'h'] : ['t']), 'temp', 'rh', 'p', 'wd', 'f', 'wx', 'pl'], v = {}; c.forEach((x, j) => { if (m[j]) v[m[j]] = x });
    const w = pTime(v.t, v.h), o = { t: w.t, temp: pNum(v.temp), rh: pNum(v.rh), p: pNum(v.p), wd: pDir(v.wd), f: v.f != null && norm(v.f) !== '' ? pNum(v.f) : v.ws != null && norm(v.ws) !== '' ? force(pNum(v.ws)) : null, wx: pWx(v.wx), pl: norm(v.pl).slice(0, 12) }; const b = w.why || bad(o); if (b) ng.push(`${i + 1}行目: ${b}`); else { ok.push(o); if (w.y) ys.add(w.y) }
  }); return { ok, ng, ys: [...ys].sort() };
}
const near = o => { const h = hOwn(o.t), a = S.rows.filter(r => has(r.t) || has(r.rh)).map(r => [Math.abs(hr(r.k) - h), r]).sort((p, q) => p[0] - q[0])[0]; return a && a[0] <= .5 ? a[1] : null };
function own() {
  $('#ocap').textContent = `くらべる相手　${stName(S.st)}　${span()}`; const b = $('#otb'); b.textContent = ''; if (!OWN.length) { b.append(el('p', { class: 'sub', style: 'margin:0' }, '自分の観測は、まだ無い。')); return }
  b.append(el('table', {}, el('thead', {}, el('tr', {}, el('th', { colspan: 8 }, '自分の観測'), el('th', { colspan: 4 }, 'ちがい（自分 − 気象庁）'), el('th', { rowspan: 2 }, '')), el('tr', {}, ...['日時', '場所', '天気', '気温', '湿度', '気圧', '風向', '風力', '時刻', '気温', '湿度', '気圧'].map(t => el('th', {}, t)))),
    el('tbody', {}, ...OWN.map(o => { const r = near(o), c = (a, q, d) => el('td', {}, has(a) && has(q) ? sg(a - q, d) : '—'); return el('tr', {}, el('th', {}, jaT(o.t)), el('td', {}, o.pl || ''), el('td', {}, o.wx || '—'), el('td', {}, fx(o.temp)), el('td', {}, fx(o.rh, 0)), el('td', {}, fx(o.p)), el('td', {}, o.wd || '—'), el('td', {}, has(o.f) ? o.f : '—'), ...(r ? [el('td', {}, T10.ja(r.k, false)), c(o.temp, r.t, 1), c(o.rh, r.rh, 0), c(o.p, r.ps, 1)] : [el('td', { colspan: 4, style: 'text-align:center' }, el('button', { class: 'lnk', type: 'button', on: { click() { getOwn(o) } } }, `${home() ? home()[3] : 'この日'}の値を取りよせる`))]), el('td', {}, el('button', { class: 'lnk', type: 'button', on: { click() { OWN = OWN.filter(q => q !== o); store.set('teiten_own', OWN); own() } } }, '消す'))) }))));
}
/* くらべる相手は、「取りよせる」で一度えらんだ観測所。まだえらんでいなければ、えらぶ欄を空で開いて待つ（見本の観測所を黙って使わない） */
const home = () => { const q = store.get('teiten_st', null) || (Place.chosen() ? Place.get().slice(1, 3) : null); return q && STN.find(s => s[0] === q[0] && s[1] === q[1]) };
function getOwn(o) {
  const st = home(), d = o.t.slice(0, 10); toPick(st || null); $('#dt').value = d; $('#nd').value = 1; if (st) return load(st, d.replace(/-/g, ''), 1, 'ps');
  err('観測した場所に近い観測所を選んで、「取りよせる」を押す。'); $('#pick').scrollIntoView({ block: 'center' }); PF.focus({ preventScroll: true });
}
$('#o-wx').append(...['', ...WX5].map(v => el('option', { value: v }, v || '—'))); $('#o-wd').append(...['', ...DIR16, 'なし'].map(v => el('option', { value: v }, v || '—'))); $('#o-f').append(...['', ...Array(13).keys()].map(v => el('option', { value: v }, v === '' ? '—' : v)));
$('#o-add').onclick = () => { const n = i => { const v = $(i).value; return v === '' ? null : +v }, o = { t: $('#o-d').value && $('#o-h').value ? $('#o-d').value + 'T' + $('#o-h').value.slice(0, 5) : null, temp: n('#o-t'), rh: n('#o-rh'), p: n('#o-p'), wd: $('#o-wd').value || null, f: n('#o-f'), wx: $('#o-wx').value || null, pl: $('#o-pl').value.trim() }; let b = bad(o); if (!o.t) b = '日付と時刻を入れる'; if (b) { $('#o-msg').textContent = b; return } const [add, , chg] = addOwn([o]); $('#o-msg').textContent = `${jaT(o.t)} の観測` + (add ? 'を足した。' : `はもうあるので、そこに重ねた。${chg}`); for (const i of ['#o-t', '#o-rh', '#o-p', '#o-wd', '#o-f', '#o-wx']) $(i).value = ''; own() };
$('#o-paste').onclick = () => { const { ok, ng, ys } = pTable($('#o-ta').value); let add = 0, mix = 0, chg = ''; if (ok.length) { [add, mix, chg] = addOwn(ok); $('#o-ta').value = ''; own() } $('#o-msg').textContent = (ok.length || ng.length ? (add || !mix ? `${add}行足した。` : '') + (mix ? `${mix}行は、同じ日時の観測がもうあるので、そこに重ねた。${chg}` : '') + (ys.length ? `年が書いていない行は、${ys.join('年・')}年にした。` : '') : '表が入っていない。') + (ng.length ? ` 足せなかった行 ${ng.length}（${ng.slice(0, 4).join('、')}${ng.length > 4 ? ' ほか' : ''}）` : '') };
$('#o-clr').onclick = () => { if (OWN.length && confirm('自分の観測を全部消す')) { OWN = []; store.set('teiten_own', OWN); own() } };
const csv = (name, rows) => { const a = el('a', { href: URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }).join(',')).join('\r\n')], { type: 'text/csv' })), download: name + '.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3) };
$('#o-csv').onclick = () => { if (OWN.length) csv('自分の観測', [['日時', '場所', '天気', '気温℃', '湿度%', '気圧hPa', '風向', '風力'], ...OWN.map(o => [o.t.replace('T', ' ').replace(/-/g, '/'), o.pl, o.wx, o.temp, o.rh, o.p, o.wd, o.f])]) };

/* ---------- 表 ---------- */
const TC = [['気温 ℃', r => fx(r.t)], ['露点 ℃', r => fx(r.td)], ['湿度 %', r => fx(r.rh, 0)], ['気圧 hPa（海面）', r => fx(r.p)], ['気圧 hPa（現地）', r => fx(r.ps)], ['雨 mm', r => fx(r.r)], ['風向', r => r.wd || '—'], ['風速 m/s', r => fx(r.ws)], ['風力', r => force(r.ws) ?? '—'], ['天気', r => wxJa(r.wx) || '—'], ['雲量', r => r.cc || '—']];
const tRows = () => S.rows.slice(0, S.lim + 1).filter(r => hr(r.k) % S.step === 0);
function tab() { $('#tcap').textContent = `${stName(S.st)}　${span()}`; const b = $('#ttb'); b.style.maxHeight = Math.max(320, innerHeight - (b.getBoundingClientRect().top + scrollY) - 24) + 'px'; b.textContent = ''; b.append(el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, '日時'), ...TC.map(c => el('th', {}, c[0])))), el('tbody', {}, ...tRows().map(r => el('tr', {}, el('th', {}, T10.ja(r.k, false)), ...TC.map(c => el('td', {}, c[1](r)))))))) }
$('#t-csv').onclick = () => csv(`${S.st[3]}_${S.d}_${S.n}日`, [['日時', ...TC.map(c => c[0])], ...tRows().map(r => [`${r.k.slice(0, 4)}/${r.k.slice(4, 6)}/${r.k.slice(6, 8)} ${+r.k.slice(8)}:00`, r.t, r.td, r.rh, r.p, r.ps, r.r, r.wd, r.ws, force(r.ws), wxJa(r.wx), r.cc]), [], ['気象庁（過去の気象データ検索）の値を加工して作成']]);

/* ---------- 読みこみ ---------- */
let tok = 0; const sleep = ms => new Promise(r => setTimeout(r, ms)), busy = (t, c) => { $('#pmsg').textContent = t || ''; $('#go').disabled = !!t; $('#go').textContent = t ? '取りよせ中 ' + c : '取りよせる' };
const tidy = v => { const q = String(v || '').replace(/[)\]\s]/g, ''); return /^[×\/#*-]*$/.test(q) ? '' : q };   /* 観測が無い印（× や ///）は空にして、値のうしろの ) ] は取る */
async function load(st, d, n, pm, o = {}) {
  const my = ++tok, today = T10.now().slice(0, 8), days = Array.from({ length: n }, (_, i) => T10.add(d + '00', i * 24).slice(0, 8)).filter(y => y <= today), rows = [], ng = []; stop(); err(''); let net = 0;
  for (const y of days) {
    const key = st[1] + '_' + y; if (!JMA.mem[key] && !bring(key)) { if (net++) await sleep(300); busy(`${st[3]}　${md(y)}を取りよせている`, `${days.indexOf(y) + 1}/${days.length}`) }
    try { const a = await JMA.day(st[0], st[1], st[2], y); if (a.some(r => [r.t, r.rh, r.r, r.ws, r.ps].some(has))) rows.push(...a.map(r => ({ ...r, wd: tidy(r.wd), wx: tidy(r.wx), cc: /\d/.test(r.cc) ? r.cc : '' }))); else throw new Error('この日のデータが無い') } catch (x) { ng.push([y, y === today && /データが無い/.test(x.message) ? '今日の値は、まだ出ていない' : x.message]); if (/つながらない/.test(x.message)) break } if (my !== tok) return;
  }
  busy(''); const now = T10.now(), R = rows.filter(r => r.k <= now); while (R.length && ![R[R.length - 1].t, R[R.length - 1].rh, R[R.length - 1].ws, R[R.length - 1].ps].some(has)) R.pop();
  const why = ng.map(q => `${q[1]}（${st[3]} ${md(q[0])}）`).join('。');
  if (!R.length) { const first = !S.rows.length; if (first) await openSmp(0, false); err((why || 'この期間のデータが無い') + (/つながらない|開けない/.test(why) ? '。見本は、つながらなくても使える。' : '。') + (first ? '見本を出している。' : `いま出ているのは ${stName(S.st)} ${span()}。`)); return }
  Object.assign(S, { st, d, rows: R, hit: null, cmp: false }); S.n = Math.max(1, Math.ceil(hr(R[R.length - 1].k) / 24)); S.k = Math.max(0, R.findIndex(r => hr(r.k) % 3 === 0 && has(r.t))); S.lim = R.length - 1; const L = readList(); if (L.length) { const i = R.findIndex(r => r.k === L[L.length - 1][0]); if (i >= 0) S.lim = i } else if (S.view === 'e') S.lim = Math.min(R.length - 1, Math.max(0, R.findIndex(r => hr(r.k) >= 6)))
  if (o.keep != null) S.lim = Math.min(o.keep, R.length - 1);
  S.src = o.src || ''; S.oth = o.oth || null; S.pm = L.some(q => has(q[1].p)) || ownIn().some(o => has(o.p)) || !R.some(r => has(r.p)) ? 'ps' : pm || 'ps'; if (why) err(why); url(); $('#mk').dataset.n = ''; draw();
}
/* 帯（#err）は、次に取りよせるか、えらびなおすまで消さない */
const openSmp = (i, keep = true) => { const q = SMP[i]; sel.value = String(i); $('#pick').hidden = true; if (spec()) toView('e'); return load(STN.find(s => s[0] === q[0] && s[1] === q[1]), q[2], q[3], q[5]) };
const url = () => { try { const u = new URL(location); if (u.searchParams.get('r')) return; u.search = new URLSearchParams(S.view === 'kura' || S.view === 'umi' ? { v: S.view } : { st: S.st[1], d: S.d, n: S.n, v: S.view }); history.replaceState(null, '', u) } catch (_) { } };

/* ---------- 全体 ---------- */
const kw = e => { e.classList.add('kw'); return e };
const VIEWS = { e: '絵とグラフ', kei: '計器を読む', gra: 'グラフ', own: '自分の観測', tab: '表' }, ALLV = [...Object.keys(VIEWS), 'kura', 'umi'];
const D = { e: gra, kei, gra, own, tab, kura, umi }, ctl = {
  gra: [seg([['look', '値を読む'], ['mark', '印を置く']], 'look', k => { S.tool = k; S.hit = null; gra() }), seg([['p', '海面'], ['ps', '現地']], S.pm, k => { S.pm = k; gra() }), kw(ck('気象庁の値', true, v => { S.jma = v; gra() })), kw(ck('読んだ値', true, v => { S.yomi = v; gra() })), kw(ck('自分の観測', true, v => { S.own = v; gra() }))],
  tab: [seg([['1', '1時間ごと'], ['3', '3時間ごと']], '3', k => { S.step = +k; tab() })],
};
const pseg = el('span', { class: 'row', style: 'gap:6px' }, '気圧', ctl.gra[1]), pmSet = ctl.gra[1].set; ctl.gra[1] = kw(pseg); ctl.e = [ctl.gra[0]]; const toolSet = k => { S.tool = k; ctl.gra[0].set(k) };
const vseg = seg(Object.entries(VIEWS), S.view, k => setView(k)); for (const k of ['own', 'tab']) kw($(`[data-k=${k}]`, vseg));
const more = el('button', { type: 'button', id: 'more', 'aria-pressed': 'false', on: { click() { setMore(!document.body.classList.contains('more')) } } }, 'くわしく'), setMore = v => { document.body.classList.toggle('more', v); more.setAttribute('aria-pressed', String(v)); try { sessionStorage.setItem('kk_teiten_more', v ? '1' : '') } catch (_) { } if (!v && (S.view === 'own' || S.view === 'tab')) return setView('e'); draw() };
$('#ctl').append(vseg, more, ...ctl.gra, ...ctl.tab);
const toView = v => { S.view = v; vseg.set(v); if (v === 'own' || v === 'tab') document.body.classList.add('more'), more.setAttribute('aria-pressed', 'true') };
function setView(v) { stop(); toView(v); S.hit = null; url(); draw() }
function draw() {
  if (!S.rows.length) return; for (const k of ALLV) if (k !== 'e') $('#v-' + k).hidden = k !== S.view && !(k === 'gra' && S.view === 'e'); for (const e of new Set(Object.values(ctl).flat())) e.style.display = (ctl[S.view] || []).includes(e) ? '' : 'none'; more.style.display = spec() ? 'none' : '';
  const i = S.view === 'kei' ? S.k : S.lim, t = $('#tm'), o = S.view === 'own'; for (const q of ['#now', '#prev', '#tm', '#next', '#play']) $(q).hidden = o;
  t.min = S.view === 'umi' ? 2 : 0; t.step = stride(); t.max = S.rows.length - 1; t.value = i; $('#plc').textContent = S.st[3]; $('#what').textContent = S.view === 'gra' || S.view === 'tab' ? 'ここまで見せる' : Guide.r && S.view !== 'umi' && Place.chosen() && S.st[1] !== Place.get()[2] ? `${Place.get()[3]}に近い所の日` : ''; $('#oth').hidden = !S.oth || spec(); $('#when').textContent = S.view === 'kura' || (S.view === 'e' && S.two) ? '' : ja24(S.rows[i].k);      /* 絵が2つならぶときは、日時は絵の中に出る */ pmSet(S.pm); $$('button', $('#stp')).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.k === S.step))); $$('button', ctl.tab[0]).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.k === S.step)));
  src(); D[S.view]();
}
const goK = i => { if (i < 0 || !S.rows.length) return; if (S.view === 'umi') i = 2 + 3 * Math.max(0, Math.round((i - 2) / 3)); if (S.view === 'kei') { S.k = clamp(i, 0, S.rows.length - 1); S.cmp = false } else { S.lim = clamp(i, 0, S.rows.length - 1); if (S.hit > limH()) S.hit = null } draw() }, nowK = () => S.view === 'kei' ? S.k : S.lim;
let timer = 0; const stop = () => { clearInterval(timer); timer = 0; $('#play').textContent = '再生' };
const stride = () => S.view === 'umi' ? 3 : 1;
$('#prev').onclick = () => { stop(); goK(Math.max(S.view === 'umi' ? 2 : 0, nowK() - stride())) }; $('#next').onclick = () => { stop(); goK(nowK() + stride()) }; $('#tm').oninput = e => { stop(); goK(+e.target.value) };
$('#play').onclick = () => { if (timer) return stop(); if (!S.rows.length) return; if (nowK() >= S.rows.length - 1) goK(0); $('#play').textContent = '止める'; timer = setInterval(() => nowK() >= S.rows.length - 1 ? stop() : goK(nowK() + stride()), S.view === 'gra' ? 400 : 800) };
function src() {
  const e = $('#src'), A = (t, u) => el('a', { href: u, target: '_blank', rel: 'noopener' }, t); e.textContent = '';
  e.append(A('気象庁（過去の気象データ検索）', 'https://www.data.jma.go.jp/stats/etrn/index.php'), 'の値を加工して作成。値は1時間ごとの観測で、風力は風速から決めた。'); if (S.view === 'kei') e.append('計器の絵は、その時刻の値を針と液の高さで表した。湿球の温度は、湿度と気圧から計算した。気圧計は、観測所の高さの値（現地）をさす。'); if (S.view === 'own' || (isG() && S.own && ownIn().length)) e.append('■は自分で観測した値。'); if (S.view === 'kura' || S.view === 'e') e.append('絵の雲の量は、雲量の観測が無い時刻では、天気から決めた。'); if (S.view === 'umi') e.append('海岸線: Natural Earth。'); if (S.src) e.append(S.src);
}

/* 記録 */
/* 表を1枚の絵にする。行が多ければ横に折り返す */
const RW = 1504;                                              /* record() の紙の横はば */
function sheetPic({ title, head, rows }) {
  const F = 19, rh = 29, gap = 26, c = el('canvas'), m = c.getContext('2d'); m.font = `700 ${F}px ${FONT}`; const cw = head.map((h, j) => Math.ceil(Math.max(...[h, ...rows.map(r => r[j])].map(t => m.measureText(t).width))) + 18), bw = cw.reduce((a, b) => a + b, 0), n = clamp(Math.ceil(rows.length / 6), 1, Math.max(1, Math.floor((RW + gap) / (bw + gap)))), per = Math.ceil(rows.length / n), H = 34 + (per + 1) * rh + 2, g = fitCanvas(c, RW, H);
  g.fillStyle = '#fff'; g.fillRect(0, 0, RW, H); txt(g, title, 0, 16, F, 'left', INK, '700');
  for (let q = 0; q < n; q++) { const X0 = q * (bw + gap) + 1, R = rows.slice(q * per, (q + 1) * per); if (!R.length) break; [head, ...R].forEach((r, i) => { let x = X0; const y = 34 + i * rh; r.forEach((t, j) => { g.fillStyle = i ? '#fff' : '#f0f2f2'; g.fillRect(x, y, cw[j], rh); g.strokeStyle = '#b9bec1'; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, cw[j], rh); txt(g, t, x + cw[j] / 2, y + rh / 2 + 1, F, 'center', INK, i ? '' : '700'); x += cw[j] }) }) }
  return c;
}
/* 図と表をたてに重ねる。record() は絵の高さに上限があるので、行が多くて字が小さくなるときは、表を文の行にする */
const cssH = c => parseFloat(c.style.height), cssW = c => parseFloat(c.style.width);
function pile(pics, tables) {
  const T = tables.filter(t => t.rows.length), A = [...pics, ...T.map(sheetPic)], sum = a => a.reduce((s, c) => s + cssH(c) + 18, 0), many = sum(A) > 1010, use = many ? pics : A, c = el('canvas'), g = fitCanvas(c, RW, Math.max(2, sum(use) - 18)); g.fillStyle = '#fff'; g.fillRect(0, 0, RW, 1e4); let y = 0; for (const p of use) { g.drawImage(p, 0, y, cssW(p), cssH(p)); y += cssH(p) + 18 }
  return { image: c, lines: many ? T.flatMap(t => [t.title, ...t.rows.map(r => r.map((v, j) => v === '—' || v === '' ? '' : j ? `${t.head[j].split(' ')[0]} ${v}${t.head[j].includes(' ') ? ' ' + t.head[j].split(' ')[1] : ''}` : v).filter(Boolean).join('　'))]) : [] };
}
const readTable = to => ({ title: '×　計器から読んだ値', head: ['日時', ...COL.map(c => c[1] + ({ dry: ' ℃', wet: ' ℃', rh: ' %', p: ' hPa', r: ' mm' }[c[0]] || ''))], rows: readList().filter(([k]) => hr(k) <= to).map(([k, q]) => [T10.ja(k, false), ...COL.map(c => show(c, q[c[0]]))]) });
/* 自分の観測の表。気象庁の値がある時刻だけ、くらべた時刻とちがいを付ける */
function ownTable(list) {
  const R = list.map(near), any = R.some(Boolean), d = (a, q, e) => has(a) && has(q) ? sg(a - q, e) : '—';
  return { title: '■　自分の観測' + (any ? `　　ちがい＝自分 − 気象庁（${S.st[3]}）` : ''), head: ['日時', '場所', '天気', '気温 ℃', '湿度 %', '気圧 hPa', '風向', '風力', ...(any ? ['くらべた時刻', 'ちがい ℃', 'ちがい %', 'ちがい hPa'] : [])], rows: list.map((o, i) => [jaT(o.t), o.pl || '—', o.wx || '—', fx(o.temp), fx(o.rh, 0), fx(o.p), o.wd || '—', has(o.f) ? String(o.f) : '—', ...(any ? R[i] ? [T10.ja(R[i].k, false), d(o.temp, R[i].t, 1), d(o.rh, R[i].rh, 0), d(o.p, R[i].ps, 1)] : ['—', '—', '—', '—'] : [])]) };
}
function graphPic(H) { const c = el('canvas'), q = graph(c, RW, H); if (q.free < 190) graph(c, RW, Math.ceil(H + 190 - q.free)); return c }
function meterSheet() { const c = el('canvas'), W = Guide.r ? 1080 : 1360, H = 470, g = fitCanvas(c, W, H), M = meters(); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  if (Guide.r) { for (const [k, x, y, w, h] of [['hyg', 0, 0, 330, 470], ['w', 360, 60, 340, 340], ['f', 730, 60, 340, 340]]) { g.save(); g.translate(x, y); M[k](g, w, h); g.restore() } return c }      /* 天気と雲量の答えが入る雨量計は、かかない */
  for (const [k, x, y, w, h] of [['hyg', 0, 0, 330, 470], ['p', 350, 40, 380, 380], ['w', 740, 0, 300, 230], ['f', 1050, 0, 300, 230], ['r', 780, 245, 300, 220]]) { g.save(); g.translate(x, y); M[k](g, w, h); g.restore() } const v = cur(), r = S.rows[S.k]; if (has(v.wd) && has(v.f)) { txt(g, '読んだ値の記号', 1200, 262, 13, 'center', INK, '700'); symbol(g, 1200, 360, r.wx, v.wd === 'なし' ? null : dirDeg(v.wd), +v.f, 1.9) } return c }
$('#rec').onclick = () => {
  if (!S.rows.length) return; if (S.view === 'own' && !OWN.length) { $('#o-msg').textContent = '記録する観測が、まだ無い。'; return }
  stop(); let source = $('#src').textContent; const r = S.rows[S.k], f = (o, u = '　') => COL.filter(c => has(o[c[0]])).map(c => `${c[1]} ${show(c, o[c[0]])}${{ dry: ' ℃', wet: ' ℃', rh: ' %', p: ' hPa', r: ' mm' }[c[0]] || ''}`).join(u); let lines, images, title, file;
  if (S.view === 'kei') { const v = cur(), T = truth(r), q = {}; for (const c of COL) if (has(v[c[0]])) q[c[0]] = T[c[0]]; title = `定点観測　${stName(S.st)}　${T10.ja(r.k)}`; file = `計器_${S.st[3]}_${r.k}`; const t = readTable(1e9), P = Guide.r ? { image: meterSheet(), lines: [] } : pile([meterSheet()], t.rows.length > (f(v) ? 1 : 0) ? [t] : []); lines = ['読んだ値: ' + (f(v) || 'まだ書いていない'), ...((S.cmp || (Guide.r && SY.cmp)) && f(v) ? ['気象庁の値: ' + f(q) + '（湿球は計算）'] : []), ...P.lines]; images = [P.image]; if (SY.at === S.st[1] + r.k && (SY.wx || SY.deg != null)) { images.push(symPic()); lines.push('自分でかいた記号: ' + symJa(SY)) } }
  else if (S.view === 'kura') { K.hit = null; K.tool = 'look'; ktl.set('look'); kura(); const P = el('canvas', { width: $('#ks1').width, height: $('#ks1').height * 2 + 12 }), g = P.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, P.width, P.height); g.drawImage($('#ks1'), 0, 0); g.drawImage($('#ks2'), 0, $('#ks1').height + 12); title = `晴れの日と雨の日　${stName(K.st)}`; file = `晴れの日と雨の日_${K.st[3]}`; lines = [`晴れの日 ${K.d[0].slice(0, 4)}年${md(K.d[0])}　雨の日 ${K.d[1].slice(0, 4)}年${md(K.d[1])}　グラフは${KE[K.el][0]}${K.pen.some(s => s.e === K.el) ? '（点線＝自分の予想）' : ''}`]; images = [P, $('#kg')] }
  else if (S.view === 'umi') { U.hit = null; umi(); const u = U.L[U.i], q = U.L.map(u => { const e = Object.entries(U.ans[u[2]] || {}).filter(a => a[1]); return e.length ? `${u[0]}の自分の答え: ${e.map(([h, k]) => `${h}時 ${UQ.find(z => z[0] === k)[1]}`).join('　')}` : '' }).filter(Boolean); title = `海のそばの風　${stName(S.st)}　${span()}`; file = `海のそばの風_${u[0]}`; lines = q.length ? q : ['自分の答え: まだ決めていない']; images = [$('#um'), $('#ug')] }
  else if (S.view === 'own') {                               /* 自分の観測: いつも表。いまの期間に観測が入っているときだけグラフも付ける */
    const a = OWN[0].t.slice(0, 10), z = OWN[OWN.length - 1].t.slice(0, 10), ja = t => jaT(t + 'T00:00').split(' ')[0], keep = [S.own, S.lim, S.jma]; S.own = S.jma = true; S.lim = S.rows.length - 1;
    const inn = ownIn().length > 0, P = pile(inn ? [graphPic(430)] : [], [ownTable(OWN)]); title = `自分の観測　${ja(a)}${z === a ? '' : '〜' + ja(z)}`; file = `自分の観測_${a.replace(/-/g, '')}`; lines = [...(inn ? [`グラフ: ${stName(S.st)}　${span()}　${legend(RW)}`] : []), ...P.lines]; images = [P.image]; [S.own, S.lim, S.jma] = keep;
    if (!inn && !OWN.some(near)) source = '自分で観測した値。気象庁の値は入っていない。';
  }
  else { const T = [...(S.yomi && isG() ? [readTable(limH())] : []), ...(S.own && isG() ? [ownTable(ownIn().filter(o => hOwn(o.t) <= limH() + .5))] : [])], P = pile([graphPic(T.some(t => t.rows.length) ? 460 : 640)], T); title = `定点観測　${stName(S.st)}　${span()}`; file = `グラフ_${S.st[3]}_${S.d}`; lines = [legend(RW), ...marks().filter(m => hr(m.k) <= limH()).map((m, i) => { const q = rowAt(hr(m.k)); return `印${i + 1}　${ja24(m.k, false)}　${m.t || ''}${q ? `　${fx(q.t)} ℃・${fx(q.rh, 0)} %・${fx(q[S.pm])} hPa・${q.wd || '—'} 風力 ${force(q.ws) ?? '—'}` : ''}` }), ...diffs(), ...P.lines]; if (S.view === 'e') { S.hit = null; const keep = S.two; S.two = marks().length > 1; gra(); images = [$('#sc'), $('#gra')].map(c => { const q = el('canvas', { width: c.width, height: c.height }); q.getContext('2d').drawImage(c, 0, 0); return q }); file = `絵とグラフ_${S.st[3]}_${S.d}`; lines.unshift(S.two ? '絵は、印1と印2の時刻' : `絵は ${ja24(S.rows[S.lim].k, false)}`); S.two = keep; gra() } else images = [P.image] }
  record({ title, lines, images, src: source, file });
};

/* えらぶ所 */
const sel = $('#case'), days = (s, y, n) => `${s[3]}　${y.slice(0, 4)}年${md(y)}から${n}日`;
function fillCase() {
  hiSet(); const v = sel.value, g = (label, ...o) => el('optgroup', { label }, ...o), o = (value, t) => el('option', { value }, t); sel.textContent = '';
  if (HL.days.length) sel.append(g('天気が急に変わった日', ...HL.days.map((d, i) => o('hi' + i, days(HL.st, d[0], d[1]))))); const c = [window.HARE ? o('kura', '晴れの日と雨の日') : null, window.UMI ? o('umi', '海のそばの、夏の1日') : null].filter(Boolean); if (c.length) sel.append(g('くらべる', ...c));
  sel.append(g('ほかの日', ...SMP.map((q, i) => o(i, days(STN.find(s => s[0] === q[0] && s[1] === q[1]), q[2], q[3])))), g('自分で選ぶ', o('own', '観測所と日付を選ぶ'))); if ([...sel.options].some(q => q.value === v)) sel.value = v;
}
fillCase();
const PF = $('#pf'), SN = $('#sn'), ymd = y => `${y.slice(0, 4)}-${y.slice(4, 6)}-${y.slice(6, 8)}`;
PF.append(el('option', { value: '', disabled: true }, '県を選ぶ'), ...Object.entries(PREF).filter(([k]) => STN.some(s => s[0] === k)).map(([k, v]) => el('option', { value: k }, v))); $('#nd').append(...[1, 2, 3, 4, 5].map(n => el('option', { value: n }, n + '日'))); $('#nd').value = 3;
const fillSn = () => { SN.textContent = ''; if (!PF.value) SN.append(el('option', { value: '' }, '観測所')); for (const [t, l] of [['s', '気圧と天気もある所'], ['a', 'アメダス']]) { const a = STN.filter(s => s[0] === PF.value && s[2] === t); if (a.length) SN.append(el('optgroup', { label: l }, ...a.map(s => el('option', { value: s[1] }, s[3])))) } };
PF.onchange = fillSn;
function toPick(st = S.st) { $('#pick').hidden = false; sel.value = 'own'; $('#dt').max = ymd(T10.now()); PF.value = st ? st[0] : ''; fillSn(); if (st) SN.value = st[1]; if (S.st) { $('#dt').value = ymd(S.d); $('#nd').value = S.n } }
sel.onchange = () => { err(''); const v = sel.value; if (v === 'own') { if (spec()) toView('e'); toPick(); draw() } else if (v === 'kura') openKura(); else if (v === 'umi') openUmi(0); else if (v.startsWith('hi')) openHi(+v.slice(2)); else openSmp(+v) };
/* 「場所」がえらび直されたとき */
addEventListener('place', () => { fillCase(); if (Guide.r) { DAY = ''; if (Guide.box) Guide.go(0) } else if (S.view === 'umi') openUmi(0); else if (S.view === 'kura') openKura(); else if (HL.days.length) openHi(0) });
$('#go').onclick = () => { const v = $('#dt').value, d = v.replace(/-/g, ''); if (!/^\d{8}$/.test(d) || v < '1980-01-01' || d > T10.now().slice(0, 8)) { err('取りよせられるのは 1980年1月1日から今日まで。'); return } const st = STN.find(s => s[0] === PF.value && s[1] === SN.value); if (!st) { err('県と観測所を選ぶ。'); return } store.set('teiten_st', [st[0], st[1]]); load(st, d, +$('#nd').value, 'ps') };
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(draw, 120) });
addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || $('dialog[open]') || S.view === 'own') return; if (e.key === 'ArrowLeft') $('#prev').click(); if (e.key === 'ArrowRight') $('#next').click() });
{
  const q = new URL(location).searchParams, st = STN.find(s => s[1] === q.get('st')), d = q.get('d') || '', n = clamp(parseInt(q.get('n')) || 1, 1, 5), i = SMP.findIndex(s => s[1] === q.get('st') && s[2] === d && s[3] === n);
  const okd = /^\d{8}$/.test(d) && T10.of(T10.date(d + '00')) === d + '00' && d >= '19800101' && d <= T10.now().slice(0, 8);
  try { if (sessionStorage.getItem('kk_teiten_more') && !q.get('r')) setMore(true) } catch (_) { }
  toView(VIEWS[q.get('v')] ? q.get('v') : st ? 'gra' : 'e'); const p = Place.get(); PF.value = p[1]; fillSn(); SN.value = p[2];
  if (q.get('r')) { /* おすすめ。場面は Guide が作る。前に使った人の読んだ値は消しておく */ for (const k in READ) if (k.startsWith('os_')) delete READ[k]; store.set('teiten_read', READ) } else if (q.get('v') === 'umi') openUmi(0); else if (q.get('v') === 'kura') openKura(); else if (!st && !q.get('st') && Place.chosen() && HL.days.length) openHi(0); else if (i >= 0) openSmp(i); else if (st && okd) { sel.value = 'own'; $('#pick').hidden = false; $('#dt').max = ymd(T10.now()); PF.value = st[0]; fillSn(); SN.value = st[1]; $('#dt').value = ymd(d); $('#nd').value = n; load(st, d, n, 'ps') } else openSmp(0).then(() => { if (q.get('st')) err('その観測所か日付が見つからない。見本を出している。') });
}
Guide.run({ set: setScene, rec: () => $('#rec').click() });

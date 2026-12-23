'use strict';
shell('ugoki.html');
const BOX = [47, 20, 105, 155], ME = Place.get().slice(4, 6), BAND = 1;  /* BAND = たて切りで切りとる帯のはば（緯度の度） */
const S = { o: null, k: 0, tool: 'look', view: 'zoom', me: ME, lat: 35, ruler: true, lines: [], act: -1, ext: false, keep: false, from: false, avg: false, cur: null, spot: null, lens: null, seq: 0, pic: true };
const C = { map: $('#map'), zoom: $('#zoom'), cut: $('#cut') }, KEEP = {};
let gm = null, zg = [], cg = null, stk = null, token = 0, timer = 0;
{ const m = store.get('ugoki_me', ME); if (Array.isArray(m) && m[0] > BOX[1] && m[0] < BOX[0] && m[1] > BOX[2] && m[1] < BOX[3]) S.me = m }
const err = t => { $('#err').hidden = !t; $('#err').textContent = t || '' };
const wide = () => innerWidth > 900, now = () => S.o && S.o.t[S.k], idx = t => S.o.t.indexOf(t);
const sh = t => `${+t.slice(6, 8)}日 ${+t.slice(8)}時`;

/* ---------- はかる計算 ---------- */
const hours = (a, b) => (T10.date(b) - T10.date(a)) / 36e5;
/* 地図の上で見える向き（緯度線にそって動けば、どこでも真東・真西になる） */
const degOf = (a, b) => Math.atan2((b.lo - a.lo) * Math.cos((a.la + b.la) / 2 * Math.PI / 180), b.la - a.la) * 180 / Math.PI;
const way = (a, b) => ({ from: dirName(degOf(b, a)), to: dirName(degOf(a, b)) });
/* 印の列 → 時間・道のり・速さ・向き。cut（たて切りの緯度）があれば、分かるのは東西の動きだけなので、向きは「東へ」か「西へ」だけ */
function calc(p, cut) {
  if (p.length < 2) return null; let km = 0; for (let i = 1; i < p.length; i++) km += hav(p[i - 1].la, p[i - 1].lo, p[i].la, p[i].lo);
  const a = p[0], b = p[p.length - 1], h = hours(a.t, b.t); return { h, km, v: km / h, dir: hav(a.la, a.lo, b.la, b.lo) < 1 ? null : cut != null ? { to: b.lo > a.lo ? '東' : '西' } : way(a, b) };
}
const dirJa = d => d ? (d.from ? d.from + 'から' : '') + d.to + 'へ' : '—', laJa = v => fx(v, v % 1 ? 1 : 0) + '°';
const done = () => S.lines.filter(l => l.p.length > 1);
const resJa = (l, i) => { const c = calc(l.p, l.cut); return c ? `雲${i + 1}　${fx(c.km, 0)} km　${fx(c.v, 0)} km/時　${dirJa(c.dir)}` : '' };
/* おすすめで「町」からたどるとき（from）に大きく出す文 [大きい字, 小さい字]。町からのまっすぐのきょりと向き。いまの時刻に印があればその印、無ければ、たどる手順ではいちばん前・ほかでは終わりの印 */
const farOf = p => { const a = { la: S.me[0], lo: S.me[1] }, km = hav(a.la, a.lo, p.la, p.lo); return km < 10 ? '町の上' : `町から${way(a, p).to}へ ${fx(km, 0)} km` };
function bigJa(l, i) {
  if (!S.from) return [resJa(l, i), '']; const c = calc(l.p); if (!S.ruler) return [c ? `印 ${l.p.length}つ　${fx(c.h, 0)}時間前まで` : '', ''];
  const p = l.p.find(p => p.t === now()) || l.p[S.keep ? 0 : l.p.length - 1]; return [`${sh(p.t)}の雲　${farOf(p)}`, c ? `動いた道のり ${fx(c.km, 0)} km　速さ ${fx(c.v, 0)} km/時` : ''];
}
/* 中心から、ある向きへ km だけ進んだ所 */
const dest = (la, lo, deg, km) => { const r = Math.PI / 180, d = km / 6371, a = la * r, b = deg * r, y = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(b)); return [y / r, lo + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(y)) / r] };

/* ---------- 印をつける・直す・消す ---------- */
const act = () => S.lines[S.act] || null, sort = l => l.p.sort((a, b) => a.t < b.t ? -1 : 1), changed = () => { S.avg = false; later() };
/* 印を1つおく。cut は たて切りの緯度（地図のときは null）。near(p) は、さわった所と印とのへだたり（px） */
function put(cut, t, la, lo, near) {
  for (let i = S.lines.length - 1; i >= 0; i--) { const l = S.lines[i]; if (l.cut !== cut) continue; const p = l.p.find(p => (cut != null || p.t === t) && near(p) < 14); if (p) { S.act = i; return { l, p } } }
  let l = act(); if (!l || l.cut !== cut || !(l.p.length === 1 || S.ext)) { S.lines = S.lines.filter(q => q.p.length > 1); l = { cut, p: [] }; S.lines.push(l); S.act = S.lines.length - 1; S.ext = S.keep }
  let p = l.p.find(q => q.t === t); if (p) { p.la = la; p.lo = lo } else { p = { t, la, lo, n: ++S.seq }; l.p.push(p); sort(l) }
  return { l, p };
}
/* さわる前のようすをとっておき、取り消しのときに丸ごともどす */
let was = null;
const keepWas = () => { was = { lines: S.lines.map(l => ({ cut: l.cut, p: l.p.map(p => ({ ...p })) })), act: S.act, ext: S.ext, avg: S.avg, seq: S.seq, me: S.me, lat: S.lat } };
function back() { if (!was) return; const { lat, ...o } = was; was = null; if (lat !== S.lat) setLat(lat); Object.assign(S, o); store.set('ugoki_me', S.me); later() }
function drop(l, p) { l.p = l.p.filter(q => q !== p); if (!l.p.length) { S.lines = S.lines.filter(q => q !== l); S.act = S.keep && S.lines.length ? 0 : S.lines.length - 1 } if (l.p.length < 2) S.ext = S.keep }      /* keep＝おすすめの「1本の道をたどる」手順。印を消しても、同じ道のつづきになる */

/* ---------- 指とマウス ----------
   指: さっと流す＝画面のスクロール（印にはさわらない）。ちょんとさわる＝down と up。HOLD ミリ秒おさえてから動かす＝引っぱる。
   マウス: 今までどおり、おせばすぐ引っぱれる。cb の type は土台の drag のものと、cancel（2本目の指が来た・ブラウザーに取り上げられた） */
const HOLD = 220; S.touch = matchMedia('(hover: none)').matches; addEventListener('pointerdown', e => { S.touch = e.pointerType === 'touch' }, true);
function pull(c, cb) {
  let w = null, on = false; const drop = () => { if (w) clearTimeout(w.id); w = null }, grip = () => { const d = w.e; drop(); on = true; cb(d) }, off = e => { drop(); if (on) { on = false; cb({ ...e, type: 'cancel' }) } };
  c.style.touchAction = 'manipulation';
  drag(c, e => {
    const lost = e.e.type === 'pointercancel'; if (e.e.pointerType !== 'touch') return cb(lost ? { ...e, type: 'cancel' } : e);
    if (e.type === 'down') { if (!e.e.isPrimary) return off(e); w = { e, id: setTimeout(grip, HOLD) } }
    else if (e.type === 'move') { if (w) { if (e.e.timeStamp - w.e.e.timeStamp >= HOLD) grip(); else if (Math.hypot(e.x - w.e.x, e.y - w.e.y) > 10) drop() } if (on && e.e.isPrimary) cb(e) }
    else if (e.type === 'up') { if (lost) off(e); else if (on) { on = false; cb(e) } else if (w) { const d = w.e; drop(); cb(d); cb(e) } }
    else if (e.type === 'leave') cb(e);
  });
  c.addEventListener('touchmove', e => { if (on) e.preventDefault() }, { passive: false }); c.addEventListener('contextmenu', e => { if (S.touch) e.preventDefault() });
}

/* ---------- 地図 ---------- */
const dot = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill() };
function mark(g, x, y, on) { dot(g, x, y, 6, '#fff'); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); if (on) dot(g, x, y, 2.4, INK) }
function badge(g, x, y, n, on) { dot(g, x, y, 10, on ? INK : '#5a6166'); g.lineWidth = 1.6; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '700 12px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x, y + .5) }
/* 線1本。q=画面の点の列 */
function track(g, q, n, on, isNow) {
  g.lineCap = g.lineJoin = 'round'; for (const [c, w] of [['#fff', on ? 6 : 4.5], [INK, on ? 3 : 1.8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); q.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke() }
  for (let i = 1; i < q.length; i++) {                       /* 矢じり */
    const [a, b] = [q[i - 1], q[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 24) continue; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], x = b[0] - u[0] * 8, y = b[1] - u[1] * 8, h = on ? 11 : 9;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - u[0] * h - u[1] * h * .55, y - u[1] * h + u[0] * h * .55); g.lineTo(x - u[0] * h + u[1] * h * .55, y - u[1] * h - u[0] * h * .55); g.closePath(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = INK; g.fill();
  }
  q.forEach((p, i) => mark(g, ...p, isNow(i))); q[0][1] < 50 ? badge(g, q[0][0] - 19, q[0][1], n, on) : badge(g, q[0][0], q[0][1] - 18, n, on);
}
function cross(g, x, y, r = 11) { for (const [c, w] of [[INK, 4.5], ['#fff', 2]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - 3, y); g.moveTo(x + 3, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y - 3); g.moveTo(x, y + 3); g.lineTo(x, y + r); g.stroke() } }
/* 雲画像の明るさを「雲のこさ」にして、海と陸の上にのせる。温度の低い（明るい）所ほど白くはっきりする。どの時刻も同じ直し方 */
function cloudOf(im) {
  if (im.kumo) return im.kumo; const c = el('canvas', { width: im.width, height: im.height }), g = c.getContext('2d'); g.drawImage(im, 0, 0); const w = c.width, I = g.getImageData(0, 0, w, c.height), D = I.data, V = new Uint8Array(D.length / 4); for (let i = 0; i < V.length; i++) V[i] = D[i * 4];
  for (let i = 0; i < V.length; i++) { const v = V[i], f = clamp((v - 92) / 92, 0, 1), a = f * f * (3 - 2 * f), k = clamp((v - 100) / 120, 0, 1), s = clamp((v - (V[i - 3 - 3 * w] ?? v)) * 1.1, -34, 22), q = i * 4; D[q] = lerp(214, 250, k) + s; D[q + 1] = lerp(223, 252, k) + s * .92; D[q + 2] = lerp(231, 254, k) + s * .82; D[q + 3] = a * 250 } g.putImageData(I, 0, 0); return im.kumo = c;
}
const sat = (g, m, im) => {
  if (!S.pic) return raw(g, m, im); g.save(); g.fillStyle = '#86b4d1'; g.fillRect(0, 0, m.W, m.H); const p = landOf(m); g.beginPath(); g.rect(0, 0, m.W, m.H); g.clip(); g.fillStyle = '#a9bf88'; g.fill(p, 'evenodd'); if (im) raw(g, m, cloudOf(im), true); else { g.fillStyle = 'rgba(201,205,208,.75)'; g.fillRect(0, 0, m.W, m.H) } g.restore();
};
const raw = (g, m, im, over) => { g.imageSmoothingEnabled = true; if (!over) { g.fillStyle = '#c9cdd0'; g.fillRect(0, 0, m.W, m.H) } if (!im) return; const [n, s, w, e] = m.box, [N, B, L, E] = S.o.box, W = im.width, H = im.height; g.drawImage(im, (w - L) / (E - L) * W, (N - n) / (N - B) * H, (e - w) / (E - L) * W, (n - s) / (N - B) * H, 0, 0, m.W, m.H) };
const handle = () => ({ x: gm.W - 48, y: clamp(gm.xy(S.lat, 0)[1], 14, gm.H - 14), w: 46, h: 26 });
function drawMap() {
  const w = $('#mwrap').clientWidth, top = C.map.getBoundingClientRect().top + scrollY;
  gm = new GMap(S.o ? S.o.box : BOX).fit(w, wide() ? Math.max(300, innerHeight - top - (Guide.r ? 44 : 72)) : 900); const g = fitCanvas(C.map, Math.round(gm.W), Math.round(gm.H)), t = now();
  sat(g, gm, S.o && S.o.img[S.k]); const thin = gm.W < 500; gm.grid(g, 'rgba(255,255,255,.2)', thin ? 'transparent' : 'rgba(255,255,255,.85)');
  if (thin) { g.fillStyle = 'rgba(255,255,255,.9)'; for (let a = 110; a <= 150; a += 10) g.fillText(a + '°', gm.xy(0, a)[0] + 3, gm.H - 4); for (let a = 30; a <= 40; a += 10) g.fillText(a + '°', 3, gm.xy(a, 0)[1] - 3) }
  gm.coast(g, S.pic ? '#4d6540' : '#ffcf4a', 1);
  const [mx, my] = gm.xy(...S.me); g.textBaseline = 'middle';
  if (S.ruler) {                                             /* 自分の場所からの道のり */
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,255,255,.7)'; g.setLineDash([5, 5]);
    for (let km = 500; km <= 3500; km += 500) { g.beginPath(); for (let a = 0; a <= 360; a += 4) { const p = gm.xy(...dest(...S.me, a, km)); a ? g.lineTo(...p) : g.moveTo(...p) } g.stroke() }
    g.setLineDash([]); g.font = '12px ' + FONT; g.textAlign = 'center';
    for (let km = 500, st = thin ? 1000 : 500, up = S.view === 'cut' && Math.abs(gm.xy(S.lat, 0)[1] - my) < 24 ? -22 : 0; km <= 3500; km += 500) if (km % st === 0) for (const s of [-1, 1]) { const x = gm.xy(0, S.me[1] + s * 2 * Math.asin(Math.min(1, Math.sin(km / 12742) / Math.cos(S.me[0] * Math.PI / 180))) * 180 / Math.PI)[0]; if (x > 26 && x < gm.W - 26) halo(g, km + (km === st ? ' km' : ''), x, my + up) }
  }
  if (S.view === 'cut') {                                    /* 切りとる帯 */
    const a = gm.xy(S.lat + BAND / 2, 0)[1], b = gm.xy(S.lat - BAND / 2, 0)[1], h = handle();
    for (const [c, lw] of [[INK, 3], ['#fff', 1.4]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(0, a); g.lineTo(gm.W, a); g.moveTo(0, b); g.lineTo(gm.W, b); g.stroke() }
    g.fillStyle = INK; g.fillRect(h.x, h.y - h.h / 2, h.w, h.h); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.strokeRect(h.x, h.y - h.h / 2, h.w, h.h); g.fillStyle = '#fff'; g.font = '700 13px ' + FONT; g.textAlign = 'center'; g.fillText(fx(S.lat, S.lat % 1 ? 1 : 0) + '°', h.x + h.w / 2, h.y + .5);
  }
  cross(g, mx, my); g.font = '700 12px ' + FONT; g.textAlign = 'center'; halo(g, '自分の場所', clamp(mx, 36, gm.W - 36), my + (my > gm.H - 34 ? -20 : 21));
  S.lines.forEach((l, i) => { if (l.cut == null) track(g, l.p.map(p => gm.xy(p.la, p.lo)), i + 1, i === S.act, j => l.p[j].t === t) });
  const l = act(); if (l && l.cut == null) { g.font = '700 12px ' + FONT; g.textBaseline = 'middle'; const used = []; for (const i of [...new Set([0, l.p.length - 1, l.p.findIndex(p => p.t === t), ...l.p.keys()])]) { const p = l.p[i]; if (!p) continue; const [x, y] = gm.xy(p.la, p.lo), o = l.p[i ? i - 1 : 1], r = x > 84 && (x > gm.W - 84 || !!o && o.lo > p.lo), q = [x + (r ? -40 : 40), Math.min(gm.H - 9, y + 13)]; if (used.some(u => Math.abs(u[0] - q[0]) < 62 && Math.abs(u[1] - q[1]) < 15)) continue; used.push(q); g.textAlign = r ? 'right' : 'left'; halo(g, sh(p.t), x + (r ? -11 : 11), q[1]) } }   /* 時刻の名前は、重なるときは はじめ・終わり・いまの時刻を先に出す */
  if (S.spot) cross(g, ...gm.xy(...S.spot), 15);
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '700 14px ' + FONT; if (t) halo(g, S.o.img[S.k] ? T10.ja(t) : S.o.id === 'now' && !S.o.end ? '読みこみ中' : 'この時刻の画像は無い', 36, 13); else halo(g, $('#err').hidden ? '読みこみ中' : '画像は無い', 36, 13);
  if (S.o && S.o.msg && !S.o.end) { g.font = '700 13px ' + FONT; g.textAlign = 'right'; halo(g, S.o.msg, gm.W - 8, 13) }
  if (S.lens) {                                              /* 指でさわっている所の拡大（指の下はかくれるので、すみに出す） */
    const z = Math.min(130, gm.H * .5), [x, y] = gm.xy(...S.lens), X = x < gm.W / 2 ? gm.W - z - 6 : 6, Y = 6; g.save(); g.translate(X, Y); crop(g, z, ...S.lens, S.k, 5); g.restore(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(X, Y, z, z);
  }
}
/* 1つの所のまわりを大きく。中心に十字 */
function crop(g, z, la, lo, k, span) {
  const d = span / 2, c = d / Math.cos(la * Math.PI / 180), m = new GMap([la + d, la - d, lo - c, lo + c]).fit(z, z); g.save(); g.beginPath(); g.rect(0, 0, z, z); g.clip();
  sat(g, m, S.o && S.o.img[k]); m.coast(g, S.pic ? '#4d6540' : '#ffcf4a', 1.2); g.restore(); const h = z / 2; for (const [c, w] of S.pic ? [['rgba(255,255,255,.85)', 3.2], ['rgba(20,24,28,.75)', 1.1]] : [['rgba(255,255,255,.9)', 1.2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const [a, b, e, f] of [[6, h, h - 9, h], [h + 9, h, z - 6, h], [h, 6, h, h - 9], [h, h + 9, h, z - 6]]) { g.moveTo(a, b); g.lineTo(e, f) } g.stroke() } g.beginPath(); g.arc(h, h, 6, 0, 7); g.lineWidth = 3.4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = '#fff'; g.stroke(); return m;
}

let grab = null; const near = (x, y) => p => { const q = gm.xy(p.la, p.lo); return Math.hypot(q[0] - x, q[1] - y) };
const cl = q => [clamp(q[0], S.o.box[1] + .1, S.o.box[0] - .1), clamp(q[1], S.o.box[2] + .1, S.o.box[3] - .1)];
pull(C.map, e => {
  if (!gm || !S.o) return; const q = cl(gm.inv(e.x, e.y)), h = handle(), onH = S.view === 'cut' && e.x > h.x - 8 && Math.abs(e.y - h.y) < 20, onMe = S.tool === 'look' && near(e.x, e.y)({ la: S.me[0], lo: S.me[1] }) < 18, out = e.x < -8 || e.y < -8 || e.x > gm.W + 8 || e.y > gm.H + 8;
  if (e.type === 'hover') C.map.style.cursor = onH ? 'ns-resize' : S.tool === 'pt' ? 'crosshair' : onMe ? 'grab' : 'default';
  if (e.type === 'down') { S.spot = null; keepWas(); grab = onH ? { a: 'lat', y: e.y - h.y } : onMe ? { a: 'me' } : S.tool === 'pt' && S.o.img[S.k] ? { a: 'pt', ...put(null, now(), ...q, near(e.x, e.y)) } : { a: '' }; if (S.tool === 'pt') stop() }
  if (grab && (e.type === 'move' || e.type === 'down')) {
    if (grab.a === 'lat') { setLat(gm.inv(0, e.y - grab.y)[0]) }
    else if (grab.a === 'me') { S.me = q.map(v => Math.round(v * 10) / 10); store.set('ugoki_me', S.me) }
    else if (grab.a === 'pt') [grab.p.la, grab.p.lo] = q;
    S.lens = grab.a !== 'lat' && e.e.pointerType === 'touch' ? q : null; grab.a === 'pt' ? changed() : later();
  }
  if (e.type === 'up' || e.type === 'cancel') { if (e.type === 'cancel' || (grab && grab.a === 'pt' && out)) back(); grab = null; S.lens = null; later() }
  const tc = e.e.pointerType === 'touch'; S.hot = (onMe && (tc || e.type !== 'leave')) || !!grab && grab.a === 'me';
  S.cur = e.type === 'leave' || e.type === 'cancel' || (e.type === 'up' && tc) ? null : q; say(); if (S.view === 'zoom' && e.type !== 'move') drawZoom(true);
});

/* ---------- 雲の拡大（印をつけた所のまわりを、時刻の順にならべる） ---------- */
const cellsOf = () => { const l = act(); return l ? l.p.slice(-7).map(p => ({ p, t: p.t, la: p.la, lo: p.lo, k: idx(p.t) })) : [] };
const SPAN = 8;
function drawZoom(only) {
  if (S.view !== 'zoom' || !S.o) return; const a = cellsOf(); while (a.length < 2) a.push({ slot: a.length ? '終わり' : 'はじめ' }); const W = $('#rwrap').clientWidth, n = a.length + 1, c = n <= 3 ? 3 : 4, rows = Math.ceil(n / c), gap = 8, cap = 20, H = panelH(), z = Math.floor(Math.min((W - gap * (c - 1)) / c, (H + gap) / rows - cap - gap));
  a.push({ t: now(), la: (S.cur || S.me)[0], lo: (S.cur || S.me)[1], k: S.k, now: true });
  const h = rows * (z + cap + gap) - gap; if (only && zg.n === n && zg.W === W) { zg.a.forEach((q, i) => { a[i].m = q.m }); const g = C.zoom.getContext('2d'); cell(g, a[n - 1], n - 1) } else { zg = { n, W, z, c, gap, cap }; const g = fitCanvas(C.zoom, W, h); a.forEach((q, i) => cell(g, q, i)) }
  zg.a = a;
}
function cell(g, q, i, L = zg) {
  const x = i % L.c * (L.z + L.gap), y = Math.floor(i / L.c) * (L.z + L.cap + L.gap); g.save(); g.translate(x, y); g.fillStyle = '#fff'; g.fillRect(-1, 0, L.z + 2, L.cap + L.z + 1); g.font = '700 13px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = q.now ? INK2 : INK;
  if (q.slot) { g.fillStyle = INK2; g.fillText(q.slot, 1, L.cap / 2); g.strokeStyle = '#b9bec1'; g.lineWidth = 1; g.setLineDash([5, 5]); g.strokeRect(.5, L.cap + .5, L.z - 1, L.z - 1); g.restore(); return }
  g.fillText(q.now ? (S.cur ? 'さわっている所' : '自分の場所') : sh(q.t), 1, L.cap / 2); g.translate(0, L.cap); q.m = crop(g, L.z, q.la, q.lo, q.k, SPAN); if (!q.now) { const w = zd && zd.p === q.p ? 6 : 2; g.strokeStyle = INK; g.lineWidth = w; g.strokeRect(w / 2, w / 2, L.z - w, L.z - w) } g.restore();
}
let zd = null; const zhit = e => { if (!zg.a) return null; const i = Math.floor(e.x / (zg.z + zg.gap)) + Math.floor(e.y / (zg.z + zg.cap + zg.gap)) * zg.c, q = zg.a[i]; return q && q.p && e.x % (zg.z + zg.gap) < zg.z ? q : null };
pull(C.zoom, e => {                                          /* 絵を引っぱって、印の場所を直す */
  if (e.type === 'hover') C.zoom.style.cursor = zhit(e) ? 'grab' : 'default';
  if (e.type === 'down') { const q = zhit(e); zd = q && { p: q.p, m: q.m, x: e.x, y: e.y, la: q.p.la, lo: q.p.lo }; if (zd) { keepWas(); later() } }
  if (e.type === 'move' && zd) { [zd.p.la, zd.p.lo] = cl([zd.la + (e.y - zd.y) / zd.m.ky, zd.lo - (e.x - zd.x) / zd.m.kx]); changed() }
  if (zd && (e.type === 'up' || e.type === 'cancel')) { if (e.type === 'cancel') back(); zd = null; later() }
});

/* ---------- たて切り（同じ緯度の帯を切りとって、時刻の順に下へならべる） ---------- */
const scr = el('canvas');
function gray(im) { scr.width = im.width; scr.height = im.height; const g = scr.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, scr.width, scr.height).data, a = new Uint8Array(scr.width * scr.height); for (let i = 0; i < a.length; i++) a[i] = d[i * 4]; return { w: scr.width, h: scr.height, a } }
function stack(W) {
  const o = S.o, key = [o.id, o.t[0], o.n, S.lat, W].join(); if (stk && stk.key === key) return stk.cv; const n = o.t.length, cv = el('canvas', { width: W, height: n }), x = cv.getContext('2d'), I = x.createImageData(W, n), [N, B] = o.box;
  for (let r = 0; r < n; r++) {
    const im = o.img[r], G = im && (o.gray[r] = o.gray[r] || gray(im)), row = new Float32Array(G ? G.w : 0);
    if (G) { const y0 = clamp(Math.round((N - S.lat - BAND / 2) / (N - B) * G.h), 0, G.h - 1), y1 = clamp(Math.round((N - S.lat + BAND / 2) / (N - B) * G.h), y0 + 1, G.h); for (let y = y0; y < y1; y++) for (let i = 0; i < G.w; i++) row[i] += G.a[y * G.w + i] / (y1 - y0) }
    for (let i = 0; i < W; i++) { let c = [201, 205, 208]; if (G) { const f = clamp((i + .5) / W * G.w - .5, 0, G.w - 1.001), j = f | 0; c = Array(3).fill(lerp(row[j], row[j + 1], f - j)) } const q = (r * W + i) * 4; I.data[q] = c[0]; I.data[q + 1] = c[1]; I.data[q + 2] = c[2]; I.data[q + 3] = 255 }
  }
  x.putImageData(I, 0, 0); stk = { key, cv }; return cv;
}
function drawCut() {
  if (S.view !== 'cut' || !S.o) return; const o = S.o, W = $('#rwrap').clientWidth, H = panelH(), l = 74, t = 18, pw = W - l - 8, ph = H - t - 20, n = o.t.length, rh = ph / n, [, , w, e] = o.box, X = lo => l + (lo - w) / (e - w) * pw, Y = k => t + (k + .5) * rh, g = fitCanvas(C.cut, W, H);
  cg = { l, t, pw, ph, rh, n, X, Y, lon: x => clamp(w + (x - l) / pw * (e - w), w, e), row: y => clamp(Math.floor((y - t) / rh), 0, n - 1) };
  const cv = stack(Math.round(pw * Math.min(devicePixelRatio || 1, 2))), up = timer ? S.k + 1 : n;            /* 再生中は、いまの時刻まで積む */
  g.fillStyle = '#eef1f2'; g.fillRect(l, t, pw, ph); g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0, cv.width, up, l, t, pw, up * rh);
  g.font = '12px ' + FONT; g.textBaseline = 'middle'; g.fillStyle = INK; g.textAlign = 'right';
  o.t.forEach((q, k) => { const hh = +q.slice(8); if (hh % 12) return; const y = t + (k + .5) * rh; g.fillStyle = INK; g.fillRect(l - 5, y - .5, 5, 1); if (y > t + 3 && Math.abs(k - S.k) * rh > 13) g.fillText(hh ? '12時' : +q.slice(6, 8) + '日 0時', l - 8, y) });
  g.textAlign = 'center'; for (let a = Math.ceil(w / 5) * 5; a <= e; a += 5) { const x = X(a); g.fillStyle = INK; g.fillRect(x - .5, t + ph, 1, 4); if (a % 10 === 0) g.fillText((a === 110 ? '東経' : '') + a + '°', x, t + ph + 12); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x - .5, t, 1, ph) }
  const mx = X(S.me[1]); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.2; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(mx, t); g.lineTo(mx, t + ph); g.stroke(); g.setLineDash([]); g.fillStyle = INK; g.fillText('自分の場所', clamp(mx, l + 34, W - 34), 8);
  const y = t + S.k * rh; g.strokeStyle = INK; g.lineWidth = 3.4; g.strokeRect(l, y, pw, rh); g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.strokeRect(l, y, pw, rh); g.fillStyle = INK; g.font = '700 12px ' + FONT; g.textAlign = 'right'; g.fillText(sh(o.t[S.k]), l - 6, clamp(y + rh / 2, t + 4, t + ph - 4));
  S.lines.forEach((q, i) => { if (q.cut === S.lat) track(g, q.p.map(p => [X(p.lo), Y(idx(p.t))]), i + 1, i === S.act, () => false) });
}
pull(C.cut, e => {
  if (!cg || !S.o) return; const k = cg.row(e.y), lo = clamp(cg.lon(e.x), S.o.box[2] + .1, S.o.box[3] - .1), t = S.o.t[k]; C.cut.style.cursor = S.tool === 'pt' ? 'crosshair' : 'pointer';
  if (S.tool === 'pt') {
    if (e.type === 'down') { stop(); keepWas(); grab = S.o.img[k] && { a: 'pt', ...put(S.lat, t, S.lat, lo, p => Math.hypot(cg.X(p.lo) - e.x, cg.Y(idx(p.t)) - e.y)) } || null }
    if ((e.type === 'down' || e.type === 'move') && grab) { if (S.o.img[k] && !grab.l.p.some(q => q !== grab.p && q.t === t)) { grab.p.t = t; sort(grab.l) } grab.p.lo = lo; changed() }
    else if ((e.type === 'up' || e.type === 'cancel') && grab) { if (e.type === 'cancel' || e.y < -8 || e.y > cg.t + cg.ph + 28 || e.x < cg.l - 30) back(); grab = null; later() }
  } else if ((e.type === 'down' || e.type === 'move') && S.o.img[k]) { stop(); S.k = k; S.spot = [S.lat, lo]; later() }
  S.pc = e.type === 'leave' || e.type === 'cancel' ? null : [t, lo]; say();
});
function setLat(v) { S.lat = clamp(Math.round(v * 2) / 2, 21, 46); $('#lat').value = S.lat; $('#latv').textContent = fx(S.lat, S.lat % 1 ? 1 : 0) + '°'; const l = act(); if (l && l.cut != null && l.cut !== S.lat && l.p.length < 2) { S.lines.splice(S.act, 1); S.act = S.lines.length - 1 } later() }

/* ---------- 文と表 ---------- */
const put1 = (e, t) => { if (e.textContent !== t) e.textContent = t }, putB = (e, [a, b]) => { if (e.textContent !== a + b) e.replaceChildren(a, b ? el('small', {}, b) : '') };
function say() {
  const l = act(), c = S.cur, open = l && l.p.length === 1, at = l && l.p.some(p => p.t === now()), res = l ? resJa(l, S.act) : '', big = l && l.cut == null ? bigJa(l, S.act) : [res, '']; let t = S.hot ? S.touch ? '「自分の場所」は、長くおさえてから引っぱると動く' : '「自分の場所」は、引っぱって動かせる' : '雲の動きを調べるときは「はかる」を押す';
  if (S.tool === 'pt') t = open && l.cut != null ? '同じすじの、べつの時刻の所をさわる' : open ? (at ? '時刻を変えて、同じ雲の同じ所をさわる' : '同じ雲の同じ所をさわる') : S.ext ? (at ? '時刻を変えて、続きをさわる' : '続きをさわる') : 'はかる雲をきめて、目じるしになる所をさわる';
  if (!S.o) t = ''; put1($('#guide'), t);
  putB($('#mres'), big); $('#mres').hidden = wide() || !big[0] || l.cut != null; putB($('#gres'), Guide.r && wide() ? big : ['', '']); $('#guide').hidden = !!Guide.r && !S.hot;   /* スマホは表が画面の下にかくれるので、はかった値を地図のすぐ下にも出す */
  if (c) { const a = { la: S.me[0], lo: S.me[1] }, b = { la: c[0], lo: c[1] }, km = hav(...S.me, ...c); put1($('#mread'), `北緯 ${fx(c[0])}°　東経 ${fx(c[1])}°　自分の場所から ${km < 1 ? '0 km' : way(a, b).to + 'へ ' + fx(km, 0) + ' km'}`) }
  else put1($('#mread'), S.pic ? '高い所にある雲ほど、白くはっきり見える' : '白い所ほど温度が低い。高い所にある雲ほど白くうつる');
  put1($('#pread'), S.view === 'zoom' ? (zd && res ? res : l ? S.touch ? '絵を長くおさえてから引っぱると、印の場所を直せる' : '絵を引っぱると、印の場所を直せる' : '') : S.pc ? `${T10.ja(S.pc[0], false)}　東経 ${fx(S.pc[1])}°` : res && l.cut != null ? 'たて切りで分かるのは、東と西の動きだけ' : S.tool === 'pt' ? 'すじを1本えらんで、上と下の2か所をさわる' : `北緯 ${laJa(S.lat)} の帯を切りとって、時刻の順に下へならべた図`);
}
/* はやさくらべ。乗り物は、だいたいの速さ */
const RIDE = [[15, '自転車'], [60, '車'], [130, '特急電車'], [300, '新幹線']];
function speed() {
  const c = $('#spd'), W = Math.floor(c.parentElement.clientWidth); if (!W || c.parentElement.classList.contains('gh0')) return; const H = 102, g = fitCanvas(c, W, H), L = 30, R = 40, y = 52, X = v => L + clamp(v, 0, 330) / 330 * (W - L - R), ds = done().filter(l => l.cut == null); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.fillRect(L, y, W - L - R, 2); g.font = '12px ' + FONT; g.textBaseline = 'middle'; g.textAlign = 'center';
  for (const v of [0, 100, 200, 300]) { g.fillStyle = INK2; g.fillRect(X(v), y - 4, 1, 10); g.fillText(v, X(v), y + 36) } g.textAlign = 'left'; g.fillText('km/時', X(300) + 14, y + 36); g.textAlign = 'center'; for (const [v, n] of RIDE) { g.beginPath(); g.moveTo(X(v), y + 2); g.lineTo(X(v) - 4, y + 9); g.lineTo(X(v) + 4, y + 9); g.fillStyle = INK2; g.fill(); g.fillText(n, X(v), y + 19) }
  const put = []; S.lines.forEach((l, i) => { if (!ds.includes(l)) return; const v = calc(l.p).v, x = X(v); let q = y - 13; while (put.some(p => Math.abs(p[0] - x) < 22 && Math.abs(p[1] - q) < 18) && q > 12) q -= 20; put.push([x, q]); g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, q); g.stroke(); badge(g, x, q, i + 1, i === S.act) }); if (!ds.length) { g.fillStyle = INK2; g.fillText('雲を2回さわって速さをはかると、ここに出る', W / 2, 16) }
}
function table() {
  const b = $('#tb'), num = v => el('td', {}, v), row = (h, p, cut, r, cls) => { const c = calc(p, cut); return el('tr', { class: cls }, h, el('td', { class: 'c' }, ...two(p[0].t)), el('td', { class: 'c' }, ...(p.length > 1 ? two(p[p.length - 1].t) : ['—'])), num(c ? fx(c.h, 0) : '—'), num(c ? fx(c.km, 0) : '—'), num(c ? fx(c.v, 0) : '—'), el('td', { class: 'd' }, ...(c && c.dir ? [c.dir.from ? el('i', {}, c.dir.from + 'から') : null, el('wbr'), el('i', {}, c.dir.to + 'へ')] : ['—']), ...(cut != null && !cls ? [' ', el('small', {}, el('i', {}, 'たて切り'), ' ', el('i', {}, laJa(cut)))] : [])), r) }, two = t => [el('i', {}, +t.slice(6, 8) + '日'), ' ', el('i', {}, +t.slice(8) + '時')];
  const h = (a, u) => el('th', {}, a, u ? el('small', {}, ' ' + u) : null);
  b.textContent = ''; b.append(el('thead', {}, el('tr', {}, h('雲'), h('はじめ'), h('終わり'), h('時間'), h('きょり', 'km'), h('速さ', 'km/時'), h('向き'), h(''))));
  const tb = el('tbody'); let on = null; b.append(tb);
  S.lines.forEach((l, i) => {
    const r = row(el('td', { class: 'c' }, el('button', { type: 'button', 'aria-pressed': String(i === S.act), 'aria-label': `雲${i + 1}`, on: { click() { S.act = i; S.ext = false; if (l.cut != null && S.view === 'cut') setLat(l.cut); later() } } }, i + 1)), l.p, l.cut, el('td', { class: 'c' }, el('button', { type: 'button', 'aria-label': `雲${i + 1}を消す`, on: { click() { S.lines.splice(i, 1); S.act = S.act > i ? S.act - 1 : Math.min(S.act, S.lines.length - 1); S.ext = false; changed() } } }, '×'))); if (i === S.act) on = r; tb.append(r);
    if (l.p.length > 2) for (let j = 1; j < l.p.length; j++) tb.append(row(el('td', { class: 'c' }, `${i + 1}-${j}`), l.p.slice(j - 1, j + 1), l.cut, el('td'), 'sg'));
  });
  if (!S.lines.length) tb.append(el('tr', {}, el('td', { colspan: 8, class: 'c' }, 'まだはかっていない')));
  const w = $('#tw'), foot = $('#lc').getBoundingClientRect().bottom - w.getBoundingClientRect().top - 11; w.style.maxHeight = wide() ? Math.max(118, foot) + 'px' : 'none';
  if (on && wide()) { const hh = $('thead', b).offsetHeight; if (on.offsetTop - hh < w.scrollTop) w.scrollTop = on.offsetTop - hh; else if (on.offsetTop + on.offsetHeight > w.scrollTop + w.clientHeight) w.scrollTop = on.offsetTop + on.offsetHeight - w.clientHeight }
  const a = avgText(); $('#avg').disabled = !a; $('#avg').setAttribute('aria-pressed', String(S.avg && !!a)); $('#avv').textContent = S.avg ? a : '';
}
/* 平均。地図ではかった線と、たて切りではかった線（東西の動きだけ）は、まぜない */
function avgText() {
  const d = done(), c = d.filter(l => l.cut != null), m = d.filter(l => l.cut == null), one = (n, q) => q.length > 1 ? `${n}${q.length}本の平均　${fx(q.reduce((a, l) => a + calc(l.p).v, 0) / q.length, 0)} km/時` : '';
  return [one(c.length ? '地図の' : '', m), one('たて切りの', c)].filter(Boolean).join('　');
}
function src() {
  const A = (t, u) => el('a', { href: u, target: '_blank', rel: 'noopener' }, t), e = $('#src'), n = S.id === 'now'; e.textContent = '';
  if (S.pic) e.append('海と陸の色の上に、雲画像の明るい所を白い雲としてのせた絵。'); e.append('雲画像＝観測。気象衛星ひまわり（赤外）・', ...(n ? [A('気象庁', 'https://www.jma.go.jp/bosai/map.html'), '。画像を並べかえ、明るさをのばして加工。'] : ['気象庁。', A('NOAA Open Data', 'https://registry.opendata.aws/noaa-himawari/'), ' から取得して加工。']),'きょり・速さ・向き＝画像につけた印の緯度・経度から計算。海岸線: Natural Earth。');
}

/* ---------- 全体 ---------- */
const panelH = () => wide() ? clamp((gm ? gm.H : 400) - (!Guide.r ? 135 : $('#spw').classList.contains('gh0') ? 70 : 150), 190, 460) : 300;
let raf = 0; const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; all() }) };
function all() {
  C.zoom.style.display = S.view === 'zoom' ? 'block' : 'none'; C.cut.style.display = S.view === 'cut' ? 'block' : 'none'; $('#latw').hidden = S.view !== 'cut';
  const t = now(); $('#when').textContent = t ? T10.ja(t) : ''; if (S.o) { $('#tm').max = S.o.t.length - 1; $('#tm').value = S.k }
  const l = act(); bExt.hidden = !(l && l.p.length > 1 && S.tool === 'pt'); bExt.textContent = S.ext ? 'ここで終わり' : 'この雲を続ける'; bUndo.disabled = !l;
  say(); drawMap(); drawZoom(); drawCut(); if (!timer) { table(); speed() }
}

/* 時刻。まだ読めていない時刻はとばす */
const go = k => { S.k = k; S.spot = null; later() }, ok = k => S.o && S.o.img[k];
function step(d) { if (!S.o) return false; let k = S.k + d; while (k >= 0 && k < S.o.t.length && !ok(k)) k += d; if (!ok(k)) return false; go(k); return true }
function stop() { if (timer) { clearTimeout(timer); timer = 0; $('#play').textContent = '再生'; later() } }
function play() {
  if (timer) return stop(); if (!S.o || !S.o.img.some(Boolean)) return; const first = () => S.o.img.findIndex(Boolean); if (!step(1)) go(first()); $('#play').textContent = '止める';
  const tick = () => { let w = 170; if (!step(1)) { if (tick.end) { tick.end = 0; go(first()) } else { tick.end = 1; w = 900 } } timer = setTimeout(tick, w) }; timer = setTimeout(tick, 170);
}
$('#prev').onclick = () => { stop(); step(-1) }; $('#next').onclick = () => { stop(); step(1) }; $('#play').onclick = play;
$('#tm').oninput = e => { stop(); if (!S.o) return; const v = +e.target.value; let b = -1; S.o.img.forEach((x, i) => { if (x && (b < 0 || Math.abs(i - v) < Math.abs(b - v))) b = i }); if (b >= 0) go(b) };

/* 操作の部品 */
const tool = seg([['look', '見る'], ['pt', 'はかる']], S.tool, k => { S.tool = k; S.spot = null; if (k === 'look') S.ext = false; later() });
const bExt = el('button', { type: 'button', id: 'ext', hidden: true, on: { click() { S.ext = !S.ext; later() } } }), bUndo = el('button', { type: 'button', on: { click() { const l = act(); if (l) { drop(l, l.p.reduce((a, b) => b.n > a.n ? b : a)); changed() } } } }, '1つ消す');
const kw = e => { e.classList.add('kw'); return e }, du = (e, u) => { e.dataset.u = u; return e }, colr = seg([['e', '絵'], ['w', '雲画像']], 'e', k => { S.pic = k === 'e'; src(); later() });
$('#mctl').append(du(tool, 'tool'), du(bUndo, 'undo'), kw(du(colr, 'col')), kw(du(ck('ものさし', S.ruler, v => { S.ruler = v; later() }), 'ruler')));
const more = el('button', { type: 'button', id: 'more', 'data-u': 'more', 'aria-pressed': 'false', on: { click: () => setMore(!document.body.classList.contains('more')) } }, 'くわしく'), setMore = v => { document.body.classList.toggle('more', v); more.setAttribute('aria-pressed', String(v)); try { sessionStorage.setItem('kk_ugoki_more', v ? '1' : '') } catch (_) { } if (!v) { S.view = 'zoom'; view.set('zoom'); S.pic = true; colr.set('e') } later() }; $('#mctl').append(more);
const view = seg([['zoom', '拡大'], ['cut', 'たて切り']], S.view, k => { S.view = k; S.spot = null; later() });
bExt.dataset.u = 'ext'; $('#rctl').append(kw(du(view, 'view')), bExt, el('label', { class: 'row', id: 'latw' }, '北緯', el('input', { id: 'lat', type: 'range', min: 21, max: 46, step: .5, value: S.lat, on: { input: e => setLat(+e.target.value) } }), el('b', { id: 'latv', class: 'num' }, S.lat + '°')));
$('#avg').onclick = () => { S.avg = !S.avg; table() };
$('#rec').onclick = () => {
  if (!S.o || !ok(S.k)) return; stop(); S.cur = S.spot = S.lens = null; all(); const l = act(); let two = null;
  if (S.view === 'cut') two = C.cut; else if (l) { const a = cellsOf().slice(-6), L = { z: 240, c: a.length > 4 ? 3 : Math.min(2, a.length), gap: 10, cap: 20 }, r = Math.ceil(a.length / L.c); two = el('canvas', { width: 2 * (L.c * (L.z + L.gap) - L.gap), height: 2 * (r * (L.z + L.cap + L.gap) - L.gap) }); const g = two.getContext('2d'); g.scale(2, 2); a.forEach((q, i) => cell(g, q, i, L)) }
  const ls = S.lines.map((q, i) => { const c = calc(q.p, q.cut); return c && `雲${i + 1}　${T10.ja(q.p[0].t, false)} → ${T10.ja(q.p[q.p.length - 1].t, false)}（${fx(c.h, 0)}時間）　${fx(c.km, 0)} km　${fx(c.v, 0)} km/時　${dirJa(c.dir)}${q.cut != null ? `　たて切り 北緯${laJa(q.cut)}・東西の動きだけ` : ''}` }).filter(Boolean);
  record({ title: `雲の動き　${T10.ja(now())}`, lines: [`自分の場所: 北緯${fx(S.me[0])}° 東経${fx(S.me[1])}°${S.ruler ? '（点線は 500 km ごと）' : ''}`, ...ls, ...(S.from ? S.lines.map((q, i) => `雲${i + 1}　` + [q.p[0], ...(q.p.length > 1 ? [q.p[q.p.length - 1]] : [])].map(p => `${sh(p.t)}は、${farOf(p)}`).join('　')) : []), S.avg ? avgText() : ''].filter(Boolean), images: [C.map, two || (Guide.r && done().length ? $('#spd') : null)], src: $('#src').textContent, file: '雲の動き_' + now() });
};

/* ---------- 画像を読む ---------- */
const busy = (t, retry) => { $('#nowbar').hidden = !t; $('#nmsg').textContent = t || ''; $('#retry').hidden = !retry };
/* 印は、見る日ごとにおぼえておく。取りよせ直して時刻がずれたら、画像の無い印は消す */
function use(o, k) {
  S.o = o; S.k = k; const q = KEEP[o.id] || { lines: [], act: -1 }; S.lines = q.lines.filter(l => l.p.every(p => o.t.includes(p.t))); S.act = S.lines.length === q.lines.length ? q.act : S.lines.length - 1; Object.assign(S, { ext: false, avg: false, cur: null, spot: null, pc: null }); stk = null; later();
}
function leave() { stop(); if (S.o) KEEP[S.o.id] = { lines: S.lines, act: S.act }; S.o = null; S.lines = []; S.act = -1; S.ext = false; err(''); busy('') }
async function openSat(id) {
  const me = ++token, d = (window.SAT || {})[id]; leave(); S.id = id; src(); later(); if (!d) return err('用意してある画像を読みこめない');
  const img = await Promise.all(d.sat.map(b => b ? new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'data:image/webp;base64,' + b }) : null)); if (me !== token) return;
  if (!img.some(Boolean)) return err('用意してある画像を、この端末では開けない'); use({ id, box: d.box, t: d.t, img, gray: [], n: img.length, end: true }, img.findIndex(Boolean));
}
/* 気象庁の画像は黒が 28・白が 205 くらいなので、0〜255 にのばす（どの時刻も同じのばし方。時刻どうしをくらべられる） */
function tone(c) { if (c.toned) return c; const g = c.getContext('2d'), I = g.getImageData(0, 0, c.width, c.height), d = I.data; for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = (d[i] - 28) / 177 * 255; g.putImageData(I, 0, 0); c.toned = true; return c }
/* 返事が無いまま待ち続けないための上限。時刻表は 10 秒、画像は 1 枚 15 秒。画像は、待つのをやめるときに取りよせも止める（止めないと「取りよせ直す」が同じ所で待たされる） */
const inTime = (p, ms, t) => { let id; return Promise.race([p, new Promise((_, no) => { id = setTimeout(() => no(new Error(t)), ms) })]).finally(() => clearTimeout(id)) };
Hima.img = u => new Promise((ok, no) => {
  const i = new Image(), end = (f, v) => { clearTimeout(id); i.onload = i.onerror = null; f(v) }, id = setTimeout(() => { end(no, Object.assign(new Error('ひまわりの画像の返事が来ない'), { slow: true })); i.src = '' }, 15e3);
  i.crossOrigin = 'anonymous'; i.onload = () => end(ok, i); i.onerror = () => end(no, new Error('ひまわりの画像が開けない')); i.src = u;
});
/* いま: 1時間おきに最大37枚。新しいものを先に、あとは あらい間隔から順にうめる */
async function openNow() {
  const me = ++token; leave(); S.id = 'now'; src(); later();
  try {
    Hima.list = null; const all = (await inTime(Hima.times(), 10e3, 'ひまわりの時刻表の返事が来ない')).filter(v => /0000$/.test(v)).sort(); if (me !== token) return; if (!all.length) throw new Error('ひまわりの画像がまだ無い');
    const has = new Set(all), last = Hima.jst(all[all.length - 1]).k, t = Array.from({ length: 37 }, (_, i) => T10.add(last, i - 36)).filter(k => k >= Hima.jst(all[0]).k), n = t.length, o = { id: 'now', box: BOX, t, img: Array(n).fill(null), gray: [], n: 0, end: false };
    const q = [], add = i => { if (i >= 0 && !q.includes(i) && has.has(Hima.utc(t[i]))) q.push(i) }; for (const st of [12, 6, 3, 1]) for (let i = n - 1; i >= 0; i -= st) add(i);
    const total = q.length; let bad = 0, why = ''; use(o, q[0]); busy('');
    const work = async () => {
      while (q.length && me === token) {
        const i = q.shift(); let f = null; try { f = tone(await Hima.frame(Hima.utc(t[i]), o.box, 667, 4)) } catch (x) { bad++; why = x.message; if (x.slow) return } if (me !== token) return;      /* 返事の無い画像に当たった係は、そこでやめる。3つの係がみなやめたら終わり */
        if (f) { o.img[i] = f; o.n++; if (!ok(S.k) || S.k === o.auto) S.k = o.auto = o.img.reduce((a, x, j) => x ? j : a, i); later() } else if (!o.n && bad >= 4) q.length = 0;
        o.msg = `${total}枚のうち ${o.n}枚`; later();
      }
    };
    await Promise.all([work(), work(), work()]); if (me !== token) return; o.end = true; later();
    if (!o.n) throw new Error(why || 'ひまわりの画像が開けない'); busy(o.n < total ? `${total}枚のうち ${o.n}枚を読んだ。残りは開けなかった` : '', true);
  } catch (x) { if (me !== token) return; S.o = null; S.k = 0; busy('取りよせられなかった', true); err(x.message + '。学校の回線で止められていることもある。用意してある4日間は、つながらなくても見られる'); later() }
}
$('#retry').onclick = openNow;

const sel = $('#case');
sel.append(...Object.values(window.SAT || {}).map(d => el('option', { value: d.id }, d.title)), el('option', { value: 'now' }, 'いま（1日半前から）'));
sel.onchange = () => { try { const u = new URL(location); if (!u.searchParams.get('r')) u.searchParams.set('c', sel.value); history.replaceState(null, '', u) } catch (_) { } sel.value === 'now' ? openNow() : openSat(sel.value) };
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(later, 120) });
addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || $('dialog[open]')) return; if (e.key === 'ArrowLeft') { stop(); step(-1) } if (e.key === 'ArrowRight') { stop(); step(1) } });
/* ---------- おすすめの手順から場面を作る ----------
   c 見る日・k 時刻の番号・at:'me' 自分の場所の上に雲がある時刻・tool・view・clear 印を全部消す・fresh つぎの印から新しい雲・ext 1本目の道をたどりつづける（時刻は、その道のいちばん前の印） */
function overMe() {                                           /* 前後に1日ずつ時刻が残っていて、自分の場所の上がいちばん白い時刻 */
  const o = S.o, [N, B, L, E] = o.box; let b = [-1, 12]; for (let k = 8; k <= Math.min(24, o.t.length - 9); k++) { const im = o.img[k]; if (!im) continue; const G = o.gray[k] = o.gray[k] || gray(im), x = (S.me[1] - L) / (E - L) * G.w, y = (N - S.me[0]) / (N - B) * G.h; let s = 0, n = 0; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const a = Math.round(x + i), c = Math.round(y + j); if (a >= 0 && c >= 0 && a < G.w && c < G.h) { s += G.a[c * G.w + a]; n++ } } if (s / n > b[0]) b = [s / n, k] } return b[1];
}
const setTool = k => { S.tool = k; tool.set(k); if (k === 'look') S.ext = false };
async function setScene(s) {
  stop(); if (s.c && (!S.o || S.id !== s.c)) { sel.value = s.c; await openSat(s.c) } if (!S.o) return; if (s.at === 'me') { S.me = Place.get().slice(4, 6).map(v => Math.round(v * 10) / 10); S.k = overMe() } if (s.k != null) S.k = clamp(s.k, 0, S.o.t.length - 1);
  if (s.clear) { S.lines = []; S.act = -1; S.ext = false } S.avg = false; S.cur = S.spot = null; S.view = 'zoom'; view.set('zoom'); if (s.tool) setTool(s.tool); if (s.ruler != null) { S.ruler = s.ruler } if (s.fresh) { S.lines = S.lines.filter(l => l.p.length > 1); S.act = -1; S.ext = false } S.keep = !!s.ext; S.from = !!Guide.r && Guide.r.steps.some(q => q.set && q.set.at === 'me'); if (s.ext) { S.ext = true; S.act = S.lines.length ? 0 : -1; const l = act(); if (l) S.k = Math.max(0, idx(l.p[0].t)) } $('#rc').hidden = !!s.solo; document.body.classList.toggle('solo', !!s.solo); all(); scrollTo(0, 0); if (s.play) play();
}
addEventListener('place', () => { S.me = Place.get().slice(4, 6).map(v => Math.round(v * 10) / 10); store.set('ugoki_me', S.me); if (S.from && Guide.box) Guide.go(0); else later() });      /* 町からたどるおすすめは、町が変わったらはじめから */
try { if (sessionStorage.getItem('kk_ugoki_more') && !new URL(location).searchParams.get('r')) setMore(true) } catch (_) { }
{ const q = new URL(location).searchParams.get('c'); sel.value = [...sel.options].some(o => o.value === q) ? q : sel.options[0].value; sel.onchange() }
Guide.run({ set: setScene, rec: () => $('#rec').click() });

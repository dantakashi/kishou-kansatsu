/* 雲のできる高さの「絵」。左＝丘と町の上の空、右＝温度計とコップ。値は kumo.js の計算（at・env）と気球の観測から
   雲の底の高さ＝水滴ができはじめた高さ（計算）、雲のてっぺん＝いまのふくろの高さ。雲の形・丘・家は飾り */
'use strict';
const KP = { x: 0 };
function picSky() {
  const W = $('#skyw').clientWidth, H = canH(C.sky), g = fitCanvas(C.sky, W, H), top = S.view, nar = W < 560, L = nar && top <= 4000 ? 46 : 54, y0 = H - (nar ? 18 : 22), T = 24, ph = y0 - T, R0 = nar ? 18 : 23, Y = h => y0 - h / top * ph, pw = W - L - 4, bx = L + pw * (nar ? .12 : .1), cx = L + pw * (S.real ? .44 : .5), s = at(S.h);
  S.geo = { X: () => bx, Y, y0, ph, pw, top, R0, H: y => clamp((y0 - y) / ph * top, 0, top) };
  const G = g.createLinearGradient(0, 0, 0, y0); G.addColorStop(0, '#b3d5ef'); G.addColorStop(1, '#eef6fb'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = G; g.fillRect(L, T, pw, ph);
  g.save(); g.beginPath(); g.rect(L, T, pw, H - T); g.clip();
  /* 高さの線 */
  const hs = top === 4000 ? [0, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000] : [0, 2000, 4000, 6000, 8000, 10000, 12000]; g.fillStyle = 'rgba(255,255,255,.6)'; for (const h of hs) if (h) g.fillRect(L, Math.round(Y(h)), pw, 1);
  /* 丘・町（飾り） */
  const hill = (c, a, f) => { g.fillStyle = c; g.beginPath(); g.moveTo(L, y0 + 4); for (let x = 0; x <= pw + 8; x += 8) g.lineTo(L + x, y0 - a * Math.max(0, f(x / pw))); g.lineTo(L + pw, y0 + 4); g.fill() }, z = clamp(ph / 320, .7, 1.1);
  hill('#a9c1ae', 34 * z, u => .35 + .65 * Math.sin(u * 5.2 + .4)); hill('#93ad77', 23 * z, u => Math.sin(u * 3.6 + 2.6) * 1.15); g.fillStyle = '#7c9460'; g.fillRect(L, y0, pw, 4); g.fillStyle = '#b3a585'; g.fillRect(L, y0 + 4, pw, H);
  for (const [u, q] of [[.02, 1], [.18, .8], [.86, 1], [.93, 1.2], [.97, .8]]) Ke.pine(g, L + pw * u, y0 + 1, 9 * z * q);
  /* 実際の空: 湿度 90 % 以上の高さに、右のほうへ雲を置く */
  if (S.real) {
    const x0 = L + pw * .66, w = pw * .34 + 30, bd = S.bd.filter(v => v[0] < top); g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(x0 - 8, T, pw, ph);
    for (const [i, [a, c]] of bd.entries()) { const yb = Y(a), hh = Math.max(14, yb - Y(Math.min(c, top * 1.1))), r = clamp(hh * .3, 6, 17), tp = []; for (let k = 0; k <= 8; k++) tp.push([(k / 8) * w, -hh + r * .3 + (k % 2 ? 0 : r * .25)]); tp[0][1] *= .5; Ke.stamp(g, Ke.blob(`real${Math.round(w)}_${Math.round(hh)}`, [[0, -hh * .3], ...tp.slice(1)], r, .12, 60 + i), x0, yb) }
    g.font = '700 13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; halo(g, '実際の空', x0 + (L + pw - x0) / 2, T + 12); if (!bd.length) { g.font = '13px ' + FONT; const q = S.bd.length ? '雲がありそうな高さは、もっと上' : '雲がありそうな高さは、無い'; halo(g, q, clamp(x0 + (L + pw - x0) / 2, 0, L + pw - g.measureText(q).width / 2 - 4), T + 34) }
  }
  /* 持ち上げた空気がつくる雲 */
  const hc = S.P.ic * DZ; if (S.h > hc && s.wet) { const yb = Y(hc), hh = Math.max(20, yb - Y(S.h) + R0 * .9), w = clamp(70 + hh * .5, 80, nar ? 170 : 250), big = S.h > 9000; Ke.tower(g, cx, yb, big ? w * .82 : w, hh, 11, clamp(hh / 420, .04, .5), big) }
  /* 通った跡 */
  if (S.max) { g.strokeStyle = INK2; g.lineWidth = 1.4; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(cx, y0); g.lineTo(cx, Y(S.max)); g.stroke(); g.setLineDash([]) }
  Ke.house(g, cx - 42 * z, y0 + 2, 25 * z); Ke.house(g, cx + 44 * z, y0 + 2, 22 * z); if (Math.abs(L + pw * .3 - cx + 42 * z) > 40 * z) Ke.house(g, L + pw * .3, y0 + 2, 19 * z); Ke.tree(g, cx + 70 * z, y0 + 2, 26 * z);
  /* 気球の観測した高さ */
  const end = Math.min(top, S.b[S.b.length - 1].h), by = Math.max(T + 20, Y(end)); g.strokeStyle = INK2; g.lineWidth = 1.1; g.beginPath(); g.moveTo(bx, y0); g.lineTo(bx, by + 12); g.stroke(); for (const v of S.b) if (v.h <= top) ring(g, bx, Y(v.h), nar ? 3.6 : 4.4);
  g.fillStyle = '#fff'; g.strokeStyle = INK2; g.lineWidth = 1.6; g.beginPath(); g.ellipse(bx, by, 13, 15, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(bx - 4, by + 18); g.lineTo(bx, by + 14); g.lineTo(bx + 4, by + 18); g.stroke(); g.font = '12px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; halo(g, '気球', bx + 17, by);
  if (S.hit && S.hit.h <= top) { g.beginPath(); g.arc(bx, Y(S.hit.h), 10, 0, 7); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke() }
  /* 予想と、読んだ高さ */
  const own = [[S.pre, '予想', [8, 6]], [S.read, '雲ができた高さ', []]].filter(v => v[0] != null && v[0] <= top).sort((p, q) => p[0] - q[0]); let ly = 1e9; for (const [h, , d] of own) { const y = Math.round(Y(h)) + .5; g.setLineDash(d); for (const [c, w] of [['rgba(255,255,255,.8)', 4], [INK, 1.8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(L, y); g.lineTo(L + pw, y); g.stroke() } } g.setLineDash([]);
  /* ふくろ */
  const r = R0 * Math.cbrt(s.x), cy = clamp(Y(S.h) - r * .15, T + r * .8, y0 - r + 2); S.bag = { x: cx, y: cy, r, mx: cx, my: cy }; g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath(); g.moveTo(cx - 4, cy + r + 5); g.lineTo(cx, cy + r); g.lineTo(cx + 4, cy + r + 5); g.stroke(); bag(g, cx, cy, r, s);
  g.font = '700 14px ' + FONT; own.forEach(([h, t], i) => { const y = Y(h); ly = !i && own[1] && y - Y(own[1][0]) < 18 && y0 - y > 20 ? y + 13 : Math.min(y - 12, ly - 17); g.textAlign = nar ? 'right' : 'left'; halo(g, `${t} ${h} m`, nar ? L + pw - 6 : bx + 18, ly) });
  if (S.pre != null && !S.max) { arrow(g, cx + r + 12, cy + 8, 0, -30, INK, 2.4) }
  g.restore();
  g.font = '12px ' + FONT; g.textBaseline = 'middle'; g.textAlign = 'right'; for (const h of hs) { g.fillStyle = INK; g.fillText(h, L - 8, Y(h)); g.fillRect(L - 5, Math.round(Y(h)), 5, 1) } g.fillRect(L, T, 1, ph); g.textAlign = 'left'; g.fillText('地上からの高さ m', 4, 9);
}
/* 右の絵: 温度が下がるとコップ（ふくめる水蒸気の量）が小さくなり、いっぱいになると水滴になる */
function picVap() {
  const W = $('#vapw').clientWidth, H = canH(C.vap), g = fitCanvas(C.vap, W, H), P = S.P, s = at(S.h), e = env(S.h, 't'), hot = Math.max(S.T0, 5), two = S.cmp; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); S.vgeo = null;
  const lo = S.view > 4000 ? -70 : Math.min(-20, Math.floor(P.T[400] / 10) * 10), hi = Math.ceil((hot + 3) / 10) * 10, th = H - 102; Ke.therm(g, 2, 30, th, s.t, lo, hi, 'ふくろの中'); if (two) Ke.therm(g, 72, 30, th, e, lo, hi, 'まわり'); g.font = '700 13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText(fx(s.t) + ' ℃', 33, H - 34); if (two) g.fillText(e == null ? '観測なし' : fx(e) + ' ℃', 103, H - 34); g.font = '12px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText('気温 ℃', 6, 11);
  const x0 = two ? 146 : 84, cw = clamp((W - x0) * .42, 74, 170), cx = x0 + (W - x0) * .4, base = H - 40, mx = Math.max(satg(S.T0), P.g0) * 1.04, k = (base - 58) / mx, top = q => base - q * k, wd = q => cw * (.78 + .22 * q / mx), nw = s.wet ? Math.max(1, Math.round(s.w * 2)) : 0, nv = Math.max(0, Math.round(s.v * 2));
  const cup = q => { g.beginPath(); g.moveTo(cx - wd(q) / 2, top(q)); g.lineTo(cx - wd(0) / 2, base - 8); g.quadraticCurveTo(cx - wd(0) / 2, base, cx - wd(0) / 2 + 8, base); g.lineTo(cx + wd(0) / 2 - 8, base); g.quadraticCurveTo(cx + wd(0) / 2, base, cx + wd(0) / 2, base - 8); g.lineTo(cx + wd(q) / 2, top(q)) };
  if (S.max) { g.setLineDash([5, 5]); g.strokeStyle = '#9aa1a6'; g.lineWidth = 1.4; cup(satg(S.T0)); g.stroke(); g.setLineDash([]) }
  /* 中の水蒸気 */
  g.save(); cup(s.sat); g.closePath(); g.clip(); g.fillStyle = GRN1; g.fillRect(cx - cw, top(s.v), cw * 2, base); g.strokeStyle = GRN; g.lineWidth = 1.3; const hh = Math.max(4, base - top(s.v)), iw = wd(0) - 16, cols = Math.max(2, Math.round(Math.sqrt(nv * iw / hh))), rows = Math.ceil(nv / cols); for (let i = 0; i < nv; i++) { const a = i % cols, b = Math.floor(i / cols); g.beginPath(); g.arc(cx - iw / 2 + (a + .5) * iw / cols + (b % 2 ? 2 : -2), base - 4 - (b + .5) * (hh - 6) / rows, clamp(iw / cols * .3, 1.6, 4.6), 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke() } g.restore();
  g.lineWidth = 3; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; cup(s.sat); g.stroke();
  /* あふれた水滴 */
  const px = cx + cw / 2 + 12, pw = Math.max(34, W - px - 4), pc = Math.max(3, Math.floor(pw / 11)); g.fillStyle = GRN; for (let i = 0; i < nw; i++) { const a = i % pc, b = Math.floor(i / pc); g.beginPath(); g.arc(px + 6 + a * 11 + (b % 2 ? 4 : 0), base - 5 - b * 9, 4.4, 0, 7); g.fill() } if (nw) { g.strokeStyle = GRN; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + wd(s.sat) / 2 + 2, top(s.sat) + 3); g.quadraticCurveTo(px + 14, top(s.sat) + 4, px + 14, base - 16 - Math.ceil(nw / pc) * 9); g.stroke() }
  g.fillStyle = INK2; g.fillRect(x0, base + 2, W - x0, 1); g.font = '700 13px ' + FONT; g.textAlign = 'center'; const wn = s.t < 0 ? '水滴・氷の粒' : '水滴', yt = clamp(top(s.sat) - 13, 40, base - 20); halo(g, `ふくめる量 ${fx(s.sat)} g`, clamp(cx, x0 + 62, W - 66), yt); halo(g, `水蒸気 ${fx(s.v)} g`, cx, base + 17, GRN); if (nw) { const t = `${wn} ${fx(s.w)} g`; halo(g, t, clamp(px + pw / 2, 0, W - g.measureText(t).width / 2 - 2), base + 17, GRN) }
  g.font = '12px ' + FONT; g.textAlign = 'left'; g.fillStyle = INK; const ct = 'コップ＝空気 1 m³ がふくめる水蒸気の量'; g.fillText(g.measureText(ct).width < W - x0 ? ct : 'コップ＝ふくめる水蒸気の量', x0, 11);
}

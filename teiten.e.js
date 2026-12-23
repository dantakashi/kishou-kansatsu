/* けしきの絵の部品。定点観測と「雲のできる高さ」が使う（lib/e.js のあとに読む）
   雲の量・雨・風向・風速・気温・昼と夜・かげの向き＝観測の値と日時から。雲の形・家・木＝飾り
   けしきは北を向いて見た絵（右＝東）。太陽は後ろにあるので、かげで表す */
'use strict';
const Ke = {
  mem: new Map(),
  dpr: () => Math.min(window.devicePixelRatio || 1, 2),
  /* 太陽の高さと方位（度）。日本時間の時刻から */
  sun(k, la, lo) {
    const d = T10.date(k), y = d.getUTCFullYear(), n = Math.floor((d - Date.UTC(y, 0, 0)) / 864e5), r = Math.PI / 180, B = 360 / 365 * (n - 81) * r, eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
    const dec = 23.44 * Math.sin(B) * r, ha = ((d.getUTCHours() + d.getUTCMinutes() / 60 + (lo - 135) / 15 + eq / 60) - 12) * 15 * r, p = la * r, s = Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(ha), alt = Math.asin(clamp(s, -1, 1));
    const az = Math.atan2(-Math.cos(dec) * Math.sin(ha), Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.sin(p) * Math.cos(ha)); return { alt: alt / r, az: (az / r + 360) % 360 };
  },

  /* ---------- 雲 ---------- */
  /* もくもくの雲1つ。top=[[x,y]…] は左から右への上がわの形（底は y=0・上がマイナス）、r=ふちの丸の大きさ、dark=0〜1。絵を覚えておいて使いまわす */
  blob(key, top, r, dark, seed, o = {}) {
    const d = Ke.dpr(), id = [key, r, dark.toFixed(2), seed, d].join('_'); if (Ke.mem.has(id)) return Ke.mem.get(id);
    const m = Math.ceil(r * 1.7) + 4, xs = top.map(p => p[0]), x0 = Math.min(...xs) - m, x1 = Math.max(...xs) + m, y0 = Math.min(...top.map(p => p[1])) - m, y1 = m * .6 + 4, W = x1 - x0, H = y1 - y0, cv = el('canvas', { width: Math.ceil(W * d), height: Math.ceil(H * d) }), x = cv.getContext('2d'); x.scale(d, d); x.translate(-x0, -y0);
    const R = Pic.rnd(seed * 7919 + 13), body = [], arcs = [], path = new Path2D(); path.moveTo(top[0][0], 0); for (const p of top) path.lineTo(p[0], Math.min(0, p[1] + r * .45)); path.lineTo(top[top.length - 1][0], 0); path.closePath(); body.push(path);
    /* ふちにそって丸を置く */
    let left = 0; for (let i = 1; i < top.length; i++) { const [a, b] = [top[i - 1], top[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let q = left; while (q <= L) { const f = L ? q / L : 0, X = lerp(a[0], b[0], f), Y = lerp(a[1], b[1], f), k = r * (.72 + R() * .55), ry = k * .82; body.push([X, Math.min(-ry * .55, Y + ry * .45), k, ry]); if (R() < .42 && -Y > r * 2.2) arcs.push([X, Y + r * (1.1 + R() * 1.6), k * .8, ry * .6]); q += k * 1.05 } left = q - L }
    const w0 = top[0][0], w1 = top[top.length - 1][0]; for (let X = w0; X <= w1; X += r * 1.1) body.push([X, -r * .22, r * .8, r * .34]);
    const fill = (c, g) => { x.fillStyle = x.strokeStyle = c; x.lineWidth = g * 2; for (const b of body) if (b instanceof Path2D) { x.fill(b); if (g) x.stroke(b) } else { x.beginPath(); x.ellipse(b[0], b[1], b[2] + g, b[3] + g, 0, 0, 7); x.fill() } };
    fill(o.line || '#8397a6', 1.7); fill('#ffffff', 0); x.globalCompositeOperation = 'source-atop';
    const g = x.createLinearGradient(0, y0 + m, 0, 2), q = .2 + dark * .5; g.addColorStop(0, `rgba(98,118,136,${dark * .22})`); g.addColorStop(.35, `rgba(98,118,136,${q * .22 + dark * .2})`); g.addColorStop(1, `rgba(88,106,124,${q})`); x.fillStyle = g; x.fillRect(x0, y0, W, H);
    x.lineWidth = 1.5; x.lineCap = 'round'; x.strokeStyle = 'rgba(104,125,143,.5)'; for (const [a, b, c, e] of arcs) { x.beginPath(); x.ellipse(a, b, c, e, 0, Math.PI * 1.08, Math.PI * 1.85); x.stroke() }
    if (o.night) { x.fillStyle = `rgba(38,52,74,${o.night})`; x.fillRect(x0, y0, W, H) }
    const out = { cv, x0, y0, W, H }; if (Ke.mem.size > 160) Ke.mem.clear(); Ke.mem.set(id, out); return out;
  },
  stamp(g, b, x, y) { g.drawImage(b.cv, x + b.x0, y + b.y0, b.W, b.H) },
  /* 晴れた日のわた雲。底のまん中が (x,y) */
  puff(g, x, y, w, h, seed, dark = 0, night = 0) {
    w = Math.round(w); h = Math.round(h); const R = Pic.rnd(seed + 5), a = R() * 6, top = []; for (let i = 0; i <= 14; i++) { const u = i / 7 - 1, e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.2)), .7) * (.74 + .26 * Math.sin(a + u * 5.2)); top.push([u * w / 2, -h * clamp(e, 0, 1)]) }
    Ke.stamp(g, Ke.blob(`p${w}_${h}_${night}`, top, clamp(h * .27, 5, 24), dark, seed, { night }), x, y);
  },
  /* 上へのびる雲。底 (x,y)・はば w・高さ h。flat=上のはしが平たく広がる */
  tower(g, x, y, w, h, seed, dark = 0, flat = false) {
    w = Math.round(w); h = Math.round(h); if (h < 10) return; if (h < w * .62) return Ke.puff(g, x, y, w, h, seed, dark);
    const n = Math.max(4, Math.round(h / 26)), side = [], cap = []; for (let i = 0; i <= n; i++) { const v = i / n, b = (flat && v > .82 ? .5 + (v - .82) * 3.4 : .5 * (1 - v * .28)) * (1 + .1 * Math.sin(seed + i * 2.1)); side.push([b * w, -h * v * (flat ? .97 : .84)]) }
    const [tx, ty] = side[n]; if (flat) cap.push([-tx, ty], [-tx * .5, -h], [0, -h * 1.01], [tx * .5, -h], [tx, ty]); else for (let i = 0; i <= 6; i++) { const a = Math.PI * (1 - i / 6); cap.push([Math.cos(a) * tx, ty - Math.sin(a) * h * .16]) }
    Ke.stamp(g, Ke.blob(`t${w}_${h}_${flat}`, [...side.map(p => [-p[0], p[1]]), ...cap, ...side.slice().reverse()], clamp(w * .15, 7, 22), dark, seed), x, y);
  },
  /* 空いちめんの雲。上から h までをおおう */
  deck(g, W, h, seed, dark, night = 0) {
    const d = Ke.dpr(), id = ['deck', W, h, seed, dark.toFixed(2), night, d].join('_'); let cv = Ke.mem.get(id);
    if (!cv) {
      cv = el('canvas', { width: Math.ceil(W * d), height: Math.ceil((h + 40) * d) }); const x = cv.getContext('2d'); x.scale(d, d); const R = Pic.rnd(seed + 77), E = []; for (let X = -10; X < W + 30; X += 26 + R() * 16) E.push([X, h - 12 + R() * 10, 26 + R() * 16, 14 + R() * 9]);
      const fill = (c, q) => { x.fillStyle = c; x.fillRect(0, 0, W, h - 6); for (const e of E) { x.beginPath(); x.ellipse(e[0], e[1], e[2] + q, e[3] + q, 0, 0, 7); x.fill() } }; fill('#8397a6', 1.7); fill('#ffffff', 0); x.globalCompositeOperation = 'source-atop';
      const G = x.createLinearGradient(0, 0, 0, h + 14); G.addColorStop(0, `rgba(98,118,136,${.1 + dark * .3})`); G.addColorStop(1, `rgba(88,106,124,${.3 + dark * .42})`); x.fillStyle = G; x.fillRect(0, 0, W, h + 40);
      x.lineWidth = 1.5; x.lineCap = 'round'; x.strokeStyle = 'rgba(104,125,143,.42)'; for (let i = 0; i < W / 34; i++) { const X = R() * W, Y = R() * (h - 30) + 8, a = 16 + R() * 22; x.beginPath(); x.moveTo(X - a, Y); x.quadraticCurveTo(X, Y - 7, X + a, Y); x.stroke() }
      if (night) { x.fillStyle = `rgba(38,52,74,${night})`; x.fillRect(0, 0, W, h + 40) } Ke.mem.set(id, cv);
    }
    g.drawImage(cv, 0, 0, W, h + 40);
  },

  /* ---------- 地上の物 ---------- */
  house(g, x, y, s, lit = false, wall = '#fff', roof = '#c9cfd2') { g.fillStyle = wall; g.strokeStyle = INK2; g.lineWidth = 1.2; g.lineJoin = 'round'; g.beginPath(); g.rect(x - s / 2, y - s * .6, s, s * .6); g.fill(); g.stroke(); g.fillStyle = roof; g.beginPath(); g.moveTo(x - s * .62, y - s * .6); g.lineTo(x, y - s * 1.1); g.lineTo(x + s * .62, y - s * .6); g.closePath(); g.fill(); g.stroke(); g.fillStyle = lit ? '#ffe28a' : '#dfe8ee'; g.fillRect(x - s * .28, y - s * .42, s * .2, s * .2); g.fillRect(x + s * .08, y - s * .42, s * .2, s * .2); if (s > 20) { g.lineWidth = .9; g.strokeRect(x - s * .28, y - s * .42, s * .2, s * .2); g.strokeRect(x + s * .08, y - s * .42, s * .2, s * .2) } },
  tree(g, x, y, s, dark) { g.fillStyle = '#7a6547'; g.fillRect(x - s * .07, y - s * .45, s * .14, s * .45); g.fillStyle = dark ? '#33472b' : '#54713f'; g.strokeStyle = dark ? '#24331f' : '#3f5730'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y - s * .85, s * .42, s * .52, 0, 0, 7); g.fill(); g.stroke() },
  pine(g, x, y, s) { g.fillStyle = '#54713f'; g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x + s * .8, y); g.lineTo(x - s * .8, y); g.fill() },
  /* 風の旗。deg＝風のふいてくる方位。北を向いて見た絵なので、西からの風なら右へなびく */
  flag(g, x, y, h, deg, ws, z = 1) {
    g.strokeStyle = INK2; g.lineWidth = 2.6 * z; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke(); g.fillStyle = INK2; g.beginPath(); g.arc(x, y - h - 2, 3 * z, 0, 7); g.fill();
    const a = deg == null || !(ws >= .3) ? 0 : clamp(ws / 7, .16, 1), L = 46 * z, r = Math.PI / 180, e0 = deg == null ? .3 : -Math.sin(deg * r), ex = (e0 < 0 ? -1 : 1) * Math.max(.42, Math.abs(e0)), ey = deg == null ? 0 : -Math.cos(deg * r), T = 25 * z, n = 10, up = [], dn = [];
    for (let i = 0; i <= n; i++) { const f = i / n, len = L * f, dr = len * (1 - a) * .95, xx = x + (a ? ex * len * (.35 + .65 * a) || 0 : 5 * z * f), wave = Math.sin(f * 6.2 + 1) * 3.2 * z * f * (a + .3), yy = y - h + 3 * z + dr - ey * len * .22 * a + wave; up.push([xx, yy]); dn.push([xx + (a < .25 ? 2 * z * f : 0), yy + T * (1 - .12 * f)]) }
    g.beginPath(); up.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); for (const p of dn.reverse()) g.lineTo(...p); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
  },
  person(g, x, y, s, rain) { g.strokeStyle = g.fillStyle = INK2; g.lineWidth = s * .11; g.lineCap = 'round'; g.beginPath(); g.arc(x, y - s * .84, s * .15, 0, 7); g.fill(); g.beginPath(); g.moveTo(x, y - s * .68); g.lineTo(x, y - s * .3); g.lineTo(x - s * .13, y); g.moveTo(x, y - s * .3); g.lineTo(x + s * .13, y); g.moveTo(x - s * .17, y - s * .4); g.lineTo(x, y - s * .6); g.lineTo(x + s * .2, y - s * (rain ? .66 : .4)); g.stroke(); if (rain) { g.lineWidth = s * .05; g.beginPath(); g.moveTo(x + s * .2, y - s * .5); g.lineTo(x + s * .2, y - s * 1.3); g.stroke(); g.beginPath(); g.moveTo(x - s * .35, y - s * 1.05); g.quadraticCurveTo(x + s * .2, y - s * 1.75, x + s * .75, y - s * 1.05); g.closePath(); g.fillStyle = '#e9edef'; g.fill(); g.stroke() } },
  /* 校舎。時計はその時刻をさす */
  school(g, x, y, w, h, hour, lit) {
    g.fillStyle = '#fff'; g.strokeStyle = INK2; g.lineWidth = 1.3; g.beginPath(); g.rect(x, y - h, w, h); g.fill(); g.stroke(); const cx = x + w / 2, tw = w * .2; g.beginPath(); g.rect(cx - tw / 2, y - h * 1.38, tw, h * .4); g.fill(); g.stroke();
    g.fillStyle = lit ? '#ffe28a' : '#dfe8ee'; g.lineWidth = .8; const n = Math.max(4, Math.round(w / 24)); for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const a = x + (i + .5) / n * w - w / n * .33; if (r && Math.abs(a + w / n * .33 - cx) < w * .08) continue; g.beginPath(); g.rect(a, y - h * .86 + r * h * .42, w / n * .66, h * .25); g.fill(); g.stroke() }
    const R = Math.min(tw * .36, h * .17), cy = y - h * 1.17; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke(); const a = (hour % 12) / 12 * 6.2832 - 1.5708; g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R * .55, cy + Math.sin(a) * R * .55); g.stroke(); g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - R * .8); g.stroke();
  },
  /* 温度計。(x,y) は左上 */
  therm(g, x, y, h, t, lo = -10, hi = 40, name = '') {
    const w = 11, b = y + h - 12, top = y + 8, B = 60, Y = v => b - 6 - (clamp(v, lo, hi) - lo) / (hi - lo) * (b - 6 - top), X = x + 38; g.lineWidth = 1.3; g.strokeStyle = INK2; g.fillStyle = 'rgba(255,255,255,.88)'; g.beginPath(); g.roundRect(x, y - 4, B, h + 14, 7); g.fill(); g.font = '11px ' + FONT; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let v = lo; v <= hi; v += 5) { g.fillStyle = INK2; g.fillRect(X - w / 2 - (v % 10 ? 4 : 7), Y(v) - .5, v % 10 ? 4 : 7, 1); if (v % (Y(lo) - Y(lo + 10) < 13 ? 20 : 10) === 0) { g.fillStyle = INK; g.fillText(String(v).replace('-', '−'), X - w / 2 - 9, Y(v)) } }
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(X - w / 2, y, w, h - 10, w / 2); g.fill(); g.stroke(); const c = `rgb(${WARM(.62)})`; g.fillStyle = c; g.beginPath(); g.arc(X, b, 8, 0, 7); g.fill(); g.stroke(); if (t != null) { g.fillStyle = c; g.fillRect(X - 3, Y(t), 6, b - Y(t)) }
    if (name) { g.font = '700 12px ' + FONT; g.textAlign = 'center'; halo(g, name, x + 26, y + h + 20) }
  },
  /* 上から見た風の向き。北が上。矢印は風がふいていくほう */
  rose(g, cx, cy, R, deg, ws, names = true) {
    g.fillStyle = 'rgba(255,255,255,.9)'; g.strokeStyle = INK2; g.lineWidth = 1.4; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.stroke(); for (let i = 0; i < 16; i++) { const a = i * 22.5 * Math.PI / 180, q = i % 4 ? 4 : 0; if (q) { g.beginPath(); g.moveTo(cx + Math.sin(a) * R, cy - Math.cos(a) * R); g.lineTo(cx + Math.sin(a) * (R - q), cy - Math.cos(a) * (R - q)); g.lineWidth = 1; g.stroke() } }
    if (names) { g.font = '700 12px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; for (const [t, a, b] of [['北', 0, -1], ['東', 1, 0], ['南', 0, 1], ['西', -1, 0]]) g.fillText(t, cx + a * (R - 9), cy + b * (R - 9)) }
    if (names) { g.font = '11px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; halo(g, 'ふいていくほう', cx, cy + R + 10, INK2) }
    if (deg == null || !(ws >= .3)) { g.fillStyle = INK2; g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill(); return } const L = lerp(R * .62, R * 1.16, clamp((ws - .3) / 8, 0, 1)), r = Math.PI / 180, dx = -Math.sin(deg * r) * L, dy = Math.cos(deg * r) * L; Pic.arrow(g, cx - dx / 2, cy - dy / 2, dx, dy, '#59656e');
  },
  /* 雨すじ。上は雲の底 y0、下は地面 y1(x) */
  rain(g, W, y0, y1, r, lean, seed, t) {
    const Q = Pic.rnd(seed + 99), snow = t != null && t < 1.5; if (snow) { g.fillStyle = '#fff'; g.strokeStyle = '#7d8f9c'; g.lineWidth = .8; for (let i = 0; i < W * (y1 - y0) / 900 * clamp(.5 + r, .5, 2); i++) { g.beginPath(); g.arc(Q() * W, lerp(y0, y1, Q()), 2.4, 0, 7); g.fill(); g.stroke() } return }
    const hard = r > 10, L = hard ? 15 : r > 2 ? 11 : 8; g.strokeStyle = '#3f5d76'; g.lineCap = 'round'; g.lineWidth = hard ? 2.2 : 1.5; const dens = clamp(.14 + Math.sqrt(r) * .13, .14, .8);
    for (let X = 3; X < W + 60; X += 11) for (let y = y0 + Q() * 18; y < y1 - 4; y += L + 9 + Q() * 8) if (Q() < dens) { g.beginPath(); g.moveTo(X, y); g.lineTo(X + lean * L * .5, y + L); g.stroke() }
  },

  /* ---------- 1まいのけしき ----------
     o = {k, la, lo, cc 0〜10 か null, thin うす曇り, wet 雨か雪か, fog, r mm, t ℃, ws, deg, wet3 さっきまでの雨mm, seed, therm, rose, name} */
  scene(g, W, H, o) {
    const s = Ke.sun(o.k, o.la, o.lo), day = clamp((s.alt + 7) / 15, 0, 1), cc = o.cc, over = cc != null && cc >= 9, dull = over ? (o.thin ? .35 : 1) : 0, mix = (a, b, f) => { const p = hex(a), q = hex(b); return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], f)))})` };
    const gy = Math.round(H * .77), night = +(.62 * (1 - day)).toFixed(2), G = g.createLinearGradient(0, 0, 0, gy), low = s.alt > -7 && s.alt < 7 && !over; g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    G.addColorStop(0, mix('#22324a', dull ? '#c3d0da' : '#a9d2f0', day)); G.addColorStop(1, mix('#4a5f7c', dull ? '#dfe6ea' : low ? '#f7e3cf' : '#e9f4fb', day)); g.fillStyle = G; g.fillRect(0, 0, W, gy + 2);
    const R = Pic.rnd((o.seed || 1) + 31); if (day < .25 && !over) { g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(R() * W, R() * gy * .8, .7 + R() * .8, 0, 7); g.fill() } }
    /* 雲。空の 10 この場所のうち、雲量の数だけ雲を置く */
    const h = Math.round((T10.date(o.k) / 36e5) % 1e5), dark = o.wet ? clamp(.45 + Math.sqrt(o.r || 0) * .12, .45, 1) : over ? (o.thin ? .02 : .22) : .02, drift = o.ws ? h * 3 : 0;
    if (cc == null) { g.font = '13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; halo(g, '雲と天気の観測がない', W / 2, gy * .3, INK2) }
    else if (over) { Ke.deck(g, W, Math.round(gy * (o.thin ? .5 : .56)), 3, dark, night); if (!o.thin) for (let i = 0; i < 4; i++) Ke.puff(g, ((i * .27 + .1 + drift / W * .4) % 1.15) * W, gy * (.6 + (i % 2) * .08), W * .34, gy * .17, i + 40, dark * .9, night) }
    else if (cc > 0) { const S = [[.18, .34], [.66, .24], [.42, .52], [.9, .46], [.05, .58], [.55, .38], [.8, .62], [.3, .2], [.72, .44], [.12, .22]]; for (let i = Math.round(cc) - 1; i >= 0; i--) { const q = S[i], w = W * (.24 + (i * 37 % 10) / 70), X = ((q[0] * 1.2 + drift / W) % 1.2 - .1) * W; Ke.puff(g, X, gy * (q[1] + .12), w, w * .34, i + 1, dark, night) } }
    /* 山なみ・地面 */
    g.fillStyle = mix('#33485a', dull ? '#a8b8ae' : '#a7bfa5', day); g.beginPath(); g.moveTo(0, gy); for (let X = 0; X <= W; X += 12) g.lineTo(X, gy - H * (.055 + .035 * Math.sin(X / W * 7 + 1) + .02 * Math.sin(X / W * 17))); g.lineTo(W, gy); g.fill();
    g.fillStyle = mix('#3d4d35', '#a9bf88', day); g.fillRect(0, gy, W, H - gy); g.fillStyle = mix('#33412c', '#7c9460', day); g.fillRect(0, gy, W, 3);
    const z = clamp(H / 300, .62, 1.25), lit = day < .35, fy = gy + (H - gy) * .56, fx0 = W * .6, sch = Math.min(W * .3, 190 * z), hour = +o.k.slice(8);
    /* かげ（晴れ間があって太陽が出ているときだけ） */
    if (s.alt > 3 && cc != null && cc <= 8) { const L = Math.min(2.6, 1 / Math.tan(s.alt * Math.PI / 180)), sx = -Math.sin(s.az * Math.PI / 180) * L, sy = Math.cos(s.az * Math.PI / 180) * L * .3, sh = (X, Y, hh, w) => { g.fillStyle = g.strokeStyle = 'rgba(40,58,40,.34)'; g.beginPath(); if (w < 6) { g.moveTo(X, Y); g.lineTo(X + sx * hh, Y + sy * hh); g.lineWidth = w; g.lineCap = 'round'; g.stroke() } else { g.ellipse(X + sx * hh * .55, Y + sy * hh * .55, w * .75 + Math.abs(sx) * hh * .4, w * .24 + Math.abs(sy) * hh * .4, 0, 0, 7); g.fill() } }; sh(fx0, fy, 104 * z, 3.4 * z); sh(W * .47, fy + 12 * z, 30 * z, 7 * z); sh(W * .88, gy + 16 * z, 34 * z, 17 * z); sh(W * .95, gy + 24 * z, 30 * z, 15 * z) }
    if (o.wet3 > 1) { g.fillStyle = mix('#5b6f88', '#c4d6e2', day); g.strokeStyle = 'rgba(70,90,110,.5)'; g.lineWidth = 1; for (const [a, b, c] of [[.2, .8, 34], [.42, .9, 26], [.76, .8, 38]]) { g.beginPath(); g.ellipse(W * a, gy + (H - gy) * b, c * z, 5 * z, 0, 0, 7); g.fill(); g.stroke() } }
    Ke.school(g, W * .15, gy + 8 * z, sch, 50 * z, hour, lit); Ke.house(g, W * .74, gy + 5 * z, 30 * z, lit); Ke.house(g, W * .81, gy + 6 * z, 26 * z, lit); Ke.tree(g, W * .88, gy + 17 * z, 38 * z, lit); Ke.tree(g, W * .95, gy + 25 * z, 34 * z, lit); if (lit) { g.fillStyle = 'rgba(20,30,50,.2)'; g.fillRect(0, gy - 4, W, H) }
    if (o.wet) Ke.rain(g, W, gy * (o.r > 0 ? .5 : .62), H - 2, o.r || .1, o.ws >= .3 && o.deg != null ? -Math.sin(o.deg * Math.PI / 180) * clamp(o.ws / 6, .15, 1.3) : 0, h, o.t);
    Ke.person(g, W * .47, fy + 12 * z, 34 * z, o.wet); Ke.flag(g, fx0, fy, 104 * z, o.deg, o.ws, z);
    if (o.fog) { g.fillStyle = 'rgba(236,240,242,.6)'; g.fillRect(0, gy * .45, W, H) }
    if (o.therm) Ke.therm(g, 8, H * .1, H * .64, o.t); if (o.rose) Ke.rose(g, W - 48, H - 46, 38, o.deg, o.ws);
    if (o.name) { g.font = '700 14px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; halo(g, o.name, o.therm ? 78 : 10, 15, INK, 'rgba(255,255,255,.95)', 4.5) }
    g.restore(); return s;
  },

  /* ---------- 上から見た海と陸 ----------
     box=[北,南,西,東]。海岸線（COAST）の輪の中を陸としてぬる */
  land(g, m, sea = '#9cc3da', soil = '#b7ca98') {
    g.fillStyle = sea; g.fillRect(0, 0, m.W, m.H); const p = new Path2D(); for (const l of window.COAST) { let x = 0, y = 0; for (let i = 0; i < l.length; i += 2) { x += l[i]; y += l[i + 1]; const q = m.xy(y / 100, x / 100); i ? p.lineTo(...q) : p.moveTo(...q) } p.closePath() }
    g.fillStyle = soil; g.fill(p, 'evenodd'); g.strokeStyle = '#6d8459'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke(p); return p;
  },
};

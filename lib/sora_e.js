/* 空のようすの絵。丸い空（見上げた空ぜんぶ）・地上のけしき・上から見た風。
   雲の割合・太陽の位置・雨・風の強さと向き・気温・積もった雪は、わたされた値から決める。雲や木のこまかい形は、決まった乱数で付けた飾り
   丸い空は、面積がそのまま「空の何割か」になる写し方（等積）でかく */
'use strict';
const TAU = Math.PI * 2;
const Sora = {
  rnd(seed) { let s = Math.abs(seed) % 2147483647 || 1; for (let i = 0; i < 5; i++) s = s * 16807 % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647 },
  mix: (a, b, f) => { const v = c => c[0] === '#' ? hex(c) : c.match(/\d+/g).map(Number), p = v(a), q = v(b); return `rgb(${[0, 1, 2].map(i => Math.round(lerp(p[i], q[i], clamp(f, 0, 1))))})` },
  layer(w, h, d) { const c = el('canvas', { width: Math.round(w * d), height: Math.round(h * d) }), g = c.getContext('2d'); g.scale(d, d); return [c, g] },

  /* 太陽の高さと方位（°）。k は日本時間の10けた */
  sun(la, lo, k) {
    const d = (T10.date(k) - Date.UTC(2000, 0, 1, 12)) / 864e5 - 9 / 24, r = Math.PI / 180, g = (357.529 + .98560028 * d) * r, L = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r, e = 23.439 * r;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dc = Math.asin(Math.sin(e) * Math.sin(L)), H = ((18.697374558 + 24.06570982441908 * d) % 24 * 15 + lo) * r - ra, p = la * r;
    return { alt: Math.asin(Math.sin(p) * Math.sin(dc) + Math.cos(p) * Math.cos(dc) * Math.cos(H)) / r, az: (Math.atan2(-Math.sin(H), Math.tan(dc) * Math.cos(p) - Math.sin(p) * Math.cos(H)) / r + 360) % 360 };
  },
  /* 雲量の文字 → 割合。10- はわずかなすきま、0+ はわずかな雲 */
  part: cc => { const s = String(cc ?? '').replace(/[^\d+\-−]/g, ''), n = parseInt(s); return Number.isNaN(n) ? null : /0\+/.test(s) && n === 0 ? .03 : /10[-−]/.test(s) ? .97 : n / 10 },
  /* 高さと方位 → 丸い空の中の場所（中心が真上・ふちが地平線・上が北・左が東） */
  at: (alt, az) => { const r = Math.SQRT2 * Math.sin((90 - Math.max(alt, 0)) / 2 * Math.PI / 180), a = az * Math.PI / 180; return [-r * Math.sin(a), -r * Math.cos(a)] },

  /* 丸の集まり（雲のかたまり）を散らす。pos(Q) が場所の候補、size(x,y) が大きさ、tilt(x,y) が長い向き */
  flock(n, Q, pos, size, tilt, flat) {
    const L = [];
    for (let i = 0; i < n; i++) {
      let b = null, bd = -1; for (let k = 0; k < 9; k++) { const p = pos(Q), m = L.reduce((a, c) => Math.min(a, Math.hypot(c.x - p[0], c.y - p[1])), 9); if (m > bd) { bd = m; b = p } }
      const [x, y] = b, a = size(x, y) * (.65 + .7 * Q()), t0 = tilt(x, y), c = Math.cos(t0), s = Math.sin(t0), m = 6 + (Q() * 4 | 0), p = [];
      for (let j = 0; j < m; j++) { const t = clamp(-1 + 2 * (j + .5) / m + (Q() - .5) * .25, -1, 1), u = t * a, r = a * (.2 + .34 * (1 - t * t) * (.55 + .75 * Q())), v = flat ? -r * .75 + a * .1 : (j % 2 ? 1 : -1) * a * (.06 + .34 * Q()) * (1 - t * t); p.push([c * u - s * v, s * u + c * v, r]) }
      L.push({ x, y, a, p });
    }
    return L;
  },
  /* 面積が want（0〜1）になる大きさをさがす。cover(s) は大きさ s のときの割合 */
  fit(cover, want) { let a = .02, b = 7; for (let i = 0; i < 18; i++) { const m = Math.sqrt(a * b); cover(m) < want ? a = m : b = m } return Math.sqrt(a * b) },

  /* ---------- 丸い空 ----------
     o = {c:割合, dark:0〜1, thin, sun:{alt,az}, shine:true|false|null（日が当たっていたか）, rain, snow, seed} */
  disc(cv, W, o) {
    const g = fitCanvas(cv, W, W), rim = Sora.rim(W), R = W / 2 - rim, C = W / 2, d = Math.min(devicePixelRatio || 1, 2);
    g.save(); g.beginPath(); g.arc(C, C, R, 0, 7); g.clip(); g.translate(C, C); Sora.air(g, R, o);
    if (o.c > 0) g.drawImage(Sora.discClouds(R, d, o), -R, -R, 2 * R, 2 * R);
    const P = Sora.at(o.sun.alt, o.sun.az);
    if (o.thin && o.sun.alt > 0 && o.shine !== false) { const h = g.createRadialGradient(P[0] * R, P[1] * R, 0, P[0] * R, P[1] * R, R * .2); h.addColorStop(0, 'rgba(255,252,226,.98)'); h.addColorStop(.28, 'rgba(255,252,232,.8)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.beginPath(); g.arc(P[0] * R, P[1] * R, R * .2, 0, 7); g.fill() }
    const Q = Sora.rnd(o.seed + 7);
    if (o.snow) for (let i = 0, n = o.c > .85 ? 70 : 26; i < n; i++) { const a = Q() * 7, r = Math.sqrt(Q()) * R, z = 1.6 + r / R * 2.4; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, z, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#7d8f9c'; g.lineWidth = .8; g.stroke() }
    else if (o.rain) { g.strokeStyle = '#3f5d76'; g.lineCap = 'round'; const n = clamp(50 + o.rain * 9, 50, 170) * (o.c > .85 ? 1 : .4); for (let i = 0; i < n; i++) { const a = Q() * 7, r = Math.sqrt(Q()) * R, l = 3 + r / R * 15; g.lineWidth = .8 + r / R * .9; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a) * (r + l), Math.sin(a) * (r + l)); g.stroke() } }
    g.restore(); Sora.ground(g, C, R, rim, o);
  },
  rim: W => W < 260 ? 15 : 21,
  /* 空の色と太陽と星 */
  air(g, R, o) {
    const a = o.sun.alt, low = clamp((14 - a) / 14, 0, 1), night = clamp((-a - 1) / 6, 0, 1), P = Sora.at(a, o.sun.az), q = g.createRadialGradient(0, 0, 0, 0, 0, R), M = Sora.mix, two = (x, y) => { const s = M(x, y, night); return s };
    q.addColorStop(0, two(low ? '#6ba4d3' : '#5fa8df', '#1c2a45')); q.addColorStop(.65, two('#8fc3e8', '#25365a')); q.addColorStop(1, two(low > .4 ? '#d9dfe0' : '#c3e0f3', '#3b4d72')); g.fillStyle = q; g.fillRect(-R, -R, 2 * R, 2 * R);
    if (low && a > -8) { const h = g.createRadialGradient(P[0] * R, P[1] * R, 0, P[0] * R, P[1] * R, R * 1.1); h.addColorStop(0, `rgba(255,190,110,${.75 * low})`); h.addColorStop(.5, `rgba(255,214,170,${.4 * low})`); h.addColorStop(1, 'rgba(255,230,200,0)'); g.fillStyle = h; g.fillRect(-R, -R, 2 * R, 2 * R) }
    if (night > .5) { const Q = Sora.rnd(77); g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { const r = Math.sqrt(Q()) * R, t = Q() * 7; g.beginPath(); g.arc(Math.cos(t) * r, Math.sin(t) * r, .6 + Q() * .9, 0, 7); g.fill() } }
    if (a > -.5) { const x = P[0] * R, y = P[1] * R, s = R * .055, h = g.createRadialGradient(x, y, s * .8, x, y, s * 3); h.addColorStop(0, 'rgba(255,246,190,.85)'); h.addColorStop(1, 'rgba(255,246,190,0)'); g.fillStyle = h; g.beginPath(); g.arc(x, y, s * 3, 0, 7); g.fill(); g.beginPath(); g.arc(x, y, s, 0, 7); g.fillStyle = low > .4 ? '#ffd98a' : '#fff2ad'; g.fill(); g.strokeStyle = '#d9a94a'; g.lineWidth = 1.4; g.stroke() }
  },
  /* 雲のかたまりの並びと、割合に合う大きさ */
  plan(o, R) {
    const key = [o.c, o.thin, o.shine, o.seed, o.sun.alt.toFixed(1), o.sun.az.toFixed(0), Math.round(R)].join(); if (Sora.memo[key]) return Sora.memo[key];
    const Q = Sora.rnd(o.seed), c = o.c, full = c > .95, sun = Sora.at(o.sun.alt, o.sun.az), up = o.sun.alt > 0, n = full ? 26 : Math.round(lerp(4, 17, c)), f = r => lerp(1, .5, r * r), sz = full ? .3 : lerp(.17, .27, c);
    const L = Sora.flock(n, Q, q => { const r = Math.sqrt(q()) * .98, a = q() * 6.283; return [Math.cos(a) * r, Math.sin(a) * r] }, (x, y) => sz * f(Math.hypot(x, y)), (x, y) => Math.atan2(y, x) + Math.PI / 2 + (Q() - .5) * .7 * (1 - Math.hypot(x, y)), false);
    if (!full && up && o.shine === false && L.length) { let b = L[0]; for (const k of L) if (Math.hypot(k.x - sun[0], k.y - sun[1]) < Math.hypot(b.x - sun[0], b.y - sun[1])) b = k; b.x = sun[0]; b.y = sun[1]; b.p.push([0, 0, b.a * .5]) }
    /* 日が当たっていた時刻は、太陽の前をあけておく */
    const gap = up && o.shine === true && !o.thin && !full ? .085 : 0, grow = 1.7 / R;
    /* 雲の丸の半径。太陽にかかる丸はちぢめ、6割より小さくなるものはかかない。雲がちぎれていたら、いちばん大きいまとまりだけを残す（丸が1つだけ浮かないように） */
    const rad = (k, s) => {
      if (k.rs === s) return k.rr; const r = k.p.map(p => p[2] * s);
      if (gap) k.p.forEach((p, i) => { const m = Math.hypot(k.x + p[0] * s - sun[0], k.y + p[1] * s - sun[1]) - gap; if (m < r[i]) r[i] = m < r[i] * .6 ? 0 : m });
      const id = r.map(() => -1), G = []; r.forEach((v, i) => { if (!v || id[i] >= 0) return; const q = [i], n = G.length; let a = 0, c = 0; id[i] = n; while (q.length) { const e = q.pop(); a += r[e] ** 2; c++; r.forEach((w, j) => { if (w && id[j] < 0 && Math.hypot(k.p[e][0] - k.p[j][0], k.p[e][1] - k.p[j][1]) * s < (r[e] + w) * .85) { id[j] = n; q.push(j) } }) } G.push(c < 3 ? 0 : a) }); const b = G.indexOf(Math.max(...G)); r.forEach((v, i) => { if (id[i] !== b || !G[b]) r[i] = 0 });
      k.rs = s; return k.rr = r;
    };
    const put = (g, k, s, z, e) => { const q = rad(k, s); g.beginPath(); k.p.forEach((p, i) => { const x = k.x + p[0] * s, y = k.y + p[1] * s, r = q[i] + e; if (!q[i] || r <= 0) return; g.moveTo(x * z + r * z, y * z); g.arc(x * z, y * z, r * z, 0, 7) }); g.fill() };
    /* 10- のときの、わずかなすきま */
    const T = Q() * 3, tear = !full || c > .995 ? [] : Array.from({ length: 6 }, () => { const r = .25 + Q() * .55, a = Q() * 6.283; return [Math.cos(a) * r, Math.sin(a) * r, .12 + Q() * .1, .018 + Q() * .014, T + (Q() - .5) * .5] });
    const rip = (g, s, z, e) => { for (const t of tear) { g.beginPath(); g.ellipse(t[0] * z, t[1] * z, (t[2] * s + e) * z, (t[3] * s + e) * z, t[4], 0, 7); g.fill() } };
    const m = 110, [mc, mg] = Sora.layer(2 * m, 2 * m, 1); let tot = 0; for (let y = 0; y < 2 * m; y++) for (let x = 0; x < 2 * m; x++) if (Math.hypot(x + .5 - m, y + .5 - m) < m) tot++;
    const count = fn => { mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, 2 * m, 2 * m); mg.save(); mg.beginPath(); mg.arc(m, m, m, 0, 7); mg.clip(); mg.translate(m, m); mg.fillStyle = '#000'; fn(); mg.restore(); const D = mg.getImageData(0, 0, 2 * m, 2 * m).data; let k = 0; for (let i = 3; i < D.length; i += 4) k += D[i]; return k / 255 / tot };
    let s = 1.5; if (!full) s = Sora.fit(s => count(() => { for (const k of L) put(mg, k, s, m, grow) }), c); else if (tear.length) s = Sora.fit(s => count(() => rip(mg, s, m, 0)), 1 - c);
    const keys = Object.keys(Sora.memo); if (keys.length > 60) delete Sora.memo[keys[0]];
    return Sora.memo[key] = { L, s, put, rad, rip, tear, full, grow, sun, up };
  },
  memo: {},
  discClouds(R, d, o) {
    const { L, s, put, rad, rip, tear, full, grow, sun, up } = Sora.plan(o, R), [c, g] = Sora.layer(2 * R, 2 * R, d), night = clamp((-o.sun.alt - 1) / 6, 0, 1), dk = o.dark, Q = Sora.rnd(o.seed + 3), z = full ? 1.5 : s;
    const body = Sora.mix(Sora.mix('#ffffff', '#b4c0ca', dk), '#6c7a90', night * .85), line = Sora.mix(o.thin ? '#b9cbd8' : Sora.mix2(dk), '#4b5a72', night), soft = Sora.mix(o.thin ? '#e3edf4' : dk > .4 ? '#a3b1bd' : '#cdd8e0', '#5a687f', night);
    g.translate(R, R); if (full) { g.fillStyle = body; g.fillRect(-R, -R, 2 * R, 2 * R) } else { g.fillStyle = line; for (const k of L) put(g, k, s, R, grow) }
    for (const k of L) {
      g.fillStyle = soft; if (!o.thin) put(g, k, z, R, full ? .4 / R : -.1 / R); g.fillStyle = body; put(g, k, z, R, full || !o.thin ? -1.1 / R : 0);
      /* 太陽と反対のがわを暗く */
      let dx = up ? k.x - sun[0] : 0, dy = up ? k.y - sun[1] : 1; const l = Math.hypot(dx, dy) || 1, w = k.a * z * 1.15 * R; dx *= w / l; dy *= w / l; const x = k.x * R, y = k.y * R, q = g.createLinearGradient(x - dx, y - dy, x + dx, y + dy), v = o.thin ? .05 : .2 + dk * .28;
      q.addColorStop(0, 'rgba(88,106,124,0)'); q.addColorStop(.4, `rgba(88,106,124,${v * .25})`); q.addColorStop(1, `rgba(88,106,124,${v})`); g.fillStyle = q; put(g, k, z, R, -1.1 / R);
      if (!o.thin) { g.strokeStyle = `rgba(${night > .5 ? '60,72,92' : '104,125,143'},.42)`; g.lineWidth = 1.3; g.lineCap = 'round'; const rr = rad(k, z); for (const [i, p] of k.p.entries()) if (Q() < .4) { const a = Math.atan2(dy, dx) + (Q() - .5), r = rr[i] * R * .62; if (r < 5 || rr[i] < p[2] * z) continue; g.beginPath(); g.arc((k.x + p[0] * z) * R, (k.y + p[1] * z) * R, r, a - .75, a + .75); g.stroke() } }
    }
    if (o.thin) { g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round'; const t = Q() * 3; for (let i = 0; i < 26; i++) { const x = (Q() * 2 - 1) * R, y = (Q() * 2 - 1) * R, w = R * (.2 + Q() * .4); g.strokeStyle = i % 2 ? 'rgba(255,255,255,.5)' : 'rgba(150,178,200,.2)'; g.lineWidth = 2 + Q() * 5; g.beginPath(); g.moveTo(x - Math.cos(t) * w, y - Math.sin(t) * w); g.quadraticCurveTo(x + Math.sin(t) * 16, y - Math.cos(t) * 16, x + Math.cos(t) * w, y + Math.sin(t) * w); g.stroke() } g.globalCompositeOperation = 'source-over' }
    if (tear.length) { g.fillStyle = line; rip(g, s, R, 1.6 / R); g.globalCompositeOperation = 'destination-out'; rip(g, s, R, 0); g.globalCompositeOperation = 'source-over' }
    if (!o.thin) return c;
    const [c2, g2] = Sora.layer(2 * R, 2 * R, d); g2.globalAlpha = .84; g2.drawImage(c, 0, 0, 2 * R, 2 * R); return c2;
  },
  mix2: dk => dk > .4 ? '#6f8291' : '#8397a6',
  /* まわりの地面。木と家は内がわ（空のほう）へ立つ */
  ground(g, C, R, rim, o) {
    const Q = Sora.rnd(41), W = C * 2, white = o.lay > 0, night = o.sun.alt < -4; g.save(); g.beginPath(); g.arc(C, C, C - .5, 0, TAU); g.arc(C, C, R, 0, TAU, true); g.fillStyle = white ? '#eef2f4' : '#a9bd8c'; g.fill(); g.beginPath(); g.arc(C, C, C - .5, 0, TAU); g.arc(C, C, R + rim * .62, 0, TAU, true); g.fillStyle = white ? '#dfe6ea' : '#7c9460'; g.fill();
    for (let a = 0; a < 360; a += 6.2 + Q() * 5) {
      if (Math.min(Math.abs(((a + 45) % 90) - 45)) < 9) continue; g.save(); g.translate(C, C); g.rotate(a * Math.PI / 180); g.translate(0, -R); const s = rim * .7;
      if (Q() < .28) { g.fillStyle = '#fff'; g.strokeStyle = INK2; g.lineWidth = 1; g.beginPath(); g.rect(-s * .45, -s * 1.15, s * .9, s * .5); g.moveTo(-s * .62, -s * .65); g.lineTo(0, -s * .16); g.lineTo(s * .62, -s * .65); g.closePath(); g.fill(); g.stroke() }
      else { g.fillStyle = white ? '#6d8468' : '#54713f'; g.beginPath(); g.moveTo(0, -1); g.lineTo(s * .42, -s * 1.1); g.lineTo(-s * .42, -s * 1.1); g.fill() }
      g.restore();
    }
    if (night) { g.beginPath(); g.arc(C, C, C - .5, 0, TAU); g.arc(C, C, R, 0, TAU, true); g.fillStyle = 'rgba(18,28,56,.45)'; g.fill() }
    g.beginPath(); g.arc(C, C, R, 0, 7); g.strokeStyle = INK2; g.lineWidth = 1.2; g.stroke();
    g.font = `700 ${rim < 18 ? 12 : 15}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const r = R + rim * .5; for (const [t, x, y] of [['北', 0, -r], ['南', 0, r], ['東', -r, 0], ['西', r, 0]]) halo(g, t, C + x, C + y + 1, INK, 'rgba(255,255,255,.96)', 4);
    g.restore();
  },

  /* ---------- 地上のけしき（風を横から見た向き。風は左から右） ----------
     o は丸い空と同じ＋ {ws:風速, t:気温, wet:ここ3時間の雨, lay:積雪cm} */
  scene(cv, W, H, o, time = 0) {
    const g = fitCanvas(cv, W, H), k = [W, H, o.key].join(), G = Sora.geo(W, H); if (!cv.bg || cv.bg.k !== k) cv.bg = { k, c: Sora.back(W, H, o) };
    g.drawImage(cv.bg.c, 0, 0, W, H); Sora.move(g, G, o, time); if (o.sun.alt < -1) { g.fillStyle = `rgba(16,26,54,${clamp((-o.sun.alt - 1) / 6, 0, 1) * .42})`; g.fillRect(0, 0, W, H) }
  },
  geo(W, H) { const u = Math.min(H / 300, W / 560), y = H * .8; return { W, H, u, y, house: W * .105, pond: W * .285, pole: [W * .235, W * .52], tree: W * .435, bush: W * .575, flag: W * .7, man: W * .865 } },
  back(W, H, o) {
    const d = Math.min(devicePixelRatio || 1, 2), [c, g] = Sora.layer(W, H, d), G = Sora.geo(W, H), { u, y } = G, white = o.lay > 0, low = clamp((12 - o.sun.alt) / 12, 0, 1), sh = o.shine === true || (o.shine == null && !o.none && o.c < .85 && !o.rain && !o.snow), bright = sh && o.sun.alt > 2;
    const s = g.createLinearGradient(0, 0, 0, y); s.addColorStop(0, o.none ? '#dde2e5' : Sora.mix('#a9d3ef', '#c2cbd3', o.dark)); s.addColorStop(1, o.none ? '#eef1f2' : low > .5 ? '#f6e3cb' : Sora.mix('#eaf4fa', '#e3e8ec', o.dark));      /* none＝雲量の観測が無い。空は灰色のまま */ g.fillStyle = s; g.fillRect(0, 0, W, y);
    if (o.c > 0) Sora.strip(g, W, y * .8, o, d);
    /* 遠くの山 */
    g.fillStyle = white ? '#d3dce1' : '#a7b995'; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 8) g.lineTo(x, y - (16 + 10 * Math.sin(x / W * 7 + 1) + 6 * Math.sin(x / W * 17)) * u); g.lineTo(W, y); g.fill();
    g.fillStyle = white ? '#f7f9fa' : '#8fa671'; g.fillRect(0, y - 1, W, H); g.fillStyle = white ? '#e6ecef' : '#7c9460'; g.fillRect(0, y - 1, W, 3 * u); g.fillStyle = white ? '#eef1f2' : '#c8bb9a'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H - 15 * u); g.quadraticCurveTo(W * .5, H - 24 * u, W, H - 16 * u); g.lineTo(W, H); g.fill();
    /* 影 */
    if (bright) { g.fillStyle = 'rgba(40,60,40,.2)'; for (const [x, w] of [[G.house + 20 * u, 62], [G.tree + 16 * u, 58], [G.bush + 8 * u, 26], [G.flag + 12 * u, 20], [G.man + 9 * u, 20]]) { g.beginPath(); g.ellipse(x, y + 5 * u, w * u, 4.5 * u, 0, 0, 7); g.fill() } }
    /* 池 */
    g.beginPath(); g.ellipse(G.pond, y + 14 * u, 44 * u, 10 * u, 0, 0, 7); g.fillStyle = '#8db4cb'; g.fill(); g.strokeStyle = '#5b7f95'; g.lineWidth = 1.4; g.stroke();
    /* 家とえんとつ */
    const X = G.house, h = 44 * u, w = 66 * u; g.lineWidth = 1.6; g.strokeStyle = INK2; g.fillStyle = '#e9e4da'; g.beginPath(); g.rect(X + 10 * u, y - h - 40 * u, 11 * u, 30 * u); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.rect(X - w / 2, y - h, w, h); g.fill(); g.stroke();
    g.fillStyle = white ? '#fff' : '#8b8f92'; g.beginPath(); g.moveTo(X - w * .64, y - h); g.lineTo(X, y - h - 27 * u); g.lineTo(X + w * .64, y - h); g.closePath(); g.fill(); g.stroke(); g.fillStyle = o.sun.alt < -1 ? '#ffe9a0' : '#d4e3ec'; for (const a of [-22, 6]) { g.beginPath(); g.rect(X + a * u, y - 31 * u, 16 * u, 14 * u); g.fill(); g.stroke() }
    /* 水たまり */
    if (o.wet > 0 && !white) for (const [a, b] of [[.18, 30], [.52, 40], [.8, 32]]) { g.beginPath(); g.ellipse(W * a, H - 8 * u, b * u, 4.4 * u, 0, 0, 7); g.fillStyle = '#a9c3d2'; g.fill(); g.strokeStyle = '#6d8b9c'; g.lineWidth = 1.2; g.stroke() }
    return c;
  },
  /* けしきの空の雲。底が平らな形で、割合は雲量に合わせる */
  strip(g, W, H, o, d) {
    const Q = Sora.rnd(o.seed + 21), u = H / 200, full = o.c > .95, dk = o.dark, n = full ? 12 : Math.round(lerp(3, 9, o.c) * clamp(W / H / 3, .7, 1.7)), L = Sora.flock(n, Q, q => [q() * W, (.12 + q() * .82) * H], (x, y) => lerp(38, 62, 1 - y / H) * u, () => 0, true), T = Sora.mix('#ffffff', '#b4c0ca', dk);
    const put = (g, k, s, e) => { const B = k.y + k.a * .32 * s; g.save(); g.beginPath(); g.rect(-9, -9, W + 18, B + e + 9); g.clip(); g.beginPath(); for (const p of k.p) { const x = k.x + p[0] * s * 1.25, y = k.y + p[1] * s, r = p[2] * s * 1.15 + e; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7) } g.fill(); g.restore() };
    const [mc, mg] = Sora.layer(W / 4, H / 4, 1), cov = s => { mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, mc.width, mc.height); mg.scale(.25, .25); mg.fillStyle = '#000'; for (const k of L) put(mg, k, s, 1.7); const D = mg.getImageData(0, 0, mc.width, mc.height).data; let a = 0; for (let i = 3; i < D.length; i += 4) a += D[i]; return a / 255 / mc.width / mc.height };
    const s = full ? 1.6 : Sora.fit(cov, o.c), [c, x] = Sora.layer(W, H * 1.35, d); if (full) { const q = x.createLinearGradient(0, H * .6, 0, H * 1.35); q.addColorStop(0, T); q.addColorStop(1, Sora.mix(T, '#f4f7f9', .75)); x.fillStyle = q; x.fillRect(0, 0, W, H * 1.35) } else { x.fillStyle = o.thin ? '#b9cbd8' : Sora.mix2(dk); for (const k of L) put(x, k, s, 1.7) }
    for (const k of L.sort((a, b) => a.y - b.y)) { if (full) { x.fillStyle = o.thin ? '#d3e0e9' : Sora.mix2(dk); put(x, k, s, 1.2) } x.fillStyle = T; put(x, k, s, full ? 0 : 0); const t = k.y - k.a * .8 * s, b = k.y + k.a * .36 * s, q = x.createLinearGradient(0, t, 0, b), v = o.thin ? .08 : .26 + dk * .3; q.addColorStop(0, 'rgba(88,106,124,0)'); q.addColorStop(.35, `rgba(88,106,124,${v * .2})`); q.addColorStop(1, `rgba(88,106,124,${v})`); x.fillStyle = q; put(x, k, s, 0) }
    g.globalAlpha = o.thin ? .8 : 1; g.drawImage(c, 0, 0, W, H * 1.35); g.globalAlpha = 1;
  },
  /* 風で動くもの。time は秒 */
  move(g, G, o, time) {
    const { W, H, u, y } = G, ws = o.ws ?? 0, f = force(ws), hum = (p, k = 1) => Math.sin(time * k * 2.1 + p) * .6 + Math.sin(time * k * 3.7 + p * 2.3) * .4, blow = 1 - Math.exp(-ws / 6);   /* blow: 0（風が無い）〜1 */
    g.lineCap = g.lineJoin = 'round';
    /* 電線。風力6からゆれる */
    const [pa, pb] = G.pole, top = y - 112 * u; g.strokeStyle = '#6b655c'; for (const p of [pa, pb]) { g.lineWidth = 4 * u; g.beginPath(); g.moveTo(p, y); g.lineTo(p, top - 8 * u); g.stroke(); g.lineWidth = 3 * u; g.beginPath(); g.moveTo(p - 11 * u, top); g.lineTo(p + 11 * u, top); g.stroke() }
    g.lineWidth = 1.2; g.strokeStyle = '#4c5359'; const sw = f >= 6 ? (hum(1, 2.2) * (f - 4) * 1.6 + (f - 5) * 2) * u : 0; for (const q of [-9, 9]) { for (const [a, b] of [[-60 * u, pa], [pa, pb], [pb, W + 60 * u]]) { g.beginPath(); g.moveTo(a + q * u, top); g.quadraticCurveTo((a + b) / 2 + q * u + sw, top + 20 * u - Math.abs(sw) * .5, b + q * u, top); g.stroke() } }
    /* けむり */
    const cx = G.house + 15.5 * u, cy = y - 84 * u, n = Math.round(14 + Math.min(ws, 12) * 1.6), sp = .35 + ws * .1; const PF = []; let ex = cx, ey = cy; for (let i = 0; i < n; i++) { const a = (i + time * sp * 1.6) % n / n, t = a * 5.2, dx = Math.min(ws, 14) * t * 5.2 * u, dy = -t * 21 * u / (1 + ws * .22) - 3 * u, X = cx + dx + (f ? hum(i, .6) * a * 3 * u : hum(i) * 1.2 * u), Y = cy + dy + hum(i * 1.7) * Math.min(ws, 6) * a * u; PF.push([X, Y, (3.5 + a * (10 + Math.min(ws, 8) * .7) + (i % 3) * a * 1.6) * u]); if (Math.hypot(X - cx, Y - cy) > Math.hypot(ex - cx, ey - cy)) { ex = X; ey = Y } }
    for (const [c, e] of [['141,151,158', 1.3], ['236,239,241', 0]]) { const q = g.createLinearGradient(cx, cy, ex + .01, ey); q.addColorStop(0, `rgba(${c},.96)`); q.addColorStop(.5, `rgba(${c},.85)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); for (const p of PF) { g.moveTo(p[0] + p[2] + e, p[1]); g.arc(p[0], p[1], p[2] + e, 0, 7) } g.fill() }
    /* 池の波。風力5で波がしら */
    { const a = f >= 5 ? 3.4 + (f - 5) * .7 : f >= 2 ? .9 : .25; g.save(); g.beginPath(); g.ellipse(G.pond, y + 14 * u, 43 * u, 9.4 * u, 0, 0, 7); g.clip(); g.strokeStyle = f >= 5 ? '#fff' : '#d5e5ee'; g.lineWidth = (f >= 5 ? 2 : 1.2) * u; for (const q of [-4, 1, 6]) { g.beginPath(); for (let x = -46; x <= 46; x += 2) { const v = (x + time * (6 + ws * 2.4) * -1 + q * 9) / (f >= 5 ? 5 : 7), h = Math.pow(Math.abs(Math.sin(v)), f >= 5 ? .6 : 1); g[x > -46 ? 'lineTo' : 'moveTo'](G.pond + x * u, y + (14 + q - h * a) * u) } g.stroke() } g.restore() }
    /* 大きい木。葉は風力2から、大枝は6から、木全体は7から */
    const T = G.tree, lean = f >= 7 ? 15 + (f - 7) * 9 : f >= 6 ? 6 : f >= 4 ? 2 : 0, sway = f >= 7 ? 9 + (f - 7) * 3 : f >= 6 ? 3 : f >= 4 ? 1.2 : 0, bend = h => (lean + hum(0, .9 + blow) * sway) * h * h * u, leaf = f >= 6 ? 4 : f >= 5 ? 3 : f >= 3 ? 1.9 : f >= 2 ? 1 : 0;
    const bough = (hx, hy, r, i) => { const h = clamp(hy / 118, 0, 1), z = f >= 6 ? hum(i * 1.9, 1.3) * 3.2 : 0; return [T + hx * u + bend(h) + z * u + hum(i * 2.7, 2.6) * leaf * .45 * u, y - hy * u + hum(i * 1.3, 2.2) * leaf * .45 * u, r * u] };
    g.strokeStyle = '#6d5a44'; g.lineWidth = 11 * u; g.beginPath(); g.moveTo(T, y); g.quadraticCurveTo(T, y - 34 * u, T + bend(.55), y - 62 * u); g.stroke(); g.lineWidth = 5 * u; for (const [a, b, h] of [[-26, 82, .7], [24, 86, .72]]) { g.beginPath(); g.moveTo(T + bend(.3), y - 42 * u); g.lineTo(T + a * u + bend(h), y - b * u); g.stroke() }
    const LF = [[-36, 72, 17], [-24, 94, 20], [0, 108, 22], [24, 96, 20], [38, 74, 17], [15, 74, 20], [-13, 74, 20]], snowy = o.lay > 3, green = snowy ? '#8aa083' : '#7f9f5f', edge = snowy ? '#5a7156' : '#4d6a39', P = LF.map((p, i) => bough(...p, i)); for (const [c, e] of [[edge, 1.8], [green, 0]]) { g.fillStyle = c; g.beginPath(); for (const p of P) { g.moveTo(p[0] + p[2] + e, p[1]); g.arc(p[0], p[1], p[2] + e, 0, 7) } g.fill() }
    { const Q = Sora.rnd(9); g.strokeStyle = edge; g.lineWidth = 1.6 * u; for (let i = 0; i < 26; i++) { const p = P[i % 7], a = Q() * 6.28, r = Math.sqrt(Q()) * .85 * p[2], X = p[0] + Math.cos(a) * r + hum(i * 3.1, 3 + blow * 3) * leaf * u, Y = p[1] + Math.sin(a) * r + hum(i * 1.9, 3) * leaf * .5 * u, L = (3 + blow * 2.5) * u, q = lerp(1.2, .1, blow); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(q) * L, Y + Math.sin(q) * L); g.stroke() } if (snowy) { g.fillStyle = '#fff'; for (const i of [0, 1, 2, 3, 4]) { g.beginPath(); g.ellipse(P[i][0], P[i][1] - P[i][2] * .62, P[i][2] * .72, P[i][2] * .34, 0, 0, 7); g.fill() } } }
    /* 低い木。風力5から */
    { const B = G.bush, k = f >= 5 ? (f - 3) * 1.8 + hum(4, 1.8) * (1.6 + (f - 5) * .8) : hum(4, 2) * leaf * .25, q = [[-13, 9, 10], [0, 16, 12], [13, 9, 10]]; for (const [c, e] of [[edge, 1.8], [snowy ? '#94a88d' : '#6f9150', 0]]) { g.fillStyle = c; g.beginPath(); for (const p of q) { const X = B + p[0] * u + k * p[1] / 12 * u, Y = y - p[1] * u; g.moveTo(X + p[2] * u + e, Y); g.arc(X, Y, p[2] * u + e, 0, 7) } g.fill() } }
    /* 旗。風が弱いとたれ、風力3で開く */
    { const F = G.flag, tp = y - 150 * u, L = 58 * u, h = 36 * u, down = 1.3 * Math.exp(-Math.pow(ws / 3.6, 2)) + .02, wv = clamp((ws - .8) / 5, 0, 1), A = [], B = []; g.strokeStyle = '#5d6469'; g.lineWidth = 3.4 * u; g.beginPath(); g.moveTo(F, y); g.lineTo(F, tp - 6 * u); g.stroke(); g.beginPath(); g.arc(F, tp - 8 * u, 3.2 * u, 0, 7); g.fillStyle = '#5d6469'; g.fill(); let X = F, Y = tp; for (let i = 0; i <= 16; i++) { const s = i / 16; A.push([X, Y]); B.push([X - (1 - Math.cos(down)) * s * 6 * u, Y + h * (1 - .12 * s * (down > 1 ? 1 : 0))]); const q = down * (1 + (down > 1 ? .05 * Math.sin(s * 9) : 0)) + Math.sin(s * 7.5 - time * (3 + ws * 1.1)) * .55 * wv * (.35 + s); X += Math.cos(q) * L / 16; Y += Math.sin(q) * L / 16 }
      const path = (a, b) => { g.beginPath(); A.forEach((p, i) => { const q = B[i]; g[i ? 'lineTo' : 'moveTo'](lerp(p[0], q[0], a), lerp(p[1], q[1], a)) }); for (let i = 16; i >= 0; i--) g.lineTo(lerp(A[i][0], B[i][0], b), lerp(A[i][1], B[i][1], b)); g.closePath() }; g.fillStyle = '#fff'; path(0, 1); g.fill(); g.fillStyle = '#5a6b78'; path(.36, .64); g.fill(); g.strokeStyle = INK2; g.lineWidth = 1.6; path(0, 1); g.stroke() }
    /* 人 */
    Sora.man(g, G.man, y + 7 * u, u, o, f, ws, time, hum);
    /* 砂ぼこりと紙。風力4から。折れた小枝は8から */
    if (f >= 4 && !o.rain && !o.snow && !(o.lay > 0)) { const Q = Sora.rnd(5); for (let i = 0; i < 9 + f * 2; i++) { const p = Q(), X = ((p * W + time * ws * 13 * u) % (W + 60)) - 30, Y = y + (2 - Q() * 12 * (f - 2) * .5 + 6) * u; g.strokeStyle = 'rgba(150,128,92,.55)'; g.lineWidth = 1.5 * u; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + 9 * u, Y - 4 * u, X + 18 * u, Y - 1 * u); g.stroke() } }
    if (f >= 4 && !o.rain) for (let i = 0; i < 2; i++) { const X = ((i * .47 + .1) * W + time * ws * 11 * u) % (W + 60) - 30, Y = y - (26 + 22 * i + hum(i * 4, 1.4) * 12 + (f - 4) * 9) * u; g.save(); g.translate(X, Y); g.rotate(time * 3 + i); g.fillStyle = '#fff'; g.strokeStyle = INK2; g.lineWidth = 1.2; g.beginPath(); g.rect(-6 * u, -4 * u, 12 * u, 8 * u * Math.abs(Math.cos(time * 2 + i)) + 1); g.fill(); g.stroke(); g.restore() }
    if (f >= 8) for (let i = 0; i < 3; i++) { const X = (T + 40 * u + (i * 90 + time * ws * 9) * u) % (W + 40), Y = y - (70 - i * 18 + hum(i * 2, 1.3) * 9) * u; g.save(); g.translate(X, Y); g.rotate(time * 4 + i * 2); g.strokeStyle = '#6d5a44'; g.lineWidth = 2.4 * u; g.beginPath(); g.moveTo(-10 * u, 0); g.lineTo(9 * u, 0); g.moveTo(0, 0); g.lineTo(6 * u, -7 * u); g.stroke(); g.restore() }
    /* 雨と雪。かたむきは、落ちる速さと風速の比 */
    const Q = Sora.rnd(o.seed + 5); if (o.snow) { const m = Math.round(W / 9 * (.6 + Math.min(o.rain || 0, 3) * .35)); for (let i = 0; i < m; i++) { const v = .7 + Q() * .6, Y = (Q() * H + time * 34 * v * u) % H, X = ((Q() * W + time * ws * 13 * v * u + Math.sin(time * 1.5 + i) * 4) % (W + 10) + W + 10) % (W + 10) - 5; g.beginPath(); g.arc(X, Y, (1.6 + Q() * 1.5) * u, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#7d8f9c'; g.lineWidth = .8; g.stroke() } }
    else if (o.rain) { const m = Math.round(W / 9 * (.55 + Math.sqrt(Math.min(o.rain, 40)) * .42)), big = o.rain > 10, l = (big ? 15 : 10) * u, sl = Math.min(ws / 7, 1.6), k = 1 / Math.hypot(1, sl); g.strokeStyle = '#3f5d76'; g.lineWidth = big ? 2.2 : 1.4; for (let i = 0; i < m; i++) { const Y = (Q() * (H + 20) + time * 420 * u) % (H + 20) - 10, X = ((Q() * W + time * 420 * u * sl) % (W + 30) + W + 30) % (W + 30) - 15; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + l * sl * k, Y + l * k); g.stroke() } g.strokeStyle = '#5f7f93'; g.lineWidth = 1.2; for (const [a, i] of [[.18, 0], [.52, 1], [.8, 2]]) { const r = (time * 1.4 + i * .37) % 1; g.globalAlpha = 1 - r; g.beginPath(); g.ellipse(W * a + (i - 1) * 8 * u, H - 8 * u, (3 + r * 16) * u, (1 + r * 2.6) * u, 0, 0, 7); g.stroke() } g.globalAlpha = 1 }
  },
  /* 人。寒い日はコートとマフラー、暑い日は半そで。雨と雪の日はかさ */
  man(g, x, y, u, o, f, ws, time, hum) {
    const t = o.t ?? 18, cold = t < 11, hot = t >= 23, um = o.rain || o.snow, lean = f >= 7 ? -.2 - (f - 7) * .06 : f >= 6 ? -.09 : 0; g.save(); g.translate(x, y); g.rotate(lean); g.scale(u, u); g.lineWidth = 1.7; g.strokeStyle = INK2; g.lineCap = g.lineJoin = 'round';
    const stick = (w, c, ...p) => { for (const [ww, cc] of [[w + 3, INK2], [w, c]]) { g.lineWidth = ww; g.strokeStyle = cc; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.stroke() } g.lineWidth = 1.7; g.strokeStyle = INK2 };
    const skin = '#f3dcc4', coat = cold ? '#7b7468' : hot ? '#fff' : '#d9d2c3', trs = '#5c6670'; stick(6, hot ? skin : trs, [-4, -4], [-4, -24]); stick(6, hot ? skin : trs, [5, -4], [4, -24]); if (hot) { g.fillStyle = trs; g.beginPath(); g.rect(-9, -30, 18, 11); g.fill(); g.stroke() }
    g.fillStyle = '#4b4f52'; for (const a of [-6, 3]) { g.beginPath(); g.ellipse(a - .5, -2.5, 6, 3, 0, 0, 7); g.fill() }
    g.fillStyle = coat; g.beginPath(); g.moveTo(-9, -56); g.lineTo(9, -56); g.lineTo(cold ? 13 : 10, cold ? -20 : -27); g.lineTo(cold ? -13 : -10, cold ? -20 : -27); g.closePath(); g.fill(); g.stroke(); stick(5, hot ? skin : coat, [8, -52], [13, -40], [11, -30]);
    g.fillStyle = skin; g.beginPath(); g.arc(0, -66, 10, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#4a4038'; g.beginPath(); g.arc(0, -67, 10.4, Math.PI * .98, Math.PI * 2.12); g.quadraticCurveTo(4, -71, -10.4, -67); g.fill(); g.fillStyle = INK; for (const a of [-5.4, -.4]) { g.beginPath(); g.arc(a, -65, 1.2, 0, 7); g.fill() }
    if (cold) { const w = clamp(ws / 6, 0, 1), dn = 1.35 * (1 - w); g.fillStyle = '#e9ecee'; g.beginPath(); g.ellipse(0, -56, 10, 4.4, 0, 0, 7); g.fill(); g.stroke(); stick(5, '#e9ecee', [8, -56], [8 + Math.cos(dn) * 11, -56 + Math.sin(dn) * 11 + hum(2, 2) * w * 2], [8 + Math.cos(dn) * 21, -56 + Math.sin(dn) * 21 + hum(3, 2.4) * w * 4]) }
    if (um) { g.save(); g.translate(-10, -48); g.rotate(f >= 6 ? -.75 + hum(5, 2) * .06 : f >= 4 ? -.35 : -.05); g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 2); g.lineTo(0, -46); g.stroke(); g.lineWidth = 1.7; g.beginPath(); g.moveTo(-33, -34); g.quadraticCurveTo(-27, -62, 0, -63); g.quadraticCurveTo(27, -62, 33, -34); g.quadraticCurveTo(22, -40, 11, -34); g.quadraticCurveTo(0, -40, -11, -34); g.quadraticCurveTo(-22, -40, -33, -34); g.closePath(); g.fillStyle = o.lay > 0 && o.snow ? '#eef1f3' : '#8fa0ad'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(-11, -34); g.quadraticCurveTo(-9, -56, 0, -63); g.quadraticCurveTo(9, -56, 11, -34); g.stroke(); g.restore(); stick(5, hot ? skin : coat, [-8, -52], [-14, -44], [-10, -46]) } else stick(5, hot ? skin : coat, [-8, -52], [-13, -40], [-11, -30]);
    g.restore();
  },

  /* ---------- 上から見た風（吹き流しと方位） ----------
     deg＝風のふいてくる方位（無ければ null）, pick＝生徒がえらんだ番号 0〜15 */
  above(cv, W, o, time = 0, pick = null) {
    const g = fitCanvas(cv, W, W), C = W / 2, R = C - 3, ws = o.ws ?? 0, f = force(ws), P = (r, a) => [C + r * Math.sin(a), C - r * Math.cos(a)], rad = Math.PI / 180, white = o.lay > 0, k = W / 300;
    g.beginPath(); g.arc(C, C, R, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); const r0 = R - 46 * k; g.beginPath(); g.arc(C, C, r0, 0, 7); g.fillStyle = white ? '#eef2f4' : '#dbe5cb'; g.fill(); g.strokeStyle = LN; g.lineWidth = 1; g.stroke();
    if (pick != null && pick >= 0) { const a = pick * 22.5 * rad, w = 11.25 * rad; g.beginPath(); g.arc(C, C, R - 1, a - w - Math.PI / 2, a + w - Math.PI / 2); g.arc(C, C, r0, a + w - Math.PI / 2, a - w - Math.PI / 2, true); g.closePath(); g.fillStyle = INK; g.fill() }
    g.textAlign = 'center'; g.textBaseline = 'middle'; DIR16.forEach((n, i) => { const a = i * 22.5 * rad, big = i % 4 === 0, mid = i % 4 === 2, on = pick === i; g.fillStyle = g.strokeStyle = on ? '#fff' : INK; g.lineWidth = big ? 2 : 1; g.beginPath(); g.moveTo(...P(R - 2, a)); g.lineTo(...P(R - (big ? 10 : 7) * k, a)); g.stroke(); g.font = `${big ? '700 ' : ''}${Math.max(11, (big ? 19 : mid ? 13 : 11) * k)}px ${FONT}`; const p = P(r0 + 19 * k, a); if (big) g.fillText(n, ...p); else if (mid) g.fillText(n, ...p); else if (W > 250) { g.save(); g.translate(...p); g.rotate(a + (i > 4 && i < 12 ? Math.PI : 0)); g.fillText(n, 0, 0); g.restore() } });
    /* 吹き流し */
    const L = r0 * .93; g.strokeStyle = INK2; g.lineWidth = 1.2;
    if (o.deg == null || f === 0) { g.save(); g.translate(C, C); for (const [w, c] of [[13 * k, INK2], [10 * k, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(9 * k, 8 * k, -9 * k, 14 * k, 3 * k, 22 * k); g.stroke() } g.restore() }
    else {
      const a = (o.deg + 180 + Math.sin(time * 1.3) * 4 + Math.sin(time * 2.9) * 2.5) * rad, len = L * lerp(.45, 1, clamp(ws / 7, 0, 1)), n = 24, A = []; for (let i = 0; i <= n; i++) { const s = i / n, w = Math.sin(s * 9 - time * (3.5 + ws * .8)) * (9 - Math.min(ws, 9) * .45) * s * k, p = P(s * len, a); A.push([p[0] + w * Math.cos(a), p[1] + w * Math.sin(a)]) }
      const wd = s => lerp(14, 8, s) * k, nx = Math.cos(a), ny = Math.sin(a), poly = (i0, i1) => { g.beginPath(); for (let i = i0; i <= i1; i++) g[i > i0 ? 'lineTo' : 'moveTo'](A[i][0] + nx * wd(i / n), A[i][1] + ny * wd(i / n)); for (let i = i1; i >= i0; i--) g.lineTo(A[i][0] - nx * wd(i / n), A[i][1] - ny * wd(i / n)); g.closePath() };
      for (let i = 0; i < n; i += 4) { poly(i, i + 4); g.fillStyle = (i / 4) % 2 ? '#fff' : '#5a6b78'; g.fill(); } poly(0, n); g.strokeStyle = INK2; g.lineWidth = 1.6; g.stroke();
    }
    g.beginPath(); g.arc(C, C, 7 * k, 0, 7); g.fillStyle = '#5d6469'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
  },
};

/* 断面を「絵」にする。空気・雲・雨・地面を、子どもが見て分かる形で描く
   雲のてっぺん＝ひまわりの雲の温度から（観測）。雲の底・寒気の形・風＝計算。雨＝計算と、そばの観測の多いほう
   細かいもくもくの形は、決まった乱数で付けた飾り */
'use strict';
const Pic = {
  TOP: 12,
  /* 明るさ（0〜255）→ 温度℃。用意した事例の画像を作ったときの式を、もどす */
  /* いまのひまわり（気象庁の画像）の明るさ → 温度℃。2026-12 に、同じ時刻の生データと約98万画素をくらべて決めた */
  tempNow: v => 308.3 - .452 * v - 273.15,
  temp: v => 293 - 80 * Math.pow(Math.max(v, 0) / 255, 1 / .9) - 273.15,
  /* 線にそった雲のてっぺんの高さ km。雲が無い所は 0 */
  tops(r, img, box, now) {
    if (!img) return null;
    const c = Pic.cv || (Pic.cv = el('canvas')), W = img.width, H = img.height; c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const D = g.getImageData(0, 0, W, H).data, [n, s, w, e] = box, out = new Float32Array(r.N);
    for (let i = 0; i < r.N; i++) {
      const x = (r.lo[i] - w) / (e - w) * W, y = (n - r.la[i]) / (n - s) * H; let a = 0;
      for (let q = -1; q <= 1; q++) for (let u = -1; u <= 1; u++) a += D[(clamp(Math.round(y + q), 0, H - 1) * W + clamp(Math.round(x + u), 0, W - 1)) * 4];
      const T = (now ? Pic.tempNow : Pic.temp)(a / 9), nd = r.nd[i]; if (!nd.length || T > nd[0][1] - 9 - Math.max(0, nd[0][1] - 20) * .4) continue;   /* 暑い日は、晴れた地面と空気の温度の差が大きいので、境を広げる */
      let z = nd[nd.length - 1][0] + Math.min(1.2, Math.max(0, (nd[nd.length - 1][1] - T) / 6.5));
      for (let k = nd.length - 1; k > 0; k--) if (nd[k][1] <= T && nd[k - 1][1] > T) { z = lerp(nd[k - 1][0], nd[k][0], (nd[k - 1][1] - T) / (nd[k - 1][1] - nd[k][1])); break }
      out[i] = z;
    }
    return out;
  },
  /* 雲画像が無いとき: 計算の湿度から */
  topsRH(r) { const o = new Float32Array(r.N); for (let i = 0; i < r.N; i++) for (const n of r.nd[i]) if (n[0] > r.gz[i] + .2 && n[2] * esat(n[1]) / esatMix(n[1]) >= 90) o[i] = n[0]; return o },
  /* 寒気の上の面の高さ km（地面から見て、下ろした気温が境目をこえる所） */
  cold(r, mid) {
    return Float32Array.from({ length: r.N }, (_, i) => {
      const a = r.nd[i]; if (!a.length || a[0][1] + a[0][0] * 10 >= mid) return 0;
      for (let k = 1; k < a.length; k++) { const p = a[k - 1][1] + a[k - 1][0] * 10, q = a[k][1] + a[k][0] * 10; if (q >= mid) return lerp(a[k - 1][0], a[k][0], (mid - p) / (q - p)) }
      return a[a.length - 1][0];
    });
  },
  smooth(a, w) { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { let s = 0, n = 0; for (let j = Math.max(0, i - w); j <= Math.min(a.length - 1, i + w); j++) { s += a[j]; n++ } o[i] = s / n } return o },
  rnd(seed) { let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647 },

  /* 高さの目盛り。低い所ほど大きくかく（寒気はうすいので、そのままの比だと見えない） */
  f: z => Math.pow(clamp(z, 0, Pic.TOP) / Pic.TOP, .6), inv: f => Math.pow(clamp(f, 0, 1), 1 / .6) * Pic.TOP,

  /* w×h（論理ピクセル）に描いた canvas を返す。o = {r, mid, img, box, near:[{km,rain}], seed, cloud, wind} */
  draw(w, h, o) {
    const d = Math.min(devicePixelRatio || 1, 2), mk = () => { const c = el('canvas', { width: Math.round(w * d), height: Math.round(h * d) }), g = c.getContext('2d'); g.scale(d, d); return [c, g] };
    const [cv, x] = mk(), r = o.r, N = r.N, X = i => i / (N - 1) * w, Y = z => h * (1 - Pic.f(z)), I = px => clamp(Math.round(px / w * (N - 1)), 0, N - 1);
    const cold = o.pl === 2 ? new Float32Array(N) : Pic.smooth(Pic.cold(r, o.mid), 3), any = cold.some((v, i) => v > r.gz[i] + .15);
    /* 空と暖気 */
    const sky = x.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#d5e8f6'); sky.addColorStop(.45, any && !o.pl ? '#f3efec' : '#e9f3fa'); sky.addColorStop(1, any && !o.pl ? '#fcd9c4' : '#f6f9fb'); x.fillStyle = sky; x.fillRect(0, 0, w, h);
    /* 寒気 */
    const edge = [];
    if (any) {
      let on = false; x.fillStyle = '#cbe2f7';
      for (let i = 0; i < N; i++) { const k = cold[i] > r.gz[i] + .04; if (k && !on) { x.beginPath(); x.moveTo(X(i), h); edge.push([]) } if (k) { x.lineTo(X(i), Y(cold[i])); edge[edge.length - 1].push([X(i), Y(cold[i])]) } if (on && (!k || i === N - 1)) { x.lineTo(X(i), h); x.fill() } on = k }
    }
    /* 雨の強さ。観測所のそば（20 km まで）では、観測の値も見る */
    const rain = Float32Array.from(r.r); for (const s of o.near) { const c = s.km / r.km * (N - 1), hw = 20 / r.km * (N - 1); for (let i = Math.max(0, Math.ceil(c - hw)); i <= Math.min(N - 1, c + hw); i++) rain[i] = Math.max(rain[i], s.rain * (1 - Math.abs(i - c) / hw * .6)) }
    if (o.cloud) x.drawImage(Pic.clouds(w, h, d, mk, o, r, rain, X, Y, I), 0, 0, w, h);
    /* 寒気のふちは、雲の上からもう一度なぞる */
    for (const e of edge) if (e.length > 4) { x.beginPath(); e.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.lineJoin = x.lineCap = 'round'; x.lineWidth = 6; x.strokeStyle = 'rgba(255,255,255,.75)'; x.stroke(); x.lineWidth = 3.5; x.strokeStyle = '#2a78d6'; x.stroke() }
    /* 雨と雪 */
    const Q = Pic.rnd(o.seed + 99);
    for (let px = 3; px < w; px += 6) {
      const i = I(px), y0 = Y(r.gz[i] + .75), y1 = Math.min(Y(r.gz[i]), h - 6); if (rain[i] < .3 || Q() > .25 + Math.sqrt(rain[i]) * .25) continue;
      if (r.t2[i] < 1.5) { x.fillStyle = '#fff'; x.strokeStyle = '#7d8f9c'; x.lineWidth = .8; for (let y = y0 + Q() * 8; y < y1 - 2; y += 11) { x.beginPath(); x.arc(px + (Q() - .5) * 6, y, 2.3, 0, 7); x.fill(); x.stroke() } }
      else { x.strokeStyle = '#3f5d76'; x.lineCap = 'round'; x.lineWidth = rain[i] > 10 ? 2.4 : 1.5; const L = rain[i] > 10 ? 10 : 6; for (let y = y0 + Q() * 9; y < y1 - 3; y += L + 7) { x.beginPath(); x.moveTo(px, y); x.lineTo(px - L * .28, Math.min(y + L, y1 - 1)); x.stroke() } }
    }
    /* 地面と海。観測所の所に家、山に木 */
    const land = i => r.gz[i] > .008, gy = i => land(i) ? Math.min(Y(r.gz[i]), h - 16) : h - 15;
    for (let i = 0; i < N - 1; i++) { const y = gy(i), W = X(i + 1) - X(i) + 1; x.fillStyle = land(i) ? '#b3a585' : '#3f7ea3'; x.fillRect(X(i), y, W, h - y); if (land(i)) { x.fillStyle = '#7c9460'; x.fillRect(X(i), y, W, 4) } }
    for (let px = 14; px < w; px += 17) { const i = I(px); if (r.gz[i] > .3 && Q() < .75) { const y = gy(i) + 1, s = 5 + Q() * 3; x.fillStyle = '#54713f'; x.beginPath(); x.moveTo(px, y - s * 2); x.lineTo(px + s * .8, y); x.lineTo(px - s * .8, y); x.fill() } }
    for (const s of o.near) { const px = s.km / r.km * w, y = gy(I(px)) + 1; for (const [a, b] of [[-9, 8], [2, 10]]) { x.fillStyle = '#fff'; x.strokeStyle = INK2; x.lineWidth = 1.1; x.beginPath(); x.rect(px + a, y - b * .62, b, b * .62); x.moveTo(px + a - 1.5, y - b * .62); x.lineTo(px + a + b / 2, y - b * 1.15); x.lineTo(px + a + b + 1.5, y - b * .62); x.closePath(); x.fill(); x.stroke() } }
    /* 海と陸の名前。o.nm があればその名前（[名前, 0〜1の位置]）、無ければ広い所に「海」「陸」 */
    x.font = '700 12px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    if (o.nm) for (const [t, f] of o.nm) halo(x, t, f * w, h - 7.5, '#fff', 'rgba(20,40,56,.75)', 3); else { let a = 0; for (let i = 1; i <= N; i++) if (i === N || land(i) !== land(a)) { if (X(i - 1) - X(a) > 70) halo(x, land(a) ? '陸' : '海', (X(a) + X(i - 1)) / 2, h - 7.5, '#fff', 'rgba(20,40,56,.75)', 3); a = i } }
    /* 名札 */
    const lab = [];
    if (any) {
      let b = 0, bi = 0; for (let i = 0; i < N; i++) { const t = Y(r.gz[i]) - Y(cold[i]); if (X(i) > 64 && X(i) < w - 52 && cold[i] > r.gz[i] && t > b + .5) { b = t; bi = i } }
      if (b > 26) lab.push(['冷たい空気', X(bi), Y(r.gz[bi]) - Math.min(b * .32, 26)]);
      let wi = -1; for (let i = 0; i < N; i++) if (X(i) > 64 && X(i) < w - 76 && cold[i] <= r.gz[i] + .1 && (wi < 0 || Math.abs(i - N * .8) < Math.abs(wi - N * .8))) wi = i;
      if (wi >= 0 && !o.pl) lab.push(['あたたかい空気', X(wi), Y(r.gz[wi] + .5)]);
    }
    /* 空気の動き。太い矢印を少しだけ。上向きは、見えるように大きくかく */
    if (o.wind) {
      const put = [], fat = (px, z, m, c) => {
        let dx = m[3] * 2.7, dy = -m[4] * 1.1; const L = Math.hypot(dx, dy); if (L < 14) return; const k = clamp(L, 28, 78) / L; dx *= k; dy *= k; const cx = clamp(px, Math.abs(dx) / 2 + 6, w - Math.abs(dx) / 2 - 6), cy = clamp(Y(z), Math.abs(dy) / 2 + 8, h - 10);
        if (put.some(p => Math.abs(p[0] - cx) < 74 && Math.abs(p[1] - cy) < 34) || lab.some(l => Math.abs(l[1] - cx) < 62 + Math.abs(dx) / 2 && Math.abs(l[2] - cy) < 17)) return; put.push([cx, cy]); Pic.arrow(x, cx - dx / 2, cy - dy / 2, dx, dy, c);
      };
      const up = []; for (let i = 6; i < N - 6; i++) for (const z of [1.5, 2.5, 4, 6]) { const m = Pic.at(r.nd[i], r.gz[i] + z); if (m[4] >= 9) up.push([m[4], i, r.gz[i] + z, m]) }
      up.sort((a, b) => b[0] - a[0]); const u = []; for (const a of up) if (u.length < 3 && u.every(b => Math.abs(X(a[1]) - X(b[1])) > 95)) { u.push(a); fat(X(a[1]), a[2], a[3], any && !o.pl ? '#cf5a41' : '#59656e') }
      const n = Math.max(3, Math.round(w / 170));
      for (let a = 0; a < n; a++) { const i = I((a + .5) / n * w), g = r.gz[i], c = cold[i] > g + .35 ? cold[i] : 0; if (c) fat(X(i), g + (c - g) * .5, Pic.at(r.nd[i], g + (c - g) * .5), '#1f5fae'); const z = Math.max(c, g) + 1.3; fat(X(i), z, Pic.at(r.nd[i], z), any && !o.pl ? '#cf5a41' : '#59656e') }
    }
    x.font = '700 14px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [t, a, b] of lab) halo(x, t, a, b, INK, 'rgba(255,255,255,.95)', 4.5);
    return { cv, lab: [], any };
  },

  /* 雲だけの絵。外がわだけをもくもくさせ、中はなめらかにぬる */
  clouds(w, h, d, mk, o, r, rain, X, Y, I) {
    const [cv, x] = mk(), N = r.N, top = Pic.tops(r, o.img, o.box, o.now) || Pic.topsRH(r), base = new Float32Array(N), conv = new Float32Array(N), sp = Math.max(2, Math.round(45 / r.km * (N - 1)));
    for (let i = 0; i < N; i++) {
      if (rain[i] >= .8 && top[i] < 2.5) top[i] = 3;
      if (top[i] < r.gz[i] + .5) { top[i] = 0; continue }
      let b = top[i] - Math.max(.6, top[i] * .14);
      if (rain[i] >= .4) b = r.gz[i] + .8; else { let gap = 0; for (let z = top[i]; z > r.gz[i] + .5; z -= .25) { const n = Pic.at(r.nd[i], z); if (n[2] * esat(n[1]) / esatMix(n[1]) >= 86) { b = Math.min(b, z); gap = 0 } else if ((gap += .25) > 1.25) break } }
      base[i] = Math.max(b, r.gz[i] + .6);
      let lo = 99, hi = 0; for (let j = Math.max(0, i - sp); j <= Math.min(N - 1, i + sp); j++) { lo = Math.min(lo, top[j]); hi = Math.max(hi, top[j]) }
      conv[i] = clamp(Math.max((hi - lo - 2) / 4, (rain[i] - 5) / 8), 0, 1);
    }
    /* 25 km より細いすき間はうめ、15 km より細い雲は消す。雲の底はなだらかに */
    const run = (on, fn) => { let a = -1; for (let i = 0; i <= N; i++) { const k = i < N && (top[i] > 0) === on; if (k && a < 0) a = i; if (!k && a >= 0) { fn(a, i - 1); a = -1 } } }, wk = n => n * r.km / (N - 1);
    run(false, (p, q) => { if (p > 0 && q < N - 1 && wk(q - p + 1) < 25) for (let i = p; i <= q; i++) { const f = (i - p + 1) / (q - p + 2); top[i] = lerp(top[p - 1], top[q + 1], f); base[i] = lerp(base[p - 1], base[q + 1], f) } });
    run(true, (p, q) => { if (wk(q - p + 1) < 15) for (let i = p; i <= q; i++) top[i] = 0 });
    run(true, (p, q) => { const t = Pic.smooth(top.slice(p, q + 1), 2), w = Math.max(3, Math.round(35 / wk(1))), m = base.slice(p, q + 1), z = Math.max(1, Math.round(18 / wk(1))), b = Pic.smooth(Pic.smooth(m.map((_, i) => Math.min(...m.slice(Math.max(0, i - z), i + z + 1))), w), w); for (let i = p; i <= q; i++) { top[i] = t[i - p]; base[i] = Math.max(r.gz[i] + .45, Math.min(b[i - p], top[i] - .7)) } });
    const ts = Pic.smooth(top, 6), bs = Pic.smooth(base, 6);
    /* つながった雲ごとに、上・横・下のふちに丸を置く */
    const R = Pic.rnd(o.seed), cs = Pic.smooth(conv, 5), body = [], arcs = []; let a = -1; const st = [];
    for (let i = 0; i <= N; i++) { if (i < N && top[i]) { if (a < 0) a = i } else if (a >= 0) { st.push([a, i - 1]); a = -1 } }
    for (const [p, q] of st) {
      const T = i => Y(Math.min(top[clamp(i, p, q)], Pic.TOP - .5)), B = i => Y(base[clamp(i, p, q)]);
      if (X(q) - X(p) < 7) { body.push([X((p + q) / 2), (T(p) + B(p)) / 2, 11, 7]); continue }
      x.beginPath(); /* なか */ const path = new Path2D(); for (let i = p; i <= q; i++) path[i === p ? 'moveTo' : 'lineTo'](X(i), T(i) + 7); for (let i = q; i >= p; i--) path.lineTo(X(i), B(i) - 4); path.closePath(); body.push(path);
      for (let px = X(p); px <= X(q);) {
        const i = I(px), k = cs[i], H = B(i) - T(i), rx = lerp(24, 15, k) * (.75 + R() * .6), ry = Math.min(lerp(9, 14, k) * (.75 + R() * .6), Math.max(5, H * .5)); body.push([px, T(i) + ry * .75 + (R() - .3) * 4 * k, rx, ry]);
        if (H > 40 && R() < .5) arcs.push([px, T(i) + H * (.25 + R() * .45), rx * .9, ry * .8, k]);
        body.push([px, B(i) - 5, rx * .8, Math.min(6, H * .4)]); px += rx * .95;
      }
      /* 横のがけ（となりと高さが急にちがう所） */
      for (let i = p; i <= q; i++) { const l = i === p ? B(i) : T(i - 1), m = i === q ? B(i) : T(i + 1), v = Math.max(l, m), k = l > m ? -1 : 1; if (v - T(i) > 20) for (let y = T(i) + 12; y < v - 3; y += 13 + R() * 5) body.push([X(i) + k * 3, y, 11 + R() * 5, 10 + R() * 4]) }
    }
    const fill = (c, g) => { x.fillStyle = x.strokeStyle = c; x.lineWidth = g * 2; for (const b of body) { if (b instanceof Path2D) { x.fill(b); if (g) x.stroke(b) } else { x.beginPath(); x.ellipse(b[0], b[1], b[2] + g, b[3] + g, 0, 0, 7); x.fill() } } };
    fill('#8397a6', 1.8); fill('#ffffff', 0);
    /* 下ほど、雨が強いほど暗く */
    x.globalCompositeOperation = 'source-atop'; const dk = Pic.smooth(Pic.smooth(rain, 14), 14);
    for (let px = 0; px < w; px += 2) { const i = I(px); if (!top[i]) continue; const t = Y(Math.min(ts[i] || top[i], Pic.TOP)), b = Math.max(Y(bs[i] || base[i]), t + 8), g = x.createLinearGradient(0, t, 0, b), q = clamp(.16 + (b - t) / h * .35 + Math.sqrt(dk[i]) * .1, 0, .72); g.addColorStop(0, 'rgba(98,118,136,0)'); g.addColorStop(.35, `rgba(98,118,136,${q * .22})`); g.addColorStop(1, `rgba(88,106,124,${q})`); x.fillStyle = g; x.fillRect(px, 0, 2, h) }
    /* 中のもくもく（少しだけ） */
    x.lineWidth = 1.6; x.lineCap = 'round'; for (const [px, y, rx, ry, k] of arcs) { x.strokeStyle = 'rgba(104,125,143,.5)'; x.beginPath(); if (k > .35) x.ellipse(px, y, rx * .8, ry, 0, Math.PI * 1.05, Math.PI * 1.85); else { x.moveTo(px - rx, y); x.quadraticCurveTo(px, y - 4, px + rx, y) } x.stroke() }
    x.globalCompositeOperation = 'source-over'; return cv;
  },
  at(a, z) { if (z <= a[0][0]) return a[0]; for (let k = 1; k < a.length; k++) if (z <= a[k][0]) { const f = (z - a[k - 1][0]) / (a[k][0] - a[k - 1][0]); return a[k].map((v, j) => lerp(a[k - 1][j], v, f)) } return a[a.length - 1] },
  arrow(x, px, py, dx, dy, c) { const L = Math.hypot(dx, dy), a = Math.atan2(dy, dx); x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, -3.2); x.lineTo(L - 13, -3.2); x.lineTo(L - 13, -8.5); x.lineTo(L, 0); x.lineTo(L - 13, 8.5); x.lineTo(L - 13, 3.2); x.lineTo(0, 3.2); x.closePath(); x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.9)'; x.stroke(); x.fillStyle = c; x.fill(); x.restore() },
};

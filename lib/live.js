/* 好きな日の上空の値を Open-Meteo（元は NOAA の数値予報モデル GFS）から取りよせる。過去といまだけを出す（先の時刻は出さない） */
'use strict';
const Live = {
  LV: [1000, 950, 925, 900, 850, 700, 600, 500, 400, 300, 250], FROM: '2021-03-25', mem: {}, BOX: [46, 24, 122, 150],
  /* GFS（v16）の湿度は、0〜−20℃で水と氷をまぜ、それより低い所は氷に対する値。ERA5 や気球と同じ「水に対する湿度」にもどす。
     −35℃より冷たい所で湿度100%が出るうちは v16 の決め方。GFS の版が変わって出なくなったら、この直しは外す */
  ice(t) { const w = clamp((t + 20) / 20, 0, 1); return (w * esat(t) + (1 - w) * 6.112 * Math.exp(22.46 * t / (t + 272.62))) / esat(t) },
  api(ymd) {
    const d = (+T10.date(T10.now()) - +T10.date(ymd.replace(/-/g, '') + '00')) / 864e5;
    return d < 4 ? 'https://api.open-meteo.com/v1/forecast' : 'https://historical-forecast-api.open-meteo.com/v1/forecast';
  },
  async get(ymd, pts, vars) {
    const u = Live.api(ymd) + `?latitude=${pts.map(p => p[0].toFixed(2))}&longitude=${pts.map(p => p[1].toFixed(2))}&hourly=${vars}&start_date=${ymd}&end_date=${ymd}&timezone=Asia%2FTokyo&wind_speed_unit=ms&models=gfs_global`;
    if (Live.mem[u]) return Live.mem[u];
    let r; try { r = await fetch(u, { signal: AbortSignal.timeout(Live.WAIT || 12e4) }) } catch (x) { if (x.name === 'TimeoutError') throw new Error('2分待っても返事が来ない。用意してある事例を使う'); throw new Error('Open-Meteo につながらない。学校の回線で止められていることもある') }
    if (r.status === 429) {
      const s = (await r.text().catch(() => '')), w = /daily/i.test(s) ? '明日まで待つか' : /hourly/i.test(s) ? '1時間ほど待つか' : '1分ほど待つか';
      throw new Error('この回線で取りよせられる回数をこえた。' + w + '、用意してある事例を使う');
    }
    if (!r.ok) throw new Error('取りよせられなかった（' + r.status + '）');
    const j = await r.json(); return Live.mem[u] = Array.isArray(j) ? j : [j];
  },
  /* その日の、いままでの時刻 */
  hours(ymd) { const now = T10.now(), b = ymd.replace(/-/g, ''); return Array.from({ length: 24 }, (_, h) => b + String(h).padStart(2, '0')).filter(k => k <= now) },

  /* 地図用。2度おきの点を取り、なめらかにつないで 0.5度おきにする */
  async map(ymd) {
    const [n, s, w, e] = Live.BOX, ny = (n - s) / 2 + 1, nx = (e - w) / 2 + 1, pts = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) pts.push([n - 2 * j, w + 2 * i]);
    const d = await Live.get(ymd, pts, ['pressure_msl', 'temperature_2m', 'precipitation']);
    const t = Live.hours(ymd), NX = (nx - 1) * 4 + 1, NY = (ny - 1) * 4 + 1;
    const cr = (a, b, c, q, f) => b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - q + f * (3 * (b - c) + q - a)));
    const up = (name, ti) => {
      const g = (j, i) => d[clamp(j, 0, ny - 1) * nx + clamp(i, 0, nx - 1)].hourly[name][ti] ?? NaN, o = new Float32Array(NX * NY);
      for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
        const j = Math.min(y >> 2, ny - 2), i = Math.min(x >> 2, nx - 2), fy = y / 4 - j, fxx = x / 4 - i;
        const r = [-1, 0, 1, 2].map(q => cr(g(j + q, i - 1), g(j + q, i), g(j + q, i + 1), g(j + q, i + 2), fxx));
        o[y * NX + x] = cr(...r, fy);
      }
      return o;
    };
    const has = t.filter((_, ti) => d.every(p => p.hourly.pressure_msl[ti] != null));
    if (!has.length) throw new Error('この日の値がまだ無い');
    const M = has.map((_, ti) => ({ p: up('pressure_msl', ti), t2: up('temperature_2m', ti), r: up('precipitation', ti) }));
    return { live: true, box: Live.BOX, res: .5, nx: NX, ny: NY, t: has, sfc: (k, ti, i) => k === 'r' ? Math.max(0, M[ti].r[i] || 0) : M[ti][k][i], obs: {}, snd: {}, sat: [], section: null, title: ymd };
  },

  /* 線にそった18点の上空。返り値は section(時刻の番号, 列の数)。上下の風は5つの高さだけ取り、間はつなぐ（取りよせる量を減らすため） */
  async line(ymd, L) {
    const P = 18, lv = Live.LV, WL = [925, 850, 700, 500, 300], nl = lv.length, pts = Array.from({ length: P }, (_, i) => [lerp(L[0], L[2], i / (P - 1)), lerp(L[1], L[3], i / (P - 1))]);
    const v = ['temperature', 'relative_humidity', 'wind_speed', 'wind_direction'].flatMap(n => lv.map(p => `${n}_${p}hPa`)).concat(WL.map(p => `vertical_velocity_${p}hPa`), 'wind_speed_10m', 'wind_direction_10m', 'temperature_2m', 'pressure_msl', 'precipitation');
    const d = await Live.get(ymd, pts, v);
    return (ti, N) => {
      const q = blankSec(P, nl);
      d.forEach((o, i) => {
        const h = o.hourly, at = n => h[n][ti] ?? NaN;
        q.gz[i] = Math.max(0, o.elevation || 0) / 1000; q.t2[i] = at('temperature_2m'); q.p[i] = at('pressure_msl'); q.r[i] = Math.max(0, at('precipitation') || 0);
        { const s = at('wind_speed_10m'), a = at('wind_direction_10m') * Math.PI / 180; q.u10[i] = -s * Math.sin(a); q.v10[i] = -s * Math.cos(a) }
        let pz = 0, pp = q.p[i], pt = q.t2[i] + q.gz[i] * 6.5;                       /* 気圧と気温から、下から順に高さを積み上げる */
        lv.forEach((p, l) => {
          const t = at(`temperature_${p}hPa`), rh = at(`relative_humidity_${p}hPa`) * Live.ice(t), ws = at(`wind_speed_${p}hPa`), wd = at(`wind_direction_${p}hPa`) * Math.PI / 180, k = l * P + i;
          const e = esat(t) * rh / 100, tv = (t + 273.15) * (1 + .378 * e / p);
          pz += 287.05 / 9.80665 * (tv + pt + 273.15) / 2 * Math.log(pp / p) / 1000; pp = p; pt = tv - 273.15;
          q.t[k] = t; q.rh[k] = rh; q.u[k] = -ws * Math.sin(wd); q.v[k] = -ws * Math.cos(wd); q.z[k] = pz;
          if (p >= 1000) q.w[k] = 0; else { let j = WL.findIndex(a => a <= p); if (j < 0) j = WL.length - 1; const a = j ? WL[j - 1] : 1000, b = WL[j], wa = j ? at(`vertical_velocity_${a}hPa`) : 0, wb = at(`vertical_velocity_${b}hPa`); q.w[k] = lerp(wa, wb, clamp((a - p) / (a - b), 0, 1)) * 100 }
        });
      });
      const r = blankSec(N, nl);
      for (let i = 0; i < N; i++) {
        const f = i / (N - 1) * (P - 1), a = Math.min(f | 0, P - 2), b = f - a;
        r.la[i] = lerp(L[0], L[2], i / (N - 1)); r.lo[i] = lerp(L[1], L[3], i / (N - 1));
        for (const k of ['t2', 'p', 'r', 'gz', 'u10', 'v10']) r[k][i] = lerp(q[k][a], q[k][a + 1], b);
        for (const k of ['t', 'rh', 'u', 'v', 'z', 'w']) for (let l = 0; l < nl; l++) r[k][l * N + i] = lerp(q[k][l * P + a], q[k][l * P + a + 1], b);
      }
      return finSec(r, L);
    };
  },
};

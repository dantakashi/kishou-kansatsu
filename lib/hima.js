/* いまのひまわり（気象庁の画像タイル・約1日半前まで）を、緯度経度のまっすぐな地図に並べかえる */
'use strict';
const Hima = {
  B: 'https://www.jma.go.jp/bosai/himawari/data/satimg/', list: null, mem: {},
  /* 使える時刻の一覧（世界時 YYYYMMDDHHMMSS・10分おき） */
  async times() {
    if (Hima.list) return Hima.list;
    let r; try { r = await fetch(Hima.B + 'targetTimes_fd.json') } catch (_) { throw new Error('気象庁のひまわりにつながらない') }
    if (!r.ok) throw new Error('ひまわりの時刻表が開けない（' + r.status + '）');
    return Hima.list = (await r.json()).map(x => x.validtime);
  },
  /* 日本時間の10けた → 世界時の14けた */
  utc: k10 => new Date(+T10.date(k10) - 9 * 36e5).toISOString().slice(0, 13).replace(/[-T]/g, '') + '0000',
  /* 世界時の14けた → 日本時間の {k10, 分} */
  jst(v) { const d = new Date(Date.UTC(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8), +v.slice(8, 10) + 9, +v.slice(10, 12))); return { k: T10.of(d), min: d.getUTCMinutes(), d } },
  img: u => new Promise((ok, ng) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ng(new Error('ひまわりの画像が開けない')); i.src = u }),
  /* 1枚。box=[北,南,西,東]、幅 W px の canvas を返す（赤外・夜も写る） */
  async frame(v, box, W, z = 5, band = 'B13/TBB') {
    const key = [v, box, W, z, band].join(); if (Hima.mem[key]) return Hima.mem[key];
    const n = 2 ** z, X = lo => (lo + 180) / 360 * n, Y = la => (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n;
    const [N, S, w, e] = box, x0 = Math.floor(X(w)), x1 = Math.floor(X(e) - 1e-9), y0 = Math.floor(Y(N)), y1 = Math.floor(Y(S) - 1e-9);
    const m = el('canvas', { width: (x1 - x0 + 1) * 256, height: (y1 - y0 + 1) * 256 }), g = m.getContext('2d'), jobs = [];
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++)
      jobs.push(Hima.img(`${Hima.B}${v}/fd/${v}/${band}/${z}/${i}/${j}.jpg`).then(t => g.drawImage(t, (i - x0) * 256, (j - y0) * 256)));
    await Promise.all(jobs);
    const H = Math.round(W * (N - S) / ((e - w) * Math.cos((N + S) / 2 * Math.PI / 180))), o = el('canvas', { width: W, height: H }), q = o.getContext('2d');
    const sx = (X(w) - x0) * 256, sw = (X(e) - X(w)) * 256;
    for (let y = 0; y < H; y++) {
      const a = (Y(lerp(N, S, y / H)) - y0) * 256, b = (Y(lerp(N, S, (y + 1) / H)) - y0) * 256;
      q.drawImage(m, sx, a, sw, Math.max(b - a, .5), 0, y, W, 1);
    }
    return Hima.mem[key] = o;
  },
};

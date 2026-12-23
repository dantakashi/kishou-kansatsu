/* 海岸線の線をつないで、陸の形（Path2D）にする。大陸の南岸は手であらくかいた */
'use strict';
const MINAMI = [116, 22.9, 115.6, 22.7, 114.9, 22.5, 114.2, 22.5, 113.5, 22.2, 112.8, 22, 111.8, 21.6, 111, 21.5, 110.4, 21.2, 110.5, 20.5, 109.9, 20.3, 109.6, 21.5, 108.5, 21.7, 107.3, 21, 106.5, 20.4, 105.6, 19, 100, 19, 100, 56, 142, 56];      /* 海岸線の同梱が無い、大陸の南の海岸（Natural Earth をあらくした） */
function landOf(m) {
  if (m.land) return m.land; const p = new Path2D(), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) > .05, all = window.COAST.map(l => { let x = 0, y = 0; const o = []; for (let i = 0; i < l.length; i += 2) { x += l[i]; y += l[i + 1]; o.push([x / 100, y / 100]) } return o }), add = a => { a.forEach((q, i) => { const c = m.xy(q[1], q[0]); i ? p.lineTo(...c) : p.moveTo(...c) }); p.closePath() };
  const big = all.filter(a => a.length > 40 && far(a[0], a[a.length - 1])).sort((a, b) => a[0][0] - b[0][0]), cont = big.filter(a => a[0][0] < 141.4); for (const a of all) if (!cont.includes(a)) add(a);
  const s = []; for (let i = MINAMI.length - 2; i >= 0; i -= 2) s.push([MINAMI[i], MINAMI[i + 1]]); add([...cont.flat(), ...s]); return m.land = p;
}

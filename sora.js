'use strict';
shell('sora.html');
/* v: sora＝空  kaze＝風  shashin＝写真  namae＝雲の名前。ans は {観測所_時刻:{cc,wx,f,wd}} */
const S = { v: 'sora', st: null, tag: 'a', d: '', rows: [], k: '', ans: {}, cmp: false, ami: false, cells: {}, busy: false };
const WX5 = ['快晴', '晴れ', 'くもり', '雨', '雪'], TAG = ['a', 'k', 'r', 'c', 's'], SKY_MIN = -3;
const err = t => { $('#err').hidden = !t; $('#err').textContent = t || '' };
const cnum = cc => { const p = Sora.part(cc); return p == null ? null : p === .03 ? 0 : p === .97 ? 10 : Math.round(p * 10) };
/* 気象庁の天気のことば → 生徒のえらぶ5つ。5つに無いものは、そのことばのまま */
const kind = w => !w ? '' : /薄曇|曇|くもり/.test(w) ? 'くもり' : /みぞれ/.test(w) ? 'みぞれ' : /雪|ふぶき|あられ/.test(w) ? '雪' : /雨/.test(w) ? '雨' : /快晴/.test(w) ? '快晴' : /晴/.test(w) ? '晴れ' : w;
const wxJa = w => w === '曇' ? 'くもり' : w === '薄曇' ? 'くもり（薄曇）' : /しゅう雨/.test(w) ? '雨（しゅう雨）' : w || '—';
const hh = k => +k.slice(8, 10), ymd = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, md = d => `${+d.slice(4, 6)}月${+d.slice(6, 8)}日`;
const cur = () => S.rows.find(r => r.k === S.k), key = r => S.st.b + '_' + r.k, mine = (r = cur()) => S.ans[key(r)] = S.ans[key(r)] || {};
const narrow = () => innerWidth <= 900;

/* ---------- 観測の日 ---------- */
const home = () => window.SORA[Place.get()[2]] || window.SORA['47662'];
const row = (d, a) => ({ k: T10.add(d + '00', a[0]), t: a[1], rh: a[2], ws: a[3], wd: a[4], r: a[5], r3: a[6], sun: a[7], lay: a[8], wx: a[9], cc: a[10] });
function useDay(st, d, rows, tag) { Object.assign(S, { st, d, tag: tag || '', rows: rows.map(r => ({ ...r, s: Sora.sun(st.la, st.lo, r.k) })).filter(r => r.s.alt > SKY_MIN) }); if (!list().some(r => hh(r.k) === hh(S.k || '0000000009'))) S.k = (list()[0] || S.rows[0] || {}).k || ''; else S.k = list().find(r => hh(r.k) === hh(S.k || '0000000009')).k; dayList(); }
function openTag(tag, h) { const st = home(), t = [tag, ...TAG].find(q => st.d[q]); S.k = `${st.d[t][0]}${String(h ?? hh(S.k || '0000000009')).padStart(2, '0')}`; useDay(st, st.d[t][0], st.d[t][1].map(a => row(st.d[t][0], a)), t) }
/* いまの見方で使う時刻。空は雲量の観測がある時刻だけ */
const list = () => S.v === 'kaze' ? S.rows : S.rows.filter(r => cnum(r.cc) != null);
function dayList() { const s = $('#day'), st = home(), L = Object.entries(st.d).map(([t, v]) => [v[0], t]).sort(); s.replaceChildren(...L.map(([d, t]) => el('option', { value: t }, `${d.slice(0, 4)}年${md(d)}`))); if (S.tag) s.value = S.tag; else { s.prepend(el('option', { value: '' }, `${S.d.slice(0, 4)}年${md(S.d)}（${S.st.n}）`)); s.value = '' } }
/* 気象庁から1日ぶんを取りよせる */
async function fetchDay(st, d) {
  err(''); $('#dmsg').textContent = '取りよせている'; $('#go').disabled = true;
  try {
    const R = await JMA.day(st.p, st.b, 's', d), H = {}; for (const r of R) H[+r.k.slice(8, 10) || 24] = r; const rows = [];
    for (let h = 3; h <= 21; h += 3) { const r = H[h]; if (!r || r.ws == null) continue; rows.push({ k: r.k, t: r.t, rh: r.rh, ws: r.ws, wd: DIR16.indexOf(r.wd), r: r.r || 0, r3: [h - 2, h - 1, h].reduce((a, q) => a + (H[q] && H[q].r || 0), 0), sun: r.sun ?? null, lay: r.snow || 0, wx: r.wx || '', cc: r.cc || '' }) }
    if (!rows.length) throw new Error('この日の値がまだ無い');
    $('#dmsg').textContent = ''; close(); useDay(st, d, rows, '');
    if (S.v === 'sora' && !list().length) { $('#mob').hidden = false; no(st, d) } draw();
  } catch (x) { $('#dmsg').textContent = ''; err(x.message + '。用意してある日は、そのまま見られる') }
  $('#go').disabled = false;
}
function no(st, d) { $('#dmsg').replaceChildren(`${st.n}のこの日には、雲量の観測が無い。風は見られる。`, ...['47662', '47772'].filter(b => b !== st.b).map(b => el('button', { type: 'button', style: 'margin:4px 6px 0 0', on: { click: () => fetchDay(window.SORA[b], d) } }, window.SORA[b].n + 'の同じ日'))) }
const close = () => { $('#mob').hidden = true; $('#mo').setAttribute('aria-expanded', 'false') };
$('#mo').onclick = () => { const h = !$('#mob').hidden; $('#mob').hidden = h; $('#mo').setAttribute('aria-expanded', String(!h)); $('#dt').max = ymd(T10.now()) };
$('#go').onclick = () => { const v = $('#dt').value; if (!v) return; if (v > ymd(T10.now())) return err('今日より先の日は見られない'); fetchDay(home(), v.replace(/-/g, '')) };
$('#day').onchange = e => { if (e.target.value) { openTag(e.target.value); S.cmp = false; draw() } };

/* ---------- 観測の値 → 絵にわたす値 ---------- */
function look(r) {
  const L = S.rows.filter(q => cnum(q.cc) != null), i = S.rows.indexOf(r), near = L.length ? L.map(q => [Math.abs(S.rows.indexOf(q) - i), q]).sort((a, b) => a[0] - b[0]) : [], own = cnum(r.cc) != null, src = own ? [r] : near.filter(q => q[0] === (near[0] || [])[0]).map(q => q[1]);
  const c = src.length ? src.reduce((a, q) => a + Sora.part(q.cc), 0) / src.length : 0, wx = r.wx || (r.r > 0 ? '雨' : ''), snow = /雪|あられ|ふぶき|みぞれ/.test(wx) || (!r.wx && r.r > 0 && r.t < 1), rain = !snow && /雨|雷/.test(wx) && (r.r > 0 || /雨/.test(wx));
  const thin = !rain && !snow && (/薄曇/.test(wx) || (c >= .9 && r.sun >= .5)), shine = r.s.alt < 6 || r.sun == null ? null : r.sun >= .5 ? true : r.sun <= .1 && c >= .15 ? false : null;
  return { key: key(r), c, own, some: src.length > 0, none: !src.length, thin, shine, sun: r.s, rain: rain ? Math.max(r.r, .5) : 0, snow: snow ? 1 : 0, dark: rain ? clamp(.46 + .1 * Math.log1p(r.r), .46, .78) : snow ? .42 : thin ? 0 : c >= .9 ? (shine ? .1 : .36) : c * .12, ws: r.ws, deg: r.wd < 0 ? null : r.wd * 22.5, t: r.t, wet: r.r3, lay: r.lay, seed: (+r.k.slice(2) * 7 + +S.st.b * 13) % 2147483647 };
}

/* ---------- 共通の部品 ---------- */
const views = seg([['sora', '空'], ['kaze', '風'], ['shashin', '写真'], ['namae', '雲の名前']], 'sora', k => { setView(k) }); $('#views').append(views);
const ccSeg = f => seg(Array.from({ length: 11 }, (_, i) => [String(i), String(i)]), null, k => f(+k)), aCC = ccSeg(n => { mine().cc = n; S.why = ''; draw() }), aWX = seg(WX5.map(w => [w, w]), null, w => { mine().wx = w; S.why = ''; draw() }); $('#a-cc').append(aCC); $('#a-wx').append(aWX);
function rule() { const d = el('dialog', { style: 'width:460px' }); d.append(el('h2', {}, '天気の決め方'), el('table', { style: 'width:100%' }, el('tbody', {}, ...[['雨や雪がふっている', '雨・雪'], ['ふっていない　雲量 0〜1', '快晴'], ['ふっていない　雲量 2〜8', '晴れ'], ['ふっていない　雲量 9〜10', 'くもり']].map(([a, b]) => el('tr', {}, el('td', { style: 'text-align:left' }, a), el('td', { style: 'text-align:center;font-weight:700' }, b))))), el('p', { class: 'sub' }, '雲量は、空ぜんぶを10としたときの、雲の広さ。小学校では、雲量 0〜8 をまとめて「晴れ」という。'), el('button', { type: 'button', on: { click() { d.close() } } }, 'とじる')); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal() }
$('#b-rule').onclick = $('#b-rule2').onclick = rule;
$('.cmp', $('#v-sora')).onclick = $('.cmp', $('#v-kaze')).onclick = () => { S.why = list().some(r => ready(r)) ? '' : S.v === 'sora' ? '先に、雲量か天気を決める' : '先に、風力か風向を決める'; S.cmp = !S.why; draw() };
const ready = (r, v = S.v) => { const a = S.ans[key(r)] || {}; return v === 'sora' ? a.cc != null || a.wx : a.f != null || a.wd != null };
const COLS = { sora: [['雲量', a => a.cc ?? '—', r => cnum(r.cc)], ['天気', a => a.wx || '—', r => wxJa(r.wx)]], kaze: [['風向', a => a.wd == null ? '—' : a.wd < 0 ? 'なし' : DIR16[a.wd], r => force(r.ws) === 0 || r.wd < 0 ? 'なし' : DIR16[r.wd]], ['風力', a => a.f == null ? '—' : a.f === 10 ? '10以上' : a.f, r => force(r.ws)]] };
/* 表の中身。観測の値は、自分で決めた時刻だけに出す */
const cells = v => list().map(r => { const a = S.ans[key(r)] || {}; return { r, own: COLS[v].map(c => c[1](a)), obs: S.cmp ? COLS[v].map(c => ready(r, v) ? c[2](r) : '—') : null } });
function table(v) {
  const C = COLS[v]; return el('table', { class: 'tb' }, el('thead', {}, S.cmp ? el('tr', {}, el('th', {}), el('th', { colspan: C.length }, '自分'), el('th', { colspan: C.length, class: 'o' }, '観測')) : null, el('tr', {}, el('th', {}, '時刻'), ...C.map(c => el('th', {}, c[0])), ...(S.cmp ? C.map((c, i) => el('th', { class: i ? '' : 'o' }, c[0])) : []))),
    el('tbody', {}, ...cells(v).map(q => el('tr', { class: q.r.k === S.k ? 'on' : '', on: { click() { if (!Guide.r || (Guide.r.steps[Guide.i].use || []).includes('time')) { S.k = q.r.k; draw() } } } }, el('th', {}, hh(q.r.k) + '時'), ...q.own.map(t => el('td', {}, String(t))), ...(q.obs || []).map((t, i) => el('td', { class: i ? '' : 'o' }, String(t)))))));
}
/* 風の表は横にならべる（時刻が右へ進む） */
function wide(v) {
  const C = COLS[v], Q = cells(v), go = k => { if (!Guide.r || (Guide.r.steps[Guide.i].use || []).includes('time')) { S.k = k; draw() } }, line = (h, f, c) => el('tr', { class: c || '' }, el('th', {}, h), ...Q.map(q => el('td', { class: q.r.k === S.k ? 'on' : '', on: { click: () => go(q.r.k) } }, String(f(q)))));
  return el('table', { class: 'tb wd' }, el('thead', {}, el('tr', {}, el('th', {}, '時刻'), ...Q.map(q => el('th', { class: q.r.k === S.k ? 'on' : '', on: { click: () => go(q.r.k) } }, hh(q.r.k) + '時')))), el('tbody', {}, ...C.map((c, i) => line(c[0], q => q.own[i])), ...(S.cmp ? C.map((c, i) => line('観測の' + c[0], q => q.obs[i], i ? '' : 'o')) : [])));
}
/* 記録にのせる表の絵 */
function pic(head, rows, title) {
  const c = el('canvas'), rh = 34, cw = head.map((h, i) => Math.max(...[h, ...rows.map(r => r[i])].map(t => String(t).length)) * 17 + 22), W = cw.reduce((a, b) => a + b, 0) + 2, H = rh * (rows.length + 1) + 34, g = fitCanvas(c, W, H); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.textBaseline = 'middle'; g.font = '700 16px ' + FONT; g.fillText(title, 2, 14); g.textAlign = 'center';
  [head, ...rows].forEach((r, j) => { let x = 1; r.forEach((t, i) => { const y = 30 + j * rh; g.fillStyle = j ? '#fff' : '#f0f2f2'; g.fillRect(x, y, cw[i], rh); g.strokeStyle = '#b9bec1'; g.lineWidth = 1; g.strokeRect(x, y, cw[i], rh); g.fillStyle = INK; g.font = (j && i ? '' : '700 ') + '16px ' + FONT; g.fillText(String(t), x + cw[i] / 2, y + rh / 2 + 1); x += cw[i] }) }); return c;
}

/* ---------- 空 ---------- */
const topOf = e => e.getBoundingClientRect().top + scrollY, room = e => innerHeight - topOf(e);
const amiS = ck('あみをかける', false, v => { S.ami = v; draw() }); $('#amck').append(amiS);
const disk = (() => { const n = 160, M = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (Math.hypot(x + .5 - n / 2, y + .5 - n / 2) < n / 2) M[y * n + x] = 1; return Ami.cells(M, n, n) })();
const amiV = () => { const k = S.k && key(cur()); return S.cells[k] = S.cells[k] || Array(10).fill(0) };
function drawSky(anim) {
  const r = cur(), W = narrow() ? Math.min($('#v-sora').clientWidth - 22, 400) : clamp(room($('#v-sora')) - ($('[data-u=ami]').classList.contains('gh0') ? 78 : 112), 240, 470), c = $('#sky'); if (!r || !list().length) { const g = fitCanvas(c, W, W); g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 2, 0, 7); g.fillStyle = '#eef0f0'; g.fill(); g.fillStyle = INK2; g.font = '15px ' + FONT; g.textAlign = 'center'; g.fillText('雲量の観測が無い', W / 2, W / 2); return }
  const o = look(r); Sora.disc(c, W, o); S.o = o;
  if (S.ami) { const g = c.getContext('2d'), R = W / 2 - Sora.rim(W), q = W / 2 - R; g.save(); g.translate(q, q); Ami.draw(g, disk, amiV(), 2 * R, 2 * R, g => { g.beginPath(); g.arc(R, R, R, 0, 7); g.clip() }); g.restore() }
}
$('#sky').style.touchAction = 'pan-y';
$('#sky').addEventListener('click', e => { if (!S.ami || !cur()) return; const c = $('#sky'), b = c.getBoundingClientRect(), W = b.width, R = W / 2 - Sora.rim(W), x = (e.clientX - b.left - W / 2 + R) / 2 / R, y = (e.clientY - b.top - W / 2 + R) / 2 / R, i = Ami.hit(disk, x, y); if (i < 0) return; const v = amiV(); v[i] = (v[i] + 2) % 3; draw() });

/* ---------- 風 ---------- */
const FT = ['けむりが、まっすぐ上がる', 'けむりが、なびく', '木の葉が動く。顔に風を感じる', '軽い旗が開く。細い枝が動き続ける', '砂ぼこりが立つ。紙がまい上がる', '低い木がゆれる。池に波がしらが立つ', '大きい枝が動く。かさがさしにくい', '木全体がゆれる。歩きにくい', '小枝が折れる。風に向かって歩けない', 'かわらが、はがれる', '木が、根からたおれる（10以上）'];
$('#fl').append(...FT.map((t, i) => el('button', { type: 'button', 'data-f': i, 'aria-pressed': 'false', on: { click() { mine().f = i; S.why = ''; draw() } } }, el('b', {}, String(i)), el('span', {}, t))));
$('#dial').addEventListener('click', e => { if (Guide.r && !(Guide.r.steps[Guide.i].use || []).includes('wd')) return; const b = $('#dial').getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; if (Math.hypot(x, y) < b.width * .12) return; mine().wd = Math.round(((Math.atan2(x, -y) * 180 / Math.PI + 360) % 360) / 22.5) % 16; S.why = ''; draw() });
$('#dial').addEventListener('keydown', e => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault(); const a = mine(); a.wd = a.wd == null || a.wd < 0 ? 0 : (a.wd + d + 16) % 16; S.why = ''; draw() });
$('#nowd').onclick = () => { mine().wd = -1; draw() };
/* 天気図の記号。矢はふいてくるほうへ出し、矢ばねは丸から見て右、7からは左にも */
function symbol(g, x, y, wx, wd, f, s) {
  const r = 5.5 * s, st = 4.7 * s; g.strokeStyle = g.fillStyle = INK; g.lineWidth = 1.2 * s; g.lineCap = 'round';
  if (f > 0 && wd >= 0) { const a = (wd * 22.5 - 90) * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), n = Math.min(f, 6), L = r + (n + (f < 2 ? 1 : 0)) * st, barb = (d, q, long) => { const l = (long ? 8.6 : 6) * s, px = x + ux * d, py = y + uy * d; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (ux * .5 - uy * .87 * q) * l, py + (uy * .5 + ux * .87 * q) * l); g.stroke() }; g.beginPath(); g.moveTo(x + ux * r, y + uy * r); g.lineTo(x + ux * L, y + uy * L); g.stroke(); if (f === 1) barb(r + st, 1, false); else for (let i = 0; i < n; i++) barb(L - i * st, 1, i === 0); for (let i = 0; i < f - 6; i++) barb(L - i * st, -1, i === 0) }
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = wx === '雨' ? INK : '#fff'; g.fill(); if (!wx) g.setLineDash([2 * s, 2 * s]); g.stroke(); g.setLineDash([]); g.beginPath(); if (wx === '晴れ') { g.moveTo(x, y - r); g.lineTo(x, y + r) } else if (wx === 'くもり') g.arc(x, y, r * .5, 0, 7); else if (wx === '雪') for (const q of [0, 60, 120]) { const c = Math.cos(q * Math.PI / 180) * r, d = Math.sin(q * Math.PI / 180) * r; g.moveTo(x - c, y - d); g.lineTo(x + c, y + d) } g.stroke();
}

/* ---------- 全体 ---------- */
let t0 = 0, last = 0; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(time) {
  const r = cur(); if (!r || !['sora', 'kaze'].includes(S.v)) return; const o = look(r);
  if (S.v === 'sora') { const c = $('#sc1'), w = c.parentElement.clientWidth, H = narrow() ? 190 : clamp(room($('#v-sora')) - 196, 150, 300); Sora.scene(c, w, Math.min(H, w * .56), o, time) }
  else { const c = $('#sc2'), w = c.parentElement.clientWidth - 22, H = narrow() ? 215 : clamp(room($('#v-kaze')) - (S.cmp ? 266 : 206), 190, 350); Sora.scene(c, w, Math.min(H, w * .6), o, time); const p = $('#dial'); if (p.parentElement.clientWidth < 60) return; const W = Math.min(p.parentElement.clientWidth - 22, 284, narrow() ? 330 : Math.max(230, room($('#v-kaze')) - 150)), a = S.ans[key(r)] || {}; Sora.above(p, W, o, time, a.wd ?? null) }
}
function loop(ts) { requestAnimationFrame(loop); if (S.still || still || document.hidden || ts - last < 46 || $('dialog[open]')) return; last = ts; frame((ts - t0) / 1000) }
function draw() {
  for (const v of ['sora', 'kaze', 'shashin', 'namae']) $('#v-' + v).hidden = S.v !== v; views.set(S.v);
  const obs = S.v === 'sora' || S.v === 'kaze'; $('#bar').hidden = !!Guide.r && !obs; const L = list(), r = cur(); for (const q of ['#when', '#pl', '#tms', '#day', '#more']) $(q).hidden = !obs; src();
  if (S.v === 'shashin') return photo(); if (S.v === 'namae') return names();
  $('#when').textContent = r ? `${S.st.n}　${T10.ja(r.k)}` : S.st.n; $('#pl').textContent = away(); $('#tms').hidden = !L.length; $('#tms').replaceChildren(seg(L.map(q => [q.k, hh(q.k) + '時']), S.k, k => { S.k = k; draw() }));
  const a = r ? S.ans[key(r)] || {} : {}; $$('.cmpt').forEach(e => e.textContent = S.why || (!S.cmp ? '' : S.v === 'sora' ? '観測の雲量は、気象台の人が空を見上げて決めた値。' : '観測の風力は、風速計の値から決めた。'));
  if (S.v === 'sora') {
    aCC.set(String(a.cc ?? '')); aWX.set(a.wx || ''); amiS.firstChild.checked = S.ami; $('#amn').textContent = S.ami && r ? `雲のます ${Ami.sum(amiV())}` : ''; $('#amh').hidden = !S.ami; $('#sky').style.cursor = S.ami ? 'pointer' : '';
    $('#tb1').replaceChildren(table('sora')); $('#skc').textContent = L.length ? '見上げた空ぜんぶの絵（東と西が地図と逆になる）。雲の広さと太陽の場所は本物。雲の形は飾り。' : 'この日は雲量の観測が無いので、空の絵はかけない。'; drawSky();
  } else {
    const on = q => !$(q).classList.contains('gh0'), K = $('#v-kaze').classList; K.toggle('dk', on('.kd') && !on('.fc')); K.toggle('km', !!Guide.r && !$('#v-kaze .cmp').parentElement.classList.contains('gh0')); $('#v-kaze').style.gridTemplateColumns = 'minmax(0,1fr)' + (on('.fc') ? ' auto' : on('.kd') ? ' 0' : '') + (on('.kd') ? ' auto' : '');
    $$('#fl button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.f === a.f))); $('#wdn').textContent = a.wd == null ? '—' : a.wd < 0 ? 'なし' : DIR16[a.wd]; const o = r && look(r); $('#szc').textContent = '風の強さ・気温・雨は観測の値からかいた。家や木は飾りで、風はいつも左から右にかいてある。' + (r && !o.own ? o.some ? 'この時刻は雲量の観測が無いので、雲は前後の時刻からかいた。' : 'この日は雲量の観測が無いので、空は灰色のままにしてある。' : '');
    $('#tb2').replaceChildren(wide('kaze')); const g = fitCanvas($('#sym'), 110, 84); symbol(g, 55, 42, a.wx || (a.f != null || a.wd != null ? '' : ''), a.wd ?? -1, a.f ?? 0, 1.25);
  }
  frame(((last || 0) - t0) / 1000 || 1.7);
}
function setView(v) { S.v = v; S.why = ''; S.cmp = false; if (S.st && list().length && !list().includes(cur())) S.k = list().reduce((a, b) => Math.abs(hh(b.k) - hh(S.k)) < Math.abs(hh(a.k) - hh(S.k)) ? b : a).k; draw() }
/* えらんだ場所と、値を出している観測所がちがうわけ */
const away = () => { const p = Place.get()[3]; return p === S.st.n ? '' : `${p}では${S.st === home() ? '' : 'この日の'}雲量を観測していないので、${S.st.n}の値。` };
function src() {
  const A = (t, u) => el('a', { href: u, target: '_blank', rel: 'noopener' }, t), e = $('#src');
  if (S.v === 'shashin') e.replaceChildren('写真は、この端末の中だけで計算している。どこにも送らない。機械のぬり分けは、点ごとの色の青さを境の値とくらべただけのもの。');
  else if (S.v === 'namae') e.replaceChildren('写真は Wikimedia Commons から。切りぬいて、大きさを変えた。名前と見た目のちがいは、10種雲形による。空の雲は、いくつかの種類がまざっていたり、とちゅうの形だったりする。');
  else e.replaceChildren(A('気象庁（過去の気象データ検索）', 'https://www.data.jma.go.jp/stats/etrn/index.php'), `の値を加工して作成（${S.st.n}）。雲量・天気・風・雨・気温・積雪は観測の値。太陽の場所は、日時と緯度経度から計算した。雲・木・人の形は飾り。`);
}

/* ---------- 写真 ---------- */
const PH = { img: null, w: 0, h: 0, name: '', src: '', D: null, B: null, M: null, cells: [], v: Array(10).fill(0), cuts: [], lasso: null, cut: false, ami: false, eye: null, wx: '', t: .14, auto: null, warm: 0 };
const aEye = ccSeg(n => { PH.eye = n; photo() }), aWX2 = seg(WX5.map(w => [w, w]), null, w => { PH.wx = w; photo() }), amiP = ck('あみをかける', false, v => { PH.ami = v; photo() }); $('#a-eye').append(aEye); $('#a-wx2').append(aWX2); $('#amck2').append(amiP);
function setPhoto(im, name, credit) {
  const k = Math.min(1, 900 / Math.max(im.width, im.height)), c = el('canvas', { width: Math.round(im.width * k), height: Math.round(im.height * k) }); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  Object.assign(PH, { img: c, w: 320, h: Math.max(20, Math.round(320 * c.height / c.width)), name, src: credit || '', cuts: [], lasso: null, cut: false, ami: false, eye: null, wx: '', need: null, v: Array(10).fill(0) }); const q = el('canvas', { width: PH.w, height: PH.h }), g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, PH.w, PH.h); PH.D = g.getImageData(0, 0, PH.w, PH.h).data; PH.B = Ami.blue(PH.D); sky(true); photo();
}
/* 空の所の形。かこんで外した所をぬく */
function sky(reset) {
  const { w, h } = PH, q = el('canvas', { width: w, height: h }), g = q.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; for (const p of PH.cuts) { g.beginPath(); p.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](a[0] * w, a[1] * h)); g.closePath(); g.fill() } const D = g.getImageData(0, 0, w, h).data; PH.M = Uint8Array.from({ length: w * h }, (_, i) => D[i * 4 + 3] < 128 ? 1 : 0); PH.cells = Ami.cells(PH.M, w, h);
  const s = Ami.start(PH.B, PH.M); let n = 0, m = 0; for (let i = 0; i < w * h; i++) if (PH.M[i]) { n++; const r = PH.D[i * 4], b = PH.D[i * 4 + 2]; if (r > b * 1.06 && r > 70) m++ } PH.warm = n ? m / n : 0; PH.auto = s; if (reset || !PH.hand) { PH.t = s.t; PH.hand = false }
}
async function openFile(f) { if (!f) return; const u = URL.createObjectURL(f), i = new Image(); try { i.src = u; await i.decode(); err(''); setPhoto(i, f.name) } catch (_) { err('この写真は開けない。JPEG か PNG の写真をえらぶ') } URL.revokeObjectURL(u) }
for (const q of ['#f1', '#f2']) $(q).onchange = e => { openFile(e.target.files[0]); e.target.value = '' };
async function sample(i) { const p = window.SORAPIC[i], im = new Image(); im.src = p.src; await im.decode(); setPhoto(im, p.n, `見本の写真　撮影 ${p.by}（${p.lic}）`); $$('#smp button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))) }
const LD = {}, load = f => LD[f] = LD[f] || new Promise((ok, ng) => { const s = el('script', { src: f }); s.onload = () => ok(); s.onerror = () => { s.remove(); delete LD[f]; ng(new Error('見本を読みこめない')) }; document.head.append(s) });
async function openPhoto(i) { try { await load('data/sora_shashin.js'); if (!$('#smp').children.length) $('#smp').append(...window.SORAPIC.map((p, k) => el('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': `見本 ${k + 1}`, on: { click: () => sample(k) } }, el('img', { src: p.src, alt: '' })))); if (i != null || !PH.img) await sample(i ?? 0) } catch (x) { err(x.message) } }
function photo() {
  if (!PH.img) { openPhoto(); return }
  if (Guide.r) { const u = Guide.r.steps[Guide.i].use || []; if (u.includes('ami2') && u.includes('kikai') && PH.eye != null && PH.warm > .12) PH.need = Guide.i; $('[data-u=cut]').classList.toggle('gh0', !(u.includes('cut') || PH.need === Guide.i)) }      /* 機械の手順では、「かこんで外す」と文が出たときだけ、かこむボタンも出す */
  const { w, h } = PH, two = !$('#pnc').classList.contains('gh0') && PH.eye != null, full = $('#v-shashin').clientWidth, W0 = narrow() ? full - 22 : Math.min((full - 440) / (two ? 2 : 1) - 26, 640), Hm = narrow() ? 420 : Math.max(230, room($('#v-shashin')) - ($('#v-shashin .pr').classList.contains('gh0') ? 60 : 158)), k = Math.min(W0 / w, Hm / h), W = Math.round(w * k), H = Math.round(h * k); $('#pnc').hidden = !two; $('#v-shashin').classList.toggle('one', !two);
  const g = fitCanvas($('#pic'), W, H), hole = p => { g.beginPath(); p.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](a[0] * W, a[1] * H)) }; g.drawImage(PH.img, 0, 0, W, H);
  for (const p of PH.cuts) { hole(p); g.closePath(); g.fillStyle = 'rgba(236,238,238,.86)'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 1.2; g.stroke() }
  if (PH.ami && !PH.cut) Ami.draw(g, PH.cells, PH.v, W, H, g => { g.beginPath(); g.rect(0, 0, W, H); for (const p of PH.cuts) { p.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](a[0] * W, a[1] * H)); g.closePath() } g.clip('evenodd') });
  if (PH.lasso) for (const [c, l] of [['#fff', 6], [INK, 2.5]]) { hole(PH.lasso); g.strokeStyle = c; g.lineWidth = l; g.lineJoin = 'round'; g.stroke() }
  $('#pic').style.touchAction = PH.cut ? 'none' : 'pan-y'; $('#pic').style.cursor = PH.cut ? 'crosshair' : PH.ami ? 'pointer' : 'default'; $('#pcr').textContent = PH.cut ? '建物・木・地面を、指でぐるっとかこむ。かこんだ所は数えない。' : PH.src;
  aEye.set(String(PH.eye ?? '')); aWX2.set(PH.wx); amiP.firstChild.checked = PH.ami; $('#amn2').textContent = PH.ami ? `雲のます ${Ami.sum(PH.v)}` : ''; $('#b-cut').setAttribute('aria-pressed', String(PH.cut)); $('#b-cut').textContent = PH.cut ? 'かこみ終わり' : '空でない所をかこむ'; $('#b-cut').className = PH.cut ? 'pri' : ''; $('#b-un').hidden = !PH.cuts.length;
  const m = Ami.share(PH.B, PH.M, PH.t); PH.m = m * 10; $('#kbar').hidden = PH.eye == null; $('#kn').textContent = PH.eye == null ? '' : `雲 ${fx(PH.m)}`; $('#t').value = Math.round(PH.t * 100);
  $('#kmsg').textContent = PH.eye == null ? '先に、目で見た雲量を決める。' : PH.warm > .12 ? '赤っぽい色が多い。建物や地面が残っていたら、かこんで外す。夕方の写真なら、青さでは分けられないので、この数は合わない。' : PH.auto.top < .15 ? '青い所がほとんど無い。灰色の空か、くもりの空。目で見た数のほうを使う。' : PH.auto.top < .27 ? '青い所がうすい。うす雲と空を、まちがえやすい写真。' : '青さだけで分けている。うす雲や太陽のまわりは、まちがえやすい。境は動かせる。';
  if (two) { const s = PH.pc || (PH.pc = el('canvas')); s.width = w; s.height = h; Ami.paint(s.getContext('2d'), PH.D, PH.B, PH.M, w, h, PH.t); const q = fitCanvas($('#pnt'), W, H); q.imageSmoothingEnabled = true; q.drawImage(s, 0, 0, W, H) }
  $('#tb3').replaceChildren(el('table', { class: 'tb' }, el('thead', {}, el('tr', {}, ...['目で見た', 'あみ', '機械'].map(t => el('th', {}, t)))), el('tbody', {}, el('tr', {}, el('td', {}, String(PH.eye ?? '—')), el('td', {}, PH.v.some(Boolean) ? String(Ami.sum(PH.v)) : '—'), el('td', {}, PH.eye == null ? '—' : fx(PH.m))))));
}
drag($('#pic'), e => {
  if (!PH.img) return; const c = $('#pic'), b = c.getBoundingClientRect(), p = [clamp(e.x / b.width, 0, 1), clamp(e.y / b.height, 0, 1)];
  if (PH.cut) { if (e.type === 'down') PH.lasso = [p]; else if (e.type === 'move' && PH.lasso) PH.lasso.push(p); else if (e.type === 'up' && PH.lasso) { const l = PH.lasso; PH.lasso = null; let a = 0; l.forEach((q, i) => { const r = l[(i + 1) % l.length]; a += q[0] * r[1] - r[0] * q[1] }); if (Math.abs(a) / 2 > .003) { PH.cuts.push(l); PH.v = Array(10).fill(0); sky() } } else return; photo() }
  else if (PH.ami && e.type === 'up' && e.e.type === 'pointerup') { const i = Ami.hit(PH.cells, ...p); if (i >= 0) { PH.v[i] = (PH.v[i] + 2) % 3; photo() } }
});
$('#b-cut').onclick = () => { PH.cut = !PH.cut; photo() }; $('#b-un').onclick = () => { PH.cuts.pop(); PH.v = Array(10).fill(0); sky(); photo() }; $('#t').oninput = e => { PH.t = +e.target.value / 100; PH.hand = true; photo() };

/* ---------- 雲の名前 ---------- */
const TEN = ['巻雲', '巻積雲', '巻層雲', '高積雲', '高層雲', '乱層雲', '層積雲', '層雲', '積雲', '積乱雲'], NM = { L: null, i: 0, ans: {}, cmp: false, why: '' };
async function names() {
  if (!NM.L) { try { await load('data/sora_kumo.js'); NM.L = window.SORAKUMO } catch (x) { err('雲の写真を読みこめない'); return } if (S.v !== 'namae') return }
  const q = NM.L[NM.i], A = (t, u) => el('a', { href: u, target: '_blank', rel: 'noopener' }, t), W = narrow() ? $('#v-namae').clientWidth - 22 : clamp((room($('#v-namae')) - (NM.cmp ? 250 : 215)) * 4 / 3, 280, 600), im = el('img', { src: q.src, alt: '雲の写真', style: `width:${Math.round(W)}px;height:${Math.round(W * .75)}px;display:block` });
  $('#nb').replaceChildren(im); $('#ncr').replaceChildren(`写真${NM.i + 1}　撮影 ${q.by}（`, q.lu ? A(q.lic, q.lu) : q.lic, '・', A('出どころ', q.u), '）'); $('#ncr').style.maxWidth = W + 'px';
  $('#nms').replaceChildren(...NM.L.map((p, i) => el('button', { type: 'button', 'aria-pressed': String(i === NM.i), 'aria-label': `写真${i + 1}`, on: { click() { NM.i = i; names() } } }, el('img', { src: p.src, alt: '' }), el('span', {}, NM.ans[i] || '—'), NM.cmp ? el('span', { class: 'o' }, NM.ans[i] ? p.n : '—') : null))); $('#nms').style.maxWidth = W + 'px';
  $('#nq').replaceChildren(el('div', { class: 'fl nm' }, ...TEN.map(n => { const p = NM.L.find(p => p.n === n); return el('button', { type: 'button', 'aria-pressed': String(NM.ans[NM.i] === n), on: { click() { NM.ans[NM.i] = n; NM.why = ''; names() } } }, el('b', {}, n, el('i', {}, p.y)), el('span', { class: 'h' }, p.h), el('span', {}, p.t)) }))); $('#nwhy').textContent = NM.why || (NM.cmp ? '写真の下の2つめの名前は、写真をとった人が付けた名前。' : '');
}
$('#ncmp').onclick = () => { NM.cmp = Object.keys(NM.ans).length > 0; NM.why = NM.cmp ? '' : '先に、写真の雲の名前をえらぶ'; names() };
async function recNames() {
  if (!NM.L) return; const im = await Promise.all(NM.L.map(async p => { const i = new Image(); i.src = p.src; await i.decode(); return i })), c = el('canvas'), g = fitCanvas(c, 1180, 480); g.fillStyle = '#fff'; g.fillRect(0, 0, 1180, 480); g.fillStyle = INK; g.textBaseline = 'alphabetic';
  im.forEach((m, i) => { const x = i % 5 * 236, y = (i / 5 | 0) * 240; g.drawImage(m, x + 3, y + 3, 230, 172); g.font = '700 18px ' + FONT; g.fillText(`${i + 1}　${NM.ans[i] || '—'}`, x + 6, y + 198); if (NM.cmp && NM.ans[i]) { g.font = '15px ' + FONT; g.fillText(`写真の題の名前　${NM.L[i].n}`, x + 6, y + 220) } });
  record({ title: '雲の名前', lines: [], images: [c], src: '写真: ' + NM.L.map((p, i) => `${i + 1} ${p.by}（${p.lic}）`).join('、') + '。Wikimedia Commons。切りぬいて、大きさを変えた。', file: '雲の名前' });
}

/* ---------- 記録 ---------- */
const copy = c => { const o = el('canvas', { width: c.width, height: c.height }), g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0); return o };
function rec() {
  if (S.v === 'shashin') { if (!PH.img) return; return record({ title: '写真で雲量を決める', lines: [`目で見た雲量 ${PH.eye ?? '—'}　あみで数えた雲量 ${PH.v.some(Boolean) ? Ami.sum(PH.v) : '—'}　機械のぬり分け ${PH.eye == null ? '—' : fx(PH.m)}（境 ${Math.round(PH.t * 100)}）　天気 ${PH.wx || '—'}`], images: [copy($('#pic')), $('#pnc').hidden || PH.eye == null ? null : copy($('#pnt'))], src: PH.src || '写真は自分でとったもの。', file: '空の写真' }) }
  if (S.v === 'namae') return recNames();
  const r = cur(); if (!r) return; frame(1.7); const C = cells(S.v), H = ['時刻', ...COLS[S.v].map(c => c[0]), ...(S.cmp ? COLS[S.v].map(c => '観測の' + c[0]) : [])], tb = pic(H, C.map(q => [hh(q.r.k) + '時', ...q.own, ...(q.obs || [])]), '自分で決めた値' + (S.cmp ? 'と、気象庁の観測' : ''));
  record({ title: `${S.v === 'sora' ? '空のようす' : '風のようす'}　${S.st.n}　${T10.ja(r.k)}`, lines: [], images: S.v === 'sora' ? [copy($('#sky')), copy($('#sc1')), tb] : [copy($('#sc2')), copy($('#dial')), tb], src: $('#src').textContent + away(), file: `${S.v === 'sora' ? '空' : '風'}_${S.st.n}_${r.k}` });
}
$('#rec').onclick = rec;

/* ---------- おすすめ ---------- */
async function set(s) {
  if (s.v) { if (S.v !== s.v) { S.v = s.v; S.cmp = false } } S.why = '';
  if (s.d) { if (S.tag !== s.d || S.st !== home()) openTag(s.d, 9); S.want = s.d } if (s.h != null) {
    const L = list(), day = L.filter(r => hh(r.k) >= 9 && hh(r.k) <= 15), i = L.indexOf(cur()), mid = r => Math.abs(cnum(r.cc) - 5.5);       /* mid＝雲量がはしでない時刻  next＝まだ決めていない時刻 */
    const q = s.h === 'mid' ? day.reduce((a, b) => mid(b) < mid(a) ? b : a, day[0]) : s.h === 'next' ? (ready(cur()) ? [...L.slice(i + 1), ...L.slice(0, i)].find(r => !ready(r)) || cur() : cur()) : L.find(r => hh(r.k) === s.h); if (q || L[0]) S.k = (q || L[0]).k;
  } if (s.n != null) NM.i = s.n; if (s.ami != null) S.ami = PH.ami = s.ami; if (s.cut != null) PH.cut = s.cut;
  if (S.v === 'shashin') await openPhoto(s.p != null && !PH.img ? s.p : PH.img ? null : 0); draw();
}
addEventListener('place', () => { openTag(S.want || S.tag || 'a'); S.cmp = false; draw() });
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(draw, 60) });
openTag('a', 9);
(async () => { const q = new URL(location).searchParams, v = q.get('v'); if (['sora', 'kaze', 'shashin', 'namae'].includes(v)) S.v = v; await Guide.run({ set, rec }); draw(); requestAnimationFrame(t => { t0 = t - 1700; loop(t) }) })();

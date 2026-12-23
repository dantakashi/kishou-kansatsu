/* おすすめの進行役と、場所えらび。
   ページは最後に Guide.run({ set: async s => {…}, rec: () => {…} }) を1回呼ぶ。
   ?r=おすすめの番号 が付いていれば、手順を1つずつ出し、その手順で使う操作（data-u="名前"）だけを見せる。
   data-u の付いていない部品は、いつも見える。 */
'use strict';
const Place = {
  def: ['東京都', '44', '47662', '東京', 35.692, 139.75],
  get() { const b = store.get('place', null); return (window.KEN || []).find(k => k[2] === b) || Place.def },
  chosen: () => !!store.get('place', null),
  set(b) { store.set('place', b); $$('.plc b').forEach(e => { e.textContent = Place.get()[3] }); dispatchEvent(new CustomEvent('place', { detail: Place.get() })) },
  /* 県をえらぶ窓。えらんだら true */
  ask() {
    if (!window.KEN) return Promise.resolve(false);
    return new Promise(ok => {
      const d = el('dialog', { class: 'plcd' }), now = Place.get()[2]; let done = false;
      d.append(el('h2', {}, '自分の県をえらぶ'),
        el('div', { class: 'kens' }, ...KEN.map(k => el('button', { type: 'button', 'aria-pressed': String(k[2] === now && Place.chosen()), on: { click() { done = true; Place.set(k[2]); d.close() } } }, k[0].replace(/[都府県]$/, '')))),
        el('p', { class: 'sub' }, 'えらんだ県は、この端末だけにおぼえておく。'), el('button', { type: 'button', on: { click() { d.close() } } }, 'とじる'));
      d.addEventListener('close', () => { d.remove(); ok(done) }); document.body.append(d); d.showModal();
    });
  },
};
const Guide = {
  r: null, i: 0, tool: null, box: null,
  list: page => (window.RECIPES || []).filter(r => !page || r.page === page).sort((a, b) => a.no - b.no),
  url: r => `${r.page}?r=${r.id}`,
  async run(tool) {
    Guide.tool = tool; const q = new URL(location).searchParams.get('r'), page = location.pathname.split('/').pop() || 'index.html';
    $('header.top').append(el('button', { class: 'plc', type: 'button', on: { click: () => Place.ask() } }, '場所 ', el('b', {}, Place.get()[3])));
    Guide.r = Guide.list().find(r => r.id === q && r.page === page) || null;
    if (!Guide.r) {                                          /* 自由に使うとき: このページのおすすめを1行で出す */
      const L = Guide.list(page); if (L.length) $('main').prepend(el('div', { class: 'gdl noprint' }, el('b', {}, 'おすすめ'), ...L.map(r => el('a', { href: Guide.url(r) }, r.title))));
      document.body.classList.add('free'); return;
    }
    if (Guide.r.place && !Place.chosen()) await Place.ask();
    document.body.classList.add('guide'); Guide.box = el('section', { class: 'gd noprint', 'aria-live': 'polite' }); $('main').prepend(Guide.box); await Guide.go(0);
  },
  async go(i) {
    const r = Guide.r, s = r.steps[i], n = r.steps.length, last = i === n - 1, all = Guide.list(), nx = all[all.indexOf(r) + 1]; Guide.i = i;
    const btn = (t, c, f) => el('button', { type: 'button', class: c, on: { click: f } }, t);
    Guide.box.replaceChildren(
      el('div', { class: 'gh' }, el('b', {}, r.title), el('span', { class: 'dots', 'aria-label': `${n}つの手順の${i + 1}つ目` }, ...r.steps.map((_, k) => el('i', { class: k === i ? 'on' : k < i ? 'ok' : '' }))), el('span', { style: 'flex:1' }), el('a', { href: 'index.html' }, '一覧'), el('a', { href: r.page + (r.free || '') }, '自由に使う')),
      el('div', { class: 'gs' }, el('span', { class: 'no' }, String(i + 1)), el('p', {}, s.t),
        el('span', { class: 'gb' }, i ? btn('もどる', '', () => Guide.go(i - 1)) : '', last ? btn('記録する', 'pri', () => Guide.tool.rec && Guide.tool.rec()) : btn('つぎへ', 'pri', () => Guide.go(i + 1)), last && nx ? el('a', { class: 'bt', href: Guide.url(nx) }, 'つぎのおすすめ') : '')));
    const use = s.use || []; $$('[data-u]').forEach(e => e.classList.toggle('gh0', !e.dataset.u.split(' ').some(u => use.includes(u))));
    if (s.set) await Guide.tool.set(s.set); dispatchEvent(new Event('resize'));
  },
};

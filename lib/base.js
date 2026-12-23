/* 共通の土台。4つの道具がここを使う */
'use strict';
const $=(s,e=document)=>e.querySelector(s), $$=(s,e=document)=>[...e.querySelectorAll(s)];
const el=(t,a={},...c)=>{const e=document.createElement(t);for(const k in a){if(k==='on')for(const n in a.on)e.addEventListener(n,a.on[n]);else if(k==='html')e.innerHTML=a[k];else if(a[k]===true)e.setAttribute(k,'');else if(a[k]!==false&&a[k]!=null)e.setAttribute(k,a[k]);}e.append(...c.filter(x=>x!=null));return e};
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,f)=>a+(b-a)*f;
const fx=(v,d=1)=>v==null||Number.isNaN(v)?'—':(Object.is(+v.toFixed(d),-0)?0:v).toFixed(d).replace('-','−');
const FONT='"BIZ UDPGothic","Hiragino Sans","Noto Sans JP",sans-serif';
const INK='#14181c',INK2='#4c5359',LN='#d9dcdd';

/* 時刻は「2024101909」（日本時間・年月日時）の10けたで持つ */
const T10={
  date:s=>new Date(Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8),+s.slice(8,10))),
  of:d=>d.toISOString().slice(0,13).replace(/[-T]/g,''),
  add:(s,h)=>T10.of(new Date(+T10.date(s)+h*36e5)),
  ja:(s,y=true)=>{const d=T10.date(s);return (y?d.getUTCFullYear()+'年':'')+(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日 '+d.getUTCHours()+'時'},
  now:()=>T10.of(new Date(Date.now()+9*36e5)),
};
const DIR16=['北','北北東','北東','東北東','東','東南東','南東','南南東','南','南南西','南西','西南西','西','西北西','北西','北北西'];
const dirName=deg=>DIR16[Math.round(((deg%360)+360)%360/22.5)%16];
const dirDeg=n=>{const i=DIR16.indexOf(n);return i<0?null:i*22.5};
const FORCE=[.3,1.6,3.4,5.5,8,10.8,13.9,17.2,20.8,24.5,28.5,32.7];      /* 風力階級の下の境（m/s） */
const force=ms=>ms==null?null:FORCE.filter(x=>ms>=x).length;

/* 水蒸気 */
const esat=t=>6.112*Math.exp(17.67*t/(t+243.5));                      /* hPa・水に対して */
const esatMix=t=>{const w=esat(t);if(t>=0)return w;const i=6.112*Math.exp(22.46*t/(t+272.62)),a=t<=-23?0:((t+23)/23)**2;return a*w+(1-a)*i};
const gm3=(t,rh)=>216.68*esat(t)*rh/100/(t+273.15);                   /* 水蒸気量 g/m³ */
const satg=t=>gm3(t,100);
const dewT=(t,rh)=>{const g=Math.log(Math.max(rh,.1)/100)+17.67*t/(t+243.5);return 243.5*g/(17.67-g)};
const dewOfG=g=>{let a=-60,b=60;for(let i=0;i<50;i++){const m=(a+b)/2;satg(m)<g?a=m:b=m}return(a+b)/2};  /* その水蒸気量で飽和する温度 */

const hav=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(x))};
const brg=(a,b,c,d)=>{const r=Math.PI/180;return (Math.atan2(Math.sin((d-b)*r)*Math.cos(c*r),Math.cos(a*r)*Math.sin(c*r)-Math.sin(a*r)*Math.cos(c*r)*Math.cos((d-b)*r))/r+360)%360};

/* 色。青＝境目より冷たい、赤＝境目よりあたたかい、灰＝ちょうど境目 */
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const ramp=(st)=>{const c=st.map(hex);return f=>{f=clamp(f,0,1)*(c.length-1);const i=Math.min(f|0,c.length-2),k=f-i;return [0,1,2].map(j=>Math.round(lerp(c[i][j],c[i+1][j],k)))}};
const COLD=ramp(['#dfe6ec','#a9caf0','#6da7ec','#2a78d6','#184f95','#0b2a56']), WARM=ramp(['#f0e6e1','#f4c0ab','#ee8f74','#e0503f','#b02a2a','#6d1418']);
const cDiv=(v,mid,band=2,span=20)=>{const b=Math.floor((v-mid)/band)*band+band/2;return b<0?COLD(-b/span):WARM(.66*(1-Math.exp(-b/13)))};   /* 赤は先でうすく止める。上空ばかりが目立たないように */
const WET=ramp(['#f3f6f4','#cfe9df','#93d1ba','#4bb08f','#157f63','#0a4a3a']);
const cWet=(v,max,band)=>WET((Math.floor(v/band)*band)/max);

/* 事例データ */
const KK={cases:{},put(o){KK.cases[o.id]=o},
  load(id){return new Promise((ok,ng)=>{if(KK.cases[id])return ok(KK.cases[id]);const s=document.createElement('script');s.src='data/case_'+id+'.js';s.onload=()=>KK.cases[id]?ok(KK.cases[id]):ng(new Error('中身が無い'));s.onerror=()=>ng(new Error('ファイルが読めない'));document.head.append(s)})},
  async open(id){
    const o=await KK.load(id); if(o.F)return o;
    const bin=Uint8Array.from(atob(o.cube),c=>c.charCodeAt(0));
    const u=new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    const nt=o.t.length,nl=o.lv.length,{ny,nx}=o,np=ny*nx; let q=0;
    const undo=n=>{const a=u.subarray(q,q+n*np);q+=n*np;for(let m=0;m<n;m++){const b=m*np;
      for(let y=1;y<ny;y++)for(let x=0;x<nx;x++)a[b+y*nx+x]+=a[b+(y-1)*nx+x];
      for(let y=0;y<ny;y++)for(let x=1;x<nx;x++)a[b+y*nx+x]+=a[b+y*nx+x-1];}return a};
    o.F={};for(const k of ['t','rh','u','v','z','w'])o.F[k]=undo(nt*nl);
    o.S={};for(const k of ['p','t2','u10','v10','r'])o.S[k]=undo(nt);
    o.S.gz=undo(1); if(q!==u.length)throw new Error('データの長さが合わない '+q+'/'+u.length);
    delete o.cube; o.kind3d=true;
    /* 格子点の値 */
    o.lev=(k,ti,l,i)=>{const m=o.m[k][l],v=m[0]+m[1]*o.F[k][(ti*nl+l)*np+i];return k==='w'?v*Math.abs(v):v};
    o.sfc=(k,ti,i)=>{const m=o.ms[k],v=m[0]+m[1]*o.S[k][(k==='gz'?0:ti)*np+i];return k==='r'?(v<.12?0:v*v):v};
    const bil=(la,lo,f)=>{const [n,,w]=o.box,x=clamp((lo-w)/o.res,0,nx-1.001),y=clamp((n-la)/o.res,0,ny-1.001),i=x|0,j=y|0,a=x-i,b=y-j,k=j*nx+i;return (f(k)*(1-a)+f(k+1)*a)*(1-b)+(f(k+nx)*(1-a)+f(k+nx+1)*a)*b};
    o.bil=bil;
    o.section=(ti,L,N)=>{const nl=o.lv.length,r=blankSec(N,nl);
      for(let i=0;i<N;i++){const f=i/(N-1),la=lerp(L[0],L[2],f),lo=lerp(L[1],L[3],f);r.la[i]=la;r.lo[i]=lo;
        for(let l=0;l<nl;l++)for(const k of ['t','rh','u','v','z','w'])r[k][l*N+i]=bil(la,lo,g=>o.lev(k,ti,l,g))*(k==='z'?.001:1);
        for(const k of ['p','t2','u10','v10','r'])r[k][i]=bil(la,lo,g=>o.sfc(k,ti,g)); r.gz[i]=bil(la,lo,g=>o.sfc('gz',ti,g))/1000;}
      return finSec(r,L)};
    return o;
  }};
const blankSec=(N,nl)=>{const r={N,nl};for(const k of ['t','rh','u','v','z','w'])r[k]=new Float32Array(N*nl);for(const k of ['la','lo','p','t2','u10','v10','r','gz'])r[k]=new Float32Array(N);return r};
const finSec=(r,L)=>{r.km=hav(L[0],L[1],L[2],L[3]);const N=r.N,sn=new Float32Array(N),cs=new Float32Array(N);
  for(let i=0;i<N;i++){const b=Math.atan2((L[3]-L[1])*Math.cos(r.la[i]*Math.PI/180),L[2]-L[0]);sn[i]=Math.sin(b);cs[i]=Math.cos(b)}     /* 線の向きは、場所ごとに出す */
  r.al=new Float32Array(r.u.length);for(let i=0;i<r.u.length;i++)r.al[i]=r.u[i]*sn[i%N]+r.v[i]*cs[i%N];        /* al = 線にそう風（A→B が正） m/s */
  r.al10=new Float32Array(N);for(let i=0;i<N;i++)r.al10[i]=r.u10[i]*sn[i]+r.v10[i]*cs[i];return r};

/* 地図（緯度経度をそのまま並べる図法・中央の緯度で横をちぢめる） */
class GMap{
  constructor(box){this.box=box}
  fit(w,h){const [n,s,wl,e]=this.box,k=Math.cos((n+s)/2*Math.PI/180);const sc=Math.min(w/((e-wl)*k),h/(n-s));this.kx=sc*k;this.ky=sc;this.W=Math.round((e-wl)*this.kx);this.H=Math.round((n-s)*sc);this.kx=this.W/(e-wl);this.ky=this.H/(n-s);return this}
  xy(la,lo){return [(lo-this.box[2])*this.kx,(this.box[0]-la)*this.ky]}
  inv(x,y){return [this.box[0]-y/this.ky,this.box[2]+x/this.kx]}
  coast(g,color,w){g.beginPath();for(const l of window.COAST){let x=0,y=0;for(let i=0;i<l.length;i+=2){x+=l[i];y+=l[i+1];const p=this.xy(y/100,x/100);i?g.lineTo(...p):g.moveTo(...p)}}g.strokeStyle=color;g.lineWidth=w;g.lineJoin='round';g.stroke()}
  grid(g,color,txt){g.strokeStyle=color;g.fillStyle=txt;g.lineWidth=.6;g.font='11px '+FONT;g.textAlign='left';g.textBaseline='alphabetic';const [n,s,w,e]=this.box;
    for(let a=Math.ceil(w/5)*5;a<=e;a+=5){const x=this.xy(n,a)[0];g.beginPath();g.moveTo(x,0);g.lineTo(x,this.H);g.stroke();if(x>14&&x<this.W-26)g.fillText(a+'°',x+3,this.H-4)}
    for(let a=Math.ceil(s/5)*5;a<=n;a+=5){const y=this.xy(a,w)[1];g.beginPath();g.moveTo(0,y);g.lineTo(this.W,y);g.stroke();if(y>12)g.fillText(a+'°',3,y-3)}}
}
/* 等値線（格子の値 f(i) から線分をつくる） */
function contour(nx,ny,f,level,seg){for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){const i=y*nx+x,a=f(i)-level,b=f(i+1)-level,c=f(i+nx+1)-level,d=f(i+nx)-level,p=[];
  if(a<0!==b<0)p.push([x+a/(a-b),y]);if(b<0!==c<0)p.push([x+1,y+b/(b-c)]);if(d<0!==c<0)p.push([x+d/(d-c),y+1]);if(a<0!==d<0)p.push([x,y+a/(a-d)]);
  if(p.length>=2)seg(p[0],p[1]);if(p.length===4)seg(p[2],p[3]);}}

/* 高解像度の canvas。描く関数は論理ピクセルで書く */
function fitCanvas(c,w,h){const d=Math.min(window.devicePixelRatio||1,2);if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d);c.style.width=w+'px';c.style.height=h+'px'}const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);return g}
const halo=(g,t,x,y,c=INK,b='rgba(255,255,255,.92)',w=3.5)=>{g.lineJoin='round';g.lineWidth=w;g.strokeStyle=b;g.strokeText(t,x,y);g.fillStyle=c;g.fillText(t,x,y)};
function arrow(g,x,y,dx,dy,c=INK,w=1.4){const L=Math.hypot(dx,dy);if(L<2.5)return;const h=Math.min(6,L*.45),a=Math.atan2(dy,dx);g.strokeStyle=g.fillStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x+dx-Math.cos(a)*h*.7,y+dy-Math.sin(a)*h*.7);g.stroke();g.beginPath();g.moveTo(x+dx,y+dy);g.lineTo(x+dx-h*Math.cos(a-.45),y+dy-h*Math.sin(a-.45));g.lineTo(x+dx-h*Math.cos(a+.45),y+dy-h*Math.sin(a+.45));g.fill()}
/* 指とマウスを同じに扱う。cb({x,y,type}) */
function drag(c,cb){let on=false;const p=(e,type)=>{const r=c.getBoundingClientRect();return cb({x:e.clientX-r.left,y:e.clientY-r.top,type,e})};
  c.addEventListener('pointerdown',e=>{on=true;try{c.setPointerCapture(e.pointerId)}catch(_){}p(e,'down')});
  c.addEventListener('pointermove',e=>p(e,on?'move':'hover'));
  const up=e=>{if(on){on=false;p(e,'up')}};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);c.addEventListener('pointerleave',e=>{if(!on)p(e,'leave')})}
const seg=(items,val,fn)=>{const d=el('div',{class:'seg'});for(const [k,t] of items)d.append(el('button',{type:'button','data-k':k,'aria-pressed':String(k===val),on:{click(){d.set(k);fn(k)}}},t));d.set=k=>$$('button',d).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k===k)));return d};
const ck=(t,v,fn)=>{const i=el('input',{type:'checkbox'});i.checked=v;i.addEventListener('change',()=>fn(i.checked));return el('label',{class:'ck'},i,t)};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('kk_'+k))??d}catch(_){return d}},set(k,v){try{localStorage.setItem('kk_'+k,JSON.stringify(v))}catch(_){}}};

const TOOLS=[['sora.html','空のようす'],['teiten.html','定点観測'],['tenkizu.html','天気図'],['kumo.html','雲のできる高さ'],['dan.html','空の断面'],['ugoki.html','雲の動き'],['asu.html','明日の天気']];
function shell(cur){const h=el('header',{class:'top noprint'},el('a',{href:'index.html','aria-current':cur==='index.html'?'page':null},'おすすめ'),...TOOLS.map(([u,t])=>el('a',{href:u,'aria-current':u===cur?'page':null},t)),el('span',{class:'sp'}));document.body.prepend(h);const c=$('[aria-current]',h);if(c)h.scrollLeft=Math.max(0,c.offsetLeft-(h.clientWidth-c.offsetWidth)/2)}

/* 記録。いま見えている図と、書いた文を1枚の画像にする
   record({title, lines:[...], images:[canvas...], src:'出どころ', file:'名前'}) */
function record(o){
  const gr=typeof Guide!=='undefined'&&Guide.r,ask=gr?gr.steps[Guide.i].t:'';if(gr)o={...o,lines:['おすすめ「'+gr.title+'」',...o.lines]};
  const W=1600,M=48,dl=el('dialog'),ta=el('textarea',{rows:4,style:'width:100%',placeholder:'見て分かったこと'}),no=el('input',{type:'text',placeholder:'組・番号',style:'width:9em'}),cv=el('canvas',{style:'width:100%;height:auto;border:1px solid var(--ln);touch-action:auto'});
  const wrap=(g,t,w)=>{const out=[];for(const p of t.split('\n')){let s='';for(const ch of p.match(/[0-9A-Za-z.,:\/−°]+|[\s\S]/g)||[]){if(g.measureText(s+ch).width<=w){s+=ch;continue}if(g.measureText(ch).width<=w){out.push(s);s=ch;continue}for(const c of ch){if(g.measureText(s+c).width>w){out.push(s);s=c}else s+=c}}out.push(s)}return out};
  const draw=()=>{const g0=cv.getContext('2d');g0.font='26px '+FONT;const L=o.lines.flatMap(t=>wrap(g0,t,W-2*M)),N=wrap(g0,ta.value||'',W-2*M-40);
    const im=o.images.filter(Boolean),tw=im.reduce((a,c)=>a+c.width/c.height,0),gap=20,rowH=Math.min(760,(W-2*M-gap*(im.length-1))/tw);
    g0.font='19px '+FONT;const Q=wrap(g0,o.src,W-2*M);const nh=Math.max(5,N.length)*42+44,H=M+56+L.length*38+16+rowH+24+nh+26+Q.length*26+M/2;cv.width=W;cv.height=H;const g=g0;g.fillStyle='#fff';g.fillRect(0,0,W,H);g.fillStyle=INK;g.textBaseline='alphabetic';
    g.font='700 36px '+FONT;g.fillText(o.title,M,M+34);g.font='26px '+FONT;if(no.value){g.textAlign='right';g.fillText(no.value,W-M,M+32);g.textAlign='left'}
    let y=M+56;for(const t of L){y+=38;g.fillText(t,M,y-8)}y+=16;let x=M;for(const c of im){const w=rowH*c.width/c.height;g.drawImage(c,x,y,w,rowH);x+=w+gap}
    y+=rowH+24;g.strokeStyle='#9aa1a6';g.lineWidth=2;g.strokeRect(M,y,W-2*M,nh);g.fillStyle=INK2;g.font='20px '+FONT;g.fillText(ask||'見て分かったこと',M+16,y+30);g.fillStyle=INK;g.font='26px '+FONT;N.forEach((t,i)=>g.fillText(t,M+20,y+70+i*42));
    y+=nh+34;g.fillStyle=INK2;g.font='19px '+FONT;for(const t of Q){g.fillText(t,M,y);y+=26}};
  const blob=()=>new Promise(r=>cv.toBlob(r,'image/png'));
  const st=el('span',{class:'sub'});
  dl.append(el('div',{class:'row',style:'margin-bottom:8px'},no,el('span',{class:'sp',style:'flex:1'}),
    el('button',{class:'pri',type:'button',on:{click:async()=>{const a=el('a',{href:URL.createObjectURL(await blob()),download:(o.file||'記録')+'.png'});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);st.textContent='保存した'}}},'画像で保存'),
    el('button',{type:'button',on:{click:async()=>{try{await navigator.clipboard.write([new ClipboardItem({'image/png':blob()})]);st.textContent='コピーした'}catch(_){st.textContent='この画面ではコピーできない。「画像で保存」を使う'}}}},'コピー'),
    el('button',{type:'button',on:{click(){dl.close()}}},'とじる'),st),ask?el('p',{style:'margin:0 0 6px;font-size:17px'},ask):'',ta,cv);
  ta.addEventListener('input',draw);no.addEventListener('input',draw);dl.addEventListener('close',()=>dl.remove());document.body.append(dl);draw();dl.showModal();ta.focus();return dl}

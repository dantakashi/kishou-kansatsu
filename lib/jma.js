/* 気象庁「過去の気象データ検索」を読む。1回読んだ日は、この画面を開いている間はおぼえておく */
'use strict';
const JMA={mem:{},
  num(x){x=x||'';if(x.includes(']')&&x.includes('--'))return null;x=x.replace(/[)\]*#\s]/g,'');if(x==='--')return 0;if(x===''||/[/×]/.test(x))return null;const v=parseFloat(x);return Number.isNaN(v)?null:v},
  tx(x){return !x||/[×\/]/.test(x)?'':x},                      /* 欠測の印は空にする */
  cells(tr){return [...tr.children].map(c=>{const t=c.textContent.replace(/ /g,'').trim();const i=c.querySelector('img');return t||(i?i.alt:'')})},
  async html(u){let r;try{r=await fetch(u)}catch(_){throw new Error('気象庁のページにつながらない')}if(!r.ok)throw new Error('気象庁のページが開けない（'+r.status+'）');return new DOMParser().parseFromString(await r.text(),'text/html')},
  /* 1日ぶんの1時間値。[{k:'2024101914',t,td,rh,p,ps,r,ws,wd,wx,cc}]。k は日本時間。24時は次の日の0時 */
  async day(prec,block,type,ymd){const key=block+'_'+ymd;if(JMA.mem[key])return JMA.mem[key];if(window.OBS&&OBS[key])return JMA.mem[key]=OBS[key];
    const y=+ymd.slice(0,4),m=+ymd.slice(4,6),d=+ymd.slice(6,8);
    const doc=await JMA.html(`https://www.data.jma.go.jp/stats/etrn/view/hourly_${type}1.php?prec_no=${prec}&block_no=${block}&year=${y}&month=${m}&day=${d}&view=`);
    const out=[];for(const tr of doc.querySelectorAll('#tablefix1 tr.mtx')){const c=JMA.cells(tr);if(!/^\d+$/.test(c[0]||''))continue;const k=T10.add(ymd+'00',+c[0]),n=JMA.num;
      out.push(type==='s'?{k,ps:n(c[1]),p:n(c[2]),r:n(c[3]),t:n(c[4]),td:n(c[5]),rh:n(c[7]),ws:n(c[8]),wd:JMA.tx(c[9]),wx:JMA.tx(c[14]),cc:JMA.tx(c[15]),sun:n(c[10]),snow:n(c[13])}:{k,ps:null,p:null,r:n(c[1]),t:n(c[2]),td:n(c[3]),rh:n(c[5]),ws:n(c[6]),wd:JMA.tx(c[7]),wx:'',cc:''})}
    if(!out.length)throw new Error('この日のデータが無い');return JMA.mem[key]=out},
  /* 気球の観測（指定気圧面）。[[気圧hPa,高さm,気温℃,湿度%,風速m/s,風向°]…]、下から順 */
  async sonde(pt,k10){const key='u'+pt+'_'+k10;if(JMA.mem[key])return JMA.mem[key];if(window.SND&&SND[key])return JMA.mem[key]=SND[key];
    const doc=await JMA.html(`https://www.data.jma.go.jp/stats/etrn/upper/view/hourly_usp.php?year=${+k10.slice(0,4)}&month=${+k10.slice(4,6)}&day=${+k10.slice(6,8)}&hour=${+k10.slice(8,10)}&atm=&point=${pt}&view=`);
    const out=[];for(const tr of doc.querySelectorAll('tr')){const c=JMA.cells(tr);if(c.length!==6||!/^[\d.]+$/.test(c[0]))continue;const v=c.map(JMA.num);if(v[1]!=null&&v[2]!=null)out.push(v)}
    if(out.length<4)throw new Error('この日時の気球の観測が無い');return JMA.mem[key]=out},
  /* 気球を上げている所 [番号,名前,北緯,東経] */
  UP:[['47401','稚内',45.415,141.678],['47412','札幌',43.06,141.328],['47418','釧路',42.953,144.438],['47582','秋田',39.717,140.099],['47600','輪島',37.391,136.895],['47646','館野（つくば）',36.057,140.125],['47678','八丈島',33.122,139.778],['47741','松江',35.457,133.065],['47778','潮岬',33.45,135.757],['47807','福岡',33.582,130.375],['47827','鹿児島',31.555,130.547],['47909','名瀬',28.378,129.495],['47945','南大東島',25.829,131.228],['47918','石垣島',24.337,124.165],['47971','父島',27.092,142.191]],
};

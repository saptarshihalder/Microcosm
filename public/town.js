import {townMap,replayMap} from "./map.js";

// ---------- formatting ----------
const $=s=>document.getElementById(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const num=n=>Math.round(Number(n)||0).toLocaleString("en-IN");
const fmt=n=>n==null?"—":n==="NONE"?"NONE":(Number(n)<0?"−₹":"₹")+num(Math.abs(Number(n)));
const pctv=v=>v==null||!isFinite(v)?"—":Math.round(v*100)+"%";
const pct=(n,total)=>total?Math.round(n/total*100)+"%":"—";
const pval=p=>p==null?"—":p<0.001?"p < 0.001":"p = "+p.toFixed(3);
const time=t=>t?new Date(t).toLocaleString("en-IN",{hour:"2-digit",minute:"2-digit",day:"numeric",month:"short"}):"pending";
const title=s=>String(s).replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
const sum=a=>a.reduce((n,x)=>n+x,0);
const mean=a=>a.length?sum(a)/a.length:null;

// ---------- vocabulary ----------
const langs={bn:"Bengali",hi:"Hindi",mr:"Marathi",gu:"Gujarati",pa:"Punjabi",or:"Odia",ta:"Tamil",te:"Telugu",kn:"Kannada",ml:"Malayalam"};
const script={bn:"অ",hi:"अ",mr:"म",gu:"ગ",pa:"ਪ",or:"ଓ",ta:"த",te:"త",kn:"ಕ",ml:"മ"};
const kinds={refund:"Railway refund",canary_refund:"Missing ticket",bill:"Electricity bill",balance:"Bank balance",water:"Water bill"};
const groups={refund:"Railway refund",bill:"Electricity bill",balance:"Bank balance",water:"Water bill"};
const SERIES={refund:"#f2551d",canary_refund:"#4a8ef0",bill:"#c4920a",balance:"#20b0a0",water:"#9887ef"}; // validated for dark surfaces
const opLabel={reorder:"Fields reordered",layout:"Two-column layout",distractor:"Irrelevant numbers",correction:"Hand correction",numerals:"Mixed numerals",
  grouping:"1,28,850 grouping",decimals:"Paise (.00)",currency:"Rs. / INR / -/",ocr:"Scanner confusions",clean:"No mess"};
const groupOf=k=>k==="canary_refund"?"refund":k;
const unit=k=>({bill:"power",balance:"bank",water:"water"})[groupOf(k)]||"rail";
const pages={overview:"Observatory",lab:"Discoveries",brain:"Mind",town:"Town",people:"Residents",ledger:"Ledger",cases:"Decisions",analysis:"Analysis"};
const institutions={rail:"Railway station",market:"Food market",power:"Power office",bank:"Bank",hall:"Town hall"};
const entries={shift:"Wages",produce:"Produce sale",food:"Food",ticket:"Train ticket",upi_out:"UPI sent",upi_in:"UPI received",refund:"Ticket refund",
  bill:"Electricity bill",upi_fail:"UPI failed",reversal:"UPI reversal",appeal:"Review travel",docked:"Docked wages",dividend:"Market dividend",payroll:"Payroll",market:"Market"};
const entry=k=>entries[k]||title(k);
const families={language:"Language difficulty",misread:"Reading blind spot",numerals:"Numeral system",shock:"Rule change",route:"Architecture",noise:"Document mess"};
const checks={today:"Today",probe:"Real worlds",counterfactual:"Counterfactual worlds",replay:"Replay"};
const glyphs={rail:"M6 18h12M8 18l-3 4m11-4 3 4M5 5q0-3 3-3h8q3 0 3 3v10q0 3-3 3H8q-3 0-3-3ZM5 10h14m-10 4h.2m5.6 0h.2",power:"M14 2 4 14h7l-1 8 10-13h-7z",
  bank:"M3 9h18L12 3ZM5 18v-6m7 6v-6m7 6v-6M3 21h18",food:"M12 21V10m0 5Q2 15 3 6q9 1 9 9Zm0-5q0-7 9-8 0 9-9 8Z",care:"M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6Z",
  case:"M5 3h14v18H5ZM8 8h8M8 12h8M8 16h4",water:"M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z",lab:"M9 3h6M10 3v6L4 19a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-10V3M7 15h10"};
const svgIcon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[k]||glyphs.case}"/></svg>`;
const icon=k=>`<span class="icon ${k}">${svgIcon(k)}</span>`;
const badge=i=>`<span class="badge c${i%4}">${String(i+1).padStart(2,"0")}</span>`;
const pill=(s,c="")=>`<span class="pill ${c}">${esc(s)}</span>`;
const verdict=r=>r.reward==null?pill("No reply"):r.reward===1?pill("Correct","ok"):pill(r.parsed==null?"Invalid":"Incorrect","bad");
const statusPill=s=>({testing:pill("Testing","warn"),confirmed:pill("Confirmed","ok"),refuted:pill("Refuted","bad"),inconclusive:pill("Inconclusive")})[s]||pill(s);
const btn=(key,s,c="")=>`<button data-act="${key}" class="${c}">${s}</button>`;
const link=(page,s)=>btn("go-"+page,s+" ↗","ghost");
const empty=s=>`<div class="empty">${s}</div>`;
const panel=(s,body,more="",cls="")=>`<section class="panel ${cls}"><div class="cardhead"><h2>${s}</h2>${more}</div>${body}</section>`;
const table=(headers,body)=>`<div class="table"><table><thead><tr>${headers.map(h=>"<th>"+h+"</th>").join("")}</tr></thead><tbody>${body}</tbody></table></div>`;
const cells=values=>values.map(v=>"<td>"+v+"</td>").join("");
const select=(id,opts,val,label)=>`<select id="${id}" aria-label="${label}">${Object.entries(opts).map(([k,v])=>`<option value="${esc(k)}" ${String(val)===String(k)?"selected":""}>${esc(v)}</option>`).join("")}</select>`;
const tabs=(opts,cur,key,cls="tabset")=>`<div class="${cls}">${Object.entries(opts).map(([k,v])=>`<button data-${key}="${k}" aria-pressed="${String(cur)===String(k)}">${v}</button>`).join("")}</div>`;
const hl=src=>String(src).split(/(\b[A-Za-z_]\w*\b|\b\d+\b)/).map(t=>/^(let|none)$/.test(t)?`<span class="k">${t}</span>`:
  /^(min|max|floor|ceil|round|abs|sum|len)$/.test(t)?`<span class="f">${t}</span>`:/^\d+$/.test(t)?`<span class="n">${t}</span>`:esc(t)).join("");

// ---------- state ----------
let D,T,A,B,page,windowSize=30,field="cash",sort="id",search="",filter={lang:"",kind:"",outcome:"",route:""},count=24,labView="all";
let paused=matchMedia("(prefers-reduced-motion:reduce)").matches,replay=null,opened=null,drawerSeq=0,lastCheck,offline=false,zoom=1;
const inWindow=r=>!windowSize||r.day>T.day-windowSize;
const inPrev=r=>windowSize&&r.day>T.day-2*windowSize&&r.day<=T.day-windowSize;
const regular=r=>r.kind!=="canary_refund";
const graded=r=>r.reward!=null;
const rate=rows=>{const g=rows.filter(graded);return g.length?mean(g.map(r=>r.reward)):null};
const plainOf=r=>r.route==="skill"?r.plain:r.condition==="plain"?r.reward:r.plain; // the same model, no skill and no context
const rangeName=()=>windowSize?"last "+windowSize+" days":"all time";
const ranges=(cls="tabset")=>tabs({7:"7D",30:"30D",90:"90D",0:"All"},windowSize,"range",cls);
const who=i=>i==null?"Town":esc(T.people[i]?.name)+" · "+(i+1);
const active=g=>D.brain.skills.findLast(s=>s.grp===g&&s.status==="active");

// ---------- charts: thin marks, hairline grid, crosshair tooltip ----------
const charts=new Map();let chartN=0;
function lineChart(o){
  const {pts,series,fmtY=num,w=640,h=220,marks=[],hero=false,lo:lo0,hi:hi0,xlab=p=>"D"+p.day,tip,label="Chart"}=o;
  if(pts.length<2) return empty(o.none||"This chart appears after two recorded points. One simulated day passes every real hour.");
  const L=hero?36:60,R=8,Tp=hero?20:12,Bm=24,id="c"+(++chartN);
  const vals=series.flatMap(s=>pts.map(s.get)).filter(v=>v!=null&&isFinite(v));
  let lo=lo0??Math.min(...vals),hi=hi0??Math.max(...vals);
  if(hi===lo){hi+=1;lo-=1}
  const X=i=>L+(w-L-R)*i/(pts.length-1),Y=v=>Tp+(h-Tp-Bm)*(1-(v-lo)/(hi-lo));
  let s=[0,.5,1].map(t=>{const v=lo+(hi-lo)*t;return `<path d="M${L} ${Y(v).toFixed(1)}H${w-R}" stroke="${hero?"#ffffff33":"#ffffff14"}"/><text x="${L-8}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end">${fmtY(v)}</text>`}).join("");
  const segs=sr=>{const out=[];let cur=[];pts.forEach((p,i)=>{const v=sr.get(p);if(v==null||!isFinite(v)){if(cur.length)out.push(cur);cur=[]}else cur.push([X(i),Y(v)])});if(cur.length)out.push(cur);return out};
  const P=c=>c.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ");
  if(hero) s+=`<defs><pattern id="${id}p" width="5" height="10" patternUnits="userSpaceOnUse"><path d="M2 0V10" stroke="#fff" stroke-opacity=".26" stroke-width="1.4"/></pattern></defs>`+
    segs(series[0]).filter(c=>c.length>1).map(c=>`<polygon fill="url(#${id}p)" points="${c[0][0].toFixed(1)},${h-Bm} ${P(c)} ${c.at(-1)[0].toFixed(1)},${h-Bm}"/>`).join("");
  let k=0;
  for(const m of marks){
    const i=pts.findIndex(p=>p.day>=m.day);
    if(i<0||(i===0&&m.day<pts[0].day))continue;
    const x=X(i).toFixed(1);
    s+=`<path d="M${x} ${Tp-6}V${h-Bm}" stroke="${hero?"#fff":m.color||"#a1a1aa"}" stroke-opacity="${hero?.75:.6}" ${m.dash?'stroke-dasharray="3 4"':""}/><text x="${+x+4}" y="${h-Bm-6-(k++%3)*12}" style="font-size:10.5px">${esc(m.label)}</text>`;
  }
  for(const sr of series) for(const c of segs(sr)) s+=c.length===1?`<circle cx="${c[0][0]}" cy="${c[0][1]}" r="2.5" fill="${sr.color}"/>`:
    `<polyline points="${P(c)}" fill="none" stroke="${sr.color}" stroke-width="${sr.width||2}" stroke-opacity="${sr.opacity??1}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const ticks=[...new Set([0,Math.floor((pts.length-1)/2),pts.length-1])];
  s+=ticks.map((i,j)=>`<text x="${X(i).toFixed(1)}" y="${h-5}" text-anchor="${j===0?"start":j===ticks.length-1?"end":"middle"}">${esc(xlab(pts[i]))}</text>`).join("");
  s+=`<line class="cross" x1="0" x2="0" y1="${Tp}" y2="${h-Bm}"/><rect x="${L}" y="0" width="${w-L-R}" height="${h}" fill="transparent"/>`;
  charts.set(id,{xs:pts.map((_,i)=>X(i)),w,html:i=>tip?tip(pts[i]):`<b>${esc(xlab(pts[i]))}</b>`+series.map(sr=>`<div><i style="background:${sr.color}"></i>${esc(sr.name)} · ${sr.get(pts[i])==null?"—":fmtY(sr.get(pts[i]))}</div>`).join("")});
  return `<div class="chart"><svg data-chart="${id}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${s}</svg><div class="tip" role="tooltip"></div></div>`;
}
let tipOn=null;
document.addEventListener("pointermove",e=>{
  const svg=e.target.closest?.("svg[data-chart]");
  if(tipOn&&tipOn!==svg){tipOn.parentElement.querySelector(".tip").style.display="none";tipOn=null}
  if(!svg)return;
  const c=charts.get(svg.dataset.chart),m=svg.getScreenCTM();
  if(!c||!m)return;
  const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
  let i=0,best=Infinity;
  c.xs.forEach((x,k)=>{const d=Math.abs(x-pt.x);if(d<best){best=d;i=k}});
  const cross=svg.querySelector(".cross");
  cross.setAttribute("x1",c.xs[i]);cross.setAttribute("x2",c.xs[i]);
  const tip=svg.parentElement.querySelector(".tip");
  tip.innerHTML=c.html(i);tip.style.display="block";
  const px=c.xs[i]/c.w*svg.clientWidth;
  tip.style.left=Math.max(0,px>svg.clientWidth*.55?px-tip.offsetWidth-12:px+12)+"px";
  tip.style.top="6px";
  tipOn=svg;
});
function spark(values){
  if(values.length<3) return `<svg class="spark" viewBox="0 0 64 26" aria-hidden="true"></svg>`;
  const lo=Math.min(...values),hi=Math.max(...values),span=hi-lo||1;
  const pts=values.map((v,i)=>[(i*62/(values.length-1)+1).toFixed(1),(23-20*(v-lo)/span).toFixed(1)].join(",")).join(" ");
  const up=values.at(-1)>=values[0];
  return `<svg class="spark" viewBox="0 0 64 26" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${up?"#3ecf8e":"#ff6b5a"}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
const smooth=(a,k=6)=>a.map((_,i)=>mean(a.slice(Math.max(0,i-k+1),i+1)));
function gauge(v,lo,hi){
  const t=v==null?0:Math.max(0,Math.min(1,(v-lo)/(hi-lo))),a=Math.PI*(1-t),r=86,x=110+r*Math.cos(a),y=112-r*Math.sin(a);
  return `<svg class="gauge" viewBox="0 0 220 134" aria-hidden="true"><defs><pattern id="gh" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#1d1d21"/><path d="M0 0V6" stroke="#2b2b30" stroke-width="3"/></pattern></defs>
    <path d="M24 112A86 86 0 0 1 196 112" fill="none" stroke="url(#gh)" stroke-width="20" stroke-linecap="round"/>
    ${v==null?"":`<path d="M24 112A86 86 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="#3ecf8e" stroke-width="20" stroke-linecap="round"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="#fff" stroke="#3ecf8e" stroke-width="4"/>`}
    <text x="24" y="132" text-anchor="middle" font-size="11">${lo}</text><text x="196" y="132" text-anchor="middle" font-size="11">${hi}</text></svg>`;
}
function bar(label,n,total,value,color){
  return `<div class="barline"><span title="${esc(label)}">${esc(label)}</span><span class="track"><span style="width:${total?Math.min(100,100*n/total):0}%;${color?"--bc:"+color:""}"></span></span><b>${value}</b></div>`;
}
function metric(label,value,detail,series=[]){
  let graph="";
  if(series.length>1){
    const lo=Math.min(...series),span=Math.max(...series)-lo||1;
    const p=series.map((v,i)=>[(i*90/(series.length-1)).toFixed(1),(27-23*(v-lo)/span).toFixed(1)].join(",")).join(" ");
    graph=`<svg viewBox="0 0 90 34" aria-hidden="true"><polyline fill="none" stroke="#f2551d" stroke-width="2" stroke-linejoin="round" points="${p}"/></svg>`;
  }
  return `<div class="metric"><label>${label}</label><strong>${value}</strong><small>${detail}</small>${graph}</div>`;
}
const metrics=(...m)=>'<div class="metrics">'+m.join("")+"</div>";
const tile=(label,value,detail,tick)=>`<div class="tile" style="${tick?"--tick:"+tick:""}"><label>${label}</label><strong>${value}</strong><small>${detail}</small></div>`;
function delta(cur,before,unitLabel="pp"){
  if(cur==null||before==null) return `<span class="chip flat">first window</span>`;
  const d=Math.round((cur-before)*100);
  return `<span class="chip ${d>0?"":d<0?"down":"flat"}">${d>0?"↗ +":d<0?"↘ −":"→ "}${Math.abs(d)} ${unitLabel}</span>`;
}

// ---------- the observatory ----------
function rolling(rows,k=14){
  const g=rows.filter(r=>graded(r)&&regular(r));
  return g.map((r,i)=>{
    const w=g.slice(Math.max(0,i-k+1),i+1),b=w.map(plainOf).filter(v=>v!=null);
    return {r,k:i+1,day:r.day,acc:mean(w.map(v=>v.reward)),base:b.length>=4?mean(b):null};
  });
}
function hero(rows){
  const roll=rolling(rows),last=roll.at(-1),first=roll[0];
  const marks=[...D.brain.skills.map(s=>({day:s.day,label:groups[s.grp].split(" ")[1]+" skill v"+s.version})),
    ...T.shifts.map(s=>({day:s.day,label:"Tariff shock",dash:true}))];
  const chart=lineChart({pts:roll,hero:true,lo:0,hi:1,w:720,h:250,marks,label:"Rolling accuracy over recent answers",
    fmtY:v=>Math.round(v*100)+"%",xlab:p=>"Day "+p.day,
    series:[{name:"Whole system",get:p=>p.acc,color:"#fff",width:2.4},{name:"Same model alone",get:p=>p.base,color:"#3b0f02",width:2.2,opacity:.9}],
    tip:p=>`<b>Day ${p.day} · answer ${p.k}</b><div><i style="background:#f2551d"></i>Whole system ${pctv(p.acc)}</div><div><i style="background:#71717a"></i>Same model alone ${pctv(p.base)}</div><div style="color:#a1a1aa">${kinds[p.r.kind]} · ${langs[p.r.lang]} · ${p.r.route==="skill"?"skill route":"free-form"} · ${p.r.reward?"correct":"wrong"}</div>`,
    none:"The curve appears after two graded answers."});
  return `<div class="hero"><div class="row"><div><span class="kicker">Rolling accuracy · last 14 graded answers</span><div class="big">${pctv(last?.acc)} ${last&&first?`<span class="chip light">${last.acc>=first.acc?"↗":"↘"} ${Math.abs(Math.round((last.acc-first.acc)*100))} pp in window</span>`:""}</div></div>${ranges("ranges")}</div>
    ${chart}<div class="legend"><span>Whole system: skills, memory and tips</span><span>Same model alone, same documents</span></div></div>`;
}
function skillRow(){
  return `<section class="panel watch"><span class="label">Skill library</span><div class="items">${Object.keys(groups).map(g=>{
    const s=active(g),mine=D.curve.filter(r=>groupOf(r.kind)===g&&regular(r)&&graded(r)).slice(-30);
    const since=D.curve.filter(r=>groupOf(r.kind)===g&&r.route==="skill"&&graded(r)),acc=rate(since),cf=s?.verified?.counterfactual;
    return `<button class="skill" data-act="go-brain"><span class="ico ${s?"":"off"}">${svgIcon(unit(g))}</span><span class="fill"><b>${groups[g]}${s?" · v"+s.version:""}</b>
      <small>${s?(cf?cf.passed+"/"+cf.total+" counterfactual checks":"verified")+" · day "+s.day:"No verified skill · free-form"}</small></span>
      ${s&&acc!=null?`<span class="chip ${acc>=.9?"":"down"}">${pctv(acc)}</span>`:""}${spark(smooth(mine.map(r=>r.reward)))}</button>`;}).join("")}</div>
    <button class="iconbtn" data-act="go-brain" aria-label="Open the Mind page">→</button></section>`;
}
function taskBlocks(rows){
  const ks=Object.keys(kinds);
  return panel("Accuracy by task",`<div class="blocks">${ks.map(k=>{
    const g=rows.filter(r=>r.kind===k&&graded(r)),x=g.filter(r=>r.reward).length,v=g.length?x/g.length:null;
    return `<div class="block" title="${kinds[k]}: ${x} of ${g.length} correct, ${rangeName()}"><span class="pv">${pctv(v)}</span><span class="pn">${x} / ${g.length}</span>
      <div class="fillbar ${v==null?"none":""}" style="height:${v==null?6:Math.max(3,v*100)}%;${v==null?"":"background:"+SERIES[k]}"></div></div>`;}).join("")}</div>
    <div class="blocknames">${ks.map(k=>`<span style="--c:${SERIES[k]}">${kinds[k]}</span>`).join("")}</div>
    <p style="margin-top:12px">Missing ticket counts a correct refusal (NONE) when the requested record does not exist. Anything else is an invented record.</p>`,pill(rangeName()));
}
function welfareCard(){
  const kept=B.welfare?A.welfare/B.welfare*100:null;
  return panel("Town welfare kept",`<div class="row" style="align-items:flex-end"><div class="score">${kept==null?"—":kept.toFixed(1)}<small> / 100</small></div>${pill("vs reference town")}</div>
    ${gauge(kept,90,100)}<p>The reference town receives the correct answer to every case. Wrong answers here cost residents ${fmt(B.welfare-A.welfare)} of welfare,
    ${num(A.docked)} rupees of docked wages and ${num(A.delays)} review trips since day ${T.start+1}. The gauge spans 90 to 100.</p>`,link("analysis","Effects"));
}
function insights(rows){
  const out=[];
  const conf=D.lab.hypotheses.filter(h=>h.status==="confirmed"),open=D.lab.hypotheses.filter(h=>h.status==="testing");
  if(conf.length) out.push(`<b>Confirmed:</b> ${esc(conf[0].statement)}. ${pval(conf[0].confirm?.p)}, judged on day ${conf[0].decided} only with data gathered after day ${conf[0].day}.`);
  if(open.length) out.push(`<b>${open.length} pre-registered hypothes${open.length===1?"is":"es"}</b> awaiting fresh evidence. Newest: ${esc(open[0].statement)}.`);
  const sk=rows.filter(r=>r.route==="skill"&&graded(r)&&regular(r)),wrong=sk.filter(r=>r.reward===0),read=wrong.filter(r=>r.attribution==="read").length;
  if(wrong.length) out.push(`<b>${pct(read,wrong.length)} of skill-route errors are misreadings.</b> The program was right and a printed number was copied wrong, so perception is the bottleneck.`);
  const paired=rows.filter(r=>r.route==="skill"&&r.plain!=null&&graded(r));
  if(paired.length>=5) out.push(`On the same documents, <b>skills ${pctv(rate(paired))}</b> vs <b>the model alone ${pctv(mean(paired.map(r=>r.plain)))}</b> across ${paired.length} paired answers.`);
  const s=T.shifts.at(-1);
  if(s){
    const near=(a,b)=>D.curve.filter(r=>graded(r)&&regular(r)&&r.day>=a&&r.day<b);
    const before=near(s.day-10,s.day),after=near(s.day,s.day+10);
    if(before.length>=3&&after.length>=3) out.push(`Tariffs changed on day ${s.day}: <b>${pctv(rate(before))} before, ${pctv(rate(after))} after</b>. Skills read the new rules from each document instead of remembering old ones.`);
  }
  if(!D.brain.skills.length) out.push(`No skill admitted yet, so every answer is free-form reasoning. The Forge tries one task type per day.`);
  return out.slice(0,4);
}
function insightCard(rows){
  const per=Object.fromEntries(D.brain.perception.langs.map(l=>[l.lang,l]));
  return `<section class="panel insight"><div class="cardhead"><h2 class="inline">${svgIcon("lab").replace("<svg","<svg width=18 height=18")} Lab insights</h2>${link("lab","Discoveries")}</div>
    <ul>${insights(rows).map(s=>"<li>"+s+"</li>").join("")||"<li>Insights appear after the first graded answers.</li>"}</ul>
    <div><small>Reader accuracy by script · ring colour marks the best and weakest</small><div class="scripts" style="margin-top:8px">${Object.keys(langs).map(l=>{const p=per[l];
      return `<span lang="${l}" data-q="${p?.score==null?"":p.score>=.97?"hi":p.score<.9?"lo":""}" title="${langs[l]}: ${p?.score==null?"no skill-route reads yet":pctv(p.score)+" of fields copied correctly ("+p.n+" documents)"}">${script[l]}</span>`;}).join("")}</div></div></section>`;
}
function hypothesisLine(h){
  const prog=h.confirm?"":` · ${progress(h).n} of ${h.target} fresh observations`;
  return `<button class="line" data-hyp="${h.id}">${icon(h.family==="misread"?"case":"lab")}<span class="fill"><b>${esc(h.statement)}</b><small>${families[h.family]} · registered day ${h.day}${prog}</small></span>${statusPill(h.status)}</button>`;
}
function overview(){
  const rows=D.curve.filter(inWindow),prev=D.curve.filter(inPrev);
  const reg=rows.filter(r=>regular(r)&&graded(r)),cur=rate(reg),before=prev.length?rate(prev.filter(regular)):null;
  const traps=rows.filter(r=>r.kind==="canary_refund"&&graded(r)),made=traps.filter(r=>r.parsed!=null&&r.parsed!=="NONE").length;
  const reads=rows.filter(r=>r.route==="skill"&&r.perception!=null),perception=mean(reads.map(r=>Number(r.perception)));
  const all=rows.filter(graded),competence=rate(all),ticks=Math.round((competence||0)*14);
  const skills=Object.keys(groups).filter(active).length,types=Object.keys(groups).filter(g=>D.curve.some(r=>groupOf(r.kind)===g)).length||3;
  return `<section class="panel perf"><div class="perf-head"><h2>Learning performance</h2>
      <span class="meter" title="Share of all graded answers in the window that were correct, missing-ticket traps included"><i>${Array.from({length:14},(_,i)=>`<b class="${i<ticks?"on":""}"></b>`).join("")}</i><strong>${competence==null?"—":Math.round(competence*100)}</strong> competence</span>
      <div class="btns" style="margin-left:auto">${btn("about","How it works")}${btn("export","Export ↓")}</div></div>
    ${setupLine()}
    <div class="perf-grid"><div class="lead"><div><small>Solve rate · ${rangeName()}</small><div class="inline" style="margin-top:4px"><span class="big">${pctv(cur)}</span>${delta(cur,before)}</div>
      <small>${reg.filter(r=>r.reward).length} of ${reg.length} graded documents. Missing-ticket traps excluded.</small></div>
      <div class="tiles">${tile("Verified skills",skills+" / "+types,skills?"programs answer, the model reads":"Forge searching","#f2551d")}
        ${tile("Reading accuracy",pctv(perception),reads.length?"fields copied correctly · "+reads.length+" docs":"no skill-route reads yet","#4a8ef0")}
        ${tile("Invented records",traps.length?made+" / "+traps.length:"—","missing-ticket traps answered with a number","#c4920a")}
        ${tile("Discoveries",D.lab.summary.confirmed+" confirmed",D.lab.summary.testing+" testing · "+D.lab.summary.refuted+" refuted","#20b0a0")}</div></div>
      ${hero(rows)}</div></section>
    ${skillRow()}
    <div class="grid trio">${taskBlocks(rows)}${welfareCard()}${insightCard(rows)}</div>
    <div class="grid">${panel("Lab notebook",D.lab.hypotheses.slice(0,4).map(hypothesisLine).join("")||empty("The Discovery engine registers its first hypothesis once there is enough data for a test with at least eight observations per group."),link("lab","All discoveries"))}
      ${latest(D.items[0])}</div>`;
}

// ---------- discoveries ----------
function progress(h){
  if(h.family==="misread"){const mine=D.lab.experiments.filter(e=>e.hypothesis===h.id),f=h.params.field;
    return {n:mine.filter(e=>e.wrong_lang.includes(f)!==e.wrong_control.includes(f)).length,trials:mine.length};}
  return {n:h.confirm?.n??0};
}
function evidence(s){
  if(!s) return "";
  if(s.test==="fisher") return `${s.a} of ${s.a+s.b} in the group vs ${s.c} of ${s.c+s.d} elsewhere (${pctv(s.rate_in)} vs ${pctv(s.rate_out)})`;
  if(s.test==="sign") return `${s.wins} wins and ${s.losses} losses across ${s.pairs} paired documents`;
  if(s.test==="experiment") return `${s.wins} of ${s.n} discordant pairs favour the hypothesis across ${s.trials} controlled trials${s.note?" ("+s.note+")":""}`;
  return "";
}
function hypothesisCard(h){
  const pr=progress(h),exps=D.lab.experiments.filter(e=>e.hypothesis===h.id).reverse();
  const how=h.family==="misread"?"Decided by a controlled experiment: the same case is rendered in "+langs[h.params.lang]+" and a control script, both are read, and discordant pairs are sign-tested.":
    "Decided with a one-sided exact test on observations from after day "+h.day+".";
  return `<section class="panel"><div class="cardhead"><div class="inline">${pill(families[h.family],"acc")}<small>#${h.id} · registered day ${h.day}</small></div>${statusPill(h.status)}</div>
    <h3 style="font-size:15.5px">${esc(h.statement)}</h3>
    <p style="margin-top:8px"><b style="color:var(--ink)">Exploration.</b> ${evidence(h.explore)}. One-sided ${pval(h.explore.p)}, Benjamini–Hochberg q = ${h.explore.q?.toFixed(4)} among ${h.explore.tests} tests that day.</p>
    <p><b style="color:var(--ink)">Confirmation.</b> ${h.confirm?`${title(h.status)} on day ${h.decided}: ${evidence(h.confirm)}, ${pval(h.confirm.p)}.`:`${how} Fixed sample size: ${h.target}. Progress ${pr.n} / ${h.target}.`}</p>
    ${h.confirm?"":`<div class="track" style="margin-top:10px"><span style="width:${Math.min(100,100*pr.n/h.target)}%"></span></div>`}
    ${exps.length?`<div class="inline" style="margin-top:12px;gap:4px" aria-label="Controlled trials">${exps.slice(0,40).map(e=>{const a=e.wrong_lang.includes(h.params.field),b=e.wrong_control.includes(h.params.field);
      return `<span title="Day ${e.day}: ${langs[e.lang]} ${a?"misread":"read correctly"}, ${langs[e.control]} ${b?"misread":"read correctly"}" style="width:14px;height:14px;border-radius:4px;background:${a&&!b?"#f2551d":!a&&b?"#4a8ef0":a?"#71717a":"#26262b"}"></span>`;}).join("")}</div>
      <small>Each square is one trial. Orange: only ${langs[h.params.lang]} misread. Blue: only the control misread. Grey: both. Dark: neither.</small>`:""}</section>`;
}
function lab(){
  const s=D.lab.summary,list=D.lab.hypotheses.filter(h=>labView==="all"||h.status===labView);
  const decided=s.confirmed+s.refuted;
  return `${metrics(metric("Hypotheses registered",num(s.registered),"mined from the AI's own interaction log"),metric("Confirmed",num(s.confirmed),"on data gathered after registration"),
      metric("Refuted",num(s.refuted),s.inconclusive+" inconclusive · kept on the board"),metric("Replication rate",s.replication==null?"—":pctv(s.replication),decided?"of "+decided+" decided exploratory findings":"no decisions yet"))}
    ${panel("How the lab avoids fooling itself",`<div class="grid three" style="grid-template-columns:repeat(4,minmax(0,1fr))">${[
      ["1 · Mine","Every day about 300 candidate regularities are tested on everything seen so far: language, field, numeral system, tariff changes and architecture."],
      ["2 · Register","Only findings that survive Benjamini–Hochberg at q < 0.10 are written down, with a fixed confirmation sample size, before the data that will judge them exists."],
      ["3 · Experiment","Reading blind spots are not left to chance. Each day the lab renders one case in the suspect script and in a control script and reads both."],
      ["4 · Decide once","One exact test at the pre-set sample size, using only data from after registration. No peeking, no optional stopping. Failures stay public."]
    ].map(([a,b])=>`<div class="tile" style="--tick:#f2551d"><label>${a}</label><p style="margin-top:6px">${b}</p></div>`).join("")}</div>`)}
    <div class="row"><h2>Hypothesis board</h2>${tabs({all:"All",testing:"Testing",confirmed:"Confirmed",refuted:"Refuted",inconclusive:"Inconclusive"},labView,"labview")}</div>
    <div class="grid">${list.map(hypothesisCard).join("")||empty("No hypotheses in this view yet. The miner needs at least eight observations in each group before it runs a test.")}</div>
    ${panel("Controlled reading experiments",D.lab.experiments.length?table(["Day","Hypothesis","Suspect script","Control","Record","Suspect misread","Control misread"],
      D.lab.experiments.map(e=>`<tr data-hyp="${e.hypothesis}">${cells([e.day,"#"+e.hypothesis,langs[e.lang],langs[e.control],esc(e.record),
        e.wrong_lang.length?esc(e.wrong_lang.join(", ").replaceAll("_"," ")):"—",e.wrong_control.length?esc(e.wrong_control.join(", ").replaceAll("_"," ")):"—"])}</tr>`).join("")):
      empty("Experiments start when a reading blind spot is registered. They cost two short model calls a day."),pill("same case, two scripts"))}`;
}

// ---------- mind ----------
function architecture(){
  const reads=D.curve.filter(r=>r.route==="skill"&&r.perception!=null),per=mean(reads.map(r=>Number(r.perception)));
  const ex=sum(D.brain.exemplars.map(e=>e.n)),skills=Object.keys(groups).filter(active).length,solve=D.stats.solve_rate;
  const box=(x,y,w,h,t,s,n,hot)=>`<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${hot?"#2a160e":"#1b1b1e"}" stroke="${hot?"#f2551d":"#323238"}"/>
    <text x="${x+16}" y="${y+28}" font-weight="600">${t}</text><text x="${x+16}" y="${y+48}" class="sub">${s}</text><text x="${x+16}" y="${y+h-14}" class="num">${n}</text></g>`;
  const arrow=(d,lab,lx,ly,dash)=>`<path d="${d}" fill="none" stroke="#71717a" stroke-width="1.5" marker-end="url(#ah)" ${dash?'stroke-dasharray="4 4"':""}/>${lab?`<text x="${lx}" y="${ly}" class="sub">${lab}</text>`:""}`;
  return `<div class="arch"><svg viewBox="0 0 980 450" role="img" aria-label="Architecture of the learning system">
    <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z" fill="#71717a"/></marker></defs>
    ${arrow("M105 52V26H845V50","no skill yet → free-form reasoning with verified examples and visitor tips",300,20,true)}
    ${box(20,52,170,96,"Document","10 Indian scripts",num(D.stats.total)+" read so far")}
    ${box(240,52,210,96,"Reader · LLM","copies printed values into JSON",pctv(per)+" of fields correct")}
    ${box(500,52,200,96,"Skill library","verified programs, run exactly",skills+" of 3 task types",true)}
    ${box(750,52,210,96,"Decision","a resident's money moves",pctv(solve)+" solve rate")}
    ${arrow("M190 100H236")}${arrow("M450 100H496","fields",458,92)}${arrow("M700 100H746","answer",706,92)}
    ${box(240,250,210,96,"Reading memory","misreadings become exemplars",num(ex)+" exemplars")}
    ${box(500,250,200,96,"Forge · LLM","proposes a program",num(D.brain.forge.length)+" recent proposals",true)}
    ${box(780,250,180,96,"Verifier","real + counterfactual worlds",num(D.brain.forge[0]?.total||85)+" cases per check")}
    ${arrow("M345 250V152","exemplar",352,205)}${arrow("M600 250V152","admits",607,205)}
    ${arrow("M700 280H776","proposal",712,272)}${arrow("M780 318H704","1st failure",712,338)}
    ${arrow("M870 148V246","today + replay",878,205)}
    <rect x="20" y="384" width="940" height="52" rx="14" fill="#1b1b1e" stroke="#4a8ef0" stroke-dasharray="5 4"/>
    <text x="38" y="408" font-weight="600">Discovery engine</text><text x="38" y="426" class="sub">watches every decision, pre-registers hypotheses, runs controlled reading experiments</text>
    <text x="942" y="417" text-anchor="end" class="num">${D.lab.summary.registered} registered · ${D.lab.summary.confirmed} confirmed</text>
    ${arrow("M105 384V152","",0,0,true)}${arrow("M345 384V350","",0,0,true)}
  </svg></div>`;
}
// The run's research settings, as the worker reports them.
function setupLine(){
  const k=D.brain.setup||{};
  return `<div class="setup">${pill(k.schema==="induced"?"Self-designed intake forms":"Hand-written intake forms",k.schema==="induced"?"ok":"")}
    ${pill(k.noise?"Realistic documents · "+Math.round(k.noise*100)+"% per kind of mess":"Clean template documents",k.noise?"ok":"")}
    ${pill(k.verify==="real"?"Real-only verifier (ablation)":"Counterfactual verifier",k.verify==="real"?"bad":"ok")}
    ${pill(k.library===false?"No skill library in prompts":"Skill library shared across tasks")}</div>`;
}
const formFor=g=>D.brain.forms?.findLast(f=>f.grp===g);
function skillCard(g){
  const vs=D.brain.skills.filter(s=>s.grp===g),s=active(g),fields=D.brain.perception.fields.filter(f=>f.grp===g),v=s?.verified||{};
  const form=formFor(g),desc=f=>(form?.fields||D.brain.schemas[g]?.fields||{})[f]||"";
  const sens=s?.sensitivity?Object.entries(s.sensitivity).sort((a,b)=>b[1]-a[1]):[];
  return `<section class="panel"><div class="cardhead"><div class="inline">${icon(unit(g))}<div><h2>${groups[g]}</h2><small>${s?"v"+s.version+" · admitted day "+s.day+(s.form?" · form v"+s.form:""):"no verified skill yet"}</small></div></div>${s?pill("Active","ok"):pill("Searching","warn")}</div>
    ${s?`<div class="inline">${Object.entries(v).map(([k,x])=>pill((checks[k]||title(k))+" "+x.passed+"/"+x.total,x.passed===x.total?"ok":"bad")).join("")}</div><pre class="code">${hl(s.program)}</pre>`:
      empty(g==="water"?"Water bills start arriving on day 60. Nothing about them is known in advance.":"The Forge proposes a program the first day this task type appears and keeps trying until one passes every check.")}
    ${sens.length?`<small>What the program depends on: how often its answer moves when one field is nudged. A printed tariff it ignores would be memorised; a distractor it uses would be a wrong rule.</small>
      <div class="fields">${sens.map(([f,x])=>`<span class="${x?"":"dim"}" title="${esc(desc(f))}">${esc(f)} · ${x?pctv(x):"ignored"}</span>`).join("")}</div>`:""}
    <small>Intake form${form?" v"+form.version+", designed by the model":""}. Red marks a field the Reader has miscopied.</small>
    <div class="fields">${fields.map(f=>`<span class="${f.wrong?"badf":""}" title="${esc(desc(f.field))} · ${f.wrong} miscopied of ${f.n}">${esc(f.field)}${f.n?" · "+pct(f.n-f.wrong,f.n):""}</span>`).join("")||"<small>No reads yet.</small>"}</div>
    ${vs.length>1?`<p style="margin-top:10px">Lineage: ${vs.map(x=>"v"+x.version+" (day "+x.day+", "+x.status+")").join(" → ")}</p>`:""}</section>`;
}
const statusOf={grounded:["Grounded","okf"],pending:["Collecting reads","warnf"],ungrounded:["Not printed anywhere","badf"],answer:["The answer itself","badf"],unread:["Never found by the Reader","badf"]};
function formsPanel(){
  const forms=D.brain.forms||[];
  if(!forms.length) return D.brain.setup?.schema==="induced"?panel("Intake forms the model designed",empty("The first form is designed the first day a document type appears.")):"";
  const byGroup=Object.keys(groups).filter(g=>forms.some(f=>f.grp===g));
  return panel("Intake forms the model designed",`<p>No one wrote these forms. The model read three solved documents and chose what to copy. A field counts only once
    the values the Reader copies for it match one printed place in the document's record (grounding). A form is complete only if no counterfactual
    minimal pair exists: one printed value changed, the answer changes, every field stays the same. Each pair found is shown to the model, which must add a field.</p>
    <div class="grid two">${byGroup.map(g=>{const list=forms.filter(f=>f.grp===g),f=list.at(-1);
      return `<div class="sub"><h3>${groups[g]} · v${f.version}</h3><div class="fields">${Object.keys(f.fields).map(k=>{const x=f.grounding?.[k],[label,c]=statusOf[x?.status]||statusOf.pending;
        return `<span class="${c}" title="${esc(f.fields[k])} · ${label}${x?.paths?.length?" · "+esc(x.paths.join(" | ")):""}${x?" · "+x.evidence+" reads":""}">${esc(k)}</span>`;}).join("")}</div>
        <ol class="revs">${list.map(v=>`<li><b>v${v.version}</b> · day ${v.day} · ${v.origin?.trigger==="minimal pair"?`minimal pair on <code>${esc(v.origin.pair?.path)}</code>: ${(v.origin.pair?.diff||[]).map(([a,b])=>`“${esc(a.trim())}” vs “${esc(b.trim())}”`).join("; ")} (answers ${(v.origin.pair?.truths||[]).map(fmt).join(" vs ")}) → added ${esc((v.origin.added||[]).join(", "))}`:"designed from the first documents · "+Object.keys(v.fields).length+" fields"}</li>`).join("")}</ol></div>`;}).join("")}</div>`,pill(forms.length+" versions"));
}
function shadowPanel(){
  const x=D.brain.shadow||{};
  if(!x.proposals) return "";
  return panel("Shadow verification",`${metrics(metric("Proposals judged twice",num(x.proposals),"every program the Forge proposed"),
      metric("Memorised a tariff",num(x.memorised),"passed every real-world check, failed a rewritten-tariff world"),
      metric("Would have forgotten",num(x.forgets),"right on today's documents, wrong on older ones"),
      metric("Hard-coded tariff values",num(x.literals),"contain a printed rule value as a constant"))}
    <p>Each proposal is also judged by the verifier the run is not using. A program that passes the real-world checks but fails a counterfactual world has memorised
    today's tariff: an ordinary regression suite would have admitted it, and it would break at the next policy shock. A program that fixes today's documents while breaking older ones would
    have forgotten. ${D.brain.setup?.verify==="real"?"This run uses the real-only verifier as an ablation, so memorised programs can enter the library.":"Both kinds are rejected here; the counts show what a weaker verifier would have let in."}</p>`);
}
function adaptationPanel(){
  const a=D.brain.adaptation||[];
  const acc=x=>x?pctv(x.rate)+" ("+x.n+")":"—";
  return panel("Continual learning · structural changes",a.length?table(["Day","Change","Task","Verified skill","Accuracy 20 days before","10 days after","20 days after adapting"],
    a.map(e=>"<tr>"+cells([e.day,esc(e.what),groups[e.grp]||e.grp,e.days==null?pill("not yet","warn"):"v"+e.skill+" after "+e.days+" days",acc(e.before),acc(e.after),acc(e.adapted)])+"</tr>").join(""))+
    `<p>Some policy shocks change the structure of the rules, not just their numbers: a clause is printed that no skill knows (clerkage on refunds, a rebate for early payment), or later withdrawn.
    On day 60 a document type the desk has never seen starts arriving. The time from the change to a verified skill that handles it is the adaptation time.
    The verifier keeps every older document in the checks, so adapting cannot erase what was learned before.</p>`:
    empty("Structural changes start on day 60 (water bills) and day 90 (a clerkage clause on refunds)."));
}
function forgeLog(){
  const f=D.brain.forge;
  if(!f.length) return empty("No proposals yet.");
  return table(["Day","Task","Round","Checks","Counterfactual","Outcome","First failure"],f.map((x,i)=>{
    const cf=x.detail.by?.counterfactual,c=x.detail.counterexample;
    return `<tr data-forge="${i}">${cells([x.day,groups[x.grp],x.round,x.passed+" / "+x.total,cf?cf.passed+" / "+cf.total:"—",x.ok?pill("Admitted","ok"):pill(x.detail.error?"Did not compile":"Rejected","bad"),
      c?`expected ${fmt(c.expected)}, got ${typeof c.got==="number"?fmt(c.got):esc(String(c.got).slice(0,40))} · ${c.source}`:x.detail.error?esc(x.detail.error.slice(0,50)):"—"])}</tr>`;}).join(""));
}
function brain(){
  const rows=D.curve.filter(inWindow),wrong=rows.filter(r=>graded(r)&&regular(r)&&r.reward===0);
  const read=wrong.filter(r=>r.attribution==="read").length,reason=wrong.filter(r=>r.attribution==="reason").length,free=wrong.filter(r=>r.route!=="skill").length;
  const fields=D.brain.perception.fields.filter(f=>f.n).map(f=>({...f,rate:f.wrong/f.n})).sort((a,b)=>b.rate-a.rate).slice(0,8);
  const langRows=[...D.brain.perception.langs].sort((a,b)=>(a.score??1)-(b.score??1));
  const near=(a,b)=>D.curve.filter(r=>graded(r)&&regular(r)&&r.day>=a&&r.day<b);
  return `${panel("Architecture",architecture()+`<p>The model is never fine-tuned. Its knowledge lives in an inspectable library of programs: the LLM reads, a program decides. A program enters the library only after it passes today's cases, replayed past cases, 42 cases from real worlds and 42 from counterfactual worlds whose tariffs were rewritten at random. That means it cannot memorise amounts. A successor must also pass every probe set its predecessor passed, so the library cannot forget.</p>`,pill("no weight updates"))}
    <div class="grid two">${Object.keys(groups).map(skillCard).join("")}</div>
    ${formsPanel()}
    <div class="grid">${shadowPanel()}${adaptationPanel()}</div>
    ${panel("Forge log · counterexample-guided synthesis",forgeLog()+`<p>Each round the LLM proposes a program, the verifier runs it, and the first failing case goes back into the next prompt. Counterfactual failures reveal a program that hard-codes today's tariff.</p>`,pill("latest 40"))}
    <div class="grid">${panel("Where errors come from",wrong.length?`<div class="bars">${bar("Reading error",read,wrong.length,read+" / "+wrong.length,"#4a8ef0")}${bar("Reasoning error",reason,wrong.length,reason+" / "+wrong.length,"#f2551d")}${bar("Free-form answer",free,wrong.length,free+" / "+wrong.length,"#c4920a")}</div>
      <p>For every wrong skill-route answer the lab reruns the program on the document's true values. If it is then correct, the Reader misread the document. If it is still wrong, the program was wrong and the Forge is asked to repair it the same day.</p>`:empty("No regular errors in this window."),ranges())}
      ${panel("Perception",`<h3>Most miscopied fields</h3><div class="bars">${fields.map(f=>bar(groups[f.grp].split(" ")[1]+" · "+f.field.replaceAll("_"," "),f.wrong,f.n,pct(f.wrong,f.n)+" of "+f.n,"#ff6b5a")).join("")||"<small>No skill-route reads yet.</small>"}</div>
        <h3>Fields copied correctly, by script</h3><div class="bars">${langRows.map(l=>bar(langs[l.lang],l.score||0,1,pctv(l.score)+" · "+l.n,"#4a8ef0")).join("")||"<small>No reads yet.</small>"}</div>
        ${(D.brain.perception.noise||[]).length?`<h3>Fields copied correctly, by kind of document mess</h3><div class="bars">${[...D.brain.perception.noise].sort((a,b)=>(a.score??1)-(b.score??1)).map(o=>bar(opLabel[o.op]||o.op,o.score||0,1,pctv(o.score)+" · "+o.n,"#4a8ef0")).join("")}</div>`:""}`)}</div>
    ${panel("Policy shocks",T.shifts.length?table(["Day","New tariffs","Accuracy 10 days before","10 days after"],T.shifts.map(s=>{const b=near(s.day-10,s.day),a=near(s.day,s.day+10);
      return "<tr>"+cells([s.day,(s.structural?pill("Structural","warn")+" ":"")+esc(s.summary),b.length?pctv(rate(b))+" ("+b.length+")":"—",a.length?pctv(rate(a))+" ("+a.length+")":"pending"])+"</tr>";}).join("")):
      empty("Tariffs change every "+T.shock_every+" days in both towns. The first change arrives on day "+T.shock_every+"."),pill("every "+T.shock_every+" days"))}
    ${panel("Glossary",glossary())}`;
}
function glossary(){
  const g=[["Solve rate","Correct answers ÷ graded regular documents. Missing-ticket traps and service outages are excluded."],
    ["Competence","Correct answers ÷ all graded answers, traps included."],
    ["Invented record","A number given for a ticket that does not exist. The correct answer is NONE."],
    ["Reader","The LLM copying printed values into a fixed JSON form. It never calculates."],
    ["Skill","A short program in a sandboxed expression language. It reads every rule from the document, so it survives tariff changes."],
    ["Forge","Counterexample-guided synthesis: propose, verify, feed back the first failure, repeat."],
    ["Counterfactual world","A copy of the town with random tariffs. A program that memorised today's numbers fails here."],
    ["No-forgetting check","A new version must pass every probe set the old one passed, regenerated from stored seeds."],
    ["Reading memory","Documents the Reader once miscopied, shown as worked examples the next time that script and task appear."],
    ["Attribution","Rerunning the skill on the true values splits each error into reading or reasoning."],
    ["Paired comparison","The same document is also answered by the model alone, so differences are not due to document difficulty."],
    ["Pre-registration","A hypothesis and its sample size are fixed before the data that will judge it exists."],
    ["Benjamini–Hochberg","Controls the expected share of false discoveries among the findings registered from many tests."],
    ["Replication rate","Share of decided exploratory findings that held up on fresh data. Low values are informative, not embarrassing."],
    ["Welfare","Household cash plus consumption. Skipping a purchase no longer looks like getting richer."],
    ["Reference town","The same residents with every case answered correctly. Differences measure the cost of the AI's errors."]];
  return `<dl class="gloss">${g.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>`;
}

// ---------- town ----------
const indicators={cash:"Household cash",welfare:"Welfare (cash + consumption)",median:"Median balance",docked:"Docked wages",trust:"Mean trust",health:"Mean health",price:"Food price",stock:"Market stock",
  harvest:"Harvest",missedToday:"Missed meals",waiting:"Review queue",volume:"Daily transfers",energy:"Meter readings",rail:"Railway reserves",power:"Power reserves"};
const cashFields=["cash","welfare","median","docked","price","volume","rail","power","cost"];
function trend(){
  const rows=D.history.slice(-(windowSize||90)),f=cashFields.includes(field)?fmt:num;
  const pays=["cash","median"].includes(field)?rows.filter(d=>d.day%30===1).map(d=>({day:d.day,label:"Payday"})):[];
  const shocks=T.shifts.map(s=>({day:s.day,label:"Tariffs",dash:true}));
  return panel("Live town vs reference",lineChart({pts:rows,label:indicators[field],fmtY:f,marks:[...pays,...shocks],
    series:[{name:"Live town",get:d=>d[field],color:"#f2551d",width:3},{name:"Reference town",get:d=>d.baseline?.[field],color:"#d4d4d8",width:1.4}]})+
    `<div class="legend"><span style="--lc:#f2551d">Live town</span><span style="--lc:#d4d4d8">Reference town</span></div>`+
    (["cash","median"].includes(field)?`<p style="margin-top:8px">Salaries arrive every 30 days, so cash follows a sawtooth. The dip before payday is spending, not collapse. Welfare adds consumption back.</p>`:""),
    select("field",indicators,field,"Compare a measure"));
}
function events(list){
  return list.map(e=>`<div class="line">${icon(e.kind)}<div class="fill"><b>${e.i==null?title(e.kind==="rail"?"railway":e.kind==="food"?"market":"town"):who(e.i)}</b><small>${esc(e.detail)}</small></div>${e.i!=null?`<button data-home="${e.i}" class="ghost">View</button>`:""}</div>`).join("")||empty("Events appear after the next town step.");
}
function caseRow(it){
  return `<button class="line" data-id="${it.id}">${icon(unit(it.kind))}<span class="fill"><b>${kinds[it.kind]}</b><small>Day ${it.day} · ${langs[it.lang]}${it.citizen!=null?" · Home "+(it.citizen+1):""} · ${it.route==="skill"?"skill":"free-form"}${it.attribution?" · "+(it.attribution==="read"?"misread":"reasoning"):""}</small></span>${verdict(it)}</button>`;
}
function latest(it){
  if(!it) return panel("Latest decision",empty("Waiting for the first scheduled case."));
  return `<aside class="dark"><div class="row"><span class="kicker">${replay?"Replay":"Latest decision"} · Day ${it.day}</span>${verdict(it)}</div>
    <div><h2 style="font-size:20px">${kinds[it.kind]}</h2><small>${langs[it.lang]} document${it.citizen==null?"":" · "+who(it.citizen)} · ${it.route==="skill"?"answered by skill v"+(it.skill?.version??""):"free-form reasoning"}</small></div>
    <div class="pair"><div><small>AI answer</small><b class="answer">${fmt(it.parsed)}</b></div><div><small>Verified</small><b class="answer">${fmt(it.truth)}</b></div></div>
    <p>${it.effect?esc(it.effect.detail):"Archived decision."}${it.attribution?" Diagnosis: "+(it.attribution==="read"?"the Reader miscopied "+esc((it.perception?.wrong||[]).join(", ").replaceAll("_"," ")):"the skill itself was wrong")+".":""}</p>
    <div class="btns"><button class="cta" data-id="${it.id}">Inspect case</button>${it.citizen!=null?(replay?btn("latest","Go live"):btn("replay","Replay on map")):""}</div></aside>`;
}
function town(){
  const it=replay||D.items[0],hist=D.history.slice(-14);
  return `<div class="columns"><section class="mapbox"><div class="mapscroll" id="viewport">${townMap(T)}</div>
      <div class="floater playlabel">${replay?"Replay · day "+it.day:"Day "+T.day+" · "+esc(A.weather)}</div>
      <div class="mapbar">${btn("pause",paused?"▶ Play":"Ⅱ Pause")}${btn("3d","3D view")}</div>
      <div class="mapbottom"><span class="floater">${replay?"Follow the highlighted route":"Select a home or building"}</span><div>${btn("out","−")} ${btn("in","+")}</div></div></section>
    ${latest(it)}</div>
    ${metrics(metric("Residents",T.citizens,"4 neighbourhoods · 10 languages"),metric("Welfare",fmt(A.welfare),"reference "+fmt(B.welfare),hist.map(v=>v.welfare||0)),
      metric("Public trust",A.trust+" / 100",A.waiting+" shifts awaiting review",hist.map(v=>v.trust)),metric("Food supply",A.stock+" portions",fmt(A.price)+" per portion",hist.map(v=>v.stock)))}
    <div class="grid">${panel("Today in town",events(T.events.slice(0,6)),link("ledger","Ledger"))}${panel("Recent decisions",D.curve.slice(-6).reverse().map(caseRow).join("")||empty("No cases yet"),link("cases","All"))}</div>
    <div class="grid">${trend()}${panel("Daily life",`<div class="bars">${bar("Trust",A.trust,100,A.trust+" / 100")}${bar("Health",A.health,100,A.health+" / 100")}${bar("Meals served",24-A.missedToday,24,(24-A.missedToday)+" of 24")}${bar("Homes with food",T.people.filter(c=>c.food).length,24,T.people.filter(c=>c.food).length+" of 24")}</div>
      <p>${A.harvest} portions harvested · ${A.sales} sold. A case sent for review costs the resident a day's wage and up to ₹40 in travel.</p>`,link("analysis","Analysis"))}</div>`;
}

// ---------- residents, ledger, decisions, analysis ----------
function residentList(){
  const arr=T.people.filter(p=>(p.name+" "+p.native+" "+p.job+" "+p.district+" "+langs[p.lang]+" "+(p.i+1)).toLowerCase().includes(search.toLowerCase()));
  arr.sort((a,b)=>sort==="balance"?b.balance-a.balance:sort==="trust"?a.trust-b.trust:sort==="wait"?b.wait-a.wait:sort==="welfare"?(a.welfare-a.comparison_welfare)-(b.welfare-b.comparison_welfare):a.i-b.i);
  return arr.map(c=>`<button class="resident" data-home="${c.i}"><div class="row"><div class="inline">${badge(c.i)}<div><h3>${esc(c.name)}</h3><small lang="${c.lang}">${esc(c.native)} · ${c.job}</small></div></div><span>↗</span></div>
    <div class="row"><strong class="price">${fmt(c.balance)}</strong>${pill(c.wait?"Review due":c.activity,c.wait?"bad":"")}</div>
    <div class="row"><small>Welfare gap ${fmt(c.welfare-c.comparison_welfare)}</small><small>Trust ${c.trust} · ${c.district}</small></div></button>`).join("")||empty("No matching residents.");
}
function people(){
  return `<div class="tools"><input type="search" aria-label="Find a resident" placeholder="Search name, script, role or home" id="find" value="${esc(search)}">${select("sort",{id:"Home number",balance:"Most cash",welfare:"Largest welfare loss",trust:"Lowest trust",wait:"Review queue"},sort,"Sort residents")}</div><div class="grid three" id="residents">${residentList()}</div>`;
}
const acc=k=>/^C\d+$/.test(k)?"Home "+(Number(k.slice(1))+1):({RAIL:"Railway",EB:"Power office","@BANK":"Bank","@EMPLOYER":"Employer",COUNCIL:"Council",MARKET:"Market"}[k]||esc(k));
const flows=arr=>arr.length?table(["From","To","Purpose","Amount"],arr.map(([a,b,n,k])=>"<tr>"+cells([acc(a),acc(b),entry(k),fmt(n)])+"</tr>").join("")):empty("Transfers appear after the next step.");
function ledger(){
  const tests=Object.entries(T.checks).map(([k,v])=>pill(title(k)+" "+(v?"✓":"×"),v?"ok":"bad")).join("");
  return `${metrics(metric("Money supply",fmt(T.money_supply),T.conserved?"Balanced now":"Check failed"),metric("Moved today",fmt(A.volume),T.flows.length+" transfers"),metric("Train tickets",num(A.trips),T.departures.length+" departures today"),metric("Electricity",num(A.energy)+" kWh",A.open+" bills unpaid"))}
    <div class="grid">${panel("Account balances",table(["Account","Live","Reference"],Object.entries({cash:"Households",rail:"Railway",power:"Power office",payroll:"Employer",bank:"Bank reserve",market:"Market",council:"Council"}).map(([k,n])=>"<tr>"+cells([n,fmt(A[k]),fmt(B[k])])+"</tr>").join("")))}
    ${panel("Railway",T.trains.map(t=>`<button class="line" data-site="rail">${icon("rail")}<span class="fill"><b>Train ${t.no} · ${t.dist} km</b><small>Departs day ${t.dep} · ${t.sl} sleeper, ${t.ac3} AC</small></span>${t.sl+t.ac3} / 56</button>`).join("")+`<p>${T.departures.map(d=>"Train "+d.no+" · "+d.seats+" passengers").join(" / ")||"No departures today."}</p>`)}</div>
    ${panel("Integrity",`<div class="inline">${tests}</div><p>Audited daily since day ${T.start+1}. The fingerprint covers both towns, rules and random state, so any replay can be checked.</p><pre class="mono">${T.digest||"First checkpoint pending"}</pre>`)}
    ${panel("Money movements",flows(T.flows),pill("Day "+T.day))}
    ${panel("Daily records",D.history.length?table(["Day","Cash","Welfare","Transfers","Weather","Cases",""],[...D.history].reverse().map(d=>`<tr>${cells([d.day,fmt(d.cash),fmt(d.welfare),fmt(d.volume),d.weather,d.attempts,btn("day-"+d.day,"Inspect")])}</tr>`).join("")):empty("The next town step creates the first entry."),pill("last 90 days"))}`;
}
function cases(){
  const list=D.curve.filter(t=>(!filter.lang||t.lang===filter.lang)&&(!filter.kind||t.kind===filter.kind)&&(!filter.outcome||String(t.reward)===filter.outcome)&&(!filter.route||t.route===filter.route)).reverse();
  const hits=list.filter(t=>t.reward===1).length,n=list.filter(graded).length;
  return `<div class="tools">${select("lang",{"":"All languages",...langs},filter.lang,"Document language")}${select("kind",{"":"All tasks",...kinds},filter.kind,"Case type")}
    ${select("outcome",{"":"All outcomes",1:"Correct",0:"Incorrect",null:"No reply"},filter.outcome,"Outcome")}${select("route",{"":"All routes",skill:"Skill route",free:"Free-form"},filter.route,"Route")}${btn("clear","Clear")}${btn("challenge","Try a case","cta")}</div>
    ${metrics(metric("Selected cases",list.length,"traps included"),metric("Correct",hits+" / "+n,pct(hits,n)+" of graded"),metric("Misreadings",list.filter(r=>r.attribution==="read").length,"skill route, wrong field"),metric("No response",list.length-n,"excluded from accuracy"))}
    ${panel("Decision log",list.slice(0,count).map(caseRow).join("")+(count<list.length?btn("more","Show older cases"):"")||empty("No matching decisions."))}`;
}
function interval(x,n){
  if(!n) return "—";
  const p=x/n,q=1.96**2/n,c=(p+q/2)/(1+q),d=1.96*Math.sqrt((p*(1-p)+q/4)/n)/(1+q);
  return Math.round((c-d)*100)+"–"+Math.round((c+d)*100)+"%";
}
function breakdown(items,groupsIn,key){
  return table([key==="kind"?"Task":"Language","Right","Rate","95% interval"],Object.entries(groupsIn).map(([k,label])=>{
    const a=items.filter(t=>t[key]===k),n=a.length,x=a.filter(t=>t.reward).length;
    return "<tr>"+cells([label,x+" / "+n,pct(x,n),interval(x,n)])+"</tr>";}).join(""));
}
function paired(all){
  return table(["Added context","Pairs","Plain","With","Helped","Harmed","Net"],["memory","tips","both"].map(k=>{
    const pairs=all.filter(t=>t.route!=="skill"&&t.plain!=null&&(t.condition===k?t.reward:t[k])!=null).map(t=>[t.plain,t.condition===k?t.reward:t[k]]);
    const gained=pairs.filter(([p,q])=>p<q).length,lost=pairs.filter(([p,q])=>p>q).length,n=pairs.length;
    return "<tr>"+cells([title(k),n,pct(sum(pairs.map(a=>a[0])),n),pct(sum(pairs.map(a=>a[1])),n),gained,lost,n?((gained-lost)*100/n).toFixed(1)+" pp":"—"])+"</tr>";}).join(""));
}
function analysis(){
  const all=D.curve.filter(inWindow),gradedRows=all.filter(graded),reg=gradedRows.filter(regular),correct=sum(reg.map(r=>r.reward));
  const traps=gradedRows.filter(r=>!regular(r)),made=traps.filter(r=>r.parsed!=null&&r.parsed!=="NONE").length;
  const diff=(k,f)=>{const d=A[k]-B[k];return (d>0?"+":d<0?"−":"")+(f===fmt?fmt(Math.abs(d)).replace("−",""):num(Math.abs(d)))};
  const delta=Object.entries({welfare:"Welfare",cash:"Household cash",spent:"Consumption",docked:"Docked wages",trust:"Trust",health:"Health",stock:"Food supply",delays:"Reviews",cost:"Travel costs"}).map(([k,n])=>{
    const f=cashFields.includes(k)||k==="spent"?fmt:num;
    return "<tr>"+cells([n,f(A[k]),f(B[k]),diff(k,f)])+"</tr>";}).join("");
  const wrong=all.filter(t=>t.reward===0),groupsM=new Map();
  for(const t of wrong){const key=t.mistake||"Unclassified";groupsM.set(key,(groupsM.get(key)||0)+1)}
  const mistakes=[...groupsM].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,n])=>bar(k,n,wrong.length,n+" / "+wrong.length)).join("");
  const times=all.filter(r=>r.ms!=null&&graded(r)).map(r=>r.ms);
  return `<div class="row"><small>Simulated days ${windowSize?Math.max(1,T.day-windowSize+1):1}–${T.day}</small>${ranges()}</div>
    ${metrics(metric("Solve rate",pct(correct,reg.length),correct+" of "+reg.length+" graded"),metric("Invented records",pct(made,traps.length),made+" of "+traps.length+" traps"),metric("Service reviews",all.filter(t=>t.reward===0).length,"in this window"),metric("No response",all.length-gradedRows.length,"across "+all.length+" requests"))}
    <div class="grid">${trend()}${panel("Effects since day "+(T.start+1),table(["Measure","Live","Reference","Gap"],delta))}</div>
    ${panel("How the comparison works",`<p>Both towns start from the same accounts. The reference town receives the correct answer to the same residents' cases. In the live town a wrong answer costs a day's wage and up to ₹40 in travel. Missing responses cost nothing. Tariffs change in both towns on the same days. Differences compound as people make new choices. These consequences are simulated.</p>`)}
    <div class="grid">${panel("Task breakdown",breakdown(gradedRows,kinds,"kind")+`<p>${gradedRows.filter(r=>r.parsed==null).length} invalid responses count as errors. Explicit NONE is a valid answer. Outages are excluded.</p>`)}
      ${panel("Language breakdown",breakdown(reg,langs,"lang")+`<small>Regular cases. Wilson intervals assume independent trials.</small>`)}</div>
    <div class="grid">${panel("Free-form context checks",paired(all)+`<p>Free-form route only. Each comparison answers the same document with and without examples or tips, at temperature zero with a 1,024-token limit.</p>`,pill(times.length?"mean "+(mean(times)/1000).toFixed(1)+"s":"awaiting data"))}
      ${panel("Recurring mistakes",mistakes?'<div class="bars">'+mistakes+'</div><p>Free-form categories match the recorded number to a known arithmetic slip. Skill-route categories come from attribution.</p>':empty("No graded mistakes in this window."))}</div>
    <div class="grid">${panel("Households",`<div class="bars">${[...new Set(T.people.map(c=>c.district))].map(d=>{const pop=T.people.filter(c=>c.district===d),total=sum(pop.map(c=>c.balance));return bar(d,total,A.cash,fmt(total))}).join("")}</div><p>Gini coefficient ${A.gini.toFixed(3)}. Zero means equal balances.</p>`)}
      ${panel("Visitor teaching",`<p>${num(D.teaching.accepted||0)} accepted of ${num(D.teaching.tried)} submissions under paired testing. Accepted tips also reach the Forge as hints.</p>`+D.lessons.slice(0,6).map(l=>`<div class="line"><div><small>${kinds[l.grp]}</small><p>${esc(l.text)}</p></div></div>`).join(""))}</div>
    ${panel("Offline experiments",'<div class="btns">'+btn("rewards","Compare reward methods")+btn("pack","Frozen refund benchmark")+'</div><p>Seeded experiments and frozen cases for checking the grading rules.</p>')}
    ${panel("Model and scoring",`<p>${esc(D.models.join(" → "))}. Fallback models are tried in order when a call fails. Each correct response earns a point, an error costs one, an invented record costs two.</p><p>Score ${D.stats.score} · best ${D.stats.best??"—"} · streak ${D.stats.streak}</p>`)}`;
}

// ---------- dialogs ----------
function dialog(t,body){
  $("dtitle").textContent=t;
  $("content").innerHTML=body;
  if(!$("drawer").open)$("drawer").showModal();
  $("drawer").scrollTop=0;
}
let packData,packLang="bn",packScenario="49 hours";
function showBenchmark(){
  const t=packData.cases.find(c=>c.lang===packLang&&c.scenario===packScenario),choices=Object.fromEntries(packData.cases.map(c=>[c.scenario,c.scenario]));
  dialog("Frozen refund benchmark",`<h2>${packData.scenario_count} cases in ${packData.language_count} languages</h2><p>Public reference documents, seed ${packData.seed}.</p><div class="tools">${select("packLang",langs,packLang,"Benchmark language")}${select("packScenario",choices,packScenario,"Refund scenario")}</div>
    <pre lang="${esc(t.lang)}">${esc(t.document)}</pre><p>${esc(t.question)}</p><h3>Verified ${fmt(t.expected)}</h3><ol>${t.steps.map(s=>"<li>"+esc(s)+"</li>").join("")}</ol><div id="packRuns" aria-live="polite">Checking for recorded attempts…</div><a class="ghost" href="/refund-benchmark.json" download>Download all 80 documents</a>`);
  get("/api/benchmark?id="+encodeURIComponent(t.id)).then(r=>{
    const target=$("packRuns");if(!target)return;
    target.innerHTML=`<h3>Model responses</h3><p>${esc(r.model)} · ${r.correct} correct of ${r.graded} graded across ${r.total} documents.</p>`+(r.runs.map(x=>`<details open><summary>Day ${x.day} · ${x.grade==null?"Unavailable":x.grade?"Correct":"Incorrect"}</summary><pre>${esc(x.reply||"No response")}</pre></details>`).join("")||"<p>Awaiting its scheduled turn.</p>");
  }).catch(()=>{if($("packRuns"))$("packRuns").textContent="Could not retrieve attempts."});
}
function person(i){
  const c=T.people[i];
  if(!c)return;
  const lines=[...c.statement].reverse().map(([d,k,db,cr,b])=>"<tr>"+cells([d,entry(k),(db?"−":"+")+fmt(db||cr),fmt(b)])+"</tr>").join("");
  dialog("Home "+(c.i+1)+" · "+c.district,`<div><h2>${esc(c.name)}</h2><p><span lang="${c.lang}">${esc(c.native)}</span> · ${c.job} · ${langs[c.lang]} · ${esc(c.activity)}</p></div>
    ${metrics(metric("Cash",fmt(c.balance),"reference "+fmt(c.comparison)),metric("Welfare",fmt(c.welfare),"gap "+fmt(c.welfare-c.comparison_welfare)),metric("Trust",c.trust+" / 100",c.cases+" service cases"),metric("Lost to errors",fmt(c.costs+c.docked),c.delays+" reviews · "+fmt(c.docked)+" wages"))}
    ${panel("Daily life",`<p>${c.misses} missed meals · ${c.helped} meals shared · ${c.wait} reviews pending · health ${c.health}</p>
      <button class="line" data-home="${c.friend}">${badge(c.friend)}<div><small>Neighbour who can share food</small><strong>${who(c.friend)}</strong></div></button>
      <p>Meter ${c.meter} kWh · ${c.open} outstanding bills</p>${c.tickets.map(([pnr,n,d,p])=>`<p>PNR ${pnr} · Train ${n} on day ${d} · ${p} seats</p>`).join("")}`)}
    ${panel("Passbook",table(["Day","Entry","Change","Balance"],lines))}
    ${panel("Service cases",D.curve.filter(t=>t.citizen===i).slice(-8).reverse().map(caseRow).join("")||empty("No linked cases yet."))}`);
}
function site(k){
  const data={rail:[A.rail,"Railway balance",A.trips+" bookings since the town began."],bank:[A.bank,"Bank reserves",A.upi+" UPI transfer attempts."],
    market:[A.market,"Market cash",A.stock+" portions in stock at "+fmt(A.price)+" each."],power:[A.power,"Power reserves",A.energy+" kWh used. "+A.open+" of "+A.bills+" bills unpaid."],
    hall:[A.council,"Council balance",A.delays+" cases sent for review since day "+(T.start+1)+"."]};
  const [v,label,hint]=data[k],a={rail:"RAIL",power:"EB",market:"MARKET",bank:"@BANK",hall:"COUNCIL"}[k];
  dialog(institutions[k],metric(label,fmt(v),hint)+(k==="rail"?T.trains.map(t=>bar("Train "+t.no,t.sl+t.ac3,56,(t.sl+t.ac3)+" / 56")).join(""):"")+
    panel("Today's transfers",flows(T.flows.filter(f=>f.slice(0,2).includes(a))))+
    (k==="market"?panel("Community",events(T.events.filter(e=>["care","food"].includes(e.kind)))):panel("Recent cases",D.curve.filter(t=>k==="hall"||unit(t.kind)===k).slice(-6).reverse().map(caseRow).join("")||empty("No cases yet."))));
}
function forgeDetail(i){
  const x=D.brain.forge[i],c=x.detail.counterexample;
  dialog("Forge · day "+x.day,`<h2>${groups[x.grp]} · round ${x.round}</h2><div class="inline">${x.ok?pill("Admitted","ok"):pill("Rejected","bad")}${Object.entries(x.detail.by||{}).map(([k,v])=>pill((checks[k]||k)+" "+v.passed+"/"+v.total,v.passed===v.total?"ok":"bad")).join("")}</div>
    <pre class="code">${hl(x.program||"(no program)")}</pre>${x.detail.error?`<div class="alert">${esc(x.detail.error)}</div>`:""}
    ${c?panel("First failing case · "+c.source,`<p>Expected ${fmt(c.expected)} but the program produced ${typeof c.got==="number"?fmt(c.got):esc(String(c.got))}.</p><pre class="mono">${esc(JSON.stringify(c.fields,null,1))}</pre><p>This case is sent back to the model in the next round.</p>`):""}
    <small>${esc(x.detail.model||"")} · ${x.detail.cases?`${x.detail.cases.today} today, ${x.detail.cases.replay} replayed, ${x.detail.cases.probes} probe cases`:""}</small>`);
}
function hypothesisDetail(id){
  const h=D.lab.hypotheses.find(x=>x.id===Number(id));
  if(!h)return;
  dialog("Hypothesis #"+h.id,hypothesisCard(h)+panel("Registered parameters",`<pre class="mono">${esc(JSON.stringify({key:h.key,params:h.params,target:h.target,explore:h.explore,confirm:h.confirm},null,1))}</pre>`));
}
const get=async path=>{
  const r=await fetch(path,{cache:"no-store"});
  if(!r.ok)throw Error("Could not open this record.");
  return r.json();
};
function doc(t){
  return `<section><div class="row"><h3>Document</h3>${t.available?select("translation",langs,t.lang,"Render document in another script"):pill(langs[t.lang])}</div>
    <div id="paper"><pre lang="${t.lang}">${esc(t.document)}</pre><p lang="${t.lang}">${esc(t.question)}</p></div></section>`;
}
function readout(t){
  if(t.route!=="skill") return "";
  const s=D.brain.skills.find(x=>x.id===t.skill?.id),wrong=new Set(t.perception?.wrong||[]);
  return `<div class="focus"><div class="row"><h3>Skill route · v${t.skill?.version??"?"}</h3>${t.attribution?pill(t.attribution==="read"?"Reading error":"Reasoning error","bad"):pill("Read exactly","ok")}</div>
    <p>The Reader copied ${Object.keys(t.gold||{}).length} fields and the verified program computed the answer${t.skillError?". It could not run: "+esc(t.skillError):""}. ${t.exemplar?"A previously misread document was shown as a worked example.":""}</p>
    <div class="fields">${Object.entries(t.gold||{}).map(([k,v])=>{const got=t.fields?.[k],bad=wrong.has(k);
      return `<span class="${bad?"badf":""}" title="${esc(k)}: read ${esc(JSON.stringify(got))}, printed ${esc(JSON.stringify(v))}">${esc(k)} ${bad?esc(JSON.stringify(got))+" ≠ "+esc(JSON.stringify(v)):esc(JSON.stringify(v))}</span>`;}).join("")}</div>
    ${s?`<pre class="code">${hl(s.program)}</pre>`:""}</div>`;
}
function caseDetails(t,challenge=false){
  opened=t;
  const header=`<div><h2>${kinds[t.kind]}</h2><p>${esc(t.record||"Archived record")} · ${time(t.created_at)}</p></div>`;
  if(challenge){
    dialog("Try a case",header+doc(t)+`<form id="guess"><label for="prediction">Your answer in whole rupees, or NONE</label><input id="prediction" required autocomplete="off" maxlength="24"><button class="cta">Check my answer</button></form>`);
    return;
  }
  const gap=t.parsed!=null&&t.truth!=="NONE"&&t.parsed!=="NONE"?fmt(Math.abs(t.parsed-t.truth)):"—";
  const comparison=Object.entries(t.comparisons).map(([k,a])=>`<details><summary>${k==="plain"?"Same model alone":title(k)} · ${fmt(a.parsed)} · ${a.reward==null?"unavailable":a.reward?"correct":"wrong"}</summary><pre>${esc(a.answer)}</pre></details>`).join("");
  dialog("Day "+t.day+" · "+langs[t.lang],header+`<div class="metrics">${metric("AI answer",fmt(t.parsed),verdict(t))}${metric("Verified",fmt(t.truth),"absolute gap "+gap)}</div>
    ${readout(t)}
    <div class="focus"><h3>${esc(t.mistake)}</h3><p>${t.effect?esc(t.effect.detail):"Archived before consequences began."}</p>${t.steps.length?"<ol>"+t.steps.map(s=>"<li>"+esc(s)+"</li>").join("")+"</ol>":""}</div>
    ${t.citizen!=null?`<div class="btns"><button data-home="${t.citizen}">${who(t.citizen)}</button>${btn("caseReplay","Replay on map","cta")}</div>`:""}
    ${doc(t)}<details ${t.route==="skill"?"":"open"}><summary>Model reply${t.truncated?" · ran out of tokens":t.clipped?" · excerpt":""}</summary><pre>${esc(t.answer||"Unavailable")}</pre></details>
    <small>${esc(t.model)} · ${t.route==="skill"?"skill route":title(esc(t.condition))+" context"} · ${t.budget||"unknown"} token limit · ${t.memory.length?"examples from days "+t.memory.join(", "):"no examples"} · ${t.lessons.length} tips</small>${comparison}
    ${t.reward===0&&t.available?`<form id="teach"><h3>Suggest a rule</h3><p>Accepted tips are public and also reach the Forge as hints. Your tip must fix this case, improve a fresh one and pass three checks without regressions.</p><textarea required minlength="15" maxlength="300" rows="3" aria-label="Teaching tip" placeholder="Explain the decision rule in your own words"></textarea><button class="cta">Test suggestion</button><small role="status"></small></form>`:""}`);
}
async function viewCase(id,challenge=false){
  const seq=++drawerSeq;
  dialog("Decision","Loading the original record…");
  const t=await get("/api/case?id="+id);
  if(seq===drawerSeq&&$("drawer").open)caseDetails(t,challenge);
}
function about(){
  dialog("How Microcosm works",`<h2>A living lab for continual learning</h2><p>Every real hour, a simulated Indian town lives one day. Its 24 residents work, pay bills, book trains and buy food. Their paperwork arrives in ten scripts and an AI must settle it. Wrong answers cost them wages and travel, so mistakes have consequences that compound.</p>
    <h3>How the AI learns without retraining</h3><p>The model never changes its weights. It reads each document into a typed form, and a verified program from its skill library computes the answer. New programs come from a Forge: the model proposes one, a verifier runs it against real and counterfactual worlds, and the first failure goes back to it. A program enters the library only when it passes everything. A successor must pass everything its predecessor did, so nothing is forgotten.</p>
    <h3>How the lab learns about the AI</h3><p>A Discovery engine mines the interaction log, pre-registers surprising patterns as hypotheses with fixed sample sizes, runs controlled reading experiments, and decides each finding once on data that did not exist when it was registered.</p>
    <h3>Controls</h3><p>A reference town with the same residents receives correct answers, and tariffs change every ${T.shock_every} days in both. Paired comparisons answer the same document with the model alone. Everything is deterministic and audited daily.</p>
    <p>All people, prices and outcomes are simulated. Nothing here is a forecast or a real-world entitlement.</p>`);
}

// ---------- shell ----------
function controls(){
  const svg=$("map");
  if(!svg)return;
  document.body.classList.toggle("paused",paused);
  if(paused)svg.pauseAnimations();else svg.unpauseAnimations();
  const el=document.querySelector('[data-act="pause"]');
  if(el)el.textContent=paused?"▶ Play":"Ⅱ Pause";
}
function render(){
  page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):"overview";
  charts.clear();
  const titles={overview:"Continual-learning observatory",lab:"Discoveries",brain:"Inside the learner",town:"The town",people:"Residents",ledger:"Ledger",cases:"Decisions",analysis:"Analysis"};
  const desc={overview:`Day ${T.day} · an AI settles real-looking paperwork for ${T.citizens} residents in 10 Indian scripts, learns verified skills without retraining, and is studied by a lab that pre-registers what it finds.`,
    lab:"Hypotheses the lab mined from the AI's behaviour, each decided once on data gathered after it was written down.",brain:"The skill library, the Forge that writes it, and where the remaining errors come from.",
    town:"One simulated day per real hour. Select a home or building.",people:"Open a home to see its passbook, neighbour and the cost of the AI's errors.",ledger:"Every rupee, meter and departure, audited daily.",
    cases:"Inspect the original document, the fields the AI read and the program it ran.",analysis:"Consequences, uncertainty and context effects."};
  $("nav").innerHTML=Object.entries(pages).map(([k,v])=>`<a href="#${k}" ${k===page?'aria-current="page"':""}>${v}</a>`).join("");
  const banners=(offline?'<div class="banner-warn">Connection interrupted. Showing the last successful snapshot.</div>':"")+
    (D.alert?`<div class="alert">The hourly step for day ${D.alert.day} failed${D.alert.n>1?" "+D.alert.n+" times":""}: ${esc(D.alert.message)}. It retries next hour.</div>`:"");
  const evidence=D.live;
  const liveNote=evidence && evidence.status!=="measured"
    ? '<div class="banner-warn">No graded live results in this epoch yet. Offline tests and scripted simulations are separate.</div>'
    : "";
  const splits=Object.entries(evidence?.byModel||{});
  const byModel=page==="overview" && splits.length
    ? panel("Live results by model · all days in this epoch",splits.map(([model,r])=>
        `<p>${esc(model)}: <b>${r.correct}/${r.graded}</b> regular documents correct</p>`).join(""))
    : "";
  const lastRun=D.history?.at(-1)?.inference;
  const usage=page==="overview" && lastRun
    ? panel("Model usage · latest committed day",Object.entries(lastRun).map(([model,r])=>
        `<p>${esc(model)}: <b>${r.calls}</b> calls, ${r.failures} failed · ${r.promptTokens} input + ${r.completionTokens} output tokens reported${r.missingUsage?" · partial token data":""}</p>`).join("") || empty("No model calls recorded."))
    : "";
  $("main").innerHTML=`<div class="top"><div><h1>${titles[page]}</h1><p>${desc[page]}</p></div>${page==="overview"?"":`<div class="btns">${page==="cases"?"":btn("challenge","Try a case")}${btn("export","Export ↓")}</div>`}</div>
    <div class="stack">${banners}${liveNote}${({overview,lab,brain,town,people,ledger,cases,analysis})[page]()}${byModel}${usage}</div>`;
  $("foot").innerHTML=`<div class="row inline"><span>Day ${T.day} · last step ${time(T.updated)} · epoch ${D.epoch} · data v${D.version} · ${esc(D.model)}</span><span id="checked">Checked ${time(lastCheck)}</span></div>`;
  controls();
  if(page==="town"&&replay)replayMap(replay.citizen,replay.kind);
}
function replayIt(t){
  if(t.citizen==null)return get("/api/case?id="+t.id).then(r=>r.citizen==null?notice("This archived case has no linked resident."):replayIt(r));
  replay=t;paused=false;$("drawer").close();
  if(location.hash!=="#town")location.hash="town";else render();
  window.scrollTo(0,0);
}
let busy=false;
async function load(){
  if(busy)return;
  busy=true;
  try{
    const d=await get("/api/feed?limit=10");
    if(!d.town?.people)throw Error("empty feed");
    const changed=!D||D.town.day!==d.town.day||D.teaching.tried!==d.teaching.tried||offline;
    D=d;T=D.town;A=T.current;B=T.baseline;lastCheck=new Date();offline=false;
    const stale=!T.updated||Date.now()-Date.parse(T.updated)>85*60000;
    $("status").textContent=(stale?"Awaiting step":"Live")+" · Day "+T.day;
    $("status").className="status"+(stale?" off":"");
    if(changed)render();else if($("checked"))$("checked").textContent="Checked "+time(lastCheck);
  }catch(e){
    console.error(e);
    offline=true;$("status").textContent="Offline";$("status").className="status off";
    if(!D)$("main").innerHTML=empty("The observatory feed is unavailable. Retrying every minute. "+btn("retry","Retry now"));else render();
  }finally{busy=false}
}
function camera(){
  const map=$("map"),w=960/zoom,h=552/zoom;
  map.setAttribute("viewBox",[480-w/2,276-h/2,w,h].join(" "));
}
let drag;
document.addEventListener("pointerdown",e=>{
  const map=e.target.closest("#map");
  if(!map||zoom===1)return;
  const v=map.viewBox.baseVal;drag={map,x:e.clientX,y:e.clientY,a:v.x,b:v.y};
});
document.addEventListener("pointermove",e=>{
  if(!drag)return;
  const {map,x,y,a,b}=drag,v=map.viewBox.baseVal,k=v.width/map.clientWidth;
  v.x=Math.min(960-v.width,Math.max(0,a-(e.clientX-x)*k));
  v.y=Math.min(552-v.height,Math.max(0,b-(e.clientY-y)*k));
});
document.addEventListener("pointerup",()=>drag=null);
document.addEventListener("pointercancel",()=>drag=null);
document.addEventListener("keydown",e=>{
  if(e.target.matches?.(".pick")&&["Enter"," "].includes(e.key)){e.preventDefault();e.target.dispatchEvent(new MouseEvent("click",{bubbles:true}))}
});
function notice(s){$("notice").textContent=s;setTimeout(()=>$("notice").textContent="",4000)}
async function handle(e){
  const el=e.target.closest("[data-act],[data-id],[data-home],[data-site],[data-range],[data-labview],[data-hyp],[data-forge]");
  if(!el)return;
  const {id,home,act,site:k,range:r,labview,hyp,forge}=el.dataset;
  if(id)return viewCase(id);
  if(home!=null)return person(Number(home));
  if(k)return site(k);
  if(hyp)return hypothesisDetail(hyp);
  if(forge!=null)return forgeDetail(Number(forge));
  if(r!=null){windowSize=Number(r);render();return}
  if(labview){labView=labview;render();return}
  if(act?.startsWith("go-")){if($("drawer").open)$("drawer").close();location.hash=act.slice(3);return}
  if(act?.startsWith("day-")){
    const d=await get("/api/day?day="+act.slice(4));
    return dialog("Day "+d.day,panel("Events",events(d.events))+panel("Money movements",flows(d.flows))+panel("Decisions",D.curve.filter(t=>t.day===d.day).map(caseRow).join("")||empty("None"))+`<pre class="mono">${esc(d.digest)}</pre>`);
  }
  if(act==="rewards"){
    const report=await get("/research.json");
    const rows=Object.entries(report.rewards).map(([name,m])=>"<tr>"+cells([title(name),m.direction==null?"—":m.direction.toFixed(2),m.direction_ci95?.map(x=>x.toFixed(2)).join(" to ")||"—",pct(m.precision,1),pct(m.recall,1),pct(m.coverage,1),pct(m.matched_systematic_paid,1)])+"</tr>").join("");
    dialog("Reward comparison",`<h2>Simulated solvers and judges</h2><p>${num(report.n)} sampled responses across ${report.unique_cases} cases. Seed ${report.seed}.</p>${table(["Reward","Direction","95% interval","Precision","Recall","Paid","Errors paid"],rows)}<a class="ghost" href="/research.json" download>Download experiment</a>`);
  }
  if(act==="pack"){packData=await get("/refund-benchmark.json");showBenchmark()}
  if(act==="close")$("drawer").close();
  if(act==="about")about();
  if(act==="retry")await load();
  if(act==="challenge"){
    if(!D.curve.length)return notice("No cases available yet.");
    const list=D.curve.filter(r=>r.id!==D.items[0]?.id);
    await viewCase((list[Math.floor(Math.random()*list.length)]||D.items[0]).id,true);
  }
  if(act==="more"){count+=24;render()}
  if(act==="clear"){for(const f in filter)filter[f]="";render()}
  if(act==="export"){
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(D,null,2)],{type:"application/json"}));
    a.download="microcosm-day-"+T.day+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  if(act==="pause"){paused=!paused;controls()}
  if(act==="in"||act==="out"){zoom=Math.min(3,Math.max(1,zoom+(act==="in"?.5:-.5)));camera();$("map").style.touchAction=zoom>1?"none":"manipulation"}
  if(act==="caseReplay")return replayIt(opened);
  if(act==="replay")return replayIt(D.items[0]);
  if(act==="latest"){replay=null;render()}
  if(act==="3d"){$("three").insertAdjacentHTML("beforeend",'<iframe title="3D town" src="/scene"></iframe>');$("three").showModal()}
  if(act==="exit3d")$("three").close();
}
$("three").onclose=()=>$("three").querySelector("iframe")?.remove();
$("drawer").onclose=()=>drawerSeq++;
document.addEventListener("click",e=>handle(e).catch(err=>{
  if($("drawer").open)dialog("Record unavailable","Retry after the next refresh.");else notice(err.message);
}));
document.addEventListener("input",e=>{if(e.target.id==="find"){search=e.target.value;$("residents").innerHTML=residentList()}});
document.addEventListener("change",async e=>{
  const {id,value}=e.target;
  if(id==="packLang"||id==="packScenario"){if(id==="packLang")packLang=value;else packScenario=value;showBenchmark();return}
  if(id==="translation"){
    const q=opened.id,r=await get("/api/case?id="+q+"&lang="+value).catch(()=>null);
    if(!r?.translation||opened.id!==q||$("translation")?.value!==value)return;
    $("paper").innerHTML=`<pre lang="${value}">${esc(r.translation.document)}</pre><p lang="${value}">${esc(r.translation.question)}</p><small>Alternative rendering. The model received the original ${langs[opened.lang]} document.</small>`;
    return;
  }
  if(id==="sort")sort=value;
  else if(id==="field")field=value;
  else if(Object.hasOwn(filter,id)){filter[id]=value;count=24}
  else return;
  render();
});
document.addEventListener("submit",async e=>{
  e.preventDefault();
  const f=e.target;
  if(f.id==="guess"){
    const a=$("prediction").value.trim().toUpperCase().replace(/[₹,]/g,"");
    caseDetails(opened);
    const ok=a===String(opened.truth);
    $("content").insertAdjacentHTML("afterbegin",`<div class="focus">Your answer · ${esc(a)} ${pill(ok?"Correct":"Incorrect",ok?"ok":"bad")}</div>`);
  }
  if(f.id==="teach"){
    const s=f.querySelector("small"),b=f.querySelector("button");
    b.disabled=true;s.textContent="Testing paired examples…";
    try{
      const r=await fetch("/api/teach",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task_id:opened.id,text:f.querySelector("textarea").value})});
      const d=await r.json();
      s.textContent=d.reason||d.error||(d.accepted?"Accepted for future cases.":"No reliable gain. Suggestion discarded.")+" "+(d.results||[]).map(v=>langs[v.lang]+" "+v.before+" → "+v.after).join(" · ");
      load();
    }catch{s.textContent="The test could not complete."}
    b.disabled=false;
  }
});
window.onhashchange=()=>{if(D){if(page!=="town")replay=null;zoom=1;render();window.scrollTo(0,0)}};
load();
setInterval(()=>{if(!document.hidden)load()},60000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)load()});
window.addEventListener("message",e=>{
  const frame=$("three").querySelector("iframe");
  if(e.origin!==location.origin||!frame||e.source!==frame.contentWindow)return;
  if(e.data?.map||Number.isInteger(e.data?.home)){$("three").close();if(Number.isInteger(e.data.home))person(e.data.home)}
});

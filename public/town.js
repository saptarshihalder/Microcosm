import {addresses} from "./streets.js";
import {townMap,replayMap} from "./map.js";

// ---------- formatting ----------
const $=s=>document.getElementById(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const num=n=>Math.round(Number(n)||0).toLocaleString("en-IN");
const fmt=n=>n==null?"—":n==="NONE"?"NONE":(Number(n)<0?"−₹":"₹")+num(Math.abs(Number(n)));
const pl=(n,one,more)=>`${n} ${Number(String(n).replace(/,/g,""))===1?one:(more||one+"s")}`;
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
const SERIES={refund:"var(--series-refund)",canary_refund:"var(--series-canary)",bill:"var(--series-bill)",balance:"var(--series-balance)",water:"var(--series-water)"}; // tokens.css, validated on this surface
const opLabel={reorder:"Fields reordered",layout:"Two-column layout",distractor:"Irrelevant numbers",correction:"Hand correction",numerals:"Mixed numerals",
  grouping:"1,28,850 grouping",decimals:"Paise (.00)",currency:"Rs. / INR / -/",ocr:"Scanner confusions",clean:"No mess"};
// A controlled trial reads the same case twice: in two scripts ("or" against "ta"), or with and without one kind of mess ("ml+distractor" against "ml").
const opPhrase=op=>{const s=opLabel[op]||op;return /^[A-Z][a-z]/.test(s)&&!s.startsWith("Rs")?s[0].toLowerCase()+s.slice(1):s};
const copyName=code=>{const [l,op]=String(code||"").split("+");return op?`${langs[l]||l} with ${opPhrase(op)}`:langs[l]||l||"—"};
const groupOf=k=>k==="canary_refund"?"refund":k;
const unit=k=>({bill:"power",balance:"bank",water:"water"})[groupOf(k)]||"rail";
// The pages run in reading order: the town, then the AI at work in it, then what the lab learns about the AI.
// The nav, the page-to-page links and the hints all follow this order.
const pages={overview:"Start here",town:"Town",people:"People",cases:"Decisions",ledger:"Money",brain:"How it learns",lab:"Discoveries",analysis:"Impact"};
const hints={overview:"The short version and today's numbers",town:"A live map of the town and its day",people:"Every household, its plans and its passbook",
  cases:"Each document the AI settled, and why",ledger:"Where every rupee went, checked daily",brain:"The AI's skills and how it earns them",
  lab:"What the lab has found out about the AI",analysis:"What the AI's mistakes cost people"};
const groupStarts=new Set(["town","brain"]);
const institutions={rail:"Railway station",market:"Food market",power:"Power office",bank:"Bank",hall:"Town hall"};
const entries={adjustment:"Desk adjustment",relief:"District grant",trade:"Household trade",levy:"District contribution",capital:"Start-up capital",shift:"Wages",produce:"Produce sale",food:"Food",ticket:"Train ticket",upi_out:"UPI sent",upi_in:"UPI received",refund:"Ticket refund",
  bill:"Electricity bill",upi_fail:"UPI failed",reversal:"UPI reversal",appeal:"Review travel",docked:"Docked wages",dividend:"Market dividend",payroll:"Payroll",market:"Market"};
const entry=k=>entries[k]||title(k);
const families={context:"Examples and tips",language:"Language difficulty",misread:"Reading blind spot",numerals:"Numeral system",shock:"Rule change",route:"Architecture",noise:"Document mess"};
const checks={today:"Today",probe:"Real worlds",counterfactual:"Counterfactual worlds",replay:"Replay"};
const glyphs={rail:"M6 18h12M8 18l-3 4m11-4 3 4M5 5q0-3 3-3h8q3 0 3 3v10q0 3-3 3H8q-3 0-3-3ZM5 10h14m-10 4h.2m5.6 0h.2",power:"M14 2 4 14h7l-1 8 10-13h-7z",
  bank:"M3 9h18L12 3ZM5 18v-6m7 6v-6m7 6v-6M3 21h18",food:"M12 21V10m0 5Q2 15 3 6q9 1 9 9Zm0-5q0-7 9-8 0 9-9 8Z",care:"M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6Z",
  case:"M5 3h14v18H5ZM8 8h8M8 12h8M8 16h4",water:"M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z",lab:"M9 3h6M10 3v6L4 19a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-10V3M7 15h10"};
const svgIcon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[k]||glyphs.case}"/></svg>`;
const icon=k=>`<span class="glyph">${svgIcon(k)}</span>`;
const pill=(s,c="")=>`<span class="chip ${c}">${esc(s)}</span>`;
const verdict=r=>r.reward==null?pill("No reply"):r.reward===1?pill("Correct","ok"):pill(r.parsed==null?"Invalid":"Incorrect","bad");
const statusPill=s=>({testing:pill("Testing","acc"),confirmed:pill("Confirmed","ok"),refuted:pill("Refuted","bad"),inconclusive:pill("Inconclusive")})[s]||pill(s);
const btn=(key,s,c="")=>`<button type="button" data-act="${key}" class="${c}">${s}</button>`;
const link=(page,s)=>btn("go-"+page,s,"ghost");
const empty=s=>`<div class="empty">${s}</div>`;
const panel=(s,body,more="",cls="")=>`<section class="panel ${cls}"><div class="cardhead"><h2>${s}</h2>${more}</div>${body}</section>`;
// A column whose every filled cell is a figure is set as figures: Plex Mono, right-aligned, its head with it.
const figure=/^[-−+]?₹?[-−]?[\d,.]+(%| ?\/ ?[\d,.]+%?)?( \(\d+\))?$/;
const table=(headers,body)=>{
  const grid=[];
  const rows=String(body).replace(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/g,(m,attrs,inner)=>{let k=0;const r=[];grid.push(r);
    return `<tr role="row"${attrs}>`+inner.replace(/<td>([\s\S]*?)<\/td>/g,(c,v)=>{const i=k++,h=headers[i]||"";r.push(v.replace(/<[^>]+>/g,"").trim());
      return `<td role="cell"${h?` data-label="${esc(h)}"`:""} data-col="${i}">${v}</td>`;})+"</tr>"});
  const numeric=headers.map((h,i)=>{const vals=grid.map(r=>r[i]).filter(v=>v&&v!=="—"&&v!=="-");return vals.length>0&&vals.every(v=>figure.test(v.replaceAll(" of ","/")))});
  const marked=rows.replace(/ data-col="(\d+)">/g,(m,i)=>numeric[i]?' class="num">':">");
  return `<div class="table${headers.length>4?" stacks":""}"><table role="table"><thead role="rowgroup"><tr role="row">${headers.map((h,i)=>`<th role="columnheader" scope="col"${numeric[i]?' class="num"':""}>`+h+"</th>").join("")}</tr></thead><tbody role="rowgroup">${marked}</tbody></table></div>`;
};
const cells=values=>values.map(v=>"<td>"+v+"</td>").join("");
const select=(id,opts,val,label)=>`<select id="${id}" aria-label="${label}">${Object.entries(opts).map(([k,v])=>`<option value="${esc(k)}" ${String(val)===String(k)?"selected":""}>${esc(v)}</option>`).join("")}</select>`;
const tabs=(opts,cur,key,cls="tabset")=>`<div class="${cls}">${Object.entries(opts).map(([k,v])=>`<button type="button" data-${key}="${k}" aria-pressed="${String(cur)===String(k)}">${v}</button>`).join("")}</div>`;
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
const plainOf=r=>r.plain;
const rangeName=()=>windowSize?"last "+windowSize+" days":"all time";
const ranges=()=>tabs({7:"7 days",30:"30 days",90:"90 days",0:"All"},windowSize,"range");
const who=i=>i==null?"Town":esc(T.people[i]?.name)+", home "+(i+1);
const active=g=>D.brain.skills.findLast(s=>s.grp===g&&s.status==="active");

// ---------- charts: thin marks, hairline grid, crosshair tooltip; colours come from classes in town.css ----------
const charts=new Map();let chartN=0;
const narrow=matchMedia("(max-width: 44rem)");
narrow.addEventListener("change",()=>{if(D)render()});
function lineChart(o){
  const {pts,series,fmtY=num,marks=[],lo:lo0,hi:hi0,xlab=p=>"D"+p.day,tip,label="Chart"}=o,w=narrow.matches?360:o.w||640,h=narrow.matches?240:o.h||220;
  if(pts.length<2) return empty(o.none||"This chart appears after two recorded points. One simulated day passes every real hour.");
  const L=56,R=8,Tp=14,Bm=24,id="c"+(++chartN);
  const vals=series.flatMap(s=>pts.map(s.get)).filter(v=>v!=null&&isFinite(v));
  let lo=lo0??Math.min(...vals),hi=hi0??Math.max(...vals);
  if(hi===lo){hi+=1;lo-=1}
  const X=i=>L+(w-L-R)*i/(pts.length-1),Y=v=>Tp+(h-Tp-Bm)*(1-(v-lo)/(hi-lo));
  let s=[0,.5,1].map(t=>{const v=lo+(hi-lo)*t;return `<path class="gridline" d="M${L} ${Y(v).toFixed(1)}H${w-R}"/><text x="${L-8}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end">${fmtY(v)}</text>`}).join("");
  const segs=sr=>{const out=[];let cur=[];pts.forEach((p,i)=>{const v=sr.get(p);if(v==null||!isFinite(v)){if(cur.length)out.push(cur);cur=[]}else cur.push([X(i),Y(v)])});if(cur.length)out.push(cur);return out};
  const P=c=>c.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ");
  let k=0;
  for(const m of marks){
    const i=pts.findIndex(p=>p.day>=m.day);
    if(i<0||(i===0&&m.day<pts[0].day))continue;
    const x=X(i).toFixed(1);
    s+=`<path class="mark ${m.cls||""}" d="M${x} ${Tp-6}V${h-Bm}"/>`+(m.label?`<text class="marklabel" x="${+x+4}" y="${h-Bm-6-(k++%3)*13}">${esc(m.label)}</text>`:"");
  }
  for(const sr of series) for(const c of segs(sr)) s+=c.length===1?`<circle class="${sr.cls}" cx="${c[0][0]}" cy="${c[0][1]}" r="3"/>`:
    `<polyline class="${sr.cls}" points="${P(c)}" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  const ticks=[...new Set([0,Math.floor((pts.length-1)/2),pts.length-1])];
  s+=ticks.map((i,j)=>`<text x="${X(i).toFixed(1)}" y="${h-5}" text-anchor="${j===0?"start":j===ticks.length-1?"end":"middle"}">${esc(xlab(pts[i]))}</text>`).join("");
  s+=`<line class="cross" x1="0" x2="0" y1="${Tp}" y2="${h-Bm}"/><rect x="${L}" y="0" width="${w-L-R}" height="${h}" fill="transparent"/>`;
  charts.set(id,{xs:pts.map((_,i)=>X(i)),w,html:i=>tip?tip(pts[i]):`<b>${esc(xlab(pts[i]))}</b>`+series.map(sr=>`<div><i class="${sr.cls}"></i>${esc(sr.name)}: ${sr.get(pts[i])==null?"—":fmtY(sr.get(pts[i]))}</div>`).join("")});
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
function bar(label,n,total,value,color,swatch=false){
  return `<div class="barline"><span title="${esc(label)}">${swatch?`<i style="--sw:${color}"></i>`:""}${esc(label)}</span><span class="track"><span style="width:${total?Math.min(100,100*n/total):0}%;${color?"--bc:"+color:""}"></span></span><b>${value}</b></div>`;
}
function metric(label,value,detail,series=[]){
  let graph="";
  if(series.length>1){
    const lo=Math.min(...series),span=Math.max(...series)-lo||1;
    const p=series.map((v,i)=>[(i*90/(series.length-1)).toFixed(1),(27-23*(v-lo)/span).toFixed(1)].join(",")).join(" ");
    graph=`<svg viewBox="0 0 90 34" aria-hidden="true"><polyline fill="none" stroke-width="2" stroke-linejoin="round" points="${p}"/></svg>`;
  }
  return `<div class="metric"><label>${label}</label><strong>${value}</strong><small>${detail}</small>${graph}</div>`;
}
const metrics=(...m)=>'<div class="metrics">'+m.join("")+"</div>";
// The change against the previous window of the same length, in words: no arrow, no colour.
function delta(cur,before){
  if(!windowSize) return "across every day of this run";
  if(cur==null||before==null) return "the first window with graded answers";
  const d=Math.round((cur-before)*100);
  return d===0?`level with the previous ${windowSize} days`:`${d>0?"+":"−"}${pl(Math.abs(d),"point")} on the previous ${windowSize} days`;
}

// ---------- the observatory ----------
function rolling(rows,k=14){
  const g=rows.filter(r=>graded(r)&&regular(r)&&plainOf(r)!=null);
  return g.map((r,i)=>{
    const w=g.slice(Math.max(0,i-k+1),i+1),b=w.map(plainOf).filter(v=>v!=null);
    return {r,k:i+1,day:r.day,acc:mean(w.map(v=>v.reward)),base:mean(b)};
  });
}
function rollingPane(rows){
  const marks=[...D.brain.skills.map(s=>({day:s.day,label:groups[s.grp].split(" ")[1]+" v"+s.version})),
    ...T.shifts.map(s=>({day:s.day,label:s.structural?"New rule":"Tariffs",cls:"rule"+(s.structural?" structural":"")}))];
  const roll=rolling(rows),chart=lineChart({pts:roll,lo:0,hi:1,w:720,h:250,marks,label:"Rolling accuracy of the whole system and of the same model alone",
    fmtY:v=>Math.round(v*100)+"%",xlab:p=>"Day "+p.day,
    series:[{name:"Whole system",get:p=>p.acc,cls:"s-system"},{name:"Same model alone",get:p=>p.base,cls:"s-alone"}],
    tip:p=>`<b>Day ${p.day}, answer ${p.k}</b><div><i class="s-system"></i>Whole system ${pctv(p.acc)}</div><div><i class="s-alone"></i>Same model alone ${pctv(p.base)}</div><small>${kinds[p.r.kind]} in ${langs[p.r.lang]}, ${p.r.route==="skill"?"skill route":"free-form"}, ${p.r.reward?"correct":"wrong"}</small>`,
    none:"The curve appears after two documents with matched answers."});
  // The legend names only the marks this window actually draws.
  const shown=test=>roll.length>0&&marks.some(m=>test(m)&&m.day>=roll[0].day&&m.day<=roll.at(-1).day);
  return `<section class="pane"><div class="cardhead"><h2>Rolling accuracy</h2>${ranges()}</div>
    <p class="caption">Share correct on up to 14 matched documents, ${rangeName()}.${roll.length?` Latest: <span class="measured">${pctv(roll.at(-1).acc)}</span>.`:""}</p>${chart}
    <div class="legend"><span>Whole system: skills, memory and tips</span><span class="dash" style="--lc:var(--color-muted)">Same model alone, same documents</span>${shown(m=>!m.cls)?'<span class="tick">Skill admitted</span>':""}${shown(m=>m.cls)?'<span class="tick dash" style="--lc:var(--color-accent)">Tariff or rule change</span>':""}</div>
    ${roll.length>1?`<details class="earlier"><summary>Table of the latest ${pl(Math.min(30,roll.length),"point")}</summary>${table(["Day","Answer","Whole system","Same model alone","Decision"],
      roll.slice(-30).reverse().map(p=>"<tr>"+cells([p.day,p.k,pctv(p.acc),pctv(p.base),`${kinds[p.r.kind]}, ${p.r.reward?"correct":"wrong"}`])+"</tr>").join(""))}</details>`:""}
    ${taskBars(rows)}</section>`;
}
const seen=g=>D.curve.some(r=>groupOf(r.kind)===g);
const checksOf=s=>Object.values(s?.verified||{}).reduce((a,x)=>[a[0]+x.passed,a[1]+x.total],[0,0]);
function skillTable(){
  const rows=Object.keys(groups).map(g=>{
    const s=active(g),f=formFor(g),since=D.curve.filter(r=>groupOf(r.kind)===g&&r.route==="skill"&&graded(r)),acc=rate(since),[p,t]=checksOf(s);
    return `<tr tabindex="0" data-act="go-brain">${cells([`<b>${groups[g]}</b>`,s?"v"+s.version:pill(seen(g)?"Searching":"Not seen yet",seen(g)?"acc":""),
      s?"Day "+s.day:"—",s?p+" of "+t:"—",acc==null?"—":pctv(acc)+" of "+since.length,f?"v"+f.version+", "+Object.keys(f.fields).length+" fields":"—"])}</tr>`;}).join("");
  return panel("Skill library",table(["Task","Skill","Admitted","Checks passed","Correct since","Intake form"],rows)+
    `<p>A skill is a program the Forge wrote and the verifier admitted. The model still reads each document; the program computes the answer.</p>`,link("brain","See how it learns"));
}
function taskBars(rows){
  return `<h3>Accuracy by task</h3><div class="bars">${Object.keys(kinds).map(k=>{
    const g=rows.filter(r=>r.kind===k&&graded(r)),x=g.filter(r=>r.reward).length;
    return bar(kinds[k],x,g.length,g.length?pctv(x/g.length)+" of "+g.length:"none yet",SERIES[k],true);}).join("")}</div>
    <p class="caption">Missing ticket counts a correct refusal (NONE) when the requested record does not exist. A numeric answer invents a record.</p>`;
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
  if(!D.brain.skills.length) out.push(`No skill admitted yet, so every answer is free-form reasoning. The Forge can try one eligible task per day once the form is ready.`);
  return out.slice(0,4);
}
function insightCard(rows){
  const per=Object.fromEntries(D.brain.perception.langs.map(l=>[l.lang,l]));
  return panel("Lab insights",`<ul>${insights(rows).map(s=>"<li>"+s+"</li>").join("")||"<li>Insights appear after the first graded answers.</li>"}</ul>
    <h3>Fields copied correctly, by script</h3><div class="scripts">${Object.keys(langs).map(l=>{const p=per[l];
      return `<span data-q="${p?.score==null?"":p.score<.9?"lo":""}" title="${langs[l]}: ${p?.score==null?"no skill-route reads yet":pctv(p.score)+" of fields copied correctly in "+pl(p.n,"document")+""}"><b lang="${l}">${script[l]}</b><i>${p?.score==null?"—":pctv(p.score)}</i></span>`;}).join("")}</div>`,link("lab","Discoveries"),"insight");
}
function hypothesisLine(h){
  const prog=h.confirm?"":`, ${progress(h).n} of ${h.target} fresh observations`;
  return `<button type="button" class="line" data-hyp="${h.id}"><span class="fill"><b>${esc(h.statement)}</b><small>${families[h.family]}, registered on day ${h.day}${prog}</small></span>${statusPill(h.status)}</button>`;
}
// The continual-learning trail: what changed in the world and what the learner did about it, by simulated day.
const formWhy=f=>"a minimal pair added "+esc((f.origin?.added||[]).join(", ").replaceAll("_"," "));
const held=x=>x.after&&x.after.n>=3?`no new version yet, and ${pctv(x.after.rate)} of the ${pl(x.after.n,"document")} since were correct`:"waiting for documents that carry the change";
function trail(){
  const first={},adapt=D.brain.adaptation||[],rank={shift:0,arrive:1,form:2,skill:3};
  for(const r of D.curve){const g=groupOf(r.kind);if(first[g]==null||r.day<first[g])first[g]=r.day}
  const ev=[...T.shifts.map(s=>({...s,type:"shift"})),
    ...adapt.filter(a=>/^New document type/.test(a.what)).map(a=>({day:a.day,grp:a.grp,type:"arrive"})),
    ...(D.brain.forms||[]).map(f=>({day:f.day,grp:f.grp,type:"form",f})),
    ...D.brain.skills.map(s=>({day:s.day,grp:s.grp,type:"skill",s}))].sort((a,b)=>a.day-b.day||rank[a.type]-rank[b.type]);
  const end=Math.max(2,T.day),at=d=>100*(Math.min(end,Math.max(1,d))-1)/(end-1),x=d=>at(d).toFixed(2)+"%",flip=d=>at(d)>78?" flip":"";
  const lane=(name,inner)=>`<div class="lane"><span>${name}</span><div class="track-line">${inner}</div></div>`;
  const shifts=ev.filter(e=>e.type==="shift");
  const lanes=lane("Tariffs and rules",shifts.map(e=>`<i class="ev shift${e.structural?" structural":""}${flip(e.day)}" style="left:${x(e.day)}">${e.structural?`<b>${esc((e.clauses||[]).join(", ")||"new rule")}</b>`:""}</i>`).join(""))+
    Object.keys(groups).map(g=>lane(groups[g],(first[g]==null?"":`<span class="spine" style="left:${x(first[g])};right:0"></span>`)+
      shifts.filter(e=>e.structural&&(e.groups||[]).includes(g)).map(e=>`<i class="ev shift structural" style="left:${x(e.day)}"></i>`).join("")+
      ev.filter(e=>e.grp===g&&e.type==="form").map(e=>`<i class="ev form" style="left:${x(e.day)}"></i>`).join("")+
      ev.filter(e=>e.grp===g&&e.type==="skill").map(e=>`<i class="ev skill${flip(e.day)}" style="left:${x(e.day)}"><b>v${e.s.version}</b></i>`).join(""))).join("")+
    `<div class="lane axis"><span></span><div class="track-line"><span style="left:0">Day 1</span><span style="left:50%">Day ${Math.round((1+end)/2)}</span><span style="left:100%">Day ${end}</span></div></div>`;
  const entries=ev.map(e=>{
    if(e.type==="shift"){
      const a=adapt.filter(y=>y.day===e.day&&!/^New document type/.test(y.what));
      return {day:e.day,cls:"deviation",what:e.structural?"New rule printed: "+esc((e.clauses||[]).join(", ")):"Tariffs changed in both towns",
        why:e.structural&&a.length?a.map(y=>`${groups[y.grp]||esc(y.grp)}: ${y.skill!=null&&y.days!=null?`skill v${y.skill} verified ${pl(y.days,"day")} later`:held(y)}.`).join(" "):esc(e.summary)};
    }
    if(e.type==="arrive"){
      const a=adapt.find(y=>y.day===e.day&&y.grp===e.grp);
      return {day:e.day,cls:"deviation",what:(groups[e.grp]||esc(e.grp))+"s started arriving",why:"A document type the desk had never seen; nothing about it was known in advance."+(a?.days!=null?` A verified skill followed ${pl(a.days,"day")} later.`:"")};
    }
    if(e.type==="form") return {day:e.day,what:`${groups[e.grp]} intake form v${e.f.version}`,
      why:e.f.origin?.trigger==="minimal pair"?`The model revised it after ${formWhy(e.f)}.`:`The model designed it from the first documents: ${Object.keys(e.f.fields).length} fields.`};
    const [p,t]=checksOf(e.s);
    return {day:e.day,what:`${groups[e.grp]} skill v${e.s.version} admitted`,
      why:`Passed ${p} of ${pl(t,"check")}${e.s.verified?.counterfactual?", counterfactual worlds included":""}.`+(e.s.status==="active"?"":" Since replaced by a successor.")};
  }).reverse();
  const li=r=>`<li class="${r.cls||""}"><time>Day ${r.day}</time><div><b>${r.what}</b><span>${r.why}</span></div></li>`;
  const log=entries.length?`<ol class="log">${entries.slice(0,6).map(li).join("")}</ol>`+
    (entries.length>6?`<details class="earlier"><summary>${entries.length-6} earlier entries</summary><ol class="log">${entries.slice(6).map(li).join("")}</ol></details>`:""):
    empty("The trail starts when the first document type arrives and the model designs its first intake form.");
  return `<section class="panel trail"><div class="cardhead"><div><h2>Continual-learning trail</h2><p class="caption">What changed in the world, and what the learner did about it, by simulated day.</p></div>${link("brain","See how it learns")}</div>
    <div class="lanes" aria-hidden="true">${lanes}</div>
    <div class="key" aria-hidden="true"><span><i class="ev form"></i>Intake form version</span><span><i class="ev skill"></i>Skill admitted</span><span><i class="ev shift"></i>Tariff change</span><span><i class="ev shift structural"></i>New rule</span></div>
    ${log}</section>`;
}
function overview(){
  const rows=D.curve.filter(inWindow),prev=D.curve.filter(inPrev);
  const reg=rows.filter(r=>regular(r)&&graded(r)),cur=rate(reg),before=prev.length?rate(prev.filter(regular)):null;
  const matched=reg.filter(r=>plainOf(r)!=null),alone=matched.map(plainOf);
  const traps=rows.filter(r=>r.kind==="canary_refund"&&graded(r)),made=traps.filter(r=>r.parsed!=null&&r.parsed!=="NONE").length;
  const reads=rows.filter(r=>r.route==="skill"&&r.perception!=null),perception=mean(reads.map(r=>Number(r.perception)));
  const skills=Object.keys(groups).filter(active).length,types=Object.keys(groups).filter(seen).length||3,kept=B.welfare?A.welfare/B.welfare*100:null;
  const fig=(dt,dd,note)=>`<div><dt>${dt}</dt><dd>${dd}</dd><dd>${note}</dd></div>`;
  return `<div class="grid split"><section class="pane reading-pane"><h2>How often the AI is right</h2>
      <p class="caption">Ordinary documents, ${rangeName()}. Trick requests for tickets that do not exist are scored separately.</p>
      ${alone.length>=4?`<p class="was"><span>On ${alone.length} matched cases, the system scored ${pctv(rate(matched))} and the model alone ${pctv(mean(alone))}.</span></p>`:""}
      <span class="reading">${pctv(cur)}</span>
      <p class="why"><span class="measured">${reg.filter(r=>r.reward).length} of ${reg.length}</span> answered correctly, ${delta(cur,before)}.</p>
      <dl class="figures">${fig("Skills learned",skills+" of "+types,skills?"kinds of paperwork now handled by a checked program":"still working on its first program")}
        ${fig("Reading accuracy",pctv(perception),reads.length?"of values copied correctly from "+pl(reads.length,"document")+"":"nothing read by a skill yet")}
        ${fig("Made-up answers",traps.length?made+" of "+traps.length:"—","times it gave an amount for a ticket that does not exist")}
        ${fig("Discoveries",D.lab.summary.confirmed+" confirmed",D.lab.summary.testing+" being tested, "+D.lab.summary.refuted+" ruled out")}
        ${fig("Wellbeing kept",kept==null?"—":kept.toFixed(1)+" of 100",`compared with a twin town where every answer is right. Since day ${T.start+1}, ${A.welfare<=B.welfare?"the gap in wellbeing is "+fmt(B.welfare-A.welfare):"this town is "+fmt(A.welfare-B.welfare)+" ahead in wellbeing"}, with ${fmt(A.docked)} in docked wages and ${pl(A.delays,"trip")} to get a decision reviewed.`)}</dl></section>
      ${rollingPane(rows)}</div>
    ${trail()}
    ${skillTable()}
    <div class="grid three">${panel("Lab notebook",D.lab.hypotheses.slice(0,4).map(hypothesisLine).join("")||empty("The Discovery engine registers its first hypothesis once there is enough data for a test with at least eight observations per group."),link("lab","All discoveries"))}
      ${insightCard(rows)}${latest(D.items[0])}</div>`;
}

// ---------- discoveries ----------
function progress(h){
  if(h.family==="misread"||h.family==="noise"){const mine=D.lab.experiments.filter(e=>e.hypothesis===h.id),f=h.params.field;
    const hit=w=>h.family==="noise"?w.length>0:w.includes(f);return {n:mine.filter(e=>hit(e.wrong_lang)!==hit(e.wrong_control)).length,trials:mine.length};}
  return {n:h.confirm?.n??0};
}
function evidence(s){
  if(!s) return "";
  if(s.test==="fisher") return `${s.a} of ${s.a+s.b} in the group vs ${s.c} of ${s.c+s.d} elsewhere (${pctv(s.rate_in)} vs ${pctv(s.rate_out)})`;
  if(s.test==="sign") return `${pl(s.wins,"win")} and ${pl(s.losses,"loss","losses")} across ${s.pairs} paired documents`;
  if(s.test==="experiment") return `${s.wins} of ${s.n} discordant pairs favour the hypothesis across ${s.trials} controlled trials${s.note?" ("+s.note+")":""}`;
  return "";
}
function hypothesisCard(h){
  const pr=progress(h),exps=D.lab.experiments.filter(e=>e.hypothesis===h.id).reverse();
  // The same rule lab.js uses: a blind-spot trial counts when the suspect field is wrong, a mess trial when any field is.
  const noisy=h.family==="noise",hit=noisy?w=>w.length>0:w=>w.includes(h.params.field);
  const how=h.family==="misread"?"Decided by a controlled experiment: the same case is rendered in "+langs[h.params.lang]+" and a control script, both are read, and discordant pairs are sign-tested.":
    h.family==="noise"?"Decided by a controlled experiment: the same case is read once with "+opPhrase(h.params.op)+" and once clean, in the same script, and discordant pairs are sign-tested.":
    "Decided with a one-sided exact test on observations from after day "+h.day+".";
  return `<section class="panel"><div class="cardhead"><h3>${esc(h.statement)}</h3>${statusPill(h.status)}</div>
    <small>${families[h.family]}, hypothesis #${h.id}, registered on day ${h.day}</small>
    <p><b>Exploration.</b> ${evidence(h.explore)}. One-sided ${pval(h.explore.p)}, Benjamini–Hochberg q = ${h.explore.q?.toFixed(4)} among ${pl(h.explore.tests,"test")} that day.</p>
    <p><b>Confirmation.</b> ${h.confirm?`${title(h.status)} on day ${h.decided}: ${evidence(h.confirm)}, ${pval(h.confirm.p)}.`:`${how} Fixed sample size: ${h.target}. Progress ${pr.n} of ${h.target}.`}</p>
    ${h.confirm?"":`<div class="progress"><span class="track"><span style="width:${Math.min(100,100*pr.n/h.target)}%"></span></span></div>`}
    ${exps.length?`<div class="trials" role="img" aria-label="${exps.length} controlled trials">${exps.slice(0,40).map(e=>{const a=hit(e.wrong_lang),b=hit(e.wrong_control);
      return `<span class="trial ${a&&!b?"lang":!a&&b?"ctrl":a?"both":""}" title="Day ${e.day}: ${copyName(e.lang)} ${a?"misread":"read correctly"}, ${copyName(e.control)} ${b?"misread":"read correctly"}"></span>`;}).join("")}</div>
      <small>Each square is one trial. ${noisy?"Orange: only the messy copy misread. Blue: only the clean copy misread.":`Orange: only ${langs[h.params.lang]} misread. Blue: only the control script misread.`} Grey: both. Dark: neither.</small>`:""}</section>`;
}
function lab(){
  const s=D.lab.summary,list=D.lab.hypotheses.filter(h=>labView==="all"||h.status===labView);
  const decided=s.confirmed+s.refuted;
  return `${metrics(metric("Hypotheses registered",num(s.registered),"mined from the AI's own interaction log"),metric("Confirmed",num(s.confirmed),"on data gathered after registration"),
      metric("Refuted",num(s.refuted),s.inconclusive+" inconclusive, kept on the board"),metric("Replication rate",s.replication==null?"—":pctv(s.replication),decided?"of "+decided+" decided exploratory findings":"no decisions yet"))}
    ${panel("How the lab avoids fooling itself",`<ol class="steps">${[
      ["1. Mine","The lab tests eligible patterns in language, field values, numerals, noise, tariffs, examples and skills daily. Repeated observations can be correlated."],
      ["2. Register","Only findings that survive Benjamini–Hochberg at q < 0.10 are written down, with a fixed confirmation sample size, before the data that will judge them exists."],
      ["3. Experiment","Reading blind spots are not left to chance. Each day the lab renders one case in the suspect script and in a control script and reads both."],
      ["4. Decide once","One exact test at the pre-set sample size, using only data from after registration. An inconclusive result means neither direction met the evidence threshold."]
    ].map(([a,b])=>`<li><h3>${a}</h3><p>${b}</p></li>`).join("")}</ol>`)}
    <div class="row"><h2>Hypothesis board</h2>${tabs({all:"All",testing:"Testing",confirmed:"Confirmed",refuted:"Refuted",inconclusive:"Inconclusive"},labView,"labview")}</div>
    ${list.length?`<div class="grid">${list.map(hypothesisCard).join("")}</div>`:empty("No hypotheses in this view yet. The miner needs at least eight observations in each group before it runs a test.")}
    ${panel("Controlled reading experiments",D.lab.experiments.length?table(["Day","Hypothesis","Suspect copy","Control copy","Record","Suspect misread","Control misread"],
      D.lab.experiments.map(e=>`<tr tabindex="0" data-hyp="${e.hypothesis}">${cells([e.day,"#"+e.hypothesis,copyName(e.lang),copyName(e.control),esc(e.record),
        e.wrong_lang.length?esc(e.wrong_lang.join(", ").replaceAll("_"," ")):"—",e.wrong_control.length?esc(e.wrong_control.join(", ").replaceAll("_"," ")):"—"])}</tr>`).join("")):
      empty("Experiments start when a reading blind spot or a kind of mess is registered. They cost two short model calls a day."),pill("same case, read twice"))}`;
}

// ---------- mind ----------
function architecture(){
  const reads=D.curve.filter(r=>r.route==="skill"&&r.perception!=null),per=mean(reads.map(r=>Number(r.perception)));
  const ex=sum(D.brain.exemplars.map(e=>e.n)),skills=Object.keys(groups).filter(active).length,solve=D.stats.solve_rate;
  const box=(x,y,w,h,t,s,n,hot)=>`<g><rect class="box${hot?" hot":""}" x="${x}" y="${y}" width="${w}" height="${h}" rx="0"/>
    <text x="${x+16}" y="${y+28}" font-weight="500">${t}</text><text x="${x+16}" y="${y+48}" class="sub">${s}</text><text x="${x+16}" y="${y+h-14}" class="num">${n}</text></g>`;
  const arrow=(d,lab,lx,ly,dash)=>`<path class="wire${dash?" dash":""}" d="${d}" marker-end="url(#ah)"/>${lab?`<text x="${lx}" y="${ly}" class="sub">${lab}</text>`:""}`;
  return `<div class="arch"><svg viewBox="0 0 980 450" role="img" aria-label="Architecture of the learning system">
    <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z"/></marker></defs>
    ${arrow("M105 52V26H845V50","with no skill yet: free-form reasoning with verified examples and visitor tips",300,20,true)}
    ${box(20,52,170,96,"Document","10 Indian scripts",num(D.stats.total)+" read so far")}
    ${box(240,52,210,96,"Reader (LLM)","copies printed values into JSON",pctv(per)+" of fields correct")}
    ${box(500,52,200,96,"Skill library","verified programs, run exactly",skills+" of "+Object.keys(groups).length+" task types",true)}
    ${box(750,52,210,96,"Decision","a resident's money moves",pctv(solve)+" solve rate")}
    ${arrow("M190 100H236")}${arrow("M450 100H496","fields",458,92)}${arrow("M700 100H746","answer",706,92)}
    ${box(240,250,210,96,"Reading memory","misreadings become exemplars",pl(num(ex),"exemplar")+"")}
    ${box(500,250,200,96,"Forge (LLM)","proposes a program",num(D.brain.forge.length)+" recent proposals",true)}
    ${box(780,250,180,96,"Verifier","real + counterfactual worlds",D.brain.forge.length?num(D.brain.forge[0].total)+" checks last time":"awaiting proposal")}
    ${arrow("M345 250V152","exemplar",352,205)}${arrow("M600 250V152","admits",607,205)}
    ${arrow("M700 280H776","proposal",712,272)}${arrow("M780 318H704","1st failure",712,338)}
    ${arrow("M870 148V246","today + replay",878,205)}
    <rect class="box engine" x="20" y="384" width="940" height="52" rx="0"/>
    <text x="38" y="408" font-weight="500">Discovery engine</text><text x="38" y="426" class="sub">watches every decision, pre-registers hypotheses, runs controlled reading experiments</text>
    <text x="942" y="417" text-anchor="end" class="num">${D.lab.summary.registered} registered, ${D.lab.summary.confirmed} confirmed</text>
    ${arrow("M105 384V152","",0,0,true)}${arrow("M345 384V350","",0,0,true)}
  </svg></div>`;
}
// The run's research settings, as the worker reports them. Ablations take the accent: they are the deviation.
function setupLine(){
  const k=D.brain.setup||{};
  // An ablation is set in bold, so a reader sees at once that this run differs from the standard setup.
  const parts=[k.schema==="induced"?"self-designed intake forms":"hand-written intake forms",
    k.noise?"realistic documents with a "+Math.round(k.noise*100)+"% chance of each kind of mess":"clean template documents",
    k.verify==="real"?"<b>a real-only verifier (ablation)</b>":"the counterfactual verifier",
    k.library===false?"<b>no skill library in prompts (ablation)</b>":"a skill library shared across tasks"];
  return `<p class="setup" aria-label="Run settings">This run uses ${parts.slice(0,-1).join(", ")} and ${parts.at(-1)}.</p>`;
}
const formFor=g=>D.brain.forms?.findLast(f=>f.grp===g);
function skillCard(g){
  const vs=D.brain.skills.filter(s=>s.grp===g),s=active(g),fields=D.brain.perception.fields.filter(f=>f.grp===g),v=s?.verified||{};
  const form=formFor(g),desc=f=>(form?.fields||D.brain.schemas[g]?.fields||{})[f]||"";
  const sens=s?.sensitivity?Object.entries(s.sensitivity).sort((a,b)=>b[1]-a[1]):[];
  return `<section class="panel"><div class="cardhead"><div><h2>${groups[g]}</h2><small>${s?"Skill v"+s.version+", admitted on day "+s.day+(s.form?", reads form v"+s.form:""):"No verified skill yet"}</small></div>${s?pill("Active","ok"):pill(seen(g)?"Searching":"Not seen yet",seen(g)?"acc":"")}</div>
    ${s?`<div class="inline">${Object.entries(v).map(([k,x])=>pill((checks[k]||title(k))+" "+x.passed+" of "+x.total,x.passed===x.total?"ok":"bad")).join("")}</div><pre class="code">${hl(s.program)}</pre>`:
      empty(g==="water"?"Water bills start arriving on day 60. Nothing about them is known in advance.":"The Forge needs a grounded form that passes the missing-field checks.")}
    ${sens.length?`<small>What the program depends on: how often its answer moves when one field is nudged. A printed tariff it ignores would be memorised; a distractor it uses would be a wrong rule.</small>
      <div class="fields">${sens.map(([f,x])=>`<span class="${x?"":"dim"}" title="${esc(desc(f))}">${esc(f)} <b>${x?pctv(x):"ignored"}</b></span>`).join("")}</div>`:""}
    <small>Intake form${form?" v"+form.version+", designed by the model":""}. Red marks a field the Reader has miscopied.</small>
    <div class="fields">${fields.map(f=>`<span class="${f.wrong?"badf":""}" title="${esc(desc(f.field))}: ${f.wrong} miscopied of ${f.n}">${esc(f.field)}${f.n?` <b>${pct(f.n-f.wrong,f.n)}</b>`:""}</span>`).join("")||"<small>No reads yet.</small>"}</div>
    ${vs.length>1?`<p class="lineage">Lineage: ${vs.map(x=>"v"+x.version+" (day "+x.day+", "+x.status+")").join(", ")}</p>`:""}</section>`;
}
const statusOf={grounded:["Grounded","okf"],pending:["Collecting reads","warnf"],ungrounded:["Not printed anywhere","badf"],answer:["The answer itself","badf"],unread:["Never found by the Reader","badf"]};
function formsPanel(){
  const forms=D.brain.forms||[];
  if(!forms.length) return D.brain.setup?.schema==="induced"?panel("Intake forms the model designed",empty("The first form is designed the first day a document type appears.")):"";
  const byGroup=Object.keys(groups).filter(g=>forms.some(f=>f.grp===g));
  return `<section class="block"><div class="cardhead"><h2>Intake forms the model designed</h2>${pill(pl(forms.length,"version")+"")}</div>
    <p>The model chose fields from up to three solved documents. A field counts only once
    the values the Reader copies for it match one printed place in the document's record (grounding). A form is complete only if no counterfactual
    minimal pair exists: one printed value changed, the answer changes, every field stays the same. Each pair found is shown to the model, which must add a field.</p>
    <div class="grid">${byGroup.map(g=>{const list=forms.filter(f=>f.grp===g),f=list.at(-1);
      return `<section class="panel"><h3>${groups[g]} form, v${f.version}</h3><div class="fields">${Object.keys(f.fields).map(k=>{const x=f.grounding?.[k],[label,c]=statusOf[x?.status]||statusOf.pending;
        return `<span class="${c}" title="${esc(f.fields[k])}: ${label}${x?.paths?.length?", printed at "+esc(x.paths.join(" or ")):""}${x?", "+pl(x.evidence,"read")+"":""}">${esc(k)}</span>`;}).join("")}</div>
        <ol class="revs">${list.map(v=>`<li><b>v${v.version}</b>, day ${v.day}: ${v.origin?.trigger==="minimal pair"?`a minimal pair on <code>${esc(v.origin.pair?.path)}</code> (${(v.origin.pair?.diff||[]).map(([a,b])=>`“${esc(a.trim())}” against “${esc(b.trim())}”`).join("; ")}, answers ${(v.origin.pair?.truths||[]).map(fmt).join(" against ")}) added ${esc((v.origin.added||[]).join(", "))}`:"designed from the first documents, "+Object.keys(v.fields).length+" fields"}.</li>`).join("")}</ol></section>`;}).join("")}</div></section>`;
}
function shadowPanel(){
  const x=D.brain.shadow||{};
  if(!x.proposals) return "";
  return panel("Shadow verification",`${metrics(metric("Proposals judged twice",num(x.proposals),"every program the Forge proposed"),
      metric("Failed a new tariff",num(x.memorised),"passed every real-world check, failed a rewritten-tariff world"),
      metric("Would have forgotten",num(x.forgets),"right on today's documents, wrong on older ones"),
      metric("Hard-coded tariff values",num(x.literals),"contain a printed rule value as a constant"))}
    <p>Each proposal is also judged by the verifier the run is not using. Failing a rewritten tariff can reveal a hard-coded number, a missing branch or an arithmetic error. A program that fixes today's documents while breaking older ones would
    have forgotten. ${D.brain.setup?.verify==="real"?"This run uses the real-only verifier as an ablation, so memorised programs can enter the library.":"Both kinds are rejected here; the counts show what a weaker verifier would have let in."}</p>`);
}
function issuedLine(t){
  const s=t.issued;
  if(!s||s.source==="offline"||s.source==="original")return "";
  const by=s.source==="identifier"?"The two printed ticket numbers differ.":s.source==="review"?"The page needs review.":"Local skill v"+s.version+" checked the printed values.";
  return '<p><b>Desk decision: '+(s.source==="review"?"Held":fmt(s.parsed))+'</b> '+by+(s.changed?" The AI answer remains in the score.":"")+'</p>';
}

function deskPanel(){
  const d=T.desk;
  if(!d)return "";
  const skills=Object.entries(d.skills).map(([g,s])=>'<details><summary>'+esc(groups[g])+', version '+s.version+', '+num(s.verified)+' checks passed</summary><p>Day '+s.day+'. Tested '+s.tried+' candidates on '+s.examples+' training examples.</p><pre>'+esc(s.program)+'</pre></details>').join("");
  const rows=Object.values(d.paired).map(r=>"<tr>"+cells([esc(kinds[r.kind]),esc(r.model),num(r.n),pct(r.before,r.n),pct(r.after,r.n),r.wins+" / "+r.losses,r.held])+"</tr>").join("");
  return panel("Checks before settlement",'<p>Since day '+d.since+', the desk checks identifiers and reads printed values with local programs. It selects a formula from a predefined set using synthetic examples. These programs run separately from skills the language model writes.</p>'+skills+
    (rows?table(["Document","Model","Cases","AI route","After checks","Fixed / regressed","Held"],rows):empty("Waiting for graded cases."))+
    '<p>Each row compares the original AI route and the desk decision on the same documents. Holds count as misses. Outages are excluded. The original scores and model comparisons stay unchanged.</p>',pill(pl(Object.keys(d.skills).length,"local skill")));
}

function retentionPanel(){
  const rows=D.brain.cohorts||[];
  const body=rows.map(x=>"<tr>"+cells([groups[x.kind],esc(x.model),["","1–45","46–90","91+"][x.period],
    num(x.n),pct(x.correct,x.n),pct(x.baseline,x.n),x.wins+" / "+x.losses])+"</tr>").join("");
  return panel("Skill performance over time",(body?table(["Task","Model","Days since first skill","Pairs","Skill route","Model alone","Wins / losses"],body):
    empty("Waiting for a verified skill and a matched document on a later day."))+
    "<p>Each pair uses the same document and model. The clock starts when the first skill for that task is admitted and continues through revisions. Missing tickets and outages are excluded. Changes in case difficulty can affect these rates.</p>");
}

function adaptationPanel(){
  const a=D.brain.adaptation||[];
  const acc=x=>x?pctv(x.rate)+" ("+x.n+")":"—";
  return panel("Structural changes",a.length?table(["Day","Change","Task","Verified skill","Accuracy 20 days before","10 days after","20 days after adapting"],
    a.map(e=>"<tr>"+cells([e.day,esc(e.what),groups[e.grp]||esc(e.grp),e.days==null?"None yet":"v"+e.skill+" after "+pl(e.days,"day")+"",acc(e.before),acc(e.after),acc(e.adapted)])+"</tr>").join(""))+
    `<p>Some policy shocks change the structure of the rules, not just their numbers: a clause is printed that no skill knows (clerkage on refunds, a rebate for early payment), or later withdrawn.
    On day 60 a document type the desk has never seen starts arriving. The time from the change to a verified skill that handles it is the adaptation time.
    Adaptation records the first new version in that period. A previously learned skill may already work.</p>`:
    empty("Structural changes start on day 60 (water bills) and day 90 (a clerkage clause on refunds)."));
}
function forgeLog(){
  const f=D.brain.forge;
  if(!f.length) return empty("No proposals yet. The Forge can try one eligible task per day once the form is ready.");
  return table(["Day","Task","Round","Checks","Counterfactual","Outcome","First failure"],f.map((x,i)=>{
    const cf=x.detail.by?.counterfactual,c=x.detail.counterexample;
    return `<tr tabindex="0" data-forge="${i}">${cells([x.day,groups[x.grp],x.detail.feedbackDay?x.round+", resumed day "+x.detail.feedbackDay:x.round,x.passed+" of "+x.total,cf?cf.passed+" of "+cf.total:"—",x.ok?pill("Admitted","ok"):pill(x.detail.error?"Did not compile":"Rejected","bad"),
      c?`expected ${fmt(c.expected)}, got ${typeof c.got==="number"?fmt(c.got):esc(String(c.got).slice(0,40))} (${esc(c.source)})`:x.detail.error?esc(x.detail.error.slice(0,50)):"—"])}</tr>`;}).join(""));
}
function brain(){
  const rows=D.curve.filter(inWindow),wrong=rows.filter(r=>graded(r)&&regular(r)&&r.reward===0);
  const read=wrong.filter(r=>r.attribution==="read").length,reason=wrong.filter(r=>r.attribution==="reason").length,free=wrong.filter(r=>r.route!=="skill").length;
  const fields=D.brain.perception.fields.filter(f=>f.n).map(f=>({...f,rate:f.wrong/f.n})).sort((a,b)=>b.rate-a.rate).slice(0,8);
  const langRows=[...D.brain.perception.langs].sort((a,b)=>(a.score??1)-(b.score??1));
  const near=(a,b)=>D.curve.filter(r=>graded(r)&&regular(r)&&r.day>=a&&r.day<b);
  return `${panel("Architecture",architecture()+`<p>The model is never fine-tuned. Its knowledge lives in an inspectable library of programs: the LLM reads, a program decides. A program enters the library only after it passes today's cases, replayed past cases, and fresh tests covering thresholds, minimum charges and rounding. New versions must pass saved checks. Unseen cases can still fail.</p>`,pill("no weight updates"))}
    <div class="grid">${Object.keys(groups).map(skillCard).join("")}</div>
    ${formsPanel()}
    ${deskPanel()}${shadowPanel()}${retentionPanel()}${adaptationPanel()}
    ${panel("Forge log",`<p class="caption">Counterexample-guided synthesis. Each round the LLM proposes a program, the verifier runs it, and the first failing case goes back into the next prompt. Failures carry over to the next attempt on the same form.</p>`+forgeLog(),pill("latest 40"))}
    <div class="grid">${panel("Where errors come from",wrong.length?`<div class="bars">${bar("Reading error",read,wrong.length,read+" of "+wrong.length)}${bar("Reasoning error",reason,wrong.length,reason+" of "+wrong.length)}${bar("Free-form answer",free,wrong.length,free+" of "+wrong.length)}</div>
      <p>For every wrong skill-route answer the lab reruns the program on the document's true values. If it is then correct, the Reader misread the document. If it is still wrong, the program was wrong and the Forge is asked to repair it the same day.</p>`:empty("No regular errors in this window."),ranges())}
      ${panel("Perception",`<h3>Most miscopied fields</h3><div class="bars">${fields.map(f=>bar(f.field.replaceAll("_"," ")+" ("+groups[f.grp].split(" ")[1]+")",f.wrong,f.n,pct(f.wrong,f.n)+" of "+f.n,"var(--color-bad)")).join("")||"<small>No skill-route reads yet.</small>"}</div>
        <h3>Fields copied correctly, by script</h3><div class="bars">${langRows.map(l=>bar(langs[l.lang],l.score||0,1,pctv(l.score)+" (n="+l.n+")")).join("")||"<small>No reads yet.</small>"}</div>
        ${(D.brain.perception.noise||[]).length?`<h3>Fields copied correctly, by kind of document mess</h3><div class="bars">${[...D.brain.perception.noise].sort((a,b)=>(a.score??1)-(b.score??1)).map(o=>bar(opLabel[o.op]||o.op,o.score||0,1,pctv(o.score)+" (n="+o.n+")")).join("")}</div>`:""}`)}</div>
    ${panel("Policy shocks",T.shifts.length?table(["Day","New tariffs","Accuracy 10 days before","10 days after"],T.shifts.map(s=>{const b=near(s.day-10,s.day),a=near(s.day,s.day+10);
      return "<tr>"+cells([s.day,(s.structural?pill("New rule","acc")+" ":"")+esc(s.summary),b.length?pctv(rate(b))+" ("+b.length+")":"—",a.length?pctv(rate(a))+" ("+a.length+")":"pending"])+"</tr>";}).join("")):
      empty("Tariffs change every "+T.shock_every+" days in both towns. The first change arrives on day "+T.shock_every+"."),pill("every "+T.shock_every+" days"))}
    ${panel("Glossary",glossary())}`;
}
function glossary(){
  const g=[["Solve rate","The share of ordinary documents the AI answered correctly. Trap documents and service outages are counted separately."],
    ["Competence","The share of all graded answers that were correct, traps included."],
    ["Missing-ticket trap","A refund request for a ticket that does not exist. The right answer is NONE; giving a number means the AI invented a record."],
    ["Script","The language and writing a document arrives in, such as Bengali, Tamil or Hindi. The town uses 10 languages."],
    ["Reader","The AI's first job: copying the printed values off a document into a fixed form. It never does arithmetic."],
    ["Skill","A short program that works out an answer from the Reader's form. It reads every rate from the document, so it keeps working when prices change."],
    ["Forge","Where skills are made. The AI proposes a program, a checker tries to break it, and the first failure goes back to the AI to fix. This repeats until the program passes."],
    ["Counterfactual world","A copy of the town with made-up prices, used to check that a program follows the rules rather than memorising today's numbers."],
    ["No-forgetting check","A new version of a skill must pass every test the old version passed before it replaces it."],
    ["Reading memory","Documents the Reader once copied wrongly, shown to it again as worked examples the next time the same script and task come up."],
    ["Attribution","Rerunning a skill on the true values tells us whether an error came from misreading the document or from a wrong program."],
    ["Paired comparison","The same document is also given to the AI on its own, without skills, so the two can be compared fairly."],
    ["Pre-registration","Writing a hypothesis and how much data will judge it before that data exists, so the result cannot be steered."],
    ["Benjamini–Hochberg","A standard correction that keeps false alarms rare when many patterns are tested at once."],
    ["Replication rate","The share of early findings that held up on fresh data. A low number is informative, not embarrassing."],
    ["Welfare","A household's cash plus what it consumed, so skipping a purchase never looks like getting richer."],
    ["Reference town","The same residents, with every document answered correctly. The difference between the two towns is the cost of the AI's mistakes."],
    ["Run","One continuous experiment, numbered in the page footer. The live numbers on this site come from the current run."]];
  return `<dl class="gloss">${g.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>`;
}

// ---------- town ----------
const indicators={cash:"Household cash",welfare:"Welfare (cash + consumption)",median:"Median balance",docked:"Docked wages",trust:"Mean trust",health:"Mean health",price:"Food price",stock:"Market stock",
  harvest:"Harvest",missedToday:"Missed meals",waiting:"Review queue",volume:"Daily transfers",energy:"Meter readings",rail:"Railway reserves",power:"Power reserves"};
const cashFields=["cash","welfare","median","docked","price","volume","rail","power","cost"];
function trend(){
  const rows=D.history.slice(-(windowSize||90)),f=cashFields.includes(field)?fmt:num;
  const pays=["cash","median"].includes(field)?rows.filter(d=>d.day%30===1).map(d=>({day:d.day,label:"Payday",cls:"pay"})):[];
  const shocks=T.shifts.map(s=>({day:s.day,label:s.structural?"New rule":"Tariffs",cls:"rule"+(s.structural?" structural":"")}));
  return panel("Live town vs reference",lineChart({pts:rows,label:indicators[field],fmtY:f,marks:[...pays,...shocks],
    series:[{name:"Live town",get:d=>d[field],cls:"s-live"},{name:"Reference town",get:d=>d.baseline?.[field],cls:"s-ref"}]})+
    `<div class="legend"><span style="--lc:var(--color-accent)">Live town</span><span class="dash" style="--lc:var(--color-muted)">Reference town</span></div>`+
    (["cash","median"].includes(field)?`<p>Salaries arrive every 30 days, so cash follows a sawtooth. The dip before payday is spending, not collapse. Welfare adds consumption back.</p>`:""),
    select("field",indicators,field,"Compare a measure"));
}
function events(list){
  return list.map(e=>`<div class="line">${icon(e.kind)}<div class="fill"><b>${e.i==null?title(e.kind==="rail"?"railway":e.kind==="food"?"market":"town"):who(e.i)}</b><small>${esc(e.detail)}</small></div>${e.i!=null?`<button type="button" data-home="${e.i}" class="ghost">View</button>`:""}</div>`).join("")||empty("Events appear after the next town step.");
}
function caseRow(it){
  return `<button type="button" class="line" data-id="${it.id}">${icon(unit(it.kind))}<span class="fill"><b>${kinds[it.kind]}</b><small>Day ${it.day}, ${langs[it.lang]}${it.citizen!=null?", home "+(it.citizen+1):""}, ${it.route==="skill"?"skill route":"free-form"}${it.attribution?", "+(it.attribution==="read"?"misread":"reasoning error"):""}</small></span>${verdict(it)}</button>`;
}
function latest(it){
  if(!it) return panel("Latest decision",empty("Waiting for the first scheduled case. One simulated day passes every real hour."));
  return `<section class="panel record"><div class="cardhead"><h2>${replay?"Replay":"Latest decision"}</h2>${verdict(it)}</div>
    <h3>${kinds[it.kind]}</h3><small><time>Day ${it.day}</time>, ${langs[it.lang]} document${it.citizen==null?"":", "+who(it.citizen)}, ${it.route==="skill"?"answered by skill v"+(it.skill?.version??""):"free-form reasoning"}</small>
    <div class="pair"><div><small>AI answer</small><b class="answer">${fmt(it.parsed)}</b></div><div><small>Verified</small><b class="answer">${fmt(it.truth)}</b></div></div>
    ${issuedLine(it)}<p>${it.effect?esc(it.effect.detail):"Archived decision."}${it.attribution?" Diagnosis: "+(it.attribution==="read"?"the Reader miscopied "+esc((it.perception?.wrong||[]).join(", ").replaceAll("_"," ")):"the skill itself was wrong")+".":""}</p>
    <div class="btns"><button type="button" class="cta" data-id="${it.id}">Inspect case</button>${it.citizen!=null?(replay?btn("latest","Go live"):btn("replay","Replay on map")):""}</div></section>`;
}
function regionalMarket(){
  const towns=T.region;
  if(!towns) return T.regionPending?panel("Regional food market",empty("The neighbouring towns join on the next scheduled day.")):"";
  const rows=towns.map(t=>{
    const quote=t.supply?"Offer "+t.supply+" at "+fmt(t.ask):t.want?"Bid for "+t.want+" at "+fmt(t.bid):"No order";
    return "<tr>"+cells([esc(t.name),t.population,t.stock,quote,num(t.bought),num(t.sold),fmt(t.net)])+"</tr>";
  }).join("");
  const orders=towns.flatMap(t=>t.orders.filter(o=>o.portions<0).map(o=>`<div class="line"><span class="fill">${esc(t.name)} → ${esc(o.partner)}</span><span class="measured">${-o.portions} × ${fmt(o.price)}</span></div>`)).join("");
  return panel("Regional food market",table(["Town","People","Stock","Today's order","Bought","Sold","Net earnings"],rows)+
    `<p>Markets reserve food for their households and compete on price. Stock is counted after today's meals. Trade totals start on day ${towns[0].since}.</p>
    <h3>Today's deliveries</h3>${orders||empty("No bids matched an offer today.")}`,pill(pl(sum(towns.map(t=>t.sold)),"portion")+" traded"));
}

function agencyPanel(){
  const s=T.community?.learning;
  if(!s)return "";
  const homes=T.people.map(c=>c.mind);
  const total=key=>sum(homes.map(m=>m[key]||0));
  return panel("Household decisions",`<p>Each household compares three days of work, rest, food and sharing. Residents can keep a plan, copy a neighbour or combine parts of earlier plans.</p>
    <div class="inline">${pill(num(total("sequences"))+" sequences chosen")}${pill(num(total("followed"))+" continuations")}${pill(num(total("choices"))+" plans scored")}${pill(num(total("revisions"))+" revisions")}${pill(num(total("adoptions"))+" neighbour plans adopted")}</div>
    ${T.community.adults?metrics(metric("Decision makers",T.community.adults,"including adults sharing a home"),metric("Meals shared",num(T.community.sharedMeals||0),num(T.community.bufferMeals||0)+" for tomorrow"),metric("Successions",num(T.community.successions||0),"homes passed to an heir"),metric("Goals completed",num(total("completed")),"all targets reached")):""}
    <p>Open a home to see the alternatives, remembered outcomes and each adult’s decisions. A child becomes independent after 180 simulated days.</p>`,link("people","Inspect a home"));
}

function householdLearning(){
  const f=T.community?.learning;
  if(!f)return "";
  const error=(x,n)=>n?"₹"+(x/n).toFixed(2):"—";
  const pts=D.history.filter(d=>d.learning?.paired>0);
  const series=[{name:"Learning",get:d=>d.learning.active/d.learning.paired,cls:"s-live"},
    {name:"Frozen",get:d=>d.learning.frozen/d.learning.paired,cls:"s-ref"}];
  const plot=pts.length<2?"":lineChart({pts,series,lo:0,fmtY:v=>error(v,1),label:"Cumulative pay forecast error on matched shifts"})+
    '<div class="legend"><span>Learning</span><span class="dash" style="--lc:var(--color-muted)">Frozen</span></div>';
  return panel("Pay forecasts",`<p>Before each shift, residents predict their earnings. Smaller average absolute errors mean better predictions.</p>
    ${f.paired?metrics(metric("Learning",error(f.active,f.paired),"per shift"),metric("Frozen",error(f.frozen,f.paired),"day "+f.cut+" weights"),
      metric("Matched shifts",num(f.paired),"since day "+(f.cut+1)),metric("Days observed",T.day-f.cut,"after the freeze"))+plot:
      empty("After day "+f.cut+", each household will compare new forecasts with a frozen copy on the same shifts.")}
    <p>Both forecasts use the same current market signals. These results measure household predictions. The document AI has its own comparison under Mind.</p>`,link("brain","View skills"));
}

function leisure(m){
  const d=m?.leisure;
  if(!d)return "";
  const names={chat:"Visiting neighbours",market:"Comparing prices",garden:"Gardening",hall:"Local news",water:"Collecting water",river:"River walks",rail:"Train watching"};
  const interests=Object.entries(d.interests).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).slice(0,2);
  const favorites=interests.map(([k])=>names[k]).join(", ");
  const contacts=d.met.map(i=>esc(T.people[i]?.name)).join(", ");
  return panel("Free time",`<p>Day ${d.day}: ${pl(d.outings,"outing")}, energy change ${d.energy>0?"+":""}${d.energy}.</p>
    ${favorites?`<p>Recent favourites: ${esc(favorites)}.</p>`:""}
    ${contacts?`<p>Spent time with ${contacts}.</p>`:"<p>Kept to themselves today.</p>"}`);
}

function householdMembers(m){
  if(!m?.family?.length)return "";
  const rows=m.family.map(x=>"<tr>"+cells([x.acct?esc(x.acct):"Child",T.day-x.born,x.health,esc(x.job||"—"),fmt(x.balance),fmt(x.contribution),esc(x.goal||"Growing up")])+"</tr>").join("");
  return panel("Family members",table(["Account","Days old","Health","Choice","Savings","Paid home","Goal"],rows)+
    "<p>Members open individual accounts and vote at 180 days. They share the household pantry.</p>");
}

function householdPlans(m){
  if(!m?.decision) return "";
  const d=m.decision,o=d.outcome;
  const rows=d.top.map((v,i)=>"<tr>"+cells([(i?"":"✓ ")+esc(v.job),esc(v.source),v.stock,v.give,v.stall?"Yes":"No",fmt(v.pay),v.score.toFixed(2)])+"</tr>").join("");
  const trip=d.trip,recall=d.recall;
  const path=m.next?.length?"<p>Considering next: "+m.next.map(x=>x.rest?"Rest":["Grower","Teacher","Shopkeeper","Weaver","Electrician","Rail worker"][x.job]).join(" → ")+".</p>":"";
  const goal=m.project?"<p>Review by day "+m.project.until+". "+num(m.completed||0)+" earlier goals achieved.</p>":"";
  const why=recall?.day?'<p>Recalled day '+recall.day+'. Similar outcomes changed the score by '+(recall.effect>0?"+":"")+recall.effect+'.</p>':"";
  const travel=!trip?"":trip.cancel?"<p>Cancelled ticket "+trip.pnr+".</p>":"<p>Planned "+esc(trip.job)+" training on train "+trip.train+". Estimated additional pay "+fmt(trip.returns)+" against a "+fmt(trip.cost)+" fare.</p>";
  const result=o.worked?"Expected "+fmt(d.top[0].pay)+" in pay and earned "+fmt(o.income)+".":"No paid shift today.";
  return panel("Today's choice",`<p>Day ${d.day}: ${esc(m.goal)}, with ${m.energy}/100 energy after the day. ${result}</p>${table(["Plan","Source","Food target","Gift limit","Stall","Predicted pay","Score"],rows)}
    ${goal}${why}${travel}${path}<p>The first plan scored highest among ${d.count}. Each score reflects this household's priorities over three days. It shared ${pl(o.gifts,"meal")}, sold ${pl(o.sold,"portion")} and missed ${pl(o.missed,"meal")}.</p>`);
}

function community(){
  const s=T.community;
  if(!s)return "";
  const rows=[...s.districts].sort((a,b)=>b.score-a.score).map(d=>"<tr>"+cells([
    esc(d.name),d.population,d.leader==null?"—":esc(who(d.leader)),d.votes,fmt(d.levy),fmt(d.fund),fmt(d.grants),d.score
  ])+"</tr>").join("");
  return metrics(metric("Population",s.population,pl(s.births,"birth")+", "+pl(s.deaths,"death")),
    metric("District moves",s.moves,pl(s.elections,"election")),metric("Active stalls",A.stalls,pl(s.trades,"sale")),
    metric("Net desk transfers",fmt(A.adjustment),fmt(A.unsettled)+" outside limits"))+
    panel("District councils",table(["District","People","Delegate","Votes","Daily levy","Fund","Grants","Score"],rows)+
      `<p>Score averages health, trust and savings, each worth up to 100. Residents vote on contributions and share news of pay. ${num(s.exchanges)} wage reports exchanged.</p>`);
}
function town(){
  const it=replay||D.items[0],hist=D.history.slice(-14);
  return `<div class="columns"><section class="mapbox"><div class="mapscroll" id="viewport">${townMap(T)}</div>
      <div class="floater playlabel">${replay?"Replay of day "+it.day:"Day "+T.day+", "+esc(A.weather)}</div>
      <div class="mapbar">${btn("pause",paused?"Play":"Pause")}${btn("3d","3D view")}</div>
      <div class="mapbottom"><span class="floater">${replay?"Follow the highlighted route":"Select a home or building"}</span><div><button type="button" data-act="out" aria-label="Zoom out">−</button><button type="button" data-act="in" aria-label="Zoom in">+</button></div></div></section>
    ${latest(it)}</div>
    ${metrics(metric("Residents",A.population,T.citizens+" households, 4 neighbourhoods"),metric("Welfare",fmt(A.welfare),"reference "+fmt(B.welfare),hist.map(v=>v.welfare||0)),
      metric("Public trust",A.trust+" / 100",pl(A.waiting,"shift")+" awaiting review",hist.map(v=>v.trust)),metric("Food supply",pl(A.stock,"portion")+"",fmt(A.price)+" per portion",hist.map(v=>v.stock)))}
    ${regionalMarket()}${agencyPanel()}${community()}
    <div class="grid">${panel("Today in town",events(T.events.slice(0,6)),link("ledger","Ledger"))}${panel("Recent decisions",D.curve.slice(-6).reverse().map(caseRow).join("")||empty("No cases yet. One simulated day passes every real hour."),link("cases","All decisions"))}</div>
    <div class="grid">${trend()}${panel("Daily life",`<div class="bars">${bar("Trust",A.trust,100,A.trust+" / 100")}${bar("Health",A.health,100,A.health+" / 100")}${bar("Meals served",A.population-A.missedToday,A.population,(A.population-A.missedToday)+" of "+A.population)}${bar("Homes with food",T.people.filter(c=>c.food).length,24,T.people.filter(c=>c.food).length+" of 24")}</div>
      <p>${pl(A.harvest,"portion")} harvested, ${A.sales} sold. A case sent for review costs the resident a day's wage and up to ₹40 in travel.</p>`,link("analysis","Analysis"))}</div>`;
}

// ---------- residents, ledger, decisions, analysis ----------
function residentList(){
  const arr=T.people.filter(p=>(p.name+" "+p.native+" "+p.job+" "+p.district+" "+langs[p.lang]+" "+(p.i+1)).toLowerCase().includes(search.toLowerCase()));
  arr.sort((a,b)=>sort==="balance"?b.balance-a.balance:sort==="trust"?a.trust-b.trust:sort==="wait"?b.wait-a.wait:sort==="welfare"?(a.welfare-a.comparison_welfare)-(b.welfare-b.comparison_welfare):a.i-b.i);
  if(!arr.length) return empty("No residents match this search. Clear it to see all "+T.people.length+".");
  return table(["Home","Resident","Role","Neighbourhood","Cash","Welfare gap","Trust","Status"],arr.map(c=>`<tr tabindex="0" data-home="${c.i}">${cells([c.i+1,`<b>${esc(c.name)}</b><small lang="${c.lang}">${esc(c.native)}</small>`,esc(c.job),esc(c.district),fmt(c.balance),fmt(c.welfare-c.comparison_welfare),c.trust,c.wait?pill("Review due","bad"):esc(c.activity)])}</tr>`).join(""));
}
function people(){
  return `<div class="tools"><input type="search" aria-label="Find a resident" placeholder="Search name, script, role or home" id="find" value="${esc(search)}">${select("sort",{id:"Home number",balance:"Most cash",welfare:"Largest welfare loss",trust:"Lowest trust",wait:"Review queue"},sort,"Sort residents")}</div><div class="panel" id="residents">${residentList()}</div>`;
}
const acc=k=>/^C\d+$/.test(k)?"Home "+(Number(k.slice(1))+1):({RAIL:"Railway",EB:"Power office","@BANK":"Bank","@EMPLOYER":"Employer",COUNCIL:"Council",MARKET:"Market"}[k]||esc(k));
const flows=arr=>arr.length?table(["From","To","Purpose","Amount"],arr.map(([a,b,n,k])=>"<tr>"+cells([acc(a),acc(b),entry(k),fmt(n)])+"</tr>").join("")):empty("Transfers appear after the next step.");
function ledger(){
  const tests=Object.entries(T.checks).map(([k,v])=>pill(title(k)+(v?" passed":" failed"),v?"ok":"bad")).join("");
  return `${metrics(metric("Money supply",fmt(T.money_supply),T.conserved?"Balanced now":"Check failed"),metric("Moved today",fmt(A.volume),pl(T.flows.length,"transfer")+""),metric("Train tickets",num(A.trips),pl(T.departures.length,"departure")+" today"),metric("Electricity",num(A.energy)+" kWh",pl(A.open,"bill")+" unpaid"))}
    <div class="grid">${panel("Account balances",table(["Account","Live","Reference"],Object.entries({cash:"Households",rail:"Railway",power:"Power office",payroll:"Employer",bank:"Bank reserve",market:"Market",council:"Council"}).map(([k,n])=>"<tr>"+cells([n,fmt(A[k]),fmt(B[k])])+"</tr>").join("")))}
    ${panel("Railway",T.trains.map(t=>`<button type="button" class="line" data-site="rail">${icon("rail")}<span class="fill"><b>Train ${t.no}, ${t.dist} km</b><small>Departs on day ${t.dep}, ${t.sl} sleeper and ${t.ac3} AC</small></span><span class="measured">${t.sl+t.ac3} of 56</span></button>`).join("")+`<p>${T.departures.map(d=>"Train "+d.no+": "+pl(d.seats,"passenger")+"").join("; ")||"No departures today."}</p>`)}</div>
    ${panel("Integrity",`<div class="inline">${tests}</div><p>Audited daily since day ${T.start+1}. The fingerprint covers the live and reference economies, rules and random state, so any replay can be checked.</p><pre class="mono">${T.digest||"First checkpoint pending"}</pre>`)}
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
  const delta=Object.entries({welfare:"Welfare",cash:"Household cash",spent:"Consumption",docked:"Docked wages",trust:"Trust",health:"Health",stock:"Food supply",delays:"Reviews",cost:"Travel costs",adjustment:"Net desk transfers",unsettled:"Unposted discrepancies"}).map(([k,n])=>{
    const f=cashFields.includes(k)||["spent","adjustment","unsettled"].includes(k)?fmt:num;
    return "<tr>"+cells([n,f(A[k]),f(B[k]),diff(k,f)])+"</tr>";}).join("");
  const wrong=all.filter(t=>t.reward===0),groupsM=new Map();
  for(const t of wrong){const key=t.mistake||"Unclassified";groupsM.set(key,(groupsM.get(key)||0)+1)}
  const mistakes=[...groupsM].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,n])=>bar(k,n,wrong.length,n+" / "+wrong.length)).join("");
  const times=all.filter(r=>r.ms!=null&&graded(r)).map(r=>r.ms);
  return `<div class="row"><small>Simulated days ${windowSize?Math.max(1,T.day-windowSize+1):1}–${T.day}</small>${ranges()}</div>
    ${metrics(metric("Solve rate",pct(correct,reg.length),correct+" of "+reg.length+" graded"),metric("Invented records",pct(made,traps.length),made+" of "+pl(traps.length,"trap")+""),metric("Service reviews",all.filter(t=>t.reward===0).length,"in this window"),metric("No response",all.length-gradedRows.length,"across "+pl(all.length,"request")+""))}
    <div class="grid">${trend()}${panel("Effects since day "+(T.start+1),table(["Measure","Live","Reference","Gap"],delta))}</div>
    ${householdLearning()}
    ${panel("How the comparison works",`<p>Both towns start from the same accounts. The reference town receives the correct answer to the same residents' cases. A wrong numeric answer moves the difference against the bank, limited to ₹10,000 and available funds. Excess bills debit the household. Excess refunds and balances credit it. Invalid replies trigger only review costs. Missing responses cost nothing. Tariffs change in both towns on the same days. Each region trades only with its own neighbours. Differences compound as people make new choices. These consequences are simulated.</p>`)}
    <div class="grid">${panel("Task breakdown",breakdown(gradedRows,kinds,"kind")+`<p>${gradedRows.filter(r=>r.parsed==null).length} invalid responses count as errors. Explicit NONE is a valid answer. Outages are excluded.</p>`)}
      ${panel("Language breakdown",breakdown(reg,langs,"lang")+`<small>Regular cases. Wilson intervals assume independent trials.</small>`)}</div>
    <div class="grid">${panel("Free-form context checks",paired(all)+`<p>Free-form route only. Each comparison answers the same document with and without examples or tips, at temperature zero with a 1,024-token limit.</p>`,pill(times.length?"mean "+(mean(times)/1000).toFixed(1)+"s":"awaiting data"))}
      ${panel("Recurring mistakes",mistakes?'<div class="bars">'+mistakes+'</div><p>Free-form categories match the recorded number to a known arithmetic slip. Skill-route categories come from attribution.</p>':empty("No graded mistakes in this window."))}</div>
    <div class="grid">${panel("Households",`<div class="bars">${[...new Set(T.people.map(c=>c.district))].map(d=>{const pop=T.people.filter(c=>c.district===d),total=sum(pop.map(c=>c.balance));return bar(d,total,A.cash,fmt(total))}).join("")}</div><p>Gini coefficient ${A.gini.toFixed(3)}. Zero means equal balances.</p>`)}
      ${panel("Visitor teaching",`<p>${num(D.teaching.accepted||0)} accepted of ${pl(num(D.teaching.tried),"submission")} under paired testing. Accepted tips also reach the Forge as hints.</p>`+D.lessons.slice(0,6).map(l=>`<div class="line"><div><small>${kinds[l.grp]}</small><p>${esc(l.text)}</p></div></div>`).join(""))}</div>
    ${panel("Offline experiments",'<div class="btns">'+btn("rewards","Compare reward methods")+btn("pack","Frozen refund benchmark")+'</div><p>Seeded experiments and frozen cases for checking the grading rules.</p>')}
    ${panel("Model and scoring",`<p>${esc(D.models.join(", then "))}. Fallback models are tried in order when a call fails. Each correct response earns a point, an error costs one, an invented record costs two.</p><p>Score ${D.stats.score}, best ${D.stats.best??"—"}, streak ${D.stats.streak}.</p>`)}`;
}

// ---------- dialogs ----------
function dialog(t,body){
  $("dtitle").textContent=t;
  $("content").innerHTML=body;
  if(!$("drawer").open)$("drawer").showModal();
  $("content").scrollTop=0;
}
let packData,packLang="bn",packScenario="49 hours";
function showBenchmark(){
  const t=packData.cases.find(c=>c.lang===packLang&&c.scenario===packScenario),choices=Object.fromEntries(packData.cases.map(c=>[c.scenario,c.scenario]));
  dialog("Frozen refund benchmark",`<h2>${packData.scenario_count} cases in ${packData.language_count} languages</h2><p>Public reference documents, seed ${packData.seed}.</p><div class="tools">${select("packLang",langs,packLang,"Benchmark language")}${select("packScenario",choices,packScenario,"Refund scenario")}</div>
    <pre lang="${esc(t.lang)}">${esc(t.document)}</pre><p>${esc(t.question)}</p><h3>Verified ${fmt(t.expected)}</h3><ol>${t.steps.map(s=>"<li>"+esc(s)+"</li>").join("")}</ol><div id="packRuns" aria-live="polite">Checking for recorded attempts…</div><a class="ghost" href="/refund-benchmark.json" download>Download all 80 documents</a>`);
  get("/api/benchmark?id="+encodeURIComponent(t.id)).then(r=>{
    const target=$("packRuns");if(!target)return;
    target.innerHTML=`<h3>Model responses</h3><p>${esc(r.model)}: ${r.correct} correct of ${r.graded} graded across ${pl(r.total,"document")}.</p>`+(r.runs.map(x=>`<details open><summary>Day ${x.day}: ${x.grade==null?"unavailable":x.grade?"correct":"incorrect"}</summary><pre>${esc(x.reply||"No response")}</pre></details>`).join("")||"<p>Awaiting its scheduled turn.</p>");
  }).catch(()=>{if($("packRuns"))$("packRuns").textContent="Could not retrieve attempts."});
}
function person(i){
  const c=T.people[i];
  if(!c)return;
  const lines=[...c.statement].reverse().map(([d,k,db,cr,b])=>"<tr>"+cells([d,entry(k),(db?"−":"+")+fmt(db||cr),fmt(b)])+"</tr>").join("");
  dialog("Home "+(c.i+1)+", "+c.district,`<div><h2>${esc(c.name)}</h2><p><span lang="${c.lang}">${esc(c.native)}</span>, ${c.job}, ${langs[c.lang]}, ${esc(c.activity)}</p></div>
    ${metrics(metric("Cash",fmt(c.balance),"reference "+fmt(c.comparison)),metric("Welfare",fmt(c.welfare),"gap "+fmt(c.welfare-c.comparison_welfare)),metric("Trust",c.trust+" / 100",c.cases+" service cases"),metric("Lost to errors",fmt(c.costs+c.docked),pl(c.delays,"review")+", "+fmt(c.docked)+" in wages"))}
    ${householdPlans(c.mind)}${leisure(c.mind)}${householdMembers(c.mind)}
    ${c.mind?panel("Plans and memory",`<p><b>${esc(c.mind.goal)}</b>, reviewed daily. Savings target ${fmt(c.mind.target)}. Generation ${c.mind.generation||1}${c.mind.head?", "+esc(c.mind.head):""}. Household size ${1+c.mind.family.length}. Net desk transfers ${fmt(c.adjustment||0)}.</p>
      <p>${esc(c.mind.message)}</p>${c.mind.enterprise?`<p>Stall: ${esc(c.mind.enterprise.product)} at ${fmt(c.mind.enterprise.price)}, ${pl(c.mind.enterprise.sales,"sale")}</p>`:""}
      ${c.mind.memory.slice().reverse().map(e=>`<div class="line"><small>Day ${e.day}</small><span>${esc(e.text)}</span></div>`).join("")}`):""}
    ${panel("Daily life",`<p>${c.misses} missed meals, ${pl(c.helped,"meal")} shared, ${pl(c.wait,"review")} pending, health ${c.health}.</p>
      <button type="button" class="line" data-home="${c.friend}"><span class="fill"><small>Neighbour who can share food</small><strong>${who(c.friend)}</strong></span></button>
      <p>Meter ${c.meter} kWh, ${c.open} outstanding bills.</p>${c.tickets.map(([pnr,n,d,p])=>`<p>PNR ${pnr}: train ${n} on day ${d}, ${pl(p,"seat")}.</p>`).join("")}`)}
    ${panel("Passbook",table(["Day","Entry","Change","Balance"],lines))}
    ${panel("Service cases",D.curve.filter(t=>t.citizen===i).slice(-8).reverse().map(caseRow).join("")||empty("No linked cases yet."))}`);
}
function site(k){
  if(k==="ai")return dialog("AI desk",latest(D.items[0])+btn("desk","Visit the AI desk","cta"));
  if(k==="water")return dialog("Water board",panel("Water bills",D.curve.filter(t=>t.kind==="water").slice(-6).reverse().map(caseRow).join("")||empty(T.day<60?"Water bills begin on day 60.":"No cases yet.")));
  const data={rail:[A.rail,"Railway balance",pl(A.trips,"booking")+" since the town began."],bank:[A.bank,"Bank reserves",A.upi+" UPI transfer attempts."],
    market:[A.market,"Market cash",pl(A.stock,"portion")+" in stock at "+fmt(A.price)+" each."],power:[A.power,"Power reserves",A.energy+" kWh used. "+A.open+" of "+pl(A.bills,"bill")+" unpaid."],
    hall:[A.council,"Council balance",pl(A.delays,"case")+" sent for review since day "+(T.start+1)+"."]};
  const [v,label,hint]=data[k],a={rail:"RAIL",power:"EB",market:"MARKET",bank:"@BANK",hall:"COUNCIL"}[k];
  dialog(institutions[k],metric(label,fmt(v),hint)+(k==="rail"?T.trains.map(t=>bar("Train "+t.no,t.sl+t.ac3,56,(t.sl+t.ac3)+" / 56")).join(""):"")+
    (k==="hall"?btn("desk","Visit the AI desk"):"")+
    panel("Today's transfers",flows(T.flows.filter(f=>f.slice(0,2).includes(a))))+
    (k==="market"?panel("Community",events(T.events.filter(e=>["care","food"].includes(e.kind)))):panel("Recent cases",D.curve.filter(t=>k==="hall"||unit(t.kind)===k).slice(-6).reverse().map(caseRow).join("")||empty("No cases yet."))));
}
function forgeDetail(i){
  const x=D.brain.forge[i],c=x.detail.counterexample;
  dialog("Forge, day "+x.day,`<h2>${groups[x.grp]}, round ${x.round}</h2><div class="inline">${x.ok?pill("Admitted","ok"):pill("Rejected","bad")}${Object.entries(x.detail.by||{}).map(([k,v])=>pill((checks[k]||k)+" "+v.passed+" of "+v.total,v.passed===v.total?"ok":"bad")).join("")}</div>
    <pre class="code">${hl(x.program||"(no program)")}</pre>${x.detail.error?`<div class="alert">${esc(x.detail.error)}</div>`:""}
    ${c?panel("First failing case ("+esc(c.source)+")",`<p>Expected ${fmt(c.expected)} but the program produced ${typeof c.got==="number"?fmt(c.got):esc(String(c.got))}.</p><pre class="mono">${esc(JSON.stringify(c.fields,null,1))}</pre><p>This case is sent back to the model in the next round.</p>`):""}
    <small>${esc(x.detail.model||"")}${x.detail.cases?`: ${x.detail.cases.today} today, ${x.detail.cases.replay} replayed, ${x.detail.cases.probes} probe cases`:""}</small>`);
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
  return `<div class="focus"><div class="row"><h3>Skill route, v${t.skill?.version??"?"}</h3>${t.attribution?pill(t.attribution==="read"?"Reading error":"Reasoning error","bad"):t.perception?.score===1?pill("Read exactly","ok"):pill(t.perception?"Partial match":"Unscored")}</div>
    <p>The system checked ${Object.keys(t.gold||{}).length} fields${t.skillError?". It could not run: "+esc(t.skillError):""}. ${t.exemplar?"A previously misread document was shown as a worked example.":""}</p>
    <div class="fields">${Object.entries(t.gold||{}).map(([k,v])=>{const got=t.fields?.[k],bad=wrong.has(k);
      return `<span class="${bad?"badf":""}" title="${esc(k)}: read ${esc(JSON.stringify(got))}, printed ${esc(JSON.stringify(v))}">${esc(k)} ${bad?esc(JSON.stringify(got))+" ≠ "+esc(JSON.stringify(v)):esc(JSON.stringify(v))}</span>`;}).join("")}</div>
    ${s?`<pre class="code">${hl(s.program)}</pre>`:""}</div>`;
}
function caseDetails(t,challenge=false){
  opened=t;
  const header=`<div><h2>${kinds[t.kind]}</h2><p>${esc(t.record||"Archived record")}, <time>${time(t.created_at)}</time></p></div>`;
  if(challenge){
    dialog("Try a case",header+doc(t)+`<form id="guess"><label for="prediction">Your answer in whole rupees, or NONE</label><input id="prediction" required autocomplete="off" maxlength="24"><button class="cta">Check my answer</button></form>`);
    return;
  }
  const gap=t.parsed!=null&&t.truth!=="NONE"&&t.parsed!=="NONE"?fmt(Math.abs(t.parsed-t.truth)):"—";
  const comparison=Object.entries(t.comparisons).map(([k,a])=>`<details><summary>${k==="plain"?"Same model alone":title(k)}: ${fmt(a.parsed)}, ${a.reward==null?"unavailable":a.reward?"correct":"wrong"}</summary><pre>${esc(a.answer)}</pre></details>`).join("");
  dialog("Day "+t.day+", "+langs[t.lang],header+`<div class="metrics">${metric("AI answer",fmt(t.parsed),verdict(t))}${metric("Verified",fmt(t.truth),"absolute gap "+gap)}</div>
    ${issuedLine(t)}${readout(t)}
    <div class="focus"><h3>${esc(t.mistake)}</h3><p>${t.effect?esc(t.effect.detail):"Archived before consequences began."}</p>${t.steps.length?"<ol>"+t.steps.map(s=>"<li>"+esc(s)+"</li>").join("")+"</ol>":""}</div>
    ${t.citizen!=null?`<div class="btns"><button type="button" data-home="${t.citizen}">${who(t.citizen)}</button>${btn("caseReplay","Replay on map","cta")}${btn("case3d","Replay in 3D")}</div>`:""}
    ${doc(t)}<details ${t.route==="skill"?"":"open"}><summary>Model reply${t.truncated?" (ran out of tokens)":t.clipped?" (excerpt)":""}</summary><pre>${esc(t.answer||"Unavailable")}</pre></details>
    <small>${esc(t.model)}, ${t.route==="skill"?"skill route":title(esc(t.condition))+" context"}, ${t.budget||"unknown"} token limit, ${t.memory.length?"examples from days "+t.memory.join(", "):"no examples"}, ${pl(t.lessons.length,"tip")}</small>${comparison}
    ${t.reward===0&&t.available?`<form id="teach"><h3>Suggest a rule</h3><p>Accepted tips are public and also reach the Forge as hints. Your tip must fix this case, improve a fresh one and pass three checks without regressions.</p><textarea required minlength="15" maxlength="300" rows="3" aria-label="Teaching tip" placeholder="Explain the decision rule in your own words"></textarea><button class="cta">Test suggestion</button><small role="status"></small></form>`:""}`);
}
async function viewCase(id,challenge=false){
  const seq=++drawerSeq;
  dialog("Decision","Loading the original record…");
  const t=await get("/api/case?id="+id);
  if(seq===drawerSeq&&$("drawer").open)caseDetails(t,challenge);
}
function about(){
  dialog("How Microcosm works",`<h2>A living lab for continual learning</h2><p>Every real hour, a simulated Indian town lives one day. Its 24 households work, pay bills, book trains and buy food. Their paperwork arrives in ten scripts and an AI must settle it. Wrong answers cost them wages and travel, so mistakes have consequences that compound.</p>
    <h3>How the AI learns without retraining</h3><p>The model never changes its weights. It reads each document into a typed form, and a verified program from its skill library computes the answer. New programs come from a Forge: the model proposes one, a verifier runs it against real and counterfactual worlds, and the first failure goes back to it. A program enters the library only when it passes everything. A successor must pass its stored regression tests.</p>
    <h3>How the lab learns about the AI</h3><p>A Discovery engine mines the interaction log, pre-registers surprising patterns as hypotheses with fixed sample sizes, runs controlled reading experiments, and decides each finding once on data that did not exist when it was registered.</p>
    <h3>Controls</h3><p>A reference town with the same residents receives correct answers, and tariffs change every ${T.shock_every} days in both. Paired comparisons answer the same document with the model alone. Everything is deterministic and audited daily.</p>
    <p>All people, prices and outcomes are simulated. Nothing here is a forecast or a real-world entitlement.</p>`);
}

// ---------- shell ----------
let introHidden=false;
try{introHidden=localStorage.getItem("microcosm-intro")==="hidden"}catch{}
function intro(){
  if(introHidden)return `<div class="btns">${btn("intro","Show the three-step introduction","ghost")}</div>`;
  const step=(h,p,to,label)=>`<li><h3>${h}</h3><p>${p}</p>${link(to,label)}</li>`;
  return panel("New here? Microcosm in three steps",`<ol class="steps intro">
    ${step("1. A town lives a day every hour",`${T.citizens} households work, shop, travel and pay bills. Their paperwork arrives in 10 Indian languages.`,"town","See the town")}
    ${step("2. An AI settles the paperwork","It reads each refund, bill or bank paper and works out the amount. A wrong answer costs a real family in the simulation.","cases","See its decisions")}
    ${step("3. It learns, and we check how","The AI writes itself small programs that must pass strict tests. A lab studies its mistakes and tests every idea on fresh data.","brain","See how it learns")}
  </ol>`,btn("hideintro","Hide this","ghost"),"intro-panel");
}
function pager(){
  const keys=Object.keys(pages),i=keys.indexOf(page),prev=keys[i-1],next=keys[i+1];
  const card=(k,dir)=>`<a class="pagecard ${dir}" href="#${k}"><small>${dir==="prev"?"Previous":"Next"}</small><strong>${pages[k]}</strong><span>${hints[k]}</span></a>`;
  return `<nav class="pager" aria-label="Previous and next page">${prev?card(prev,"prev"):"<span></span>"}${next?card(next,"next"):card(keys[0],"next")}</nav>`;
}
// ---------- tour: one stop per page, each said in twelve plain words or fewer ----------
const stops=[["overview","A pretend Indian town where an AI handles everyone's paperwork."],
  ["town","Residents live one day every hour: working, shopping, travelling, paying bills."],
  ["people","Each household has plans, neighbours, savings and a bank passbook."],
  ["cases","The AI reads each document and works out what is owed."],
  ["ledger","Every rupee is tracked, so money never appears or vanishes."],
  ["brain","The AI writes small programs; a checker tries hard to break them."],
  ["lab","The lab guesses why the AI errs, then tests on fresh data."],
  ["analysis","What the AI's mistakes cost families, compared with perfect answers."]];
let tourAt=-1,tourSeen=false;
try{tourSeen=localStorage.getItem("microcosm-tour")==="done"}catch{}
function tour(i,focus=true){
  tourAt=i;
  const box=$("tour"),[k,text]=stops[i],last=i===stops.length-1;
  document.body.classList.add("touring");
  box.hidden=false;
  box.innerHTML=`<small>Tour, stop ${i+1} of ${stops.length}</small><h2 id="tourtitle">${pages[k]}</h2><p id="tourtext">${text}</p>
    <div class="btns">${btn("tourskip",last?"Close":"Skip tour","ghost")}<span class="tourmove">${i?btn("tourback","Back"):""}${btn("tournext",last?"Finish":"Next","cta")}</span></div>`;
  if(location.hash.slice(1)!==k&&!(k==="overview"&&!location.hash))location.hash=k;
  if(focus)box.querySelector('[data-act="tournext"]').focus();
}
function endTour(){
  tourAt=-1;tourSeen=true;
  try{localStorage.setItem("microcosm-tour","done")}catch{}
  $("tour").hidden=true;$("tour").innerHTML="";
  document.body.classList.remove("touring");
}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&tourAt>=0&&!document.querySelector("dialog[open]"))endTour()});
function words(){
  dialog("Words used here",`<h2>A plain-language guide</h2><p>Microcosm borrows a few terms from AI research and statistics. Here is what each one means on this site.</p>${glossary()}`);
}
function controls(){
  const svg=$("map");
  if(!svg)return;
  document.body.classList.toggle("paused",paused);
  if(paused)svg.pauseAnimations();else svg.unpauseAnimations();
  const el=document.querySelector('[data-act="pause"]');
  if(el)el.textContent=paused?"Play":"Pause";
}
function render(){
  page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):"overview";
  charts.clear();
  const titles={overview:"An AI learning on the job",town:"The town today",people:"The people who live here",cases:"Every decision the AI made",
    ledger:"Where the money went",brain:"How the AI gets better",lab:"What we've learned about the AI",analysis:"What the mistakes cost"};
  const desc={overview:`Microcosm is a made-up Indian town of ${T.citizens} households. Their refunds, bills and bank papers arrive in 10 Indian languages, and an AI has to settle them. When it gets one wrong, a family loses money. It is day ${T.day}, and everything here updates live.`,
    town:"The town lives one day every real hour. Select any home or building to see who is there and what they are doing.",
    people:`All ${T.citizens} households. Open one to read its plans, its choices today, its neighbours and its bank passbook.`,
    cases:"Every document the AI settled. Open one to see the original paper, what the AI read from it and the program that worked out the answer.",
    ledger:"Every rupee, meter reading and train departure, checked each day so that no money appears from nowhere or quietly disappears.",
    brain:"The AI never retrains. Instead it writes itself small programs, and each one must pass strict checks before it is trusted with anyone's money.",
    lab:"Patterns the lab spotted in the AI's behaviour. Each is written down first, then tested once on fresh data, so a lucky streak cannot pass as a finding.",
    analysis:"What the AI's errors cost households, how sure we can be about it, and what helps the AI most."};
  const look={overview:"Start with the big number, the share of answers the AI got right. The trail below it marks the days it learned something new.",
    town:"Open the 3D view to walk the streets, or zoom the map and select a building.",
    people:"Search by name, script or role, then open a home to see how the AI's decisions reached that family.",
    cases:"Filter by script or outcome to find the AI's mistakes, then open one to see exactly where it went wrong.",
    ledger:"If the AI made money appear or vanish, the daily integrity check would say so. Open a day for every payment in it.",
    brain:"A new version of a skill goes live only after it passes every check the old version passed, so it cannot quietly forget.",
    lab:"Confirmed and refuted findings both count. A lab that never refutes its own ideas is not really testing them.",
    analysis:"The reference town gets every answer right. The gap between it and the real town is the price of the AI's mistakes."};
  $("nav").innerHTML=Object.entries(pages).map(([k,v])=>`<a href="#${k}" title="${hints[k]}"${groupStarts.has(k)?' class="group"':""}${k===page?' aria-current="page"':""}>${v}</a>`).join("");
  const here=$("nav").querySelector("[aria-current]");
  if(here){const nav=$("nav"),a=here.getBoundingClientRect(),n=nav.getBoundingClientRect();
    if(a.left<n.left||a.right>n.right)nav.scrollLeft+=a.left-n.left-(n.width-a.width)/2;}
  const banners=(offline?'<div class="banner-warn">The connection dropped for a moment. You are seeing the last update that arrived, and the page will refresh by itself.</div>':"")+
    (D.alert?`<div class="alert">The hourly update for day ${D.alert.day} failed${D.alert.n>1?" "+pl(D.alert.n,"time")+"":""}: ${esc(D.alert.message)}. It will try again next hour.</div>`:"");
  const evidence=D.live;
  const liveNote=evidence && evidence.status!=="measured"
    ? '<div class="banner-warn">This run has only just started, so there are no graded live answers yet. Offline tests and scripted simulations are kept separate.</div>'
    : "";
  const splits=Object.entries(evidence?.byModel||{});
  const byModel=page==="overview" && splits.length
    ? panel("Live results by model",'<p class="caption">All days in this run.</p>'+splits.map(([model,r])=>
        `<p>${esc(model)}: <b class="measured">${r.correct} of ${r.graded}</b> regular documents correct</p>`).join(""))
    : "";
  const lastRun=D.history?.at(-1)?.inference;
  const usage=page==="overview" && lastRun
    ? panel("Model usage",'<p class="caption">The latest committed day.</p>'+(Object.entries(lastRun).map(([model,r])=>
        `<p>${esc(model)}: <b class="measured">${r.calls}</b> calls, ${r.failures} failed; ${r.promptTokens} input and ${r.completionTokens} output tokens reported${r.missingUsage?" (token data partial)":""}</p>`).join("") || empty("No model calls recorded.")))
    : "";
  const actions=(page==="overview"?btn("tour","Take the tour","cta")+btn("about","How it works"):page==="cases"?"":btn("challenge","Try a case"))+btn("words","Words used here")+btn("export","Export data");
  $("main").innerHTML=`<div class="top"><div><h1>${titles[page]}</h1><p>${desc[page]}</p><p class="look"><b>What to look for.</b> ${look[page]}</p>${page==="overview"?setupLine():""}</div><div class="btns">${actions}</div></div>
    <div class="stack">${banners}${liveNote}${page==="overview"?intro():""}${({overview,lab,brain,town,people,ledger,cases,analysis})[page]()}${byModel||usage?`<div class="grid">${byModel}${usage}</div>`:""}${pager()}</div>`;
  $("foot").innerHTML=`<dl><div><dt>Day</dt><dd>${T.day}</dd></div><div><dt>Town last moved</dt><dd>${time(T.updated)}</dd></div><div><dt>Run</dt><dd>${D.epoch}</dd></div><div><dt>Data version</dt><dd>${D.version}</dd></div><div><dt>AI model</dt><dd>${esc(D.model)}</dd></div><div><dt>Page last checked</dt><dd id="checked">${time(lastCheck)}</dd></div></dl>
    <p class="caption">Everyone and everything in Microcosm is simulated. Nothing here is a forecast or a real entitlement.</p>`;
  controls();
  if(page==="town"&&replay)replayMap(replay.citizen,replay.kind,replay.slot??addresses(T.people)[replay.citizen]);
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
    $("status").textContent=(stale?"Running late, day ":"Live, day ")+T.day;
    $("status").title=stale?"The town usually moves one day every hour. The next day is late and should arrive soon.":"The town moves one day every real hour.";
    $("status").className="status"+(stale?"":" live");
    if(changed)render();else if($("checked"))$("checked").textContent=time(lastCheck);
    // The tour starts by itself only for a first visit to the front page, never over a page someone linked to.
    if(!tourSeen&&tourAt<0&&page==="overview")tour(0,false);
    const address=new URL(location.href),home=Number(address.searchParams.get("home"))-1;
    if(page==="people" && Number.isInteger(home) && T.people[home]){
      address.searchParams.delete("home");
      history.replaceState(null,"",address);
      person(home);
    }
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
  if(e.target.matches?.(".pick,tr[tabindex]")&&["Enter"," "].includes(e.key)){e.preventDefault();e.target.dispatchEvent(new MouseEvent("click",{bubbles:true}))}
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
    dialog("Reward comparison",`<h2>Simulated solvers and judges</h2><p>${num(report.n)} sampled responses across ${pl(report.unique_cases,"case")}. Seed ${report.seed}.</p>${table(["Reward","Direction","95% interval","Precision","Recall","Paid","Errors paid"],rows)}<a class="ghost" href="/research.json" download>Download experiment</a>`);
  }
  if(act==="pack"){packData=await get("/refund-benchmark.json");showBenchmark()}
  if(act==="close")$("drawer").close();
  if(act==="about")about();
  if(act==="words")words();
  if(act==="tour")tour(0);
  if(act==="tournext"){if(tourAt<stops.length-1)tour(tourAt+1);else endTour()}
  if(act==="tourback"&&tourAt>0)tour(tourAt-1);
  if(act==="tourskip")endTour();
  if(act==="hideintro"||act==="intro"){introHidden=act==="hideintro";try{localStorage.setItem("microcosm-intro",introHidden?"hidden":"shown")}catch{};render()}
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
  if(act==="3d"||act==="desk"||act==="case3d"){
    const choice=act==="case3d"?opened:replay;
    if($("drawer").open)$("drawer").close();
    const frame=document.createElement("iframe");
    frame.title="3D town";
    frame.src=act==="desk"?"/scene#ai":choice?"/scene?case="+choice.id:"/scene";
    $("three").append(frame);
    $("three").showModal();
  }
  if(act==="exit3d")$("three").close();
}
$("three").onclose=()=>$("three").querySelector("iframe")?.remove();
$("drawer").onclose=()=>drawerSeq++;
// The skip link must not change the hash, which picks the page.
document.addEventListener("click",e=>{if(e.target.closest(".skip")){e.preventDefault();$("main").focus()}});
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
    $("content").insertAdjacentHTML("afterbegin",`<div class="focus">Your answer: ${esc(a)} ${pill(ok?"Correct":"Incorrect",ok?"ok":"bad")}</div>`);
  }
  if(f.id==="teach"){
    const s=f.querySelector("small"),b=f.querySelector("button");
    b.disabled=true;s.textContent="Testing paired examples…";
    try{
      const r=await fetch("/api/teach",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task_id:opened.id,text:f.querySelector("textarea").value})});
      const d=await r.json();
      s.textContent=d.reason||d.error||(d.accepted?"Accepted for future cases.":"No reliable gain. Suggestion discarded.")+" "+(d.results||[]).map(v=>langs[v.lang]+" from "+v.before+" to "+v.after).join("; ");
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
  if(e.data?.mind===true){$("three").close();location.hash="brain";return}
  if(e.data?.map||Number.isInteger(e.data?.home)){$("three").close();if(Number.isInteger(e.data.home))person(e.data.home)}
});

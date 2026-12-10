import {townMap,replayMap} from "./map.js";

const $=s=>document.getElementById(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const num=n=>Number(n).toLocaleString("en-IN");
const fmt=n=>n==null?"—":n==="NONE"?"NONE":"₹"+num(n);
const pct=(n,total)=>total?Math.round(n/total*100)+"%":"—";
const time=t=>t?new Date(t).toLocaleString("en-IN",{hour:"2-digit",minute:"2-digit",day:"numeric",month:"short"}):"Pending";
const title=s=>s.replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
const sum=a=>a.reduce((n,x)=>n+x,0);
const mean=a=>a.length?sum(a)/a.length:0;
const langs={bn:"Bengali",hi:"Hindi",mr:"Marathi",gu:"Gujarati",pa:"Punjabi",or:"Odia",ta:"Tamil",te:"Telugu",kn:"Kannada",ml:"Malayalam"};
const kinds={refund:"Railway refund",canary_refund:"Missing ticket",balance:"Bank balance",bill:"Electricity bill"};
const names={town:"Town",people:"Residents",ledger:"Ledger",cases:"Decisions",analysis:"Analysis"};
const institutions={rail:"Railway station",market:"Food market",power:"Power office",bank:"Bank",hall:"Town hall"};
const glyphs={rail:"M6 18h12M8 18l-3 4m11-4 3 4M5 5q0-3 3-3h8q3 0 3 3v10q0 3-3 3H8q-3 0-3-3ZM5 10h14m-10 4h.2m5.6 0h.2",power:"M14 2 4 14h7l-1 8 10-13h-7z",bank:"M3 9h18L12 3ZM5 18v-6m7 6v-6m7 6v-6M3 21h18",food:"M12 21V10m0 5Q2 15 3 6q9 1 9 9Zm0-5q0-7 9-8 0 9-9 8Z",care:"M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6Z",case:"M5 3h14v18H5ZM8 8h8M8 12h8M8 16h4"};
const icon=k=>`<span class="icon ${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[k]||glyphs.case}"/></svg></span>`;
const unit=k=>k==="bill"?"power":k==="balance"?"bank":"rail";
const badge=i=>`<span class="badge c${i%4}">${String(i+1).padStart(2,"0")}</span>`;
const pill=(s,c="")=>`<span class="pill ${c}">${esc(s)}</span>`;
const verdict=r=>r.reward==null?pill("No reply"):r.reward===1?pill("Correct","ok"):pill(r.parsed==null?"Invalid":"Incorrect","bad");
const btn=(key,s,c="")=>`<button data-act="${key}" class="${c}">${s}</button>`;
const link=(page,s)=>btn("go-"+page,s+" ↗","ghost");
const empty=s=>`<div class="empty">${s}</div>`;
const panel=(s,body,more="")=>`<section class="panel"><div class="row cardhead"><h2>${s}</h2>${more}</div>${body}</section>`;
const table=(headers,body)=>`<div class="table"><table><thead><tr>${headers.map(h=>"<th>"+h+"</th>").join("")}</tr></thead><tbody>${body}</tbody></table></div>`;
const cells=values=>values.map(v=>"<td>"+v+"</td>").join("");
const select=(id,opts,val,label)=>`<select id="${id}" aria-label="${label}">${Object.entries(opts).map(([k,v])=>`<option value="${esc(k)}" ${val==k?"selected":""}>${esc(v)}</option>`).join("")}</select>`;
const tabs=(opts,cur,key)=>`<div class="tabset">${Object.entries(opts).map(([k,v])=>`<button data-${key}="${k}" aria-pressed="${cur==k}">${v}</button>`).join("")}</div>`;
let D,T,A,B,page,windowSize=30,field="cash",sort="id",search="",filter={lang:"",kind:"",outcome:"",protocol:""},count=24;
let paused=matchMedia("(prefers-reduced-motion:reduce)").matches,replay=null,opened=null,drawerSeq=0,lastCheck,offline=false,zoom=1;
const recent=()=>D.curve.filter(r=>r.day>T.day-windowSize);
const timed=()=>D.history.slice(-windowSize);
const range=()=>tabs({7:"7 days",30:"30 days",90:"90 days"},windowSize,"range");
const who=i=>i==null?"Town":esc(T.people[i]?.name)+" · "+(i+1);
function metric(label,value,detail,series=[]) {
  let graph="";
  if(series.length>1){
    const lo=Math.min(...series),span=Math.max(...series)-lo||1;
    const points=series.map((v,i)=>[i*90/(series.length-1),27-23*(v-lo)/span].join(",")).join(" ");
    graph=`<svg viewBox="0 0 90 34" aria-hidden="true"><polygon fill="#e6f4eb" points="0,34 ${points} 90,34"/><polyline fill="none" stroke="#31916e" stroke-width="2.5" stroke-linejoin="round" points="${points}"/></svg>`;
  }
  return `<div class="metric"><label>${label}</label><strong>${value}</strong><small>${detail}</small>${graph}</div>`;
}
const metrics=(...m)=>'<div class="metrics">'+m.join("")+"</div>";
function bar(label,n,total,value) {
  return `<div class="barline"><span>${esc(label)}</span><span class="track"><span style="width:${total?Math.min(100,100*n/total):0}%"></span></span><b>${value}</b></div>`;
}
function plot(data,key,compare=true,format=num) {
  if(data.length<2) return empty("The trend appears after two recorded days. Each simulated day lasts one hour.");
  const series=[data.map(d=>d[key])];
  if(compare) series.push(data.map(d=>d.baseline[key]));
  const values=series.flat(),lo=Math.min(...values),hi=Math.max(...values),span=hi-lo||1;
  const x=i=>98+465*i/(data.length-1),y=v=>173-143*(v-lo)/span;
  const paths=series.map((a,k)=>`<polyline fill="none" stroke="${k?"#d08845":"#158060"}" ${k?'stroke-dasharray="5 6"':""} stroke-width="3" stroke-linejoin="round" points="${a.map((v,i)=>x(i)+","+y(v)).join(" ")}"/>`).reverse().join("");
  const ticks=[0,.5,1].map(v=>`<path d="M96 ${173-v*143}H568" stroke="#e2eae3"/><text x="85" y="${177-v*143}" text-anchor="end">${format(Math.round(lo+span*v))}</text>`).join("");
  return `<div class="chart"><svg viewBox="0 0 580 210" role="img" aria-label="${key} from day ${data[0].day} to day ${data.at(-1).day}">${ticks}${paths}
    ${[...new Set([0,Math.floor((data.length-1)/2),data.length-1])].map(i=>`<text x="${x(i)}" y="201" text-anchor="middle">D${data[i].day}</text>`).join("")}
    ${data.map((d,i)=>`<circle cx="${x(i)}" cy="${y(d[key])}" r="5" fill="#158060" fill-opacity=".15"><title>Day ${d.day} · ${format(d[key])}${compare?" / "+format(d.baseline[key]):""}</title></circle>`).join("")}
    </svg></div>${compare?'<div class="legend"><span>Live town</span><span>Verified town</span></div>':""}`;
}
const indicators={cash:"Household cash",median:"Median balance",trust:"Mean trust",health:"Mean health",price:"Food price",stock:"Market stock",harvest:"Harvest",missedToday:"Missed meals",waiting:"Review queue",volume:"Daily transfers",energy:"Meter readings",rail:"Railway reserves",power:"Power reserves"};
const cashFields=["cash","median","price","volume","rail","power"];
const trend=()=>panel("Town comparison",plot(timed(),field,true,cashFields.includes(field)?fmt:num),select("field",indicators,field,"Compare a measure"));
function events(list) {
  return list.map(e=>`<div class="line">${icon(e.kind)}<div class="fill"><b>${e.i==null?title(e.kind==="rail"?"railway":"market"):who(e.i)}</b><small>${esc(e.detail)}</small></div>${e.i!=null?`<button data-home="${e.i}" class="ghost">View</button>`:""}</div>`).join("")||empty("Events will appear after the next town step.");
}
function caseRow(it) {
  return `<button class="line" data-id="${it.id}">${icon(unit(it.kind))}<span class="fill"><b>${kinds[it.kind]}</b><small>Day ${it.day} · ${langs[it.lang]}${it.citizen!=null?" · Home "+(it.citizen+1):""}</small></span>${verdict(it)}<span>›</span></button>`;
}
function latest(it) {
  if(!it) return panel("First decision",empty("Waiting for the first scheduled case."));
  return `<aside class="dark"><div class="row"><span class="kicker">${replay?"Replay":"Latest decision"} · Day ${it.day}</span>${verdict(it)}</div>
    <div><h2>${kinds[it.kind]}</h2><small>${langs[it.lang]} document${it.citizen==null?" · Archive":" · "+who(it.citizen)}</small></div>
    <div class="grid"><div><small>Model</small><b class="answer">${fmt(it.parsed)}</b></div><div><small>Verified</small><b class="answer">${fmt(it.truth)}</b></div></div>
    <div><h3>${it.effect?esc(it.effect.detail):"Archived decision"}</h3><p>${it.effect?("Trust "+(it.effect.trust>0?"+":"")+(it.effect.trust||0)+" · "+(it.ms==null?"No response":(it.ms/1000).toFixed(1)+"s response")):"Recorded before service consequences began."}</p></div>
    <div class="btns"><button class="cta" data-id="${it.id}">Inspect case ↗</button>${replay?btn("latest","Go live"):btn("replay","Replay")}</div></aside>`;
}
function overview(){
  const it=replay||D.items[0], hist=D.history.slice(-14);
  return `<div class="columns">
   <section class="mapbox"><div id="viewport">${townMap(T)}</div>
   <div class="floater playlabel">${replay?"Replay · day "+it.day:"Day "+T.day+"  /  "+esc(A.weather)}</div>
   <div class="mapbar">${btn("pause",paused?"▶ Play":"Ⅱ Pause")}${btn("3d","3D view")}</div>
   <div class="mapbottom"><span class="floater">${replay?"Follow the highlighted route":"Select a home or building"}</span><div>${btn("out","−")} ${btn("in","+")}</div></div></section>
   ${latest(it)}</div>
   ${metrics(metric("Residents",T.citizens,"4 neighbourhoods"),metric("Household cash",fmt(A.cash),"Median "+fmt(A.median),hist.map(v=>v.cash)),
    metric("Public trust",A.trust+" / 100",A.waiting+" shifts awaiting review",hist.map(v=>v.trust)),metric("Food supply",A.stock+" portions",fmt(A.price)+" per portion",hist.map(v=>v.stock)))}
   <div class="grid">${panel("Today in town",events(T.events.slice(0,5)),link("ledger","Ledger"))}
   ${panel("Recent decisions",D.curve.slice(-5).reverse().map(caseRow).join("")||empty("No cases yet"),link("cases","View all"))}</div>
   <div class="grid">${trend()}${panel("Daily life",`<div class="bars">${bar("Trust",A.trust,100,A.trust+" / 100")}${bar("Health",A.health,100,A.health+" / 100")}${bar("Meals served",24-A.missedToday,24,(24-A.missedToday)+" of 24")}${bar("Homes fed",T.people.filter(c=>c.food).length,24,T.people.filter(c=>c.food).length+" stocked")}</div><p>${A.harvest} portions harvested · ${A.sales} sold. Residents buy provisions, share meals with neighbours and lose a shift when a case needs review.</p>`,link("analysis","Analysis"))}</div>`;
}
function residentList(){
  const arr=T.people.filter(p=>(p.name+" "+p.job+" "+p.district+" "+langs[p.lang]+" "+(p.i+1)).toLowerCase().includes(search.toLowerCase()));
  arr.sort((a,b)=>sort==="balance"?b.balance-a.balance:sort==="trust"?a.trust-b.trust:sort==="wait"?b.wait-a.wait:a.i-b.i);
  return arr.map(c=>`<button class="panel resident" data-home="${c.i}"><div class="row"><div class="inline">${badge(c.i)}<div><h3>${esc(c.name)}</h3><small>${c.job} · ${langs[c.lang]}</small></div></div><span>↗</span></div>
    <div class="row"><strong class="price">${fmt(c.balance)}</strong>${pill(c.wait?"Review due":c.activity,c.wait?"bad":"")}</div>
    <div class="row"><small>Trust ${c.trust} / 100</small><small>${c.food} portions · ${c.district}</small></div></button>`).join("")||empty("No matching residents.");
}
function people(){
  return `<div class="tools"><input type="search" aria-label="Find a resident" placeholder="Search by name, role or home" id="find" value="${esc(search)}">${select("sort",{id:"Home number",balance:"Most cash",trust:"Lowest trust",wait:"Review queue"},sort,"Sort residents")}</div><div class="grid three" id="residents">${residentList()}</div>`;
}
const acc=k=>/^C\d+$/.test(k)?"Home "+(Number(k.slice(1))+1):({RAIL:"Railway",EB:"Power office","@BANK":"Bank","@EMPLOYER":"Employer",COUNCIL:"Council",MARKET:"Market"}[k]||esc(k));
const flows=arr=>arr.length?table(["From","To","Purpose","Amount"],arr.map(([a,b,n,k])=>"<tr>"+cells([acc(a),acc(b),title(esc(k)),fmt(n)])+"</tr>").join("")):empty("Transfers will appear after the next step.");
function ledger(){
  const tests=Object.entries(T.checks).map(([k,v])=>pill(title(k)+" "+(v?"✓":"×"),v?"ok":"bad")).join("");
  const dep=T.departures.map(d=>"Train "+d.no+" · "+d.seats+" passengers").join(" / ");
  return `${metrics(metric("Money supply",fmt(T.money_supply),T.conserved?"Balanced now":"Check failed"),metric("Moved today",fmt(A.volume),T.flows.length+" transfers"),metric("Train tickets",num(A.trips),T.departures.length+" departures today"),metric("Electricity",num(A.energy)+" kWh",A.open+" bills unpaid"))}
    <div class="grid">${panel("Account balances",table(["Account","Current","Verified town"],Object.entries({cash:"Households",rail:"Railway",power:"Power office",payroll:"Employer",bank:"Bank reserve",market:"Market",council:"Council"}).map(([k,n])=>"<tr>"+cells([n,fmt(A[k]),fmt(B[k])])+"</tr>").join("")))}
    ${panel("Railway",T.trains.map(t=>`<button class="line" data-site="rail">${icon("rail")}<span class="fill"><b>Train ${t.no} · ${t.dist} km</b><small>Departs day ${t.dep} · ${t.sl} sleeper, ${t.ac3} AC</small></span>${t.sl+t.ac3} / 56</button>`).join("")+`<p>${dep||"No departures today."}</p>`)}</div>
    ${panel("Integrity",`<div class="inline">${tests}</div><p>Daily audits since day ${T.start+1}. The state fingerprint covers both towns, rules and random state. Compare checkpoints to verify a replay.</p><pre>${T.digest||"First checkpoint pending"}</pre>`)}
    ${panel("Money movements",flows(T.flows),pill("Day "+T.day))}
    ${panel("Daily records",D.history.length?table(["Day","Cash","Transfers","Weather","Missed meals","Cases",""],[...D.history].reverse().map(d=>`<tr>${cells([d.day,fmt(d.cash),fmt(d.volume),d.weather,d.missedToday,d.attempts,btn("day-"+d.day,"Inspect")])}</tr>`).join("")):empty("The next town step will create the first entry."),"Last 90 days")}`;
}
function cases(){
  let list=D.curve.filter(t=>(!filter.lang||t.lang===filter.lang)&&(!filter.kind||t.kind===filter.kind)&&
    (!filter.outcome||String(t.reward)===filter.outcome)&&(!filter.protocol||(filter.protocol==="fixed"?t.condition:!t.condition))).reverse();
  const hits=list.filter(t=>t.reward===1).length,n=list.filter(t=>t.reward!=null).length;
  return `<div class="tools">${select("lang",{"":"All languages",...langs},filter.lang,"Document language")}
    ${select("kind",{"":"All tasks",...kinds},filter.kind,"Case type")}
    ${select("outcome",{"":"All outcomes",1:"Correct",0:"Incorrect",null:"No reply"},filter.outcome,"Outcome")}
    ${select("protocol",{"":"All protocols",fixed:"Fixed budget",legacy:"Archive"},filter.protocol,"Protocol")}
    ${btn("clear","Clear filters")}</div>
    ${metrics(metric("Selected cases",list.length,"Includes missing tickets"),metric("Correct",hits+" / "+n,pct(hits,n)+" of graded cases"),
      metric("Invalid answers",list.filter(r=>r.reward===0&&r.parsed==null).length,"Counted as incorrect"),metric("No response",list.length-n,"Excluded from accuracy"))}
    ${panel("Decision log",list.slice(0,count).map(caseRow).join("")+(count<list.length?btn("more","Show older cases"):"")||empty("No matching decisions."),btn("challenge","Try a case"))}`;
}
function interval(x,n){
  if(!n) return "—";
  const p=x/n,q=1.96**2/n,c=(p+q/2)/(1+q),d=1.96*Math.sqrt((p*(1-p)+q/4)/n)/(1+q);
  return Math.round((c-d)*100)+"–"+Math.round((c+d)*100)+"%";
}
function breakdown(items,groups,key){
  const body=Object.entries(groups).map(([k,label])=>{
    const a=items.filter(t=>t[key]===k),n=a.length,x=a.filter(t=>t.reward).length;
    return "<tr>"+cells([label,x+" / "+n,pct(x,n),interval(x,n)])+"</tr>";
  }).join("");
  return table([key==="kind"?"Task":"Language","Right","Rate","95% interval"],body);
}
function paired(all){
  const variants=["memory","tips","both"];
  const body=variants.map(k=>{
    const pairs=all.filter(t=>t.plain!=null && (t.condition===k?t.reward:t[k])!=null).map(t=>[t.plain,t.condition===k?t.reward:t[k]]);
    const gained=pairs.filter(([p,q])=>p<q).length,lost=pairs.filter(([p,q])=>p>q).length;
    const n=pairs.length;
    return "<tr>"+cells([title(k),n,pct(sum(pairs.map(a=>a[0])),n),pct(sum(pairs.map(a=>a[1])),n),gained,lost,n?((gained-lost)*100/n).toFixed(1)+" pp":"—"])+"</tr>";
  }).join("");
  return table(["Added context","Pairs","Plain","With","Helped","Harmed","Net"],body);
}
function errorsPanel(all){
  const wrong=all.filter(t=>t.condition && t.reward===0);
  const groups=new Map();
  for(const t of wrong){
    const key=t.mistake||"Earlier unclassified case";
    groups.set(key,(groups.get(key)||0)+1);
  }
  const lines=[...groups].sort((a,b)=>b[1]-a[1]).map(([k,n])=>bar(k,n,wrong.length,n+" / "+wrong.length)).join("");
  return panel("Recurring mistakes",lines?'<div class="bars">'+lines+'</div><p>Categories match a recorded answer to an arithmetic rule. A single number can have more than one explanation.</p>':empty("No graded mistakes under the current protocol in this window."));
}
function analysis(){
  const all=recent(),graded=all.filter(r=>r.reward!=null),regular=graded.filter(r=>r.kind!=="canary_refund"),correct=sum(regular.map(r=>r.reward));
  const tricks=graded.filter(r=>r.kind==="canary_refund"),made=tricks.filter(r=>r.parsed!=null&&r.parsed!=="NONE").length;
  const fixed=all.filter(r=>r.condition&&r.model===D.model&&r.kind!=="canary_refund");
  const times=fixed.filter(r=>r.reward!=null && r.ms!=null).map(t=>t.ms);
  const diff=(k,f=num)=>(A[k]>B[k]?"+":"")+f(A[k]-B[k]);
  const delta=Object.entries({cash:"Household cash",trust:"Trust",health:"Health",stock:"Food supply",missed:"Missed meals",delays:"Reviews",cost:"Travel costs",trips:"Bookings"}).map(([k,n])=>{
    const f=cashFields.includes(k)||k==="cost"?fmt:num;
    return "<tr>"+cells([n,f(A[k]),f(B[k]),diff(k,f)])+"</tr>";
  }).join("");
  const lost=all.filter(t=>t.condition && t.reward===0).length;
  const a=regular.slice(0,10),b=regular.slice(-10);
  const trendNote=regular.length>=20?"First 10 · "+pct(sum(a.map(r=>r.reward)),10)+"     /     Last 10 · "+pct(sum(b.map(r=>r.reward)),10):"At least 20 responses are needed for separate first and last windows.";
  const curve=regular.map((r,i)=>({day:r.day,accuracy:Math.round(100*mean(regular.slice(Math.max(0,i-6),i+1).map(v=>v.reward)))}));
  const active=D.lessons.filter((l,i)=>D.lessons.slice(0,i).filter(x=>x.grp===l.grp).length<3);
  return `<div class="row"><small>Simulated days ${Math.max(1,T.day-windowSize+1)}–${T.day}</small>${range()}</div>
    ${metrics(metric("Regular accuracy",pct(correct,regular.length),correct+" of "+regular.length+" graded"),metric("Invented records",pct(made,tricks.length),made+" of "+tricks.length+" graded checks"),
      metric("Service reviews",lost,"In recorded days"),metric("No response",all.length-graded.length,"Across "+all.length+" requests"))}
    <div class="grid">${trend()}${panel("Effects since day "+(T.start+1),delta?table(["Measure","Live","Verified","Gap"],delta):"")}</div>
    ${panel("How the comparison works",`<p>Both towns started from the same accounts. The reference town resolves the same residents’ cases correctly. In the live town a failed case costs one shift and up to ₹40 in travel. A missing model response has no penalty. Differences can compound as people make new choices. These are simulated consequences.</p>`)}
    <div class="grid">${panel("Recent accuracy",plot(curve,"accuracy",false,v=>v+"%")+`<p>${trendNote}</p><small>Running average of up to seven regular replies across protocols. Difficulty and language vary.</small>`)}
    ${panel("Task breakdown",breakdown(graded,kinds,"kind")+`<p>${graded.filter(r=>r.parsed==null).length} invalid responses count as errors. Explicit NONE is a valid response. Service outages are excluded.</p>`)}</div>
    ${panel("Paired context checks",paired(fixed)+`<p>Only completed comparisons on the same regular document with the current model, temperature zero and a 500-token limit. A gain means a wrong answer became correct. No weights change. Missing comparisons remain blank.</p>`,pill(times.length?"Mean "+(mean(times)/1000).toFixed(1)+"s":"Awaiting data"))}
    <div class="grid">${panel("Language breakdown",breakdown(regular,langs,"lang")+`<small>Regular cases only. Wilson intervals describe sampling uncertainty under independent trials. Repeated records, template difficulty and time can affect these figures.</small>`)}
    <div class="stack">${panel("Households",`<div class="bars">${[...new Set(T.people.map(c=>c.district))].map(d=>{const pop=T.people.filter(c=>c.district===d),total=sum(pop.map(c=>c.balance));return bar(d,total,A.cash,fmt(total))}).join("")}</div><p>Share of all household cash. The Gini coefficient is ${A.gini.toFixed(3)}. Zero means equal balances.</p>`)}
    ${panel("Visitor teaching",`<p>${num(D.teaching.accepted||0)} accepted out of ${num(D.teaching.tried)} submissions under paired testing. Each task type uses its three most recent accepted tips.</p>`+active.map(l=>`<div class="line"><div><small>${kinds[l.grp]}</small><p>${esc(l.text)}</p></div></div>`).join(""))}</div></div>
    ${errorsPanel(all)}
    ${panel("Offline experiments",'<div class="btns">'+btn("rewards","Compare reward methods")+btn("pack","Inspect refund benchmark")+'</div><p>Seeded experiments and frozen cases for checking how the grading rules behave.</p>')}
    ${panel("Model & scoring",`<p>${esc(D.model)} · ${all.filter(t=>!t.condition).length} archived cases in this window used an earlier protocol. Each correct response earns one point and two from the third in a row. An error costs one, an invented record costs two. Score and streak are display statistics only.</p><p>All-time score ${D.stats.score} · best ${D.stats.best} · current streak ${D.stats.streak}</p>`)}`;
}
let packData,packLang="bn",packScenario="49 hours";
function showBenchmark(){
  const t=packData.cases.find(c=>c.lang===packLang && c.scenario===packScenario);
  const choices=Object.fromEntries(packData.cases.map(c=>[c.scenario,c.scenario]));
  dialog("Frozen refund benchmark",'<h2>'+packData.scenario_count+' cases in '+packData.language_count+' languages</h2><p>These public reference documents use seed '+packData.seed+'. Their calculations can be checked against the printed rules.</p><div class="tools">'+select("packLang",langs,packLang,"Benchmark language")+select("packScenario",choices,packScenario,"Refund scenario")+'</div><pre lang="'+esc(t.lang)+'">'+esc(t.document)+'</pre><p>'+esc(t.question)+'</p><h3>Verified '+fmt(t.expected)+'</h3><ol>'+t.steps.map(s=>"<li>"+esc(s)+"</li>").join("")+'</ol><div id="packRuns" aria-live="polite">Checking for recorded attempts…</div><a href="/refund-benchmark.json" download>Download all 80 documents</a>');
  const target=$("packRuns");
  get("/api/benchmark?id="+encodeURIComponent(t.id)).then(result=>{
    if(!target.isConnected)return;
    const runs=result.runs.map(r=>'<details open><summary>Day '+r.day+' · '+(r.grade==null?"Service unavailable":r.grade?"Correct":"Incorrect")+'</summary><pre>'+esc(r.reply||"No response received")+'</pre></details>').join("");
    target.innerHTML='<h3>Model response</h3><p>'+esc(result.model)+' · '+result.correct+' correct of '+result.graded+' graded across '+result.total+' documents.</p>'+ (runs||'<p>This document is awaiting its scheduled turn.</p>')+'<small>One plain attempt every third town day while cases remain. These checks use the second service slot and have no household consequences.</small>';
  }).catch(()=>{if(target.isConnected)target.textContent="Could not retrieve benchmark attempts."});
}
function dialog(title,body){
  $("dtitle").textContent=title;
  $("content").innerHTML=body;
  if(!$("drawer").open) $("drawer").showModal();
  $("drawer").scrollTop=0;
}
function person(i){
  const c=T.people[i];
  if(!c) return;
  const lines=[...c.statement].reverse().map(([d,k,db,cr,b])=>"<tr>"+cells([d,title(esc(k)),(db?"−":"+")+fmt(db||cr),fmt(b)])+"</tr>").join("");
  dialog("Home "+(c.i+1)+" · "+c.district,`<div><h2>${esc(c.name)}</h2><p>${c.job} · ${langs[c.lang]} · ${c.activity}</p></div>
  ${metrics(metric("Cash",fmt(c.balance),"Verified "+fmt(c.comparison)),metric("Wellbeing",c.health+" / 100",c.food+" portions stored"),metric("Trust",c.trust+" / 100",c.cases+" service cases"),metric("Travel costs",fmt(c.costs),c.delays+" reviews"))}
  ${panel("Daily life",`<p>${c.misses} missed meals · ${c.helped} meals shared · ${c.wait} reviews pending</p>
    <button class="line" data-home="${c.friend}">${badge(c.friend)}<div><small>Neighbour who can share food</small><strong>${who(c.friend)}</strong></div></button>
    <p>Meter ${c.meter} kWh · ${c.open} outstanding bills</p>${c.tickets.map(([pnr,n,d,p])=>`<p>PNR ${pnr} · Train ${n} on day ${d} · ${p} seats</p>`).join("")}`)}
  ${panel("Passbook",table(["Day","Entry","Change","Balance"],lines))}
  ${panel("Recent service cases",D.curve.filter(t=>t.citizen===i).slice(-8).reverse().map(caseRow).join("")||empty("No linked cases since town records began."))}`);
}
function site(k){
  const data={rail:[A.rail,"Railway balance",A.trips+" bookings since the town began."],bank:[A.bank,"Bank reserves",A.upi+" transfer attempts."],market:[A.market,"Market cash",A.stock+" portions in stock at "+fmt(A.price)+" each. Harvest changes with weather and available workers."],power:[A.power,"Power reserves",A.energy+" kWh used. "+A.open+" of "+A.bills+" bills unpaid."],hall:[A.council,"Council balance",A.delays+" cases sent for review since day "+(T.start+1)+"."]};
  const [v,label,hint]=data[k];
  const a={rail:"RAIL",power:"EB",market:"MARKET",bank:"@BANK",hall:"COUNCIL"}[k];
  dialog(institutions[k],metric(label,fmt(v),hint)+(k==="rail"?T.trains.map(t=>bar("Train "+t.no,t.sl+t.ac3,56,(t.sl+t.ac3)+" / 56")).join(""):"")+
    panel("Today's transfers",flows(T.flows.filter(f=>f.slice(0,2).includes(a))))+
    (k==="market"?panel("Community",events(T.events.filter(e=>["care","food"].includes(e.kind)))):panel("Recent cases",D.curve.filter(t=>k==="hall"||unit(t.kind)===k).slice(-6).reverse().map(caseRow).join("")||empty("No cases yet."))));
}
const get=async path=>{
  const response=await fetch(path,{cache:"no-store"});
  if(!response.ok) throw Error("Could not open this record.");
  return response.json();
};
function doc(t){
  return `<section><div class="row"><h3>Document</h3>${t.available?select("translation",langs,t.lang,"Translate document"):pill(langs[t.lang])}</div>
  <div id="paper"><pre lang="${t.lang}">${esc(t.document)}</pre><p lang="${t.lang}">${esc(t.question)}</p></div></section>`;
}
function caseDetails(t,challenge=false){
  opened=t;
  const header=`<div><h2>${kinds[t.kind]}</h2><p>${esc(t.record||"Archived record")} · ${time(t.created_at)}</p></div>`;
  if(challenge){
    dialog("Try a case",header+doc(t)+`<form id="guess"><label for="prediction">Your answer in whole rupees, or NONE</label><input id="prediction" required autocomplete="off" maxlength="24"><button class="cta">Check my answer</button></form>`);
    return;
  }
  const gap=t.parsed!=null&&t.truth!=="NONE"&&t.parsed!=="NONE"?fmt(Math.abs(t.parsed-t.truth)):"—";
  const comparison=Object.entries(t.comparisons).map(([k,a])=>`<details><summary>${title(k)} · ${fmt(a.parsed)} · ${a.reward==null?"Unavailable":a.reward?"Correct":"Wrong"}</summary><pre>${esc(a.answer)}</pre></details>`).join("");
  dialog("Day "+t.day+" · "+langs[t.lang],header+`<div class="grid compact">${metric("Model",fmt(t.parsed),verdict(t))}${metric("Verified",fmt(t.truth),"Absolute gap "+gap)}</div>
   <div class="focus"><h3>${esc(t.mistake)}</h3><p>${t.effect?esc(t.effect.detail):"Archived before the comparison began. No retroactive costs."}</p>
   ${t.steps.length?"<ol>"+t.steps.map(s=>"<li>"+esc(s)+"</li>").join("")+"</ol>":""}
   <small>Rule matches are possible explanations. The model’s reply is below.</small></div>
   ${t.citizen!=null?`<div class="btns"><button data-home="${t.citizen}">${who(t.citizen)}</button>${btn("caseReplay","Replay on map","cta")}</div>`:""}
   ${doc(t)}<details open><summary>Model reply${t.truncated?" (excerpt)":""}</summary><pre>${esc(t.answer||"Unavailable")}</pre></details>
   <div><small>${esc(t.model)} · ${title(esc(t.condition))} · ${t.budget||"Unknown"} token limit</small>
   <p>${t.memory.length?"Example days "+t.memory.join(", "):"No previous examples"} · ${t.lessons.length} tips</p></div>${comparison}
   ${t.reward===0&&t.available?`<form id="teach"><h3>Suggest a rule</h3><p>Accepted tips are public. Leave out personal information. Your tip must correct this mistake, improve a fresh case and pass three different checks without regressions.</p><textarea required minlength="15" maxlength="300" rows="3" aria-label="Teaching tip" placeholder="Explain the decision rule in your own words"></textarea><button class="cta">Test suggestion</button><small role="status"></small></form>`:""}`);
}
async function viewCase(id,challenge=false) {
  const seq=++drawerSeq;
  dialog("Decision","Loading the original record…");
  const t=await get("/api/case?id="+id);
  if(seq===drawerSeq&&$("drawer").open) caseDetails(t,challenge);
}
function controls(){
  const svg=$("map");
  if(!svg)return;
  document.body.classList.toggle("paused",paused);
  if(paused) svg.pauseAnimations(); else svg.unpauseAnimations();
  const el=document.querySelector('[data-act="pause"]');
  if(el) el.textContent=paused?"▶ Play":"Ⅱ Pause";
}
function render(){
  page=Object.hasOwn(names,location.hash.slice(1))?location.hash.slice(1):"town";
  const titles={town:"Town overview",people:"Residents",ledger:"Town ledger",cases:"Service decisions",analysis:"World analysis"};
  const desc={town:"One simulated day per hour · "+T.citizens+" residents · 10 languages",people:"Open a home to see its passbook, neighbours and history.",ledger:"Follow every rupee, meter and departure.",cases:"Inspect the original document, replay a decision or test yourself.",analysis:"Compare outcomes, measure context effects and inspect errors."};
  $("nav").innerHTML=Object.entries(names).map(([k,v])=>`<a href="#${k}" ${k===page?'aria-current="page"':""}>${v}</a>`).join("");
  $("main").innerHTML=`<div class="top"><div><h1>${titles[page]}</h1><p>${desc[page]}</p></div><div class="btns">${page==="town"?btn("about","How it works")+btn("challenge","Try a decision ↗","cta"):btn("export","Export data ↓")} </div></div>
  <div class="stack">${offline?'<div class="warn">Connection interrupted. Showing the last successful snapshot.</div>':""}${({town:overview,people,ledger,cases,analysis})[page]()}</div>`;
  $("foot").innerHTML=`<div class="row inline"><span>Day ${T.day} · Last step ${time(T.updated)} · Last answer ${time(D.curve.findLast(r=>r.reward!=null)?.created_at)}</span><span id="checked">Checked ${time(lastCheck)} · Simulation ${D.version}</span></div>`;
  controls();
  if(page==="town"&&replay) replayMap(replay.citizen,replay.kind);
}
function replayIt(t){
  if(t.citizen==null) return get("/api/case?id="+t.id).then(record=>record.citizen==null?notice("This archived case has no linked citizen."):replayIt(record));
  if(t.citizen<0)return;
  replay=t;
  paused=false;
  $("drawer").close();
  location.hash="town";
  render();
  window.scrollTo(0,0);
}
function about(){
  dialog("How Microcosm works",`<h2>One town, two histories</h2><p>Every real hour at minute 17 UTC, this town lives another day. Residents work, get paid, use electricity, book trains and buy food. Weather changes the harvest. Neighbours can help when food runs short.</p>
  <h3>What the model does</h3><p>A model checks up to two documents a day. It sees verified examples and tested suggestions when available. A mistake creates a review trip and uses up to ₹40 of that resident’s money, plus one shift. Money moves between accounts. Invalid records require NONE.</p>
  <h3>What changes over time</h3><p>Food, savings, health, trust and shifts carry over. In a parallel town, the very same people receive verified service. It begins with the same balances on day ${T.start}. Compare the outcomes under Analysis. Human tips and past examples change context only.</p>
  <h3>Reading the map</h3><p>Choose a house or institution to open its records. Movement illustrates activity. The train runs when there is a departure. Replays trace a case through the current map. Archived cases keep their original document and may show an older naming convention.</p>
  <p>All people, economic parameters and decisions are simulated. A forecast or real-world entitlement cannot be inferred from them.</p>`);
}
let busy=false;
async function load(){
  if(busy)return;
  busy=true;
  try{
    const d=await get("/api/feed?limit=10");
    if(!d.town.people) throw Error();
    const changed=!D||D.town.day!==d.town.day||D.teaching.tried!==d.teaching.tried||offline;
    D=d;T=D.town;A=T.current;B=T.baseline;
    lastCheck=new Date();
    offline=false;
    const stale=!T.updated||Date.now()-Date.parse(T.updated)>85*60000;
    $("status").textContent=(stale?"Awaiting step":"Live")+" · Day "+T.day;
    $("status").className="status"+(stale?" off":"");
    if(changed) render();
    else if($("checked")) $("checked").textContent="Checked "+time(lastCheck)+" · Simulation "+D.version;
  } catch(e){
    console.error(e);
    offline=true;
    $("status").textContent="Offline";
    $("status").className="status off";
    if(!D)$("main").innerHTML=empty("The town ledger is unavailable. Retrying in one minute. "+btn("retry","Retry now"));
    else render();
  } finally{busy=false}
}
function camera(){
  const map=$("map");
  const w=960/zoom,h=552/zoom;
  map.setAttribute("viewBox",[480-w/2,276-h/2,w,h].join(" "));
}
let drag;
document.addEventListener("pointerdown",e=>{
  const map=e.target.closest("#map");
  if(!map||zoom===1)return;
  const v=map.viewBox.baseVal;
  drag={map,x:e.clientX,y:e.clientY,a:v.x,b:v.y};
});
document.addEventListener("pointermove",e=>{
  if(!drag)return;
  const {map,x,y,a,b}=drag,v=map.viewBox.baseVal;
  const k=v.width/map.clientWidth;
  v.x=Math.min(960-v.width,Math.max(0,a-(e.clientX-x)*k));
  v.y=Math.min(552-v.height,Math.max(0,b-(e.clientY-y)*k));
});
document.addEventListener("pointerup",()=>drag=null);
document.addEventListener("pointercancel",()=>drag=null);
document.addEventListener("keydown",e=>{
  if(e.target.matches(".pick")&&["Enter"," "].includes(e.key)){e.preventDefault();e.target.dispatchEvent(new MouseEvent("click",{bubbles:true}))}
});
function notice(s){$("notice").textContent=s;setTimeout(()=>$("notice").textContent="",4000)}
async function handle(e){
  const el=e.target.closest("[data-act],[data-id],[data-home],[data-site],[data-range]");
  if(!el)return;
  const {id,home,act,site:k,range:r}=el.dataset;
  if(id) return viewCase(id);
  if(home!=null) return person(Number(home));
  if(k) return site(k);
  if(r){windowSize=Number(r);render();return}
  if(act?.startsWith("go-")){location.hash=act.slice(3);return}
  if(act?.startsWith("day-")){
    const d=await get("/api/day?day="+act.slice(4));
    return dialog("Day "+d.day,panel("Events",events(d.events))+panel("Money movements",flows(d.flows))+panel("Decisions",D.curve.filter(t=>t.day===d.day).map(caseRow).join(""))+"<pre>"+esc(d.digest)+"</pre>");
  }
  if(act==="rewards"){
    const report=await get("/research.json");
    const rows=Object.entries(report.rewards).map(([name,m])=>"<tr>"+cells([title(name.replaceAll("_"," ")),m.direction==null?"—":m.direction.toFixed(2),m.direction_ci95?.map(x=>x.toFixed(2)).join(" to ")||"—",pct(m.precision,1),pct(m.recall,1),pct(m.coverage,1),pct(m.matched_systematic_paid,1)])+"</tr>").join("");
    dialog("Reward comparison","<h2>Simulated solvers and judges</h2><p>"+num(report.n)+" sampled responses across "+report.unique_cases+" cases. The independent anchor world shares "+report.anchor_record_overlap+" records with evaluation. Seed "+report.seed+".</p>"+table(["Reward","Direction","95% interval","Precision","Recall","Paid","Errors paid¹"],rows)+"<p>Direction measures how much more often a correct answer earns payment. Intervals resample cases. ¹Systematic errors paid after random thinning to equal coverage.</p><a href='/research.json' download>Download experiment</a>");
  }
  if(act==="pack"){
    packData=await get("/refund-benchmark.json");
    showBenchmark();
  }
  if(act==="close") $("drawer").close();
  if(act==="about") about();
  if(act==="retry") await load();
  if(act==="challenge"){
    if(!D.curve.length) return notice("No cases available yet.");
    const list=D.curve.filter(r=>r.id!==D.items[0]?.id);
    await viewCase((list[Math.floor(Math.random()*list.length)]||D.items[0]).id,true);
  }
  if(act==="more"){count+=24;render()}
  if(act==="clear"){for(const f in filter) filter[f]="";render()}
  if(act==="export"){
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(D,null,2)],{type:"application/json"}));
    a.download="microcosm-day-"+T.day+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  if(act==="pause"){paused=!paused;controls()}
  if(act==="in"||act==="out"){zoom=Math.min(3,Math.max(1,zoom+(act==="in"?.5:-.5)));camera();$("map").style.touchAction=zoom>1?"none":"manipulation"}
  if(act==="caseReplay") return replayIt(opened);
  if(act==="replay") return replayIt(D.items[0]);
  if(act==="latest"){replay=null;render()}
  if(act==="3d"){
    $("three").insertAdjacentHTML("beforeend",'<iframe title="3D view" src="/scene.html"></iframe>');
    $("three").showModal();
  }
  if(act==="exit3d") $("three").close();
}
$("three").onclose=()=>$("three").querySelector("iframe")?.remove();
$("drawer").onclose=()=>drawerSeq++;
document.addEventListener("click",e=>handle(e).catch(err=>{
  if($("drawer").open) dialog("Record unavailable","Retry after the next refresh.");
  else notice(err.message);
}));
document.addEventListener("input",e=>{
  if(e.target.id==="find"){search=e.target.value;$("residents").innerHTML=residentList()}
});
document.addEventListener("change",async e=>{
  const {id,value}=e.target;
  if(id==="packLang" || id==="packScenario"){
    if(id==="packLang") packLang=value; else packScenario=value;
    showBenchmark();return;
  }
  if(id==="translation"){
    const q=opened.id;
    const r=await get("/api/case?id="+q+"&lang="+value).catch(()=>null);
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
setInterval(()=>{if(!document.hidden) load()},60000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)load()});

window.addEventListener("message",e=>{
  const frame=$("three").querySelector("iframe");
  if(e.origin!==location.origin||!frame||e.source!==frame.contentWindow)return;
  if(e.data?.map || Number.isInteger(e.data?.home)){
    $("three").close();
    if(Number.isInteger(e.data.home))person(e.data.home);
  }
});

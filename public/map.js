import {addresses,clock,hour,offices as destinations,trainRun} from "./streets.js";
const offices={rail:[479,163,"Station"],bank:[294,321,"Bank"],power:[665,321,"Power"],hall:[479,310,"Town hall"],market:[479,465,"Market"],water:[155,313,"Water"],ai:[572,310,"AI desk"]};
const roofs=["#bc6144","#517f88","#da9046","#8b665a","#6b8d64","#ca6649"];
const shades=["#92432e","#365a65","#b66e36","#624741","#45674f","#984534"];
const range=n=>Array.from({length:n},(_,i)=>i);
function home(i){
  if(i>=24)return [[64,194],[64,409],[895,194],[895,409]][i-24];
  const right=i>=12, low=i%12>=6, col=i%3, row=Math.floor(i/3)%2;
  const x=right?835-col*77-row*22:125+col*77+row*22;
  return [x,(low?409:195)+row*66+(right?1:-1)*col*5];
}
const tag=(x,y,text,w=94)=>`<g transform="translate(${x},${y})"><rect x="${-w/2}" y="-24" width="${w}" height="27" rx="8" fill="#274538" opacity=".18"/><rect x="${-w/2}" y="-27" width="${w}" height="27" rx="8" fill="#fffef6"/><text y="-8" fill="#1f4037" text-anchor="middle" font-weight="700" font-size="16">${text}</text></g>`;
const use=(s,x,y,k=1)=>`<use href="#${s}" transform="translate(${x},${y}) scale(${k})"/>`;
const tree=(x,y,s=1)=>use("tree",x,y,s);
function dwelling(i,slot) {
  const [x,y]=home(slot), r=(i*7+Math.floor(i/5))%6;
  return `<g class="pick" data-home="${i}" role="button" aria-label="Home ${i+1}" tabindex="0" transform="translate(${x},${y})">
    <title>Home ${i+1}</title>
    <rect x="-38" y="-56" width="76" height="66" fill="transparent"/>
    <ellipse cx="6" cy="-4" rx="32" ry="9" fill="#386743" opacity=".22"/>
    <path d="M-22 -24v20l26 6 18-7v-21L0-32Z" fill="#fff0cd"/>
    <path d="M4 2v-25l9-13 9 9v22" fill="#ddc6a1"/>
    <path d="M-27-24-14-42 15-36 3-17Z" fill="${roofs[r]}"/>
    <path d="M3-17 15-36 27-23 22-22 15-30 7-17Z" fill="${shades[r]}"/>
    <path d="M-22-20 3-14M-17-36 8-31M-22-30 4-24" opacity=".24" stroke="#683825" stroke-width="2"/>
    <path d="M-11-33v-12h6v13Z" fill="#f6d4ae"/>
    <path d="M-12-45h8" stroke="#824531" stroke-width="3"/>
    <path d="M-10-2v-13l7 1v14M-19-12v-6l5 1v6M11-9v-7l6-2v7" fill="#536c68"/>
    <path d="M-19-9l4 1m25 2 8-2" stroke="#b78a59" stroke-width="2"/>
    <circle cx="-28" cy="-4" r="6" fill="#739e49"/>
  </g>`;
}
function block(key) {
  const [x,y,label]=offices[key];
  let walls=`<rect x="-42" y="-44" width="84" height="44" fill="#ffebc0"/><path d="M42 0 60-12v-40L42-43" fill="#bda584"/>
    <path d="M-45-44-27-57H61L44-43Z" fill="#8eada5"/>
    ${range(5).map(i=>`<rect x="${i*16-36}" y="-31" width="8" height="${i===2?31:17}" rx="2" fill="#456869"/>`).join("")}`;
  if(key==="hall"||key==="bank"){
    walls+=`<path d="M-49-37v-6L0-67 50-43v6" fill="${key==="bank"?"#628688":"#cd6d47"}"/>
      <path d="M-35-43 0-60 35-43" fill="#f7dfb1"/>
      ${[-42,-25,-10,7,22,38].map(v=>`<rect x="${v}" y="-37" width="6" height="36" fill="#fff9df" stroke="#cebf9e" stroke-width=".9"/>`).join("")}
      <path d="M-49 0h98l6 6H-55" fill="#e2d3b6"/>
      <circle cx="0" cy="-50" r="5" fill="#527264"/>`;
    if(key==="hall") walls+=`<path d="M0-65V-92" stroke="#6f5940" stroke-width="3"/><path d="M1-91l26 5-26 9Z" fill="#e08245"/>`;
  }
  if(key==="rail") walls+=`<path d="M-54-44-42-64H42L54-44Z" fill="#b3573d"/>
    <path d="M-54-44H54" stroke="#8a442e" stroke-width="5"/>
    <rect x="-12" y="-72" width="24" height="34" fill="#f8d5a0"/><path d="M-16-72 0-84 16-72Z" fill="#876050"/>
    <circle cy="-60" r="9" fill="#fffae9"/><path d="M0-66v7h5" fill="none" stroke="#415451" stroke-width="2"/>`;
  if(key==="market") walls+=`<path d="M-50-44H50L43-60H-43Z" fill="#f9b453"/>${range(7).map(j=>`<rect x="${-49+j*14}" width="14" y="-44" height="17" rx="5" fill="${j%2?"#fff6cd":"#d66c45"}"/>`).join("")}<path d="M-42-19H42V-4H-42Z" fill="#95653b"/>${range(11).map(j=>`<circle cx="${-37+j*7.4}" cy="-20" r="5" fill="${["#e37536","#9bb436","#f9cf53"][j%3]}"/>`).join("")}`;
  if(key==="power") walls=`<path d="M-36-27-30-78H-17L-12-27ZM-4-25 2-69H15L20-25Z" fill="#e7dcc1"/>
    <path d="M-31-69H-17M1-61H16" stroke="#dc7044" stroke-width="7"/>${walls}
    <path d="M-48-43-26-56H60L43-43Z" fill="#42667b"/><path d="M-18-55-33-44M0-55-16-44M16-55 0-44M33-55 17-44M49-55 33-44" stroke="#82a4b7" stroke-width="2"/>`;
  if(key==="water") walls=`<ellipse rx="29" ry="10" fill="#885638"/><path d="M-29 0v-17a29 11 0 0 1 58 0V0a29 12 0 0 1-58 0" fill="#eadaad"/><ellipse cy="-17" rx="26" ry="8" fill="#4da9b6"/><path d="M-21-16v-27h42v27" fill="none" stroke="#855530" stroke-width="5"/><path d="M-34-38 0-60 34-38Z" fill="#b35533"/>`;
  if(key==="ai") walls=`<rect x="-23" y="-35" width="46" height="34" rx="11" fill="#fcf7df"/><rect x="-18" y="-30" width="36" height="21" rx="8" fill="#116259"/><path d="M0-33v-9" stroke="#ae632a" stroke-width="4"/><circle cy="-43" r="4" fill="#fcbb42"/><path d="M-7-22v5m14-5v5" stroke="#89ffe8" stroke-width="4" stroke-linecap="round"/>`;
  return `<g class="pick" role="button" tabindex="0" aria-label="${label}" data-site="${key}" transform="translate(${x},${y})"><ellipse cx="9" cy="-2" rx="${key==="ai"||key==="water"?31:56}" ry="12" fill="#42704c" opacity=".26"/>${walls}${tag(0,30,label,key==="hall"?100:key==="ai"?72:87)}</g>`;
}
function person(c,slot) {
  const [x,y]=home(slot),dx=x>480?-1:1;
  const col=["#db6a3b","#386677","#955379","#3a745d"][c.i%4];
  return `<g transform="translate(${x+dx*22} ${y+12})" class="walker" style="color:${col}">
    <g data-actor="${c.i}"><title>${c.activity}</title><use href="#person"/></g>
    ${(c.mind?.family||[]).map((_,j)=>use("person",-dx*(11+j*10),1,0.64)).join("")}</g>`;
}
function rail(t) {
  const seconds=clock(t.updated,Date.now()).seconds;
  const x=seconds=>Math.round(400+trainRun(t.departures,seconds).x*16);
  const frames=[];
  t.departures.forEach((_,i)=>{
    const at=(i+1)*hour/(t.departures.length+1);
    for(let j=i===0?0:-28;j<=19;j++)if(at+j>seconds)frames.push(at+j);
  });
  const points=[seconds,...frames];
  const duration=points.at(-1)-seconds;
  const motion=duration?`<animateTransform attributeName="transform" type="translate" values="${points.map(v=>x(v)+" 85").join(";")}" keyTimes="${points.map(v=>(v-seconds)/duration).join(";")}" dur="${duration}s" fill="freeze"/>`:"";
  return `<g transform="translate(${x(seconds)} 85)">${motion}
    ${range(4).map(i=>`<g transform="translate(${i*55} 0)"><rect x="0" y="-16" width="53" height="22" rx="4" fill="${i===3?"#c35b38":"#356378"}"/><path d="M3-15h46" stroke="#f1e6cc" stroke-width="5"/><path d="M6-6h40" stroke="#c1e2df" stroke-dasharray="6 3" stroke-width="6"/><circle cx="11" cy="6" r="4" fill="#344243"/><circle cx="41" cy="6" r="4" fill="#344243"/></g>`).join("")}</g>`;
}
export function townMap(t){
  const fields=range(6).map(i=>`<path d="M${20+i*45} 0l-50 69h36l50-69ZM${708+i*45} 0l-50 69h36l50-69Z" fill="${["#d2cb6d","#9eb55b","#d6c06a"][i%3]}"/>`).join("");
  const trees=range(72).map(i=>{
    const x=(i*67+15)%960,y=i<31?40+i*19%48:i<48?518+i*31%47:i<60?152+i*13%175:350+i*11%141;
    return tree(i<48?x:i%2?x%60:915+x%48,y,.65+i%5*.13);
  }).join("");
  const road="M-60 335 Q130 300 276 334 T520 345 T738 336 T1050 328 M408 117 Q403 220 377 320 T398 578 M547 116 Q581 256 578 441T605 565 M89 146 Q233 122 408 128 M547 130 Q748 117 905 151 M100 228 398 212 M563 214 853 230 M73 395Q225 384 368 399M575 394 901 391 M81 500 381 497 M578 497 893 506";
  const water="M-40 441C138 457 193 591 386 535S697 529 877 489Q951 470 1030 475";
  const train=rail(t),slots=addresses(t.people);
  return `<svg id="map" viewBox="0 0 960 552" role="group" aria-label="Interactive town. Choose a house or public building.">
  <defs>
    <linearGradient id="land" x2=".3" y2="1"><stop stop-color="#aac76b"/><stop offset="1" stop-color="#c7d983"/></linearGradient>
    <pattern id="grass" width="87" height="59" patternUnits="userSpaceOnUse"><path d="M27 23l-2-5m3 4 3-7M68 43l-1-6m3 6 2-4" stroke="#7ea55a" opacity=".55" stroke-width="2"/><circle cx="7" cy="44" r="2" fill="#f6edb9"/></pattern>
    <pattern id="tie" width="12" height="20" patternUnits="userSpaceOnUse"><rect width="5" height="20" fill="#877254"/></pattern>
    <g id="tree"><ellipse rx="17" ry="6" cx="7" fill="#356334" opacity=".22"/><path d="M0-7V0" stroke="#765432" stroke-width="5"/><path d="M0-45Q-28-22-13-9Q-5-2 9-7Q26-12 0-45" fill="#417b4c"/><path d="M0-45Q-24-24-13-12Q0-10 3-28" fill="#73a648"/><path d="M-2-41Q-9-37-11-27" stroke="#a2bd50" stroke-linecap="round" stroke-width="4"/></g>
    <g id="person"><ellipse cy="2" rx="6" ry="2.5" fill="#465742" opacity=".25"/><path d="M-2-6v7M2-6v7" stroke="#394137" stroke-width="2"/><rect x="-4" y="-11" width="8" height="9" rx="3" fill="currentColor"/><circle cy="-14" r="4.5" fill="#b97748"/><path d="M-5-14Q-4-23 4-17L5-14Z" fill="#483930"/></g>
  </defs>
  <rect width="960" height="552" fill="url(#land)"/>${fields}<rect width="960" height="552" fill="url(#grass)"/>
  <path d="${water}" fill="none" stroke="#8eba63" stroke-width="78"/><path d="${water}" fill="none" stroke="#f4df9e" stroke-width="64"/><path d="${water}" fill="none" stroke="#67bfc6" stroke-width="51"/>
  <path d="${water}" fill="none" stroke="#b9eff2" stroke-width="3" stroke-dasharray="25 59 14 43" class="water"/>
  <path d="${road}" fill="none" stroke="#acb570" stroke-width="21" stroke-linecap="round"/><path d="${road}" fill="none" stroke="#f4dda0" stroke-width="17" stroke-linecap="round"/>
  <rect y="81" width="960" height="20" fill="#b7a584"/><rect y="80" width="960" height="20" fill="url(#tie)"/>
  <path d="M0 85H960M0 96H960" stroke="#5a6356" stroke-width="3"/>${train}${trees}
  ${[[356,165],[324,218],[89,275],[823,269],[622,179],[660,211],[831,359],[121,363],[210,361],[879,276],[65,233],[547,362],[397,372],[349,477],[612,470],[717,476],[419,324],[554,325],[578,530],[613,398],[788,498]].map(([x,y],i)=>tree(x,y,.86+i%4*.1)).join("")}
  ${t.people.map(c=>dwelling(c.i,slots[c.i])).join("")}${Object.keys(offices).map(block).join("")}
  ${t.people.map(c=>person(c,slots[c.i])).join("")}<g id="route"></g></svg>`;
}

export function replayMap(citizen,kind,slot=citizen){
  const layer=document.getElementById("route");
  if(!layer || citizen==null || !Object.hasOwn(destinations,kind)) return;
  document.querySelector(`[data-actor="${citizen}"]`)?.setAttribute("visibility","hidden");
  const [x,y]=home(slot);
  const [ex,ey]=offices[destinations[kind]];
  const [ax,ay]=offices.ai;
  const mx=x<480?384:572, my=y<300?216:399;
  const path=`M${x} ${y+4} L${x} ${my} L${mx} ${my} L${mx} ${ey+14} L${ex} ${ey+14} L${mx} ${ey+14} L${mx} 367 L${ax} 367 L${ax} ${ay+45}`;
  layer.innerHTML=`<path d="${path}" fill="none" stroke="#fffce6" stroke-width="8" stroke-linejoin="round"/><path d="${path}" stroke="#ba5028" stroke-width="5" stroke-dasharray="8 6" fill="none"/><circle cx="${x}" cy="${y-20}" r="34" fill="none" stroke="#fffbcd" stroke-width="5"/>
    <g><animateMotion path="${path}" dur="10s" repeatCount="1" fill="freeze"/><circle r="15" cy="-8" fill="#fffdf0"/><use href="#person" style="color:#cf4b21"/></g>`;
}

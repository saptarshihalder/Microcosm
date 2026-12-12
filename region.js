import {createWorld,auditWorld} from "./kernel.js";
import {beginDay,finishDay,snapshot,settle,tariffs,ARRIVALS,SHOCK_EVERY} from "./society.js";

const total=(xs,f)=>xs.reduce((s,x)=>s+f(x),0);
const names=["Home town","Riverbend","Highland"];
const clip=(v,a,b)=>Math.max(a,Math.min(v,b));

function join(w,i) {
  settle(w);
  w.life.port={name:names[i]||"Town "+(i+1),since:w.day+1,opening:w.total,food:w.life.netImports||0,
    bought:0,sold:0,net:0,margin:i%5,buffer:16+i%3,misses:0,contracts:0,orders:[]};
}

function found(w,count) {
  if(!Number.isInteger(count)||count<2||count>32) throw Error("Invalid region size");
  join(w,0);
  w.neighbours=Array.from({length:count-1},(_,k)=>{
    const other=createWorld(w.seed+104729*(k+1));
    other.day=w.day;
    for(const train of other.trains) train.dep+=w.day;
    join(other,k+1);
    if(w.day>=ARRIVALS.water) other.rules.water=structuredClone(w.rules.water);
    if(w.day>=SHOCK_EVERY) other.rules=tariffs(other,Math.floor(w.day/SHOCK_EVERY));
    return other;
  });
}

function quote(w,i,n) {
  const l=w.life,p=l.port;
  p.orders=[];
  const households=total(w.citizens,c=>1+c.mind.family.length);
  const demand=total(w.citizens,c=>Math.max(0,c.mind.policy.store+c.mind.family.length-c.food));
  const floor=demand+Math.ceil(households*p.buffer/10);
  const supply=Math.max(0,l.stock-floor-5),want=Math.max(0,floor-l.stock);
  const price=clip(36+Math.floor((floor-l.stock)/2),14,80);
  const ask=price+p.margin,bid=price+Math.min(12,p.misses);
  Object.assign(p,{supply,want,ask,bid});
  return {w,p,supply,want,ask,bid,demand,households,priority:(i+w.day)%n,filled:0};
}

function transfer(a,b,q) {
  const price=a.ask,value=q*price;
  a.supply-=q;
  b.want-=q;
  a.filled+=q;
  a.p.sold+=q;
  b.p.bought+=q;
  for(const [t,side,partner] of [[a,1,b],[b,-1,a]]) {
    const {w,p}=t,l=w.life;
    w.bal.MARKET+=side*value;
    w.total+=side*value;
    l.netImports=(l.netImports||0)-side*q;
    l.stock-=side*q;
    p.net+=side*value;
    p.contracts++;
    p.orders.push({partner:partner.p.name,portions:-side*q,price});
    const account="Market in "+partner.p.name;
    l.flows.push([side>0?account:"MARKET",side>0?"MARKET":account,value,side>0?"exports":"imports",String(q)]);
    l.events.push({kind:"food",i:null,detail:(side>0?"Sold ":"Bought ")+q+" portions "+(side>0?"to ":"from ")+partner.p.name+" at ₹"+price+" each."});
  }
}

export function clearMarket(towns) {
  const bids=towns.map((w,i)=>quote(w,i,towns.length));
  const sellers=bids.filter(t=>t.supply).sort((a,b)=>a.ask-b.ask||a.priority-b.priority);
  const buyers=bids.filter(t=>t.want).sort((a,b)=>b.bid-a.bid||a.priority-b.priority);
  for(const b of buyers) for(const a of sellers) {
    if(!b.want || a.ask>b.bid) break;
    const q=Math.min(a.supply,b.want,Math.floor(b.w.bal.MARKET/a.ask));
    if(q>0) transfer(a,b,q);
  }
  for(const {p,supply,want,filled,w,demand,households} of bids) {
    p.misses=want?Math.min(12,p.misses+1):0;
    if(p.supply) p.margin=clip(p.margin+(supply===0?2:filled?0:-1),0,25);
    const tight=w.life.stock<demand+Math.ceil(households/2);
    const target=clip(Math.round(360/households),6,16);
    p.buffer=clip(p.buffer+(tight?1:Math.sign(target-p.buffer)),6,19);
    const change=total(p.orders,o=>o.portions);
    w.life.price=clip(w.life.price-Math.trunc(change/2),18,80);
  }
}

export function advanceRegion(w,count=3,learning=true) {
  if(!w.neighbours) found(w,count);
  const towns=[w,...w.neighbours];
  const previous=towns.map(t=>beginDay(t,true));
  clearMarket(towns);
  for(let i=towns.length-1;i>=0;i--) {
    const t=towns[i];
    finishDay(t,previous[i],learning);
    if(i) {
      for(const a of Object.keys(t.passbook)) t.passbook[a]=t.passbook[a].slice(-1);
      t.life.events=[];
      t.life.flows=[];
      t.life.shifts=t.life.shifts.slice(-1);
    }
  }
  if(!auditWorld(w).conserved) throw Error("Regional accounts failed to reconcile");
}

export function standings(w) {
  if(!w.neighbours) return null;
  return [w,...w.neighbours].map(t=>{
    const {population,health,stock,price,missed,welfare}=snapshot(t);
    const {name,since,bought,sold,net,contracts,margin,supply,want,ask,bid,orders}=t.life.port;
    return {seed:t.seed,name,since,population,health,stock,price,missed,welfare,bought,sold,net,contracts,margin,supply,want,ask,bid,orders};
  });
}

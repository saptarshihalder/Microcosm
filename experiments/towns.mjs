import {pathToFileURL} from "node:url";
import {createWorld,auditWorld} from "../kernel.js";
import {advance,snapshot} from "../society.js";

const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
const quote=t=>t.ask+t.margin;

export function compete({count=4,days=365,seed=2026}={}) {
  if(![count,days,seed].every(Number.isSafeInteger)||count<2||count>32||days<1||days>10000)throw Error("Invalid tournament settings");
  const towns=Array.from({length:count},(_,i)=>({
    w:createWorld(seed+104729*i),margin:i%5,losses:0,bought:0,sold:0,net:0
  }));
  const initial=sum(towns,t=>t.w.total);
  for(let day=1;day<=days;day++) {
    for(const t of towns) {
      advance(t.w,true);
      const l=t.w.life;
      t.ask=l.price;
      t.supply=Math.max(0,l.stock-28);
      t.demand=Math.max(0,22-l.stock);
      t.filled=0;
    }
    const offers=towns.filter(t=>t.supply).sort((a,b)=>quote(a)-quote(b));
    const buyers=towns.filter(t=>t.demand).sort((a,b)=>b.ask-a.ask);
    for(const b of buyers) for(const a of offers) {
      const price=quote(a);
      if(!b.demand || price>b.ask)break;
      const q=Math.min(a.supply,b.demand,Math.floor(b.w.bal.MARKET/price));
      if(q<1)continue;
      const value=price*q;
      a.supply-=q;b.demand-=q;a.filled+=q;
      a.sold+=q;b.bought+=q;
      for(const [t,dir] of [[a,1],[b,-1]]) {
        t.net+=dir*value;
        t.w.bal.MARKET+=dir*value;
        t.w.total+=dir*value;
        t.w.life.stock-=dir*q;
        t.w.life.netImports=(t.w.life.netImports||0)-dir*q;
      }
    }
    for(const t of offers) {
      t.losses=t.filled?0:t.losses+1;
      if(!t.supply)t.margin=Math.min(t.margin+1,25);
      else if(t.losses>=2)t.margin=Math.max(t.margin-1,0);
    }
    if(sum(towns,t=>t.w.total)!==initial || sum(towns,t=>t.w.life.netImports||0)!==0 ||
       towns.some(t=>!auditWorld(t.w).conserved))throw Error("Settlement mismatch on day "+day);
  }
  return towns.map(({w,bought,sold,net,margin})=>{
    const x=snapshot(w);
    return {seed:w.seed,population:x.population,health:x.health,missed:x.missed,bought,sold,net,margin,welfare:x.welfare};
  }).sort((a,b)=>b.health-a.health || a.missed-b.missed || b.welfare-a.welfare);
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  console.table(compete({days:Number(process.argv[2]||365),count:Number(process.argv[3]||4),seed:Number(process.argv[4]||2026)}));

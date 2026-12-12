import {pathToFileURL} from "node:url";
import {createWorld,auditWorld} from "../kernel.js";
import {advanceRegion} from "../region.js";
import {CHECKPOINT} from "../agency.js";
import {signTest} from "../lab.js";

const sum=(xs,f)=>xs.reduce((s,x)=>s+f(x),0);
const round=x=>Math.round(1000*x)/1000;

function observe(w) {
  const region=[w,...w.neighbours];
  const measure=f=>sum(region,t=>f(t.life.community.learning));
  return {shifts:measure(x=>x.paired),error:measure(x=>x.active),baseline:measure(x=>x.frozen),
    income:measure(x=>x.earned),missed:sum(region,t=>t.life.missed),trades:sum(region,t=>t.life.port.sold)};
}

export function trial(seed,days) {
  const adaptive=createWorld(seed);
  for(let i=0;i<CHECKPOINT;i++) advanceRegion(adaptive);
  const frozen=structuredClone(adaptive),start=observe(adaptive);
  for(let i=CHECKPOINT;i<days;i++) {
    advanceRegion(adaptive);
    advanceRegion(frozen,3,false);
  }
  const score=w=>{
    if(!auditWorld(w).conserved) throw Error("Broken region");
    const r=observe(w);
    return {shifts:r.shifts,mae:round(r.error/r.shifts),checkpointMae:round(r.baseline/r.shifts),
      income:r.income-start.income,missed:r.missed-start.missed,portions:r.trades-start.trades};
  };
  return {seed,adaptive:score(adaptive),frozen:score(frozen)};
}

export function evaluate({days=365,seeds=12,first=730001}={}) {
  if(![days,seeds,first].every(Number.isSafeInteger)||days<=CHECKPOINT||days>5000||seeds<1||seeds>100) throw Error("Invalid experiment");
  const pairs=Array.from({length:seeds},(_,i)=>trial(first+7919*i,days));
  const mean=f=>round(sum(pairs,f)/seeds);
  const wins=pairs.filter(x=>x.adaptive.mae<x.adaptive.checkpointMae).length;
  const losses=pairs.filter(x=>x.adaptive.mae>x.adaptive.checkpointMae).length;
  const summary={mae:mean(x=>x.adaptive.mae),checkpointMae:mean(x=>x.adaptive.checkpointMae),
    wins,losses,ties:seeds-wins-losses,pTwoSided:Math.min(1,2*signTest(Math.max(wins,losses),Math.min(wins,losses))),
    incomeDelta:mean(x=>x.adaptive.income-x.frozen.income),missedDelta:mean(x=>x.adaptive.missed-x.frozen.missed)};
  return {days,seeds,first,checkpoint:CHECKPOINT,townsPerRegion:3,summary,pairs};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [days=365,seeds=12,first=730001]=process.argv.slice(2).map(Number);
  console.log(JSON.stringify(evaluate({days,seeds,first}),null,2));
}

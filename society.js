import {billTariff,stepDay,rint,pay,nameOf,romanOf,auditWorld,WATER_RULES} from "./kernel.js";
import {work,wealth as familyWealth} from "./generations.js";
import {plan,exchange,learnDay,receive} from "./community.js";
import {wage as earnedWage} from "./agency.js";
import {mutateRules} from "./brain.js";

// Every SHOCK_EVERY days the railway and the power office publish new tariffs. Both towns receive the
// same change. A skill that memorised old numbers would start failing; one that reads the document will not.
export const SHOCK_EVERY = 45;
// Some shocks change the structure of the rules, not just their numbers: a printed clause appears (or is
// withdrawn) that no existing skill knows how to apply. Shock k uses CLAUSE_PLAN[(k-1) % 6]; every third
// shock restores the original tariff, so knowledge from the first regime is needed again later.
export const CLAUSE_PLAN = [[], ["clerkage"], [], ["rebate"], ["clerkage", "rebate"], []];
// A document type the desk has never seen starts arriving on this day.
export const ARRIVALS = {water: 60};
const monthlySalary = c => c.mind?.salary ?? (8000 + 1000 * (c.i % 5));

const roles = ["Grower","Teacher","Shopkeeper","Weaver","Electrician","Rail worker"];
const districts = ["North fields","West bank","Mill quarter","Station road"];
const sum = xs => xs.reduce((a,b)=>a+b,0);
const clamp = x => Math.max(0,Math.min(100,x));
const mean = xs => Math.round(sum(xs)/xs.length);
const cash = (w,c) => w.bal[c.acct];

function settle(w) {
  if (w.life) return;
  w.life = {start:w.day, weather:"Clear", stock:72, price:32, produced:72, eaten:0, missed:0, cost:0,
    delays:0, served:0, flows:[], departures:[], events:[], sales:0, harvest:0, docked:0, shifts:[],
    baseRules:JSON.parse(JSON.stringify(w.rules))};
  w.bal.MARKET=0;
  w.bal.COUNCIL=0;
  pay(w,"@EMPLOYER","MARKET",Math.min(30000,w.bal["@EMPLOYER"]),"capital","market");
  w.citizens.forEach(c=>{
    Object.assign(c,{job:roles[c.i%6],district:districts[Math.floor(c.i/6)],friend:(c.i+5)%w.citizens.length,
      food:2+c.i%4, trust:70, health:90, wait:0, misses:0, helped:0, cases:0, delays:0, costs:0, docked:0, spent:0, activity:"Home"});
    w.life.produced+=c.food;
  });
}

function event(w,kind,i,detail,other=null) {
  w.life.events.push({kind,i,detail,other});
}

function beginDay(w,autonomous=false) {
  settle(w);
  const l=w.life, prev=w.citizens.map(c=>c.meter);
  delete l.outings;
  Object.assign(l,{events:[],flows:[],departures:[],harvest:0,sales:0,missedToday:0});
  if(autonomous || l.community) plan(w);
  for(const b of w.bills) if(!b.tariff) {
    const k=Math.floor((b.day-1)/SHOCK_EVERY);
    b.tariff=billTariff(k?tariffs(w,k):l.baseRules);
  }
  stepDay(w,town=>{if(town.day%SHOCK_EVERY===0) shock(town)});
  if(w.day===ARRIVALS.water && !w.rules.water) {
    w.rules.water=JSON.parse(JSON.stringify(WATER_RULES));
    (l.arrivals||=[]).push({day:w.day,kind:"water"});
    event(w,"rail",null,"The municipal water board now bills through the service desk. Its documents are new to the AI.");
  }
  const st={s:(w.seed ^ Math.imul(w.day,2654435761))>>>0};
  const rain=rint(st,1,100);
  l.weather=rain<=9 ? "Storm" : rain<=32 ? "Rain" : rain>=86 ? "Heat" : "Clear";
  l.price=Math.max(18,Math.min(80, 40+Math.floor((48-l.stock)/2)+(l.weather==="Storm"?10:0)));
  for(const t of l.departures) event(w,"rail",null,"Train "+t.no+" departed with "+t.seats+" passengers.");
  for(const c of w.citizens) {
    const jitter=rint(st,0,2);
    c.activity="Working";
    if(c.wait>0) {
      c.wait--;
      c.activity="At the service desk";
      const dock=c.mind ? (c.reviewWage??Math.round(monthlySalary(c)/30)) : Math.min(cash(w,c),c.reviewWage??Math.round(monthlySalary(c)/30));
      delete c.reviewWage;
      if(dock && !c.mind) pay(w,c.acct,"@EMPLOYER",dock,"docked","review");
      c.docked=(c.docked||0)+dock;
      l.docked=(l.docked||0)+dock;
      event(w,"case",c.i,"Spent the day at the service desk and lost ₹"+dock+" in wages.");
    } else if(c.health<35 || c.mind?.policy.rest) {
      c.activity="Resting";
      c.health=clamp(c.health+6);
    } else if(c.job==="Grower") {
      const yieldToday=({Storm:1,Heat:3,Clear:6,Rain:8})[l.weather]+jitter;
      const meals=Math.min(yieldToday,Math.max(0,110-l.stock));
      l.harvest+=meals;
      l.produced+=meals;
      l.stock+=meals;
      c.activity=meals ? "Harvested "+meals+" portions" : "Tending the fields";
      const bonus=c.mind?.training;
      const premium=meals && bonus?.job===c.job && bonus.until>=w.day ? bonus.bonus : 0;
      const income=Math.min(w.bal.MARKET,meals*12+premium);
      if(income) pay(w,"MARKET",c.acct,income,"produce","food");
    } else {
      const wage=Math.min(w.bal["@EMPLOYER"],(c.mind?earnedWage(w,c):30)+jitter*5);
      if(wage) pay(w,"@EMPLOYER",c.acct,wage,"shift",c.job);
    }
  }
  if(l.community) for(const c of w.citizens) {
    if(c.activity!=="Resting" && c.activity!=="At the service desk") c.mind.accrued=(c.mind.accrued||0)+Math.round(monthlySalary(c)/30);
    for(const x of c.mind.family) if(x.acct) work(w,c,x);
  }
  return prev;
}

function advance(w,autonomous=false,learning=true) {
  finishDay(w,beginDay(w,autonomous),learning);
}

function eat(w,c) {
  const l=w.life;
  if(c.food) {
    c.food--;
    l.eaten++;
    c.health=clamp(c.health+1);
  } else {
    l.missed++;
    l.missedToday++;
    c.misses++;
    c.health=clamp(c.health-9);
    event(w,"food",c.i,"Missed a meal. Health fell by 9.");
  }
  if(c.trust<70 && w.day%5===0) c.trust++;
}

function finishDay(w,prev,learning=true) {
  const l=w.life;
  if(l.community) exchange(w);
  const n=w.citizens.length;
  for(let j=0;j<n;j++) {
    const c=w.citizens[(j+w.day)%n], friend=w.citizens[c.friend];
    const goal=(c.mind?.policy.store??4)+(c.mind?.family.length||0);
    if(c.mind?c.food<goal:c.food<=1) {
      const q=Math.min(goal-c.food,l.stock,Math.floor(cash(w,c)/l.price));
      if(q>0) {
        pay(w,c.acct,"MARKET",q*l.price,"food",String(q));
        if(c.mind) receive(c,q,l.price);
        else c.food+=q;
        l.stock-=q;
        l.sales+=q;
      }
    }
    if(!c.mind && !c.food && friend.food>=2 && friend.trust>=35) {
      friend.food--;friend.helped++;c.food++;
      c.trust=clamp(c.trust+3);
      event(w,"care",friend.i,"Shared a meal with resident "+(c.i+1)+".",c.i);
    }
    if(!l.community) eat(w,c);
  }
  if(l.community) {
    for(const c of w.citizens) eat(w,c);
    learnDay(w,learning);
  }
  if(w.day%30===0) {
    for(const src of ["COUNCIL","MARKET","RAIL","EB"]) {
      const amount=Math.floor(Math.max(0,w.bal[src]-50000)*0.6);
      if(amount) pay(w,src,"@EMPLOYER",amount,"dividend","payroll");
    }
  }
  event(w,"food",null,l.harvest+" portions harvested, "+l.sales+" sold at ₹"+l.price+" each.");
  // Purchases are consumption, not losses: welfare = cash + what households have bought.
  const byAcct=Object.fromEntries(w.citizens.map(c=>[c.acct,c]));
  for(const [src,dst,amt,kind] of l.flows) {
    if(byAcct[src] && ["ticket","food","bill"].includes(kind)) byAcct[src].spent=(byAcct[src].spent||0)+amt;
    if(byAcct[dst] && kind==="refund") byAcct[dst].spent=(byAcct[dst].spent||0)-amt;
  }
  if(!auditWorld(w,prev).conserved) throw Error("World integrity check failed");
}

function tariffs(w,k) {
  const l=w.life;
  const old=w.rules;
  const base={...(l.baseRules||w.rules),...(old.water?{water:WATER_RULES}:{})};
  const next=k%3===0 ? JSON.parse(JSON.stringify(base)) : mutateRules(base,{s:(w.seed*7919+k*104729)|0},"tariff");
  next.capacity=old.capacity; next.rate_km=old.rate_km; next.res_fee=old.res_fee; next.senior_pct=old.senior_pct; next.due_days=old.due_days;
  delete next.clerkage; delete next.rebate;
  const clauses=CLAUSE_PLAN[(k-1)%CLAUSE_PLAN.length];
  if(clauses.includes("clerkage")) next.clerkage=20+5*((w.seed+k)%5);
  if(clauses.includes("rebate")) next.rebate={amount:25+5*(k%4),days:5};
  return next;
}

function shock(w) {
  const l=w.life, k=w.day/SHOCK_EVERY, old=w.rules, next=tariffs(w,k);
  const clauses=CLAUSE_PLAN[(k-1)%CLAUSE_PLAN.length];
  const before=["clerkage","rebate"].filter(c=>old[c]);
  w.rules=next;
  const summary="Cancellation: "+next.tiers.map(([h,p])=>h+"h/"+p+"%").join(", ")+", flat ₹"+next.flat_cancel.SL+"/₹"+next.flat_cancel["3A"]+
    ". Power: "+next.slabs.map(([cap,r])=>(cap??"rest")+"@₹"+r).join(", ")+", fixed ₹"+next.fixed+", late ₹"+next.late_fee+"/day."+
    (next.clerkage?" New clause: clerkage ₹"+next.clerkage+" per passenger on every refund.":"")+
    (next.rebate?" New clause: ₹"+next.rebate.amount+" rebate for paying "+next.rebate.days+"+ days early.":"")+
    (before.some(c=>!clauses.includes(c))?" Withdrawn: "+before.filter(c=>!clauses.includes(c)).join(", ")+".":"")+
    (next.water?" Water: "+next.water.slabs.map(([cap,r])=>(cap??"rest")+"@₹"+r).join(", ")+", sewerage "+next.water.sewer_pct+"%, rent ₹"+next.water.meter_rent+".":"");
  const changed=[...clauses,...before].filter(c=>clauses.includes(c)!==before.includes(c));
  const groups=[...new Set(changed.map(c=>c==="clerkage"?"refund":"bill"))];
  (l.shifts||=[]).push({day:w.day,k,summary,clauses,structural:changed.length>0,groups});
  event(w,"rail",null,"New tariffs published. "+summary);
}

function resolve(w,i,reward,task=null,parsed=null) {
  if(reward==null) return {cost:0,delay:0,detail:"Service unavailable. No decision or penalty."};
  const c=w.citizens[i],l=w.life;
  c.cases++;
  l.served++;
  const trust=c.trust;
  const cost=reward===1?0:Math.min(40,cash(w,c));
  if(reward===1) c.trust=clamp(c.trust+3);
  else {
    c.wait++;
    c.reviewWage=Math.round(monthlySalary(c)/30);
    c.delays++;
    c.costs+=cost;
    c.trust=clamp(c.trust-8);
    l.cost+=cost;
    l.delays++;
    if(cost) pay(w,c.acct,"COUNCIL",cost,"appeal","case");
  }
  let requested=0,adjustment=0;
  if(task && task.truth!=="NONE" && reward===0 && Number.isSafeInteger(parsed) && parsed>=0) {
    const expected=task.truth;
    requested=(task.kind==="bill"||task.kind==="water"?-1:1)*(parsed-expected);
    if(requested) {
      const [src,dst]=requested>0?["@BANK",c.acct]:[c.acct,"@BANK"];
      const moved=Math.min(w.bal[src],Math.abs(requested),10000);
      if(moved) pay(w,src,dst,moved,"adjustment",task.record);
      adjustment=requested>0?moved:-moved;
      l.adjustment=(l.adjustment||0)+adjustment;
      c.adjustment=(c.adjustment||0)+adjustment;
      l.unsettled=(l.unsettled||0)+Math.abs(requested-adjustment);
    }
  }
  let detail=reward===1?"Resolved immediately.":"Review scheduled. Tomorrow's wages (₹"+Math.round(monthlySalary(c)/30)+") will be lost and ₹"+cost+" was paid in travel.";
  if(requested) detail+=" Desk adjustment "+(adjustment>0?"+":"")+"₹"+adjustment+"."+
    (requested===adjustment?"":" ₹"+Math.abs(requested-adjustment)+" outside the settlement limit.");
  if(c.mind) {
    c.mind.memory=[...c.mind.memory.slice(-4),{day:w.day,text:detail}];
    if(!reward) c.mind.planUntil=0;
  }
  event(w,"case",i,detail);
  return {citizen:i,requested,adjustment,cost,delay:reward===1?0:1,trust:c.trust-trust,detail};
}

function snapshot(w) {
  const l=w.life, cs=w.citizens, balances=cs.map(c=>familyWealth(w,c)).sort((a,b)=>a-b);
  const wealth=sum(balances), n=cs.length;
  const gini=wealth?sum(balances.map((v,i)=>(2*i+1-n)*v))/(n*wealth):0;
  const spent=sum(cs.map(c=>c.spent||0));
  return {day:w.day,cash:wealth, median:Math.round((balances[Math.floor((n-1)/2)]+balances[Math.floor(n/2)])/2),
    population:l.community?.population??n,stalls:cs.filter(c=>c.mind?.enterprise).length,
    adjustment:l.adjustment||0,unsettled:l.unsettled||0,welfare:wealth+spent, spent, docked:l.docked||0, shocks:(l.shifts||[]).length,
    gini:Math.round(gini*1000)/1000,trust:mean(cs.map(c=>c.trust)),health:mean(cs.map(c=>c.health)),
    food:sum(cs.map(c=>c.food)),stock:l.stock,price:l.price,missed:l.missed,missedToday:l.missedToday||0,cost:l.cost,
    delays:l.delays,waiting:sum(cs.map(c=>c.wait)),served:l.served,weather:l.weather,harvest:l.harvest,sales:l.sales,
    trips:w.nBookings,upi:w.nUpi,energy:sum(cs.map(c=>c.meter)),bills:w.nBills,
    open:w.bills.filter(b=>b.paid===null).length,rail:w.bal.RAIL,power:w.bal.EB,market:w.bal.MARKET,
    payroll:w.bal["@EMPLOYER"],bank:w.bal["@BANK"],council:w.bal.COUNCIL,volume:sum(l.flows.map(f=>f[2]))};
}

function describe(w,control,epoch) {
  const l=w.life;
  return {day:w.day,seed:w.seed,start:l.start, epoch, ...auditWorld(w), current:snapshot(w),baseline:snapshot(control),
    rules:w.rules, shifts:l.shifts||[], shock_every:SHOCK_EVERY,
    desk:l.desk,community:l.community||null,citizens:w.citizens.length,people:w.citizens.map(c=>({...c,name:romanOf(c),native:nameOf(c),balance:cash(w,c),comparison:cash(control,c),
      ...(c.mind?{mind:{...c.mind,family:c.mind.family.map(x=>x.acct?{...x,balance:w.bal[x.acct]}:x)}}:{}),
      welfare:familyWealth(w,c)+(c.spent||0), comparison_welfare:familyWealth(control,control.citizens[c.i])+(control.citizens[c.i].spent||0),
      statement:w.passbook[c.acct].slice(-12), open:w.bills.filter(b=>b.i===c.i && b.paid===null).length,
      tickets:w.bookings.filter(b=>b.i===c.i && b.status==="booked").map(b=>[b.pnr,b.train,b.dep,b.pax])})),
    trains:w.trains.map(t=>({...t,sl:t.sold.SL,ac3:t.sold["3A"]})),departures:l.departures,
    events:l.events,flows:l.flows, bookings:w.nBookings,bills:w.nBills,rail_revenue:w.bal.RAIL,eb_revenue:w.bal.EB};
}

export {tariffs,settle,beginDay,finishDay,advance,resolve,snapshot,describe};

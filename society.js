import {stepDay,rint,pay,nameOf,auditWorld} from "./kernel.js";

const roles = ["Grower","Teacher","Shopkeeper","Weaver","Electrician","Rail worker"];
const districts = ["North fields","West bank","Mill quarter","Station road"];
const sum = xs => xs.reduce((a,b)=>a+b,0);
const clamp = x => Math.max(0,Math.min(100,x));
const mean = xs => Math.round(sum(xs)/xs.length);
const cash = (w,c) => w.bal[c.acct];

function settle(w) {
  if (w.life) return;
  w.life = {start:w.day, weather:"Clear", stock:72, price:32, produced:72, eaten:0, missed:0, cost:0,
    delays:0, served:0, flows:[], departures:[], events:[], sales:0, harvest:0};
  w.bal.MARKET=0;
  w.bal.COUNCIL=0;
  pay(w,"@EMPLOYER","MARKET",Math.min(30000,w.bal["@EMPLOYER"]),"capital","market");
  w.citizens.forEach(c=>{
    Object.assign(c,{job:roles[c.i%6],district:districts[Math.floor(c.i/6)],friend:(c.i+5)%w.citizens.length,
      food:2+c.i%4, trust:70, health:90, wait:0, misses:0, helped:0, cases:0, delays:0, costs:0, activity:"Home"});
    w.life.produced+=c.food;
  });
}

function event(w,kind,i,detail,other=null) {
  w.life.events.push({kind,i,detail,other});
}

function advance(w) {
  settle(w);
  const l=w.life, prev=w.citizens.map(c=>c.meter);
  Object.assign(l,{events:[],flows:[],departures:[],harvest:0,sales:0,missedToday:0});
  stepDay(w);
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
      event(w,"case",c.i,"Lost a shift to resolve a disputed case.");
    } else if(c.health<35) {
      c.activity="Resting";
      c.health=clamp(c.health+6);
    } else if(c.job==="Grower") {
      const yieldToday=({Storm:1,Heat:3,Clear:6,Rain:8})[l.weather]+jitter;
      const meals=Math.min(yieldToday,Math.max(0,110-l.stock));
      l.harvest+=meals;
      l.produced+=meals;
      l.stock+=meals;
      c.activity=meals ? "Harvested "+meals+" portions" : "Tending the fields";
      const income=Math.min(w.bal.MARKET,meals*12);
      if(income) pay(w,"MARKET",c.acct,income,"produce","food");
    } else {
      const wage=Math.min(w.bal["@EMPLOYER"],30+jitter*5);
      if(wage) pay(w,"@EMPLOYER",c.acct,wage,"shift",c.job);
    }
  }
  const n=w.citizens.length;
  for(let j=0;j<n;j++) {
    const c=w.citizens[(j+w.day)%n], friend=w.citizens[c.friend];
    if(c.food<=1) {
      const q=Math.min(4-c.food,l.stock,Math.floor(cash(w,c)/l.price));
      if(q>0) {
        pay(w,c.acct,"MARKET",q*l.price,"food",String(q));
        c.food+=q;
        l.stock-=q;
        l.sales+=q;
      }
    }
    if(!c.food && friend.food>=2 && friend.trust>=35) {
      friend.food--;
      friend.helped++;
      c.food++;
      c.trust=clamp(c.trust+3);
      event(w,"care",friend.i,"Shared a meal with resident "+(c.i+1)+".",c.i);
    }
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
  if(w.day%30===0) {
    for(const src of ["COUNCIL","MARKET","RAIL","EB"]) {
      const amount=Math.floor(Math.max(0,w.bal[src]-50000)*0.6);
      if(amount) pay(w,src,"@EMPLOYER",amount,"dividend","payroll");
    }
  }
  event(w,"food",null,l.harvest+" portions harvested, "+l.sales+" sold at ₹"+l.price+" each.");
  if(!auditWorld(w,prev).conserved) throw Error("World integrity check failed");
}

function resolve(w,i,reward) {
  if(reward==null) return {cost:0,delay:0,detail:"Service unavailable. No decision or penalty."};
  const c=w.citizens[i],l=w.life;
  c.cases++;
  l.served++;
  const trust=c.trust;
  const cost=reward===1?0:Math.min(40,cash(w,c));
  if(reward===1) c.trust=clamp(c.trust+3);
  else {
    c.wait++;
    c.delays++;
    c.costs+=cost;
    c.trust=clamp(c.trust-8);
    l.cost+=cost;
    l.delays++;
    if(cost) pay(w,c.acct,"COUNCIL",cost,"appeal","case");
  }
  const detail=reward===1?"Resolved immediately.":"Review scheduled. One shift lost and ₹"+cost+" paid in travel costs.";
  event(w,"case",i,detail);
  return {citizen:i,cost,delay:reward===1?0:1,trust:c.trust-trust,detail};
}

function snapshot(w) {
  const l=w.life, cs=w.citizens, balances=cs.map(c=>cash(w,c)).sort((a,b)=>a-b);
  const wealth=sum(balances), n=cs.length;
  const gini=wealth?sum(balances.map((v,i)=>(2*i+1-n)*v))/(n*wealth):0;
  return {day:w.day,cash:wealth, median:(balances[Math.floor((n-1)/2)]+balances[Math.floor(n/2)])/2,
    gini:Math.round(gini*1000)/1000,trust:mean(cs.map(c=>c.trust)),health:mean(cs.map(c=>c.health)),
    food:sum(cs.map(c=>c.food)),stock:l.stock,price:l.price,missed:l.missed,missedToday:l.missedToday||0,cost:l.cost,
    delays:l.delays,waiting:sum(cs.map(c=>c.wait)),served:l.served,weather:l.weather,harvest:l.harvest,sales:l.sales,
    trips:w.nBookings,upi:w.nUpi,energy:sum(cs.map(c=>c.meter)),bills:w.nBills,
    open:w.bills.filter(b=>b.paid===null).length,rail:w.bal.RAIL,power:w.bal.EB,market:w.bal.MARKET,
    payroll:w.bal["@EMPLOYER"],bank:w.bal["@BANK"],council:w.bal.COUNCIL,volume:sum(l.flows.map(f=>f[2]))};
}

function describe(w,control) {
  const l=w.life;
  return {day:w.day,seed:w.seed,start:l.start, epoch:3, ...auditWorld(w), current:snapshot(w),baseline:snapshot(control),
    citizens:w.citizens.length,people:w.citizens.map(c=>({...c,name:nameOf(c),balance:cash(w,c),comparison:cash(control,c),
      statement:w.passbook[c.acct].slice(-12), open:w.bills.filter(b=>b.i===c.i && b.paid===null).length,
      tickets:w.bookings.filter(b=>b.i===c.i && b.status==="booked").map(b=>[b.pnr,b.train,b.dep,b.pax])})),
    trains:w.trains.map(t=>({...t,sl:t.sold.SL,ac3:t.sold["3A"]})),departures:l.departures,
    events:l.events,flows:l.flows, bookings:w.nBookings,bills:w.nBills,rail_revenue:w.bal.RAIL,eb_revenue:w.bal.EB};
}

export {settle,advance,resolve,snapshot,describe};

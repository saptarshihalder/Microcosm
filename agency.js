import {project,describeProject,recall,record,trip,sequence} from "./projects.js";
import {rint} from "./kernel.js";

export const CHECKPOINT=45;
export const roles=["Grower","Teacher","Shopkeeper","Weaver","Electrician","Rail worker"];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const choose=(rng,xs)=>xs[rint(rng,0,xs.length-1)];
const round=x=>Math.round(x*100)/100+0;
const load=[11,6,7,8,9,10];
const stream=(w,i,day)=>({s:(Math.imul(w.seed,1597334677)^Math.imul(i+1,3812015801)^Math.imul(day+1,2654435761))>>>0});
const motives=["Build reserves","Secure food","Recover","Support neighbours","Grow a business","Explore new work"];

export function wage(w,c) {
  const j=roles.indexOf(c.job);
  const skill=rint(stream(w,c.i,100000+j),-17,17);
  const season=Math.floor((w.day-1)/90)%4;
  const premium=rint(stream(w,100+j,season),-12,12);
  const course=c.mind.training;
  return clamp(c.mind.wage+skill+premium,12,85)+(course?.job===c.job && course.until>=w.day ? course.bonus : 0);
}

function start(w,c) {
  const m=c.mind,rng=stream(w,c.i,0);
  m.energy=80;
  m.preferences=motives.map(()=>rint(rng,3,12));
  m.model=roles.map(()=>[0,0,0,0]);
  m.repertoire=[];
  m.needs=[0,0,0,0,0,0];
  m.choices=0;
  m.revisions=0;
  m.adoptions=0;
  m.lastMisses=c.misses;
}

function propose(w,c,jobs,peer) {
  const m=c.mind,l=w.life,days=w.day+1,rng=stream(w,c.i,days);
  const family=m.family.length+1,balance=w.bal[c.acct],need=family*2;
  const scarcity=clamp((48-l.stock)/48,-1,1),cashGap=clamp(1-balance/m.target,0,1);
  const pressure=[1+cashGap*4,1+Math.max(0,need-c.food)+Math.max(0,scarcity)*2,
    1+(100-m.energy)/25+(100-c.health)/10,1+(peer.food===0?2:0),1+m.risk/10,1];
  const weights=pressure.map((n,i)=>(n+m.needs[i])*m.preferences[i]/8);
  const plan=project(w,c,weights), objectives=Object.fromEntries(plan.targets);
  const intentions=[];
  const old=m.policy,borrow=peer.mind.policy;
  const add=(p,from,next=[])=>{
    const key=[p,...next].map(x=>[x.job,x.store,x.give,x.stall,x.rest].join("/")).join(">");
    if(!intentions.some(a=>a.key===key)) intentions.push({p,key,from,next});
  };
  const random=job=>({job,store:rint(rng,1,5),give:rint(rng,0,2),stall:rint(rng,0,1),rest:0});
  const parent=old||random(roles.indexOf(c.job));
  if(old) add(old,"Own plan");
  if(borrow) add({...borrow},"Home "+(peer.i+1));
  for(let j=0;j<roles.length;j++) add(random(j),"New plan");
  add({...parent,rest:1,stall:0},"Rest day");
  const directed={...parent,rest:+!!objectives.energy,store:objectives.stock?objectives.stock+1:parent.store,
    stall:+!!objectives.sell,give:objectives.give!=null?Math.min(2,c.food-family):0};
  if(objectives.save || objectives.earn) directed.job=m.model.reduce((a,row,j)=>row[1]>m.model[a][1]?j:a,parent.job);
  add(directed,"Personal goal");
  const route=sequence(m,l.price), tip=sequence(peer.mind,l.price);
  if(m.next?.length) add(m.next[0],"Continue",m.next.slice(1));
  else if(route.length) add(route[0],"Recalled sequence",route.slice(1));
  if(tip.length) add(directed,"Home "+(peer.i+1)+" sequence",tip);
  const variations=3-Number(!!(m.next?.length||route.length))-Number(!!tip.length);
  for(let k=0;k<variations;k++) {
    const a=m.repertoire.length?choose(rng,m.repertoire).p:parent,b=borrow||random(k);
    const p={};
    for(const key of Object.keys(a)) p[key]=choose(rng,[a[key],b[key]]);
    const change=choose(rng,["job","store","give","stall"]);
    p[change]=random(rint(rng,0,roles.length-1))[change];
    p.rest=0;
    add(p,"Recombined");
  }
  const expected=roles.map((job,j)=>{
    const count=jobs[j], demand=clamp((4-count)/4,-1,1);
    const base=clamp(38+Math.round(12*demand),23,55);
    const prior=j===0?Math.min(72,12*Math.max(0,110-l.stock)/Math.max(1,count)):base+5;
    const seen=m.model[j][0];
    const hint=m.tip?.job===job?(m.tip.quote-prior)*.15/(1+seen):0;
    const estimate=([,b,h,d])=>clamp(Math.round(prior+b+h*scarcity+d*demand+hint),0,120);
    return {base,prior:Math.round(prior),forecast:estimate(m.model[j]),frozen:m.checkpoint?estimate(m.checkpoint[j]):null,seen,demand};
  });
  for(const a of intentions) {
    const p=a.p,j=p.job,y=expected[j];
    let energy=m.energy,pantry=c.food,money=balance,progress=0;
    const scores=[0,0,0,0,0,0];
    for(let t=0;t<3;t++) {
      const p=a.next[t-1]||a.p,j=p.job;
      const rest=(t===0 || t<=a.next.length) && p.rest;
      const pay=rest?0:expected[j].forecast;
      const sell=!rest && p.stall && pantry>family && (m.enterprise || money>m.target+150);
      const offer=sell?Math.min(1,.2+Math.max(0,scarcity)*.7):0;
      const want=Math.max(0,p.store+family-1-pantry);
      const available=Math.min(want,Math.floor((money+pay)/l.price),Math.max(0,l.stock/w.citizens.length+(j===0&&!rest?3:0)));
      const gift=Math.min(p.give,Math.max(0,pantry-family-offer),objectives.give!=null && !t?1:0);
      pantry+=available-offer-gift;
      const missed=Math.max(0,family-pantry);
      pantry=Math.max(0,pantry-family);
      money+=pay-l.price*available+offer*l.price;
      energy=clamp(energy+(rest?28:-load[j]),-50,100);
      const decay=1/(1+t);
      scores[0]+=decay*(pay/16-.09*available);
      scores[1]+=decay*(Math.min(pantry,need)*.48-6*missed+(j===0&&!rest?scarcity*1.9:0));
      scores[2]+=decay*(-Math.max(0,24-energy)/6+(rest?(100-c.health)/10:0));
      scores[3]+=decay*(gift*3+(j===0&&!rest?Math.max(0,scarcity):0));
      scores[4]+=decay*offer*1.4;
      if(objectives.stock) progress+=decay*weights[1]*(Math.min(objectives.stock,pantry)-Math.min(objectives.stock,c.food))/family;
      if(objectives.save || objectives.earn) progress+=decay*weights[0]*clamp((money-balance)/80,-2,2);
      if(objectives.energy) progress+=decay*weights[2]*(Math.min(energy,objectives.energy)-m.energy)/25;
      if(objectives.sell) progress+=decay*weights[4]*offer;
      if(objectives.give!=null) progress+=decay*weights[3]*gift;
    }
    scores[5]=(1+m.risk/3)/Math.sqrt(1+y.seen);
    const parts=scores.map((s,i)=>s*weights[i]);
    if(p.rest) parts[2]+=Math.max(0,32-m.energy)*weights[2]/3;
    a.memory=recall(m,p,l.price,days);
    a.score=round(progress+a.memory.effect+parts.reduce((s,x)=>s+x,0)+((a.from==="Own plan"||a.from==="Continue")&&days<m.planUntil ? .8 : 0));
    a.goal=describeProject(plan);
    a.pay=p.rest?0:y.forecast;
  }
  intentions.sort((a,b)=>b.score-a.score);
  const best=intentions[0],p=best.p,y=expected[p.job];
  const summary=x=>({job:x.p.rest?"Rest":roles[x.p.job],stock:x.p.store+family-1,give:x.p.give,stall:!!x.p.stall,
    score:x.score,source:x.from,pay:x.pay});
  return {p,plan,next:best.next,recall:best.memory,goal:best.goal,source:best.from,day:days,count:intentions.length,
    top:intentions.slice(0,3).map(summary),frozen:y.frozen,prior:y.prior,scarcity:round(scarcity),demand:y.demand,base:y.base};
}

export function decide(w) {
  const cs=w.citizens,l=w.life,s=l.community;
  s.learning??={since:w.day+1,n:0,absolute:0,naive:0,days:0,cut:w.day+CHECKPOINT,paired:0,active:0,frozen:0,earned:0};
  if(s.learning.days===CHECKPOINT) for(const c of cs) c.mind.checkpoint=c.mind.model.map(r=>r.slice());
  const jobs=roles.map(job=>cs.filter(c=>c.job===job).length);
  for(const c of cs) if(!c.mind.model) start(w,c);
  const choices=cs.map(c=>propose(w,c,jobs,cs[c.friend]));
  for(const c of cs) {
    const m=c.mind,a=choices[c.i],p=a.p;
    const changed=a.source!=="Own plan";
    if(changed || w.day+1>=m.planUntil) {
      if(changed && m.policy) m.revisions++;
      if(a.source.startsWith("Home ")) m.adoptions++;
      m.turns++;
      m.planUntil=a.day+(p.rest?1:3);
      if(c.job!==roles[p.job] || a.goal!==m.goal) m.memory=[...m.memory.slice(-4),{day:a.day,text:a.top[0].job+" · "+a.goal+" · "+a.source}];
    }
    m.choices+=a.count;
    m.next=a.next;
    if(a.next.length) m.sequences=(m.sequences||0)+1;
    if(a.source==="Continue") m.followed=(m.followed||0)+1;
    m.policy=p;
    m.goal=a.goal;
    m.project=a.plan;
    c.job=roles[p.job];
    m.decision={day:a.day,count:a.count,top:a.top,recall:a.recall};
    m.forecast=[a.prior,a.scarcity,a.demand,c.helped,m.enterprise?.sales||0,a.frozen];
    m.wage=a.base;
    m.salary=1200+30*m.wage;
    const untilPay=30-w.day%30, daily=(l.price+5)*(1+m.family.length);
    c.reserve=Math.min(m.target,Math.round(daily*(p.store+1)+(10-m.risk)*45+
      untilPay*Math.max(0,daily-a.top[0].pay)+c.delays*2));
    m.decision.trip=trip(w,c);
  }
}

export function reflect(w,c,income,worked,missed,learning) {
  const m=c.mind,p=m.policy,j=p.job,s=w.life.community.learning;
  const [prior,h,d,given,sales,frozen]=m.forecast;
  delete m.forecast;
  const gifts=c.helped-given,sold=Math.max(0,(m.enterprise?.sales||0)-sales);
  const recovery=c.activity==="At the service desk"?3:28;
  m.energy=clamp(m.energy+(worked?-load[j]:recovery),0,100);
  const outcome=income/16-8*missed+gifts*2+sold+(m.energy<15?-3:0);
  m.decision.outcome={worked,income,gifts,sold,missed};
  if(worked) {
    if(m.training?.job===c.job && m.training.until>=w.day && income>=m.training.bonus)
      m.training.used=(m.training.used||0)+1;
    const y=m.decision.top[0].pay,diff=income-y;
    s.n++;
    s.absolute+=Math.abs(diff);
    s.naive+=Math.abs(income-prior);
    s.earned+=income;
    if(frozen!==null) {
      s.paired++;
      s.active+=Math.abs(diff);
      s.frozen+=Math.abs(income-frozen);
    }
    const row=m.model[j];
    row[0]++;
    if(learning) {
      const rate=(j===0 ? .14 : .32)/(1+h*h+d*d);
      for(const [k,x] of [1,h,d].entries()) row[k+1]=round(clamp(row[k+1]+rate*diff*x,-90,90));
    }
    m.visits[c.job]=(m.visits[c.job]||0)+1;
    m.values[c.job]=Math.round(.75*(m.values[c.job]??36)+.25*income);
  }
  if(c.activity==="At the service desk") return;
  record(w,c,income,missed,gifts,sold);
  const needs=[w.bal[c.acct]<m.target?1:0,missed,Math.max(0,50-m.energy)/50,
    gifts,w.life.price>40 && !sold ? .3 : sold,.2/(1+m.model[j][0])];
  m.needs=needs.map((x,k)=>round(clamp(.85*m.needs[k]+.4*x,0,3)));
  if(!worked) return;
  const best=m.repertoire.filter(x=>x.p.job!==j || x.score>outcome);
  if(!best.some(x=>x.p.job===j)) best.push({p,score:round(outcome)});
  m.repertoire=best.sort((a,b)=>b.score-a.score).slice(0,4);
}

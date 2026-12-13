import {mature,estate,succeed} from "./generations.js";
import {pay,rint,upi} from "./kernel.js";
import {decide,reflect} from "./agency.js";
const total=(xs,f)=>xs.reduce((s,x)=>s+f(x),0);
const pick=(xs,score)=>xs.reduce((best,x)=>score(x)>score(best)?x:best);
const cash=(w,c)=>w.bal[c.acct];
const post=(w,c,detail,other=null)=>w.life.events.push({kind:"care",i:c.i,detail,other});
const remember=(c,day,text)=>{c.mind.memory=[...c.mind.memory.slice(-4),{day,text}]};
const state=(w,i)=>({s:(Math.imul(w.seed+1,2246822519)^Math.imul(w.day+1,3266489917)^Math.imul(i+1,2654435761))>>>0});

function create(w) {
  const districts=[...new Set(w.citizens.map(c=>c.district))].map(name=>({name,leader:null,levy:0,grants:0,votes:0}));
  for(const d of districts) w.bal[d.name]=0;
  w.life.community={districts,births:0,deaths:0,moves:0,trades:0,exchanges:0,inventions:0,elections:0};
  for(const c of w.citizens) {
    const rng=state(w,c.i);
    c.mind={target:rint(rng,25,100)*100,risk:rint(rng,1,9),memory:[],ties:{},values:{},visits:{},planUntil:0,
      family:[],enterprise:null,turns:0,shared:0,score:0,income:0,goal:"Build reserves",message:""};
  }
}

function election(w,d,pop) {
  if(!pop.length) {d.leader=null;return}
  const votes=new Map(pop.map(c=>[c.i,0]));
  const voters=pop.flatMap(c=>[c,...c.mind.family.filter(x=>x.acct).map(x=>({mind:{risk:x.risk,ties:{}}}))]);
  for(const c of voters) {
    const winner=pick(pop,x=>x.trust+2*x.helped+3*(c.mind.ties[x.i]||0)+Math.log2(1+x.mind.shared)-Math.abs(x.mind.risk-c.mind.risk));
    votes.set(winner.i,votes.get(winner.i)+1);
  }
  const leader=pick(pop,c=>votes.get(c.i));
  const relief=pop.filter(c=>cash(w,c)<c.mind.target || c.health<75 || c.mind.family.length || c.mind.risk<4).length;
  Object.assign(d,{electorate:voters.length,leader:leader.i,votes:votes.get(leader.i),levy:relief>pop.length/2?5:1,mandate:relief,elected:w.day+1});
  w.life.community.elections++;
  post(w,leader,d.name+" elected home "+(leader.i+1)+". The daily contribution is ₹"+d.levy+".");
}

export function plan(w) {
  if(!w.life.community) create(w);
  const l=w.life, day=w.day+1, cs=w.citizens;
  for(const c of cs) mature(w,c);
  for(const d of l.community.districts) {
    const pop=cs.filter(c=>c.district===d.name);
    if(!pop.some(c=>c.i===d.leader) || day-d.elected>=30 || (day-d.elected>=7 && total(pop,c=>c.trust)<40*pop.length)) election(w,d,pop);
  }
  decide(w);
}

function trade(w,c,rng,buyers,sellers) {
  const m=c.mind,l=w.life,s=l.community;
  if(!m.enterprise && m.policy.stall && cash(w,c)>m.target+150 && !c.wait) {
    const product=["grain","fruit","milk"][rint(rng,0,2)]+" "+["basket","parcel","box"][rint(rng,0,2)];
    pay(w,c.acct,"MARKET",150,"capital",product);
    m.enterprise={product,price:Math.max(10,l.price-2),sales:0,profit:-150,idle:0};
    s.inventions++;
    post(w,c,"Home "+(c.i+1)+" opened a "+product+" stall.");
  }
  const shop=m.enterprise;
  if(!shop || !m.policy.stall || c.wait || c.food<2+m.family.length || buyers.has(c)) return;
  const cost=c.mealCost??l.price;
  if(c.food<=m.policy.store+m.family.length && shop.price<cost) {
    shop.price=Math.max(shop.price+1,Math.ceil(cost));
    return;
  }
  const buyer=w.citizens.filter(x=>x.i!==c.i && !sellers.has(x) && x.food<x.mind.policy.store+x.mind.family.length && cash(w,x)>=shop.price &&
    (shop.price<l.price || (x.food<=x.mind.family.length && shop.price<=l.price+10))).sort((a,b)=>a.food-b.food||b.trust-a.trust)[0];
  if(buyer) {
    if(!upi(w,buyer,{to:c.i,amount:shop.price,purpose:shop.product,essential:buyer.food<=buyer.mind.family.length})) return;
    buyers.add(buyer);
    sellers.add(c);
    c.food--;
    receive(buyer,1,shop.price);
    shop.sales++;s.trades++;shop.idle=0;
    shop.profit=Math.round((shop.profit+shop.price-cost)*100)/100;
    shop.price=Math.min(90,shop.price+2);
    buyer.mind.ties[c.i]=Math.min(20,(buyer.mind.ties[c.i]||0)+2);
    remember(c,w.day,"Sold "+shop.product+" to home "+(buyer.i+1));
  } else {
    shop.price=Math.max(10,shop.price-1);
    if(++shop.idle>=12) {
      remember(c,w.day,"Closed "+shop.product+" stall after 12 unsold offers");
      m.enterprise=null;
      m.planUntil=0;
    }
  }
}

export function exchange(w) {
  const cs=w.citizens,l=w.life,s=l.community;
  for(let j=0;j<cs.length;j++) {
    const c=cs[(j+w.day)%cs.length], m=c.mind;
    if(m.family.length<2 && c.health>80 && cash(w,c)>m.target && rint(state(w,c.i),1,365)===1) {
      m.family.push({born:w.day,health:85,generation:(m.generation||1)+1});
      s.births++;post(w,c,"A child was born in home "+(c.i+1)+".");
    }
    const d=s.districts.find(x=>x.name===c.district);
    if(cash(w,c)>c.reserve+d.levy) pay(w,c.acct,d.name,d.levy,"levy",d.name);
    const deficit=Math.max(0,1+m.family.length-c.food)*l.price-cash(w,c);
    if((deficit>0 || c.health<50) && w.bal[d.name]) {
      const grant=Math.min(w.bal[d.name],Math.max(deficit,c.health<50?l.price:0));
      pay(w,d.name,c.acct,grant,"relief",d.name);
      d.grants+=grant;
    }
    const met=new Set(m.leisure?.met||[]);
    const peers=cs.filter(x=>x!==c && (x.i===c.friend || met.has(x.i) || m.ties[x.i]>0));
    const score=x=>(m.ties[x.i]||0)*2+x.trust/8+Math.min(4,x.food)+(x.district===c.district?4:0)+
      (x.i===c.friend?2:0)+(met.has(x.i)?3:0)+(x.mind.ties[c.i]||0)/2;
    const friend=pick(peers,score);
    c.friend=friend.i;
    if(friend!==c && friend.trust>=35) {
      const k=friend.job, quote=friend.mind.values[k];
      if(quote!=null) {
        m.tip={job:k,quote};
        m.message="Home "+(friend.i+1)+" reported ₹"+quote+" per shift as "+k+".";
        friend.mind.shared++;s.exchanges++;
      }
    }
  }
  const buyers=share(w), sellers=new Set(cs.filter(c=>c.mind.lastGift?.day===w.day));
  for(let j=0;j<cs.length;j++){
    const c=cs[(j+w.day)%cs.length];
    if(c.activity!=="At the service desk" && c.activity!=="Resting") trade(w,c,state(w,c.i),buyers,sellers);
  }
}

export function receive(c,q,price) {
  c.mealCost=Math.round(((c.mealCost??price)*c.food+price*q)*100/(c.food+q))/100;
  c.food+=q;
}

export function share(w) {
  const offset=w.day%w.citizens.length;
  const homes=w.citizens.slice(offset).concat(w.citizens.slice(0,offset));
  const hungry=homes.filter(c=>c.food<Math.min(2*(1+c.mind.family.length),c.mind.policy.store+c.mind.family.length));
  const received=new Set();
  if(!hungry.length) return received;
  for(const donor of homes) {
    if(received.has(donor)) continue;
    const m=donor.mind;
    const offers=Math.min(m.policy.give,donor.food-1-m.family.length);
    for(let n=0;n<offers;n++) {
      const immediate=hungry.filter(c=>c.food<=c.mind.family.length);
      const need=immediate.length?immediate:hungry.filter(c=>c.mind.lastGift?.day!==w.day && c.food<Math.min(2*(1+c.mind.family.length),c.mind.policy.store+c.mind.family.length));
      if(!need.length || (!immediate.length && donor.food<=2*(1+m.family.length))) break;
      const target=m.project?.targets.find(([k])=>k==="give")?.[1];
      const recipient=pick(need,c=>100-c.health+6*(c.mind.family.length-c.food)+(cash(w,c)<w.life.price?120:0)+(target===c.i?24:0)+
        (m.ties[c.i]||0)+(c.i===donor.friend?12:0)+(c.district===donor.district?5:0));
      donor.food--;donor.helped++;
      receive(recipient,1,0);
      received.add(recipient);
      m.lastGift={day:w.day,to:recipient.i};
      if(!immediate.length) w.life.community.bufferMeals=(w.life.community.bufferMeals||0)+1;
      w.life.community.sharedMeals=(w.life.community.sharedMeals||0)+1;
      recipient.trust=Math.min(100,recipient.trust+3);
      const ties=recipient.mind.ties;
      ties[donor.i]=Math.min(20,(ties[donor.i]||0)+3);
      w.life.events.push({kind:"care",action:"meal",i:donor.i,other:recipient.i,detail:"Shared a meal with home "+(recipient.i+1)+"."});
    }
  }
  return received;
}

export function learnDay(w,learning=true) {
  const l=w.life,s=l.community,cs=w.citizens;
  const moves=[];
  s.learning.days++;
  for(const c of cs) {
    const m=c.mind;
    const income=total(l.flows,f=>f[1]===c.acct && ["produce","shift","trade","upi_out"].includes(f[3])?f[2]:0);
    m.income=income;
    const worked=c.activity!=="At the service desk" && c.activity!=="Resting";
    const pay=total(l.flows,f=>f[1]===c.acct && (f[3]==="produce" || f[3]==="shift")?f[2]:0);
    let missed=c.misses-(m.lastMisses||0);
    m.lastMisses=c.misses;
    m.score+=income-l.price-(c.health<50?50:0);
    if(c.health<60 || cash(w,c)<c.reserve) m.planUntil=0;
    for(const x of m.family) {
      if(c.food) {c.food--;l.eaten++;x.health=Math.min(100,x.health+4)}
      else {missed++;x.health-=8;l.missed++;l.missedToday++}
    }
    reflect(w,c,pay,worked,missed,learning);
    m.family=m.family.filter(x=>{
      if(x.health>0 && w.day-x.born<750) return true;
      estate(w,c,x);
      s.deaths++;post(w,c,"A member of home "+(c.i+1)+" died.");return false;
    });
    succeed(w,c);
    const friend=cs[c.friend];
    const strained=c.health<60 || cash(w,c)<c.reserve || c.trust<45;
    if(strained && w.day-(m.moved||0)>=15) {
      const home=s.districts.find(d=>d.name===c.district);
      const best=pick(s.districts,d=>d.score+(friend.district===d.name?6:0));
      if(best!==home && best.score>home.score+4) moves.push([c,best.name]);
    }
  }
  for(const [c,district] of moves) {
    if(cs.filter(x=>x.district===c.district).length<3) continue;
    c.district=district;c.mind.moved=w.day;s.moves++;
    remember(c,w.day,"Moved to "+district);post(w,c,"Home "+(c.i+1)+" joined "+district+".");
  }
  for(const d of s.districts) {
    const pop=cs.filter(c=>c.district===d.name);
    d.population=total(pop,c=>1+c.mind.family.length);
    d.jobs=new Set(pop.map(c=>c.job)).size;
    d.fund=w.bal[d.name];
    d.score=pop.length?Math.round(total(pop,c=>c.health+c.trust+Math.min(100,cash(w,c)/100))/pop.length):0;
    if(!pop.some(c=>c.i===d.leader)) election(w,d,pop);
  }
  s.population=total(cs,c=>1+c.mind.family.length);
  s.adults=cs.length+total(cs,c=>c.mind.family.filter(x=>x.acct).length);
}

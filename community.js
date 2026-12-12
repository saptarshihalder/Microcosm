import {pay,rint} from "./kernel.js";

const roles=["Grower","Teacher","Shopkeeper","Weaver","Electrician","Rail worker"];
const total=(xs,f)=>xs.reduce((s,x)=>s+f(x),0);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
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
  for(const c of pop) {
    const winner=pick(pop,x=>x.trust+2*x.helped+3*(c.mind.ties[x.i]||0)+Math.log2(1+x.mind.shared)-Math.abs(x.mind.risk-c.mind.risk));
    votes.set(winner.i,votes.get(winner.i)+1);
  }
  const leader=pick(pop,c=>votes.get(c.i));
  const relief=pop.filter(c=>cash(w,c)<c.mind.target || c.health<75 || c.mind.family.length || c.mind.risk<4).length;
  Object.assign(d,{leader:leader.i,votes:votes.get(leader.i),levy:relief>pop.length/2?5:1,mandate:relief,elected:w.day+1});
  w.life.community.elections++;
  post(w,leader,d.name+" elected home "+(leader.i+1)+". The daily contribution is ₹"+d.levy+".");
}

export function plan(w) {
  if(!w.life.community) create(w);
  const l=w.life, day=w.day+1, cs=w.citizens;
  for(const d of l.community.districts) {
    const pop=cs.filter(c=>c.district===d.name);
    if(!pop.some(c=>c.i===d.leader) || day-d.elected>=30 || (day-d.elected>=7 && total(pop,c=>c.trust)<40*pop.length)) election(w,d,pop);
  }
  const jobs=Object.fromEntries(roles.map(j=>[j,cs.filter(c=>c.job===j).length]));
  for(const c of cs) {
    const m=c.mind,rng=state(w,c.i);
    c.reserve=Math.min(m.target,Math.round((l.price+10)*(4+m.family.length*3)+(10-m.risk)*45+c.delays*2));
    if(day<m.planUntil && c.health>35 && c.food>0) continue;
    m.goal=c.health<45?"Recover":c.food<1 || l.stock<15?"Secure food":cash(w,c)<m.target?"Rebuild savings":
      m.risk>=5?"Grow a business":"Support neighbours";
    const value=j=>{
      const demand=j==="Grower"?clamp(54-l.stock,-30,54):4*(4-jobs[j]);
      const need=j==="Grower"&&m.goal==="Secure food"?35:0;
      return (m.values[j]??36)+demand+need+(j===c.job?5:0)+12/Math.sqrt(1+(m.visits[j]||0));
    };
    const old=c.job;
    c.job=rint(rng,1,100)<=m.risk?roles[rint(rng,0,roles.length-1)]:pick(roles,value);
    m.planUntil=day+rint(rng,3,9);
    m.turns++;
    if(c.job!==old) remember(c,day,old+" → "+c.job+" · "+m.goal);
    m.wage=clamp(35+3*(4-jobs[c.job])+Math.floor((m.values[c.job]||35)/12),20,75);
    m.salary=6000+100*m.wage;
  }
}

function trade(w,c,rng) {
  const m=c.mind,l=w.life,s=l.community;
  if(!m.enterprise && m.goal==="Grow a business" && cash(w,c)>m.target+150 && !c.wait) {
    const product=["grain","fruit","milk"][rint(rng,0,2)]+" "+["basket","parcel","box"][rint(rng,0,2)];
    pay(w,c.acct,"MARKET",150,"capital",product);
    m.enterprise={product,price:Math.max(10,l.price-2),sales:0,profit:-150,idle:0};
    s.inventions++;
    post(w,c,"Home "+(c.i+1)+" opened a "+product+" stall.");
  }
  const shop=m.enterprise;
  if(!shop || c.wait || c.food<2) return;
  const buyer=w.citizens.filter(x=>x.i!==c.i && x.food<=1 && cash(w,x)>=shop.price &&
    shop.price<=l.price+(x.food===0?10:0)).sort((a,b)=>a.food-b.food||b.trust-a.trust)[0];
  if(buyer) {
    pay(w,buyer.acct,c.acct,shop.price,"trade",shop.product);
    c.food--;buyer.food++;
    shop.sales++;s.trades++;shop.idle=0;
    shop.profit+=shop.price-l.price;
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
    const c=cs[(j+w.day)%cs.length], m=c.mind,rng=state(w,c.i);
    const d=s.districts.find(x=>x.name===c.district);
    if(cash(w,c)>c.reserve+d.levy) pay(w,c.acct,d.name,d.levy,"levy",d.name);
    if((c.food===0 || c.health<50) && w.bal[d.name]) {
      const grant=Math.min(w.bal[d.name],l.price*2);
      pay(w,d.name,c.acct,grant,"relief",d.name);
      d.grants+=grant;
    }
    const other=cs[(c.i+rint(rng,1,cs.length-1))%cs.length], peer=cs[c.friend];
    const score=x=>(m.ties[x.i]||0)*2+x.trust/8+x.food+(x.district===c.district?4:0);
    if(other!==c && score(other)>score(peer)) c.friend=other.i;
    const friend=cs[c.friend];
    if(friend!==c && friend.trust>=35) {
      const k=friend.job, quote=friend.mind.values[k];
      if(quote!=null) {
        m.values[k]=Math.round((3*(m.values[k]??36)+quote)/4);
        m.message="Home "+(friend.i+1)+" reported ₹"+quote+" per shift as "+k+".";
        friend.mind.shared++;s.exchanges++;
      }
    }
    if(c.activity!=="At the service desk" && c.activity!=="Resting") trade(w,c,rng);
  }
}

export function learnDay(w) {
  const l=w.life,s=l.community,cs=w.citizens;
  const moves=[];
  for(const c of cs) {
    const m=c.mind,k=c.job,rng=state(w,c.i);
    const income=total(l.flows,f=>f[1]===c.acct && ["produce","shift","trade"].includes(f[3])?f[2]:0);
    m.income=income;
    if(income) {
      m.visits[k]=(m.visits[k]||0)+1;
      m.values[k]=Math.round(.75*(m.values[k]??36)+.25*income);
    }
    m.score+=income-l.price-(c.health<50?50:0);
    if(c.health<60 || cash(w,c)<c.reserve) m.planUntil=0;
    if(m.family.length<2 && c.health>80 && cash(w,c)>m.target && rint(rng,1,365)===1) {
      m.family.push({born:w.day,health:85});
      s.births++;post(w,c,"A child was born in home "+(c.i+1)+".");
    }
    for(const x of m.family) {
      if(c.food) {c.food--;l.eaten++;x.health=Math.min(100,x.health+4)}
      else {x.health-=8;l.missed++;l.missedToday++}
    }
    m.family=m.family.filter(x=>{
      if(x.health>0 && w.day-x.born<365*75) return true;
      s.deaths++;post(w,c,"A member of home "+(c.i+1)+" died.");return false;
    });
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
}

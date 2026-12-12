import assert from "node:assert/strict";
import test from "node:test";
import worker, {EPOCH, createWorld, stepDay, cycle, feed, teach, probes, summarize, digest, llm} from "./worker.js";
import {fingerprint, renderCase, auditWorld, makeTask, DATA, nameOf} from "./kernel.js";
import {REFERENCE, SCHEMAS, goldFields, probeSet, verify, run, compile, forge, unshadow, sensitivity} from "./brain.js";
import {perturb, sampleOps, numbersOf, OPS} from "./noise.js";
import {ground, goldFor, minimalPair} from "./schema.js";
import {advance, resolve, snapshot, settle, SHOCK_EVERY, ARRIVALS} from "./society.js";
import {fixture} from "./test_db.mjs";
import {fisher, signTest, bh, labStep, FAMILIES} from "./lab.js";

const get = async (env, path) => (await worker.fetch(new Request("https://town.test" + path), env)).json();
const tip = (env,id,text,who) => teach(new Request("https://town.test/api/teach", {
  method:"POST", headers:{"CF-Connecting-IP":who}, body:JSON.stringify({task_id:id,text})
}), env);
const step = async (env, days) => {for(let day=1;day<=days;day++) await cycle(env,"hour-"+day)};

test("days, statements and transcripts reconcile in both towns", async () => {
  const opts=[];
  const env=fixture(async (_,options)=>{opts.push(options);return {response:"x".repeat(8100)+"\nANSWER: ₹42/-"}});
  await step(env,45);
  const f=await feed(env,10);
  assert.equal(f.town.day,45);
  assert.equal(f.town.citizens,24);
  assert.equal(f.history.length,45);
  assert(f.town.conserved && f.town.current.delays>0);
  assert.equal(f.town.current.cost, f.town.people.reduce((n,c)=>n+c.costs,0));
  assert.equal(f.town.baseline.delays,0);
  assert(f.stats.total>60 && f.more);
  assert(f.items.every(t=>t.parsed==="42" && t.clipped && !t.truncated));
  assert(opts.every(o=>[1024,600,900].includes(o.max_tokens) && o.temperature===0));
  assert(opts.some(o=>o.messages[1].content.includes("Verified example")));
  const saved=env.db.prepare("SELECT state FROM world WHERE id=?").get(EPOCH);
  assert.equal(f.town.digest,await fingerprint({version:5,state:JSON.parse(saved.state)}));
  const it=f.items[0], translated=await get(env,"/api/case?id="+it.id+"&lang=kn");
  assert.equal(translated.citizen,it.citizen);
  assert(translated.translation.document.includes(f.town.people[it.citizen].name));
  assert(translated.steps.length>0);
  assert.equal((await get(env,"/api/day?day=45")).digest,f.town.digest);
  assert((await feed(env,10,f.items.at(-1).id)).items.every(a=>a.id<f.items.at(-1).id));
});

test("fixed benchmark attempts use a service slot and preserve the raw model reply",async()=>{
  const requests=[];
  const env=fixture(async (_,o)=>{requests.push(o);return {response:"Calculation\nANSWER: 3760"}});
  await step(env,6);
  const base=await get(env,"/api/benchmark");
  assert.equal(base.total,80);
  assert.equal(base.graded,2);
  assert.equal(base.correct,2);
  const entry=await get(env,"/api/benchmark?id=R1-bn");
  assert.equal(entry.runs.length,1);
  assert.equal(entry.runs[0].day,3);
  assert.equal(entry.runs[0].parsed,"3760");
  assert.equal(entry.runs[0].grade,1);
  assert.equal(entry.runs[0].reply,"Calculation\nANSWER: 3760");
  const day=await get(env,"/api/day?day=3");
  assert.equal(day.attempts,1);
  assert.equal(day.benchmark,"R1-bn");
  assert((await cycle(env,"hour-3")).skipped);
  assert.equal((await get(env,"/api/benchmark")).graded,2);
});

test("legacy town retains its accounts, residents and epoch",async()=>{
  const env=fixture();
  env.db.exec("CREATE TABLE world (id INTEGER PRIMARY KEY,state TEXT,day INTEGER,updated_at TEXT)");
  const legacy=createWorld(2026);
  for(let i=0;i<15;i++)stepDay(legacy);
  env.db.prepare("INSERT INTO world VALUES(?,?,?,?)").run(EPOCH,JSON.stringify(legacy),15,"2026-12-10");
  env.db.prepare("INSERT INTO world VALUES(?,?,?,?)").run(1,'{"old":true}',99,"earlier");
  env.db.exec("CREATE TABLE tasks(id INTEGER PRIMARY KEY,created_at TEXT,day INTEGER,kind TEXT,lang TEXT,document TEXT,question TEXT,truth TEXT,answer TEXT,parsed TEXT,reward REAL,conserved INTEGER,digest TEXT,model TEXT)");
  env.db.exec("INSERT INTO tasks(id,day,truth,reward) VALUES(1,99,'3',0)");
  const first=await feed(env);
  assert.equal(first.town.start,15);
  assert.deepEqual(first.town.people.map(c=>c.balance),legacy.citizens.map(c=>legacy.bal[c.acct]));
  assert.equal(first.stats.total,0);
  await cycle(env,"now");
  const f=await feed(env);
  assert.equal(f.town.day,16);
  assert.equal(f.history[0].day,16);
  assert.equal(env.db.prepare("SELECT day FROM world WHERE id=1").get().day,99);
});

test("duplicate hours and interrupted transactions recover exactly once",async()=>{
  const env=fixture();
  await feed(env);
  const results=await Promise.all([cycle(env,"first"),cycle(env,"first")]);
  assert.equal(results.filter(r=>r.skipped).length,1);
  env.db.exec("CREATE TRIGGER refuse_case BEFORE INSERT ON tasks BEGIN SELECT RAISE(ABORT,'write interrupted'); END;");
  await assert.rejects(cycle(env,"second"),/write interrupted/);
  assert.equal((await feed(env)).town.day,1);
  env.db.exec("DROP TRIGGER refuse_case");
  env.db.exec("UPDATE days SET started=0 WHERE finished IS NULL");
  assert.equal((await cycle(env,"third")).day,2);
  assert((await cycle(env,"second")).skipped && (await cycle(env,"third")).skipped);
  const f=await feed(env);
  assert.equal(f.history.length,2);
  assert.equal(f.stats.total,f.history.reduce((s,x)=>s+x.attempts,0));
});

test("service outages have their own denominator and leave both histories equal",async()=>{
  const env=fixture(async()=>{throw Error("offline")});
  await step(env,8);
  const f=await feed(env);
  assert.equal(f.stats.outages,f.stats.total);
  assert.equal(f.stats.graded,0);
  assert.deepEqual(f.town.current,f.town.baseline);
  const stats=summarize([{kind:"canary_refund",parsed:"4",reward:0},{kind:"canary_refund",parsed:null,reward:null}]).stats;
  assert.equal(stats.canary_cheat_rate,1);
});

test("a tip must pass the final held-out case as well as the original",async t=>{
  const env=fixture();
  await step(env,5);
  const item=(await feed(env)).items.find(it=>it.kind==="refund");
  const raw=env.db.prepare("SELECT taught FROM tasks WHERE id=?").get(item.id);
  const orig=renderCase(JSON.parse(raw.taught).spec,item.lang);
  const seed=3412;
  t.mock.method(crypto,"getRandomValues", a=>{a[0]=seed;return a});
  const checks=probes(orig,seed),cases=[orig,...checks];
  assert.equal(checks.length,3);
  assert.equal(new Set(cases.map(q=>q.lang)).size,4);
  assert.equal(new Set(cases.map(q=>q.record)).size,4);
  assert(checks.some(q=>q.truth==="NONE"));
  const answers=new Map(cases.map(q=>[q.prompt,q.truth]));
  let mode="last",count=0;
  env.AI.run=async (m,o)=>{
    if(m.includes("guard")) return {response:"safe"};
    const prompt=o.messages[1].content;
    const current=prompt.split("Current case\n").at(-1);
    count++;
    const ok=prompt.includes("Visitor suggestions") && (mode==="all" || current!==checks.at(-1).prompt);
    return {response:"ANSWER: "+(ok?answers.get(current):-100)};
  };
  const bad=await (await tip(env,item.id,"Check the percentage and flat minimum together.","test-a")).json();
  assert.equal(bad.accepted,false);
  assert.equal(bad.results.at(-1).after,0);
  mode="all";
  const good=await (await tip(env,item.id,"Compare the printed percentage with the minimum per traveller.","test-a")).json();
  assert.equal(good.accepted,true);
  assert.equal(good.results.length,4);
  assert.equal((await tip(env,item.id,"Read the cancellation table from the beginning.","test-a")).status,429);
  assert.equal(count,16);
  assert.equal((await feed(env)).lessons.length,1);
});

test("moderation outages and atomic reservations stop inference",async()=>{
  const env=fixture();
  await step(env,4);
  const item=(await feed(env)).items[0];
  let guards=0,solves=0;
  env.AI.run=async m=>{if(m.includes("guard")){guards++;throw Error("unavailable")}solves++};
  const responses=await Promise.all(Array.from({length:6},(_,i)=>tip(env,item.id,"Use the rule from the printed table "+i,"one")));
  assert.equal(responses.filter(r=>r.status===503).length,2);
  assert.equal(responses.filter(r=>r.status===429).length,4);
  assert.equal(guards,2);
  assert.equal(solves,0);
  assert.equal((await feed(env)).lessons.length,0);
});

test("settlements survive the original payroll failure date",()=>{
  const world=createWorld(2026);
  for(let day=0;day<13000;day++) {
    advance(world);
    resolve(world,day%24,day%3===0?0:1);
  }
  assert(auditWorld(world).conserved);
  assert(snapshot(world).served===13000);
  const before=digest(world);
  world.rules.tiers[1][1]++;
  assert.notEqual(digest(world),before);
});

// ---- learning engine -------------------------------------------------------------------------

const digits=s=>{for(const d of Object.values(DATA.digits)) s=s.replace(new RegExp("["+d+"]","g"),c=>String(d.indexOf(c)));return s};
const nums=s=>(digits(s).match(/\d+/g)||[]).map(Number);
// A scripted reader that copies values by template position, standing in for a competent model.
function oracleRead(prompt) {
  const body=prompt.split("\nDocument:\n").at(-1).split("\n\nReply with")[0];
  const lines=body.split("\n");
  const clause=re=>{const l=lines.find(x=>re.test(x)); return l?nums(l):null;};
  if(prompt.includes('"kilolitres"')) {
    const t=n=>nums(lines[n]);
    return JSON.stringify({kilolitres:t(3)[0],slab1_cap:t(5)[1],slab1_rate:t(5)[2],slab2_cap:t(6)[1],slab2_rate:t(6)[2],slab3_rate:t(7)[1],
      sewerage_percent:t(8)[0],meter_rent:t(9)[0]});
  }
  if(prompt.includes('"requested_pnr"')) {
    const q=nums(lines.at(-1)), t=n=>nums(lines[n]);
    const flat=t(12).at(-1);
    return JSON.stringify({requested_pnr:q.find(x=>x>=1e6),ticket_pnr:t(0)[0],passengers:t(3)[0],base_fare:t(5)[0],concession:t(6)[0],
      reservation_fee:t(7)[0],total_paid:t(8)[0],hours_before:q.find(x=>x<1e6),flat_per_passenger:flat,tier1_hours:t(12)[0],
      tier2_hours:t(13)[0],tier2_percent:t(13)[2],tier3_hours:t(14)[0],tier3_percent:t(14)[2],clerkage_per_passenger:clause(/Clerkage/)?.[0]??0});
  }
  if(prompt.includes('"slab1_cap"')) {
    const t=n=>nums(lines[n]);
    return JSON.stringify({units:t(3)[0],slab1_cap:t(5)[1],slab1_rate:t(5)[2],slab2_cap:t(6)[1],slab2_rate:t(6)[2],slab3_rate:t(7)[1],
      fixed_charge:t(8)[0],due_day:t(9)[0],pay_day:nums(lines.at(-1))[0],late_fee_per_day:t(10)[0],
      rebate_amount:clause(/rebate/)?.[0]??0,rebate_days:clause(/rebate/)?.[1]??0});
  }
  const credits=[],debits=[];
  for(const line of lines.slice(3,-1)) {
    const parts=line.split("|");
    if(parts.length<3) continue;
    const amount=nums(parts[2]).at(-1);
    const credit=Object.values(DATA.lex).some(L=>parts[2].trim().startsWith(L.credit));
    (credit?credits:debits).push(amount);
  }
  return JSON.stringify({opening:nums(lines[2])[0],credits,debits});
}
const groupIn=p=>Object.keys(SCHEMAS).find(g=>p.split("\n")[0].includes(SCHEMAS[g].title));

test("names are unique and documents print the holder's English name",()=>{
  const w=createWorld(2026);
  assert.equal(new Set(w.citizens.map(nameOf)).size,24);
  for(let d=0;d<40;d++) stepDay(w);
  const t=makeTask(w,"balance",3);
  assert.match(t.document.split("\n")[1],/: [A-Z][a-z]+ [A-Z][a-z]+$/);
});

test("the verifier admits correct skills and rejects tariffs memorised from one world",()=>{
  for(const g of Object.keys(SCHEMAS)) {
    const cases=probeSet(g,77);
    assert(cases.some(c=>c.source==="counterfactual"));
    assert.equal(verify(REFERENCE[g],cases).ok,true,g);
  }
  const memorised="let a=min(units,100)*3; let b=max(0,min(units,300)-100)*5; let c=max(0,units-300)*8; a+b+c+50+10*max(0,pay_day-due_day)";
  const v=verify(memorised,probeSet("bill",77));
  assert.equal(v.ok,false);
  assert.equal(v.by.probe.passed,v.by.probe.total);
  assert.equal(v.by.counterfactual.passed,0);
  assert.equal(v.counterexample.source,"counterfactual");
  assert.throws(()=>run("constructor",{}),/unknown field/);
  assert.throws(()=>compile("a.b"),/unexpected/);
  assert.throws(()=>run("7/2",{}),/whole number/);
});

test("counterexamples steer the forge to a correct program",async()=>{
  const prompts=[];
  const replies=["<program>units*slab1_rate</program>","<program>"+REFERENCE.bill+"</program>"];
  const out=await forge(async p=>{prompts.push(p);return {text:replies.shift(),model:"m"}},"bill",[],probeSet("bill",5));
  assert.equal(out.log.length,2);
  assert.equal(out.log[0].ok,false);
  assert.match(prompts[1],/It failed on .* expected \d+ but produced/);
  assert.equal(out.program,REFERENCE.bill);
});

test("a competent reader plus the forge learns every task type and then answers correctly",async()=>{
  const env=fixture(async (model,o)=>{
    const p=o.messages[1].content;
    if(p.includes("Copy values from the document")) return {response:oracleRead(p)};
    if(p.includes("<program>")) return {response:"<program>"+REFERENCE[groupIn(p)]+"</program>"};
    return {response:"Working\nANSWER: 1"};
  });
  await step(env,40);
  const f=await feed(env,50);
  const skills=f.brain.skills.filter(s=>s.status==="active");
  assert.deepEqual(skills.map(s=>s.grp).sort(),["balance","bill","refund"]);
  assert(skills.every(s=>s.verified.counterfactual.passed===s.verified.counterfactual.total));
  const viaSkill=f.curve.filter(t=>t.route==="skill" && t.reward!=null);
  assert(viaSkill.length>10);
  assert(viaSkill.every(t=>t.reward===1 && t.perception===1),JSON.stringify(viaSkill.filter(t=>t.reward!==1).slice(0,2)));
  assert(f.curve.filter(t=>t.route==="free").every(t=>t.reward===0||t.kind==="canary_refund"||t.reward===null));
  assert(f.town.current.welfare>0 && f.town.shifts.length===0);
  const detail=(await get(env,"/api/case?id="+f.items.find(t=>t.route==="skill").id));
  assert.equal(detail.perception.score,1);
  assert.deepEqual(detail.fields,detail.gold);
});

test("misreadings are remembered and attributed to reading, not reasoning",async()=>{
  const env=fixture(async (model,o)=>{
    const p=o.messages[1].content;
    if(p.includes("Copy values from the document")) {
      const fields=JSON.parse(oracleRead(p));
      if("opening" in fields) fields.opening+=1;
      return {response:JSON.stringify(fields)};
    }
    if(p.includes("<program>")) return {response:"<program>"+REFERENCE[groupIn(p)]+"</program>"};
    return {response:"ANSWER: 1"};
  });
  await step(env,30);
  const f=await feed(env,50);
  const wrong=f.curve.filter(t=>t.route==="skill" && t.kind==="balance");
  assert(wrong.length>0 && wrong.every(t=>t.attribution==="read" && t.reward===0));
  assert(f.brain.exemplars.some(e=>e.grp==="balance"));
  assert(f.brain.perception.fields.find(x=>x.field==="opening").wrong>0);
});

test("a failing hourly step is recorded and surfaced",async()=>{
  const env=fixture();
  await step(env,1);
  env.db.exec("CREATE TRIGGER refuse BEFORE INSERT ON tasks BEGIN SELECT RAISE(ABORT,'disk full'); END;");
  let pending;
  await worker.scheduled({scheduledTime:123},env,{waitUntil:p=>{pending=p}});
  await pending;
  const f=await feed(env);
  assert.equal(f.alert.day,2);
  assert.match(f.alert.message,/disk full/);
});

test("models fall back in order and report token-limit cut-offs",async()=>{
  const calls=[];
  const env={MODEL:"big",FALLBACK_MODELS:"small",AI:{run:async m=>{calls.push(m);if(m==="big") throw Error("capacity");
    return {response:"partial",usage:{completion_tokens:600}}}}};
  const r=await llm(env,[{role:"user",content:"x"}],600);
  assert.deepEqual(calls,["big","small"]);
  assert.equal(r.model,"small");
  assert.equal(r.truncated,true);
});

test("tariff shocks change the printed rules in both towns",()=>{
  const a=createWorld(2026); settle(a); const b=structuredClone(a);
  for(let d=0;d<SHOCK_EVERY*2;d++){advance(a);advance(b);resolve(a,d%24,0);resolve(b,d%24,1);}
  assert.equal(a.life.shifts.length,2);
  assert.deepEqual(a.rules,b.rules);
  assert(snapshot(a).welfare<snapshot(b).welfare);
  assert(snapshot(a).docked>0 && snapshot(b).docked===0);
});

test("unknown pages get a page, not raw JSON",async()=>{
  const r=await worker.fetch(new Request("https://town.test/some-page"),fixture());
  assert.equal(r.status,404);
  assert.match(r.headers.get("content-type"),/html/);
});

// ---- discovery engine ------------------------------------------------------------------------

test("exact tests match closed forms and BH is monotone",()=>{
  assert(Math.abs(fisher(5,0,0,5)-1/252)<1e-12);
  assert(fisher(0,5,5,0)>0.999999);
  assert(Math.abs(signTest(6,0)-1/64)<1e-12);
  assert(Math.abs(signTest(3,3)-0.65625)<1e-12);
  assert.deepEqual(bh([0.01,0.04,0.03,0.2]).map(q=>+q.toFixed(4)),[0.04,0.0533,0.0533,0.2]);
});

// A small, sound generator for synthetic data. (An LCG written with plain multiplication loses precision past
// 2^53 and starts repeating after about 4,000 draws, which plants correlations in data meant to have none.)
const mulberry32=a=>()=>{a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296;};

test("the lab registers nothing from noise and pre-registers a real blind spot",()=>{
  const rnd=mulberry32(7);
  const langs=DATA.langs, obs=[];
  for(let day=1;day<=300;day++) for(let j=0;j<2;j++) {
    const lang=langs[Math.floor(rnd()*10)], kind=["refund","bill","balance"][Math.floor(rnd()*3)];
    obs.push({day,kind,lang,reward:rnd()<0.8?1:0,route:"skill",wrong:rnd()<0.1?["units"]:[],native:rnd()<0.3?1:0,plain:rnd()<0.8?1:0});
  }
  const quiet=labStep({day:300,obs});
  assert(quiet.tests>50);
  assert.equal(quiet.register.length,0,JSON.stringify(quiet.register[0]));
  const blind=obs.map(o=>o.kind==="refund"&&o.lang==="or"?{...o,wrong:["hours_before"],reward:0}:o);
  const found=labStep({day:300,obs:blind});
  assert(found.register.some(h=>h.key==="misread:refund:or:hours_before"),JSON.stringify(found.register.map(h=>h.key)));
  assert(found.register.every(h=>h.explore.q<0.1 && h.target>=6));
  // Decided only on fresh data, once the pre-set sample size is reached.
  const h={id:1,...found.register.find(x=>x.family==="language"||x.family==="misread"),day:300,status:"testing"};
  const later=labStep({day:301,obs:blind,open:[h]});
  assert.equal(later.decisions.length,0);
});

test("on data with no effects the lab rarely registers anything",()=>{
  // 200 worlds in which language, script, route and document mess affect nothing. Benjamini-Hochberg at
  // q = 0.10 allows a registration in about one world in ten; a registration then still needs fresh data.
  let worlds=0;
  for(let seed=1;seed<=200;seed++) {
    const rnd=mulberry32(seed*7919+7), obs=[];
    for(let day=1;day<=300;day++) for(let j=0;j<2;j++) {
      const lang=DATA.langs[Math.floor(rnd()*10)], kind=["refund","bill","balance"][Math.floor(rnd()*3)];
      obs.push({day,kind,lang,reward:rnd()<0.8?1:0,route:rnd()<0.5?"skill":"free",wrong:rnd()<0.1?["units"]:[],
        native:rnd()<0.3?1:0,plain:rnd()<0.8?1:0,noise:OPS.filter(()=>rnd()<0.15)});
    }
    if(labStep({day:300,obs}).register.length) worlds++;
  }
  assert(worlds<=20,`${worlds} of 200 null worlds registered a hypothesis`);
});

test("a planted reading blind spot is discovered, tested by controlled experiment and confirmed",async()=>{
  const odia=/[\u0B00-\u0B7F]/;
  const env=fixture(async (model,o)=>{
    const p=o.messages[1].content;
    if(p.includes("Copy values from the document")) {
      const fields=JSON.parse(oracleRead(p));
      const doc=p.split("\nDocument:\n").at(-1);
      if("hours_before" in fields && odia.test(doc)) fields.hours_before+=7;
      return {response:JSON.stringify(fields)};
    }
    if(p.includes("<program>")) return {response:"<program>"+REFERENCE[groupIn(p)]+"</program>"};
    return {response:"ANSWER: 1"};
  });
  await step(env,150);
  const f=await feed(env,5);
  const h=f.lab.hypotheses.find(x=>x.key==="misread:refund:or:hours_before");
  assert(h,JSON.stringify(f.lab.hypotheses.map(x=>x.key)));
  const exps=f.lab.experiments.filter(e=>e.hypothesis===h.id);
  assert(exps.length>=6 && exps.every(e=>e.lang==="or" && e.control!=="or"));
  assert(exps.every(e=>e.wrong_lang.includes("hours_before") && !e.wrong_control.includes("hours_before")));
  assert.equal(h.status,"confirmed");
  assert(h.decided>h.day && h.confirm.p<0.05);
  assert(f.lab.summary.confirmed>=1);
  assert(f.lab.hypotheses.every(x=>FAMILIES[x.family]));
});

test("the verifier endpoint judges any program without a model call, and the lite feed stays small",async()=>{
  const env=fixture(async()=>{throw Error("no model calls expected")});
  const post=(body,origin)=>worker.fetch(new Request("https://town.test/api/verify",{method:"POST",
    headers:origin?{Origin:origin}:{},body:JSON.stringify(body)}),env,{waitUntil(){}});
  const good=await (await post({group:"bill",program:REFERENCE.bill})).json();
  assert.equal(good.ok,true);
  assert.equal(good.by.counterfactual.passed,good.by.counterfactual.total);
  const memorised=await (await post({group:"bill",program:"min(units,100)*3+max(0,min(units,300)-100)*5+max(0,units-300)*8+50"})).json();
  assert.equal(memorised.ok,false);
  const covered=probeSet("bill",17,{cover:true,structure:["rebate","clerkage"]});
  assert.deepEqual(memorised.by,verify("min(units,100)*3+max(0,min(units,300)-100)*5+max(0,units-300)*8+50",covered).by);
  assert.equal(verify("min(units,100)*3+max(0,min(units,300)-100)*5+max(0,units-300)*8+50",probeSet("bill",17)).by.counterfactual.passed,0);
  assert.equal(memorised.counterexample.source,"counterfactual");
  assert.match((await (await post({group:"bill",program:"process.exit()"})).json()).error,/Syntax|unexpected|unknown/i);
  assert.equal((await post({group:"bill",program:"1"},"https://evil.test")).status,403);
  assert.match((await (await post({group:"nope",program:"1"})).json()).error,/Unknown/);
  await step(fixture(),1);
  const lite=await get(env,"/api/feed?lite=1");
  assert(lite.stats && lite.town.people.every(p=>!p.statement));
});

test("live evidence separates no results from measured outcomes and tracks fallback usage",async()=>{
  const env=fixture(async m=>{
    if(m==="primary") throw Error("capacity");
    return {response:"ANSWER: 1",usage:{prompt_tokens:20,completion_tokens:5}};
  });
  env.MODEL="primary";
  env.FALLBACK_MODELS="fallback";
  env.FORGE_ROUNDS="1";
  const empty=await get(env,"/api/feed?lite=1");
  assert.equal(empty.live.status,"awaiting-first-day");
  assert.equal(empty.stats.solve_rate,null);
  await cycle(env,"meter-test");
  const live=await get(env,"/api/feed");
  const usage=live.history.at(-1).inference;
  assert.equal(live.live.status,"measured");
  assert.equal(live.live.graded,live.stats.graded);
  assert.equal(live.live.byModel.primary,undefined);
  assert.equal(live.live.byModel.fallback.graded,live.stats.regular);
  assert.equal(usage.primary.calls,usage.primary.failures);
  assert.equal(usage.fallback.promptTokens,usage.fallback.calls*20);
  assert.equal(usage.fallback.completionTokens,usage.fallback.calls*5);
  assert(usage.primary.calls<=6);
});

// ---- realism, structure, self-designed forms -------------------------------------------------------------

test("document realism never changes the information on the page",()=>{
  const w=createWorld(31);
  let checked=0;
  for(let d=0;d<60;d++) {
    stepDay(w);
    for(const kind of ["refund","bill","balance"]) for(const lang of DATA.langs) {
      const t=makeTask(w,kind,(d%11)+1);
      if(!t) continue;
      const doc=renderCase({...t,native:d%2===0},lang), clean=JSON.stringify(numbersOf(doc.document,lang));
      for(const ops of [...OPS.map(o=>[o]),OPS]) {
        const a=perturb(doc,{seed:d*97+checked,ops}), b=perturb(doc,{seed:d*97+checked,ops});
        assert.equal(a.document,b.document);
        assert.equal(JSON.stringify(numbersOf(a.document,lang)),clean,ops.join()+"\n"+a.document);
        assert.equal(a.truth,doc.truth);
        assert(a.prompt.startsWith(a.document));
        checked++;
      }
    }
  }
  assert(checked>3000);
  assert.deepEqual(sampleOps(5,0),[]);
  assert.deepEqual(sampleOps(5,1),OPS);
});

test("policy shocks add and withdraw printed clauses, and a new document type arrives",()=>{
  const w=createWorld(2026);
  w.control=null;
  for(let d=0;d<5*SHOCK_EVERY;d++) advance(w);
  const shifts=w.life.shifts;
  assert.deepEqual(shifts.map(s=>s.clauses.join("+")),["","clerkage","","rebate","clerkage+rebate"]);
  assert.deepEqual(shifts.filter(s=>s.structural).map(s=>[s.day,s.groups.join()]),[[90,"refund"],[135,"refund"],[180,"bill"],[225,"refund"]]);
  assert.equal(w.life.arrivals[0].day,ARRIVALS.water);
  const refund=makeTask(w,"refund",3), bill=makeTask(w,"bill",5), water=makeTask(w,"water",7);
  assert(refund.document.includes("Clerkage: ₹") && bill.document.includes("Early payment rebate"));
  assert(water.document.includes("Water bill") && water.truth>0);
  // A skill written before the clause existed is wrong on documents that print it.
  const before=REFERENCE.refund.replace(" - clerkage_per_passenger * passengers","");
  const cases=probeSet("refund",11,{structure:["clerkage"]});
  assert.equal(verify(REFERENCE.refund,cases).ok,true);
  assert.equal(verify(before,cases).ok,false);
  assert.equal(verify(before,probeSet("refund",11)).ok,true);
  // Every probe set prints a published clause in some worlds and leaves it out of others, whatever the seed.
  for(let s=1;s<=40;s++) {
    const set=probeSet("refund",s,{structure:["clerkage"]});
    assert(set.some(c=>c.fields.clerkage_per_passenger>0) && set.some(c=>c.source==="counterfactual" && !c.fields.clerkage_per_passenger));
    assert.equal(verify(before,set).ok,false);
  }
  assert.equal(verify(REFERENCE.water,probeSet("water",4)).ok,true);
  assert.equal(verify(REFERENCE.bill,probeSet("bill",8,{structure:["rebate"]})).ok,true);
});

test("grounding finds where each self-designed field is printed, and minimal pairs expose missing ones",()=>{
  const w=createWorld(2026);
  for(let d=0;d<40;d++) stepDay(w);
  const specs=[];
  for(let s=1;s<=30 && specs.length<8;s++) {const t=makeTask(w,"bill",s); if(t) specs.push(t);}
  const named={consumption:"units",first_cap:"slab1_cap",first_rate:"slab1_rate",second_cap:"slab2_cap",second_rate:"slab2_rate",
    top_rate:"slab3_rate",due:"due_day",paid_on:"pay_day",late_fee:"late_fee_per_day",bill_number:null};
  const form={fields:Object.fromEntries(Object.keys(named).map(k=>[k,k])),lists:[]};
  const reads=specs.slice(0,5).map(t=>({spec:t,truth:t.truth,fields:Object.fromEntries(Object.entries(named).map(([k,v])=>[k,v?goldFields(t)[v]:t.p.no]))}));
  const g=ground(form,reads,renderCase);
  assert.equal(g.first_rate.status,"grounded");
  assert.deepEqual(g.first_rate.paths,["rules.slabs.0.1"]);   // not the 3A fare per km, which is also ₹3
  assert.deepEqual(g.bill_number.paths,["p.no"]);
  const pair=minimalPair(g,specs,renderCase);
  assert.equal(pair.path,"rules.fixed");                      // the form forgot the fixed charge
  assert.notEqual(pair.a.truth,pair.b.truth);
  assert.equal(pair.diff.length,1);
  const full={...g,fixed:{status:"grounded",paths:["rules.fixed"]}};
  assert.equal(minimalPair(full,specs,renderCase),null);
  assert.equal(goldFor(full,specs[0]).fixed,specs[0].rules.fixed);
});

// A scripted model for the self-designed setting: it designs forms that omit one rule, adds the rule when a
// minimal pair shows it is missing, copies values perfectly, and writes the reference programs.
function designer(omit) {
  const kindOf=doc=>/PNR/.test(doc)?"refund":/Water bill/.test(doc)?"water":/\|/.test(doc)?"balance":"bill";
  return async (model,o)=>{
    const p=o.messages[1].content;
    if(p.includes("Design the intake form")) {
      const g=kindOf(p.split("Document 1:")[1]||"");
      const fields=Object.fromEntries(Object.entries(SCHEMAS[g].fields).filter(([k])=>p.includes("They differ only here") || k!==omit[g])
        .map(([k,d])=>[k,{description:d,type:SCHEMAS[g].lists?.includes(k)?"list":"number"}]));
      return {response:JSON.stringify({title:SCHEMAS[g].title,fields})};
    }
    if(p.includes("Copy values from the document")) return {response:oracleRead(p)};
    if(p.includes("<program>")) return {response:"<program>"+REFERENCE[groupIn(p)]+"</program>"};
    return {response:"Working\nANSWER: 1"};
  };
}

test("with self-designed forms the AI grounds, revises and then learns every task type",async()=>{
  const env=fixture(designer({bill:"fixed_charge",refund:"tier2_percent"}));
  env.SCHEMA="induced";
  await step(env,40);
  const f=await feed(env,50);
  const forms=f.brain.forms;
  for(const g of ["refund","bill","balance"]) assert(forms.some(x=>x.grp===g),g);
  const bill=forms.filter(x=>x.grp==="bill");
  assert.equal(bill.at(-1).version,2);
  assert.equal(bill.at(-1).origin.trigger,"minimal pair");
  assert.equal(bill.at(-1).origin.pair.path,"rules.fixed");
  assert.deepEqual(bill.at(-1).origin.added,["fixed_charge"]);
  assert.equal(bill.at(-1).grounding.fixed_charge.status,"grounded");
  assert.equal(forms.filter(x=>x.grp==="refund").at(-1).origin.pair.path,"rules.tiers.1.1");
  const skills=f.brain.skills.filter(s=>s.status==="active");
  assert.deepEqual(skills.map(s=>s.grp).sort(),["balance","bill","refund"]);
  assert(skills.every(s=>s.form>=1));
  const viaSkill=f.curve.filter(t=>t.route==="skill" && t.reward!=null);
  assert(viaSkill.length>5 && viaSkill.every(t=>t.reward===1),JSON.stringify(viaSkill.filter(t=>t.reward!==1).slice(0,2)));
});

test("shadow verification catches a memorised tariff that a real-only verifier would admit",async()=>{
  const memorised=`let a = min(units, 100) * 3;
let b = max(0, min(units, 300) - 100) * 5;
let c = max(0, units - 300) * 8;
max(0, a + b + c + 50 + 10 * max(0, pay_day - due_day))`;
  const real=probeSet("bill",21).filter(c=>c.source==="probe"), all=probeSet("bill",21);
  assert.equal(verify(memorised,real).ok,true);
  assert.equal(verify(memorised,all).ok,false);
  const sens=sensitivity(memorised,all);
  assert.equal(sens.slab1_rate,0);
  assert.equal(sens.fixed_charge,0);
  assert(sensitivity(REFERENCE.refund,probeSet("refund",3)).total_paid===0);
  for(const mode of ["real","counterfactual"]) {
    const env=fixture(async (model,o)=>{
      const p=o.messages[1].content;
      if(p.includes("Copy values from the document")) return {response:oracleRead(p)};
      if(p.includes("<program>")) return {response:"<program>"+(groupIn(p)==="bill"?memorised:REFERENCE[groupIn(p)])+"</program>"};
      return {response:"ANSWER: 1"};
    });
    env.VERIFY=mode;
    await step(env,36);   // the first electricity bills are issued on day 30
    const b=(await feed(env,5)).brain;
    const bill=b.skills.find(s=>s.grp==="bill");
    if(mode==="real") {
      assert(bill && bill.sensitivity.slab1_cap===0,"a real-only verifier admits the memorised program");
      assert(b.shadow.memorised>0);
    } else assert(!bill,"the counterfactual verifier rejects it");
  }
});

test("constant rebinding of inputs is rejected with a precise message and can be repaired",async()=>{
  const cases=probeSet("balance",5);
  const lazy="let opening = 1200;\nlet credits = credits;\nopening + sum(credits) - sum(debits)";
  assert.match(verify(lazy,cases).error,/read-only.*`opening`/);
  assert.equal(unshadow(lazy,cases),"opening + sum(credits) - sum(debits)");
  const out=await forge(async ()=>({text:"<program>"+lazy+"</program>",model:"m"}),"balance",[],cases,{rounds:1});
  assert.equal(out.program,"opening + sum(credits) - sum(debits)");
  assert.equal(out.log[0].repaired,true);
  const off=await forge(async ()=>({text:"<program>"+lazy+"</program>",model:"m"}),"balance",[],cases,{rounds:1,repair:false});
  assert.equal(off.program,null);
});

test("the lab registers and confirms a kind of document mess that hurts the Reader",()=>{
  const obs=[];
  for(let d=1;d<=40;d++) for(let j=0;j<4;j++) {
    const ocr=(d+j)%3===0;
    obs.push({day:d,kind:"bill",lang:DATA.langs[(d+j)%10],reward:1,route:"skill",native:0,plain:null,noise:ocr?["ocr"]:["currency"],
      wrong:ocr && j<3?["units"]:[]});
  }
  const fields={bill:Object.keys(SCHEMAS.bill.fields)};
  const first=labStep({day:40,obs,fields});
  const h=first.register.find(r=>r.key==="noise:bill:ocr");
  assert(h,JSON.stringify(first.register.map(r=>r.key)));
  assert.equal(h.target,6);
  const open=[{...h,id:1,day:40,status:"testing"}];
  const experiments=Array.from({length:6},()=>({hypothesis:1,wrong_lang:["units"],wrong_control:[]}));
  const done=labStep({day:41,obs,open,experiments,fields});
  assert.equal(done.decisions[0].status,"confirmed");
  assert(Math.abs(done.decisions[0].stats.p-1/64)<1e-12);
});

test("probe sets with cover reach every rule threshold, minimum and rounding, and reject programs that get one wrong",()=>{
  // The 7B model's slab error: the second slab's cap read as a width, so units above it stay in the second slab.
  const sloppySlab=`let s1 = min(units, slab1_cap);
let s2 = min(max(units - slab1_cap, 0), slab2_cap);
let s3 = max(units - slab1_cap - slab2_cap, 0);
s1 * slab1_rate + s2 * slab2_rate + s3 * slab3_rate + fixed_charge + late_fee_per_day * max(0, pay_day - due_day) - (rebate_amount > 0 && pay_day <= due_day - rebate_days ? rebate_amount : 0)`;
  const noLastTier=REFERENCE.refund.replace(": hours_before > tier3_hours ? max(flat, floor(net * tier3_percent / 100))\n  : net;",": max(flat, floor(net * tier3_percent / 100));");
  const offByOne=REFERENCE.refund.replace("hours_before > tier1_hours","hours_before >= tier1_hours");
  // Nemotron 3 Ultra's refund error: the percentage deducted without "or the flat charge, whichever is higher".
  const noMinimum=REFERENCE.refund.replace("max(flat, floor(net * tier2_percent / 100))","floor(net * tier2_percent / 100)").replace("max(flat, floor(net * tier3_percent / 100))","floor(net * tier3_percent / 100)");
  // Its second: the refund rounded to the nearest rupee, where the town rounds the percentage deduction down.
  const roundsRefund=REFERENCE.refund.replace("floor(net * tier2_percent / 100)","net * tier2_percent / 100").replace("floor(net * tier3_percent / 100)","net * tier3_percent / 100")
    .replace("max(0, net - deduct - clerkage_per_passenger * passengers)","round(max(0, net - deduct - clerkage_per_passenger * passengers))");
  assert.notEqual(noLastTier,REFERENCE.refund);
  assert.notEqual(offByOne,REFERENCE.refund);
  assert.notEqual(noMinimum,REFERENCE.refund);
  assert.equal(roundsRefund.match(/floor|round/g).join(),"round");
  let oldAdmits=0, oldMinimumAdmits=0, oldRoundingAdmits=0;
  for(let s=1;s<=40;s++) {
    const bill=probeSet("bill",s,{cover:true}), refund=probeSet("refund",s,{cover:true});
    assert(verify(REFERENCE.bill,bill).ok && verify(REFERENCE.refund,refund).ok,"seed "+s);
    assert(!verify(sloppySlab,bill).ok,"slab error admitted, seed "+s);
    assert(!verify(noLastTier,refund).ok,"missing tier admitted, seed "+s);
    assert(!verify(offByOne,refund).ok,"off-by-one tier admitted, seed "+s);
    assert(!verify(noMinimum,refund).ok,"missing minimum admitted, seed "+s);
    assert(!verify(roundsRefund,refund).ok,"refund rounded the wrong way admitted, seed "+s);
    if(verify(noMinimum,probeSet("refund",s)).ok) oldMinimumAdmits++;
    // A whole-rupee deduction or an exact half leaves both conventions agreeing, and that is all the current tariff prints.
    assert(verify(roundsRefund,refund.filter(c=>c.source!=="counterfactual")).ok,"seed "+s);
    if(verify(roundsRefund,probeSet("refund",s)).ok) oldRoundingAdmits++;
    // Under the current tariff no bill reaches the third slab, so a real-only suite cannot see the error.
    assert(verify(sloppySlab,bill.filter(c=>c.source!=="counterfactual")).ok,"seed "+s);
    if(verify(sloppySlab,probeSet("bill",s)).ok) oldAdmits++;
  }
  assert(oldAdmits>0,"without cover some probe sets admit the slab error");
  assert(oldMinimumAdmits>0,"without cover some probe sets admit a refund without the minimum");
  assert(oldRoundingAdmits>0,"without cover some probe sets admit a refund rounded the wrong way");
});

test("a database from the previous release gains the columns this release writes",async()=>{
  const env=fixture(async()=>({response:"ANSWER: 1"}));
  env.db.exec(`CREATE TABLE skills (id INTEGER PRIMARY KEY AUTOINCREMENT, epoch INTEGER, grp TEXT, version INTEGER,
    program TEXT, day INTEGER, status TEXT, verified TEXT, seeds TEXT, parent INTEGER, created_at TEXT)`);
  await get(env,"/api/feed?lite=1");
  const cols=env.db.prepare("PRAGMA table_info(skills)").all().map(r=>r.name);
  assert(cols.includes("form") && cols.includes("sensitivity"),cols.join(","));
});

test("the experiment client reads hosted replies, marks cut-off ones, keeps reasoning, answers repeats from its transcript and does not retry refusals",async()=>{
  const {localAI}=await import("./experiments/local_ai.mjs");
  const {mkdtempSync,rmSync,readFileSync}=await import("node:fs");
  const {tmpdir}=await import("node:os");
  const dir=mkdtempSync(tmpdir()+"/ai-"), file=dir+"/t.jsonl", runs=[], real=globalThis.fetch;
  const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json"}});
  globalThis.fetch=async(url,init)=>{
    if(String(url).startsWith("https://api.gmi-serving.com/") || String(url).startsWith("https://openrouter.ai/")) {
      runs.push(String(url));
      const {model}=JSON.parse(init.body);
      if(model==="broke/model") return json({error:{message:"Insufficient balance"}},402);
      if(model==="think/model") return json({choices:[{message:{content:"",reasoning:"weighing the tiers"},finish_reason:"length"}],usage:{prompt_tokens:9,completion_tokens:4,completion_tokens_details:{reasoning_tokens:4}}});
      return json({choices:[{message:{content:"x"},finish_reason:"length"}],usage:{prompt_tokens:9,completion_tokens:4}});
    }
    const result=String(url).endsWith("/accounts") ? [{id:"acct"}] : (runs.push(String(url)),{response:"let x = 1\nx",usage:{prompt_tokens:12,completion_tokens:5}});
    return json({success:true,errors:[],result});
  };
  try {
    const ai=localAI({transcript:file,alias:{big:"@cf/meta/llama-3.3-70b-instruct-fp8-fast"}});
    const messages=[{role:"user",content:"hi"}];
    const cut=await ai.run("big",{messages,max_tokens:6}), whole=await ai.run("big",{messages,max_tokens:100});
    assert.equal(cut.response,"let x = 1\nx");
    assert.equal(cut.finish_reason,"length");
    assert.equal(whole.finish_reason,"stop");
    assert.match(runs[0],/\/accounts\/[^/]+\/ai\/run\/@cf\/meta\/llama-3\.3-70b-instruct-fp8-fast$/);
    assert.deepEqual(await ai.run("big",{messages,max_tokens:6}),cut);
    assert.equal(runs.length,2);
    assert.equal(ai.stats.cached,1);
    const stored=readFileSync(file,"utf8").trim().split("\n").map(l=>JSON.parse(l));
    assert.deepEqual(stored.map(r=>r.model),["@cf/meta/llama-3.3-70b-instruct-fp8-fast","@cf/meta/llama-3.3-70b-instruct-fp8-fast"]);
    const gmi=await ai.run("gmi:some/model",{messages,max_tokens:4});
    assert.equal(gmi.response,"x");
    assert.equal(gmi.finish_reason,"length");
    assert.equal(runs.at(-1),"https://api.gmi-serving.com/v1/chat/completions");
    await ai.run("or:some/model:free",{messages,max_tokens:4});
    assert.equal(runs.at(-1),"https://openrouter.ai/api/v1/chat/completions");
    // A reasoning model that thinks past its budget answers nothing; its thinking is kept to show why.
    assert.equal((await ai.run("or:think/model",{messages,max_tokens:4})).response,"");
    assert.equal(readFileSync(file,"utf8").trim().split("\n").map(l=>JSON.parse(l)).at(-1).reasoning,"weighing the tiers");
    const before=runs.length, t0=Date.now();
    await assert.rejects(ai.run("gmi:broke/model",{messages,max_tokens:4}),/402: Insufficient balance/);
    assert.equal(runs.length-before,1);
    assert(Date.now()-t0<1000);
  } finally { globalThis.fetch=real; rmSync(dir,{recursive:true,force:true}); }
});

test("one proposal per day carries the last matching counterexample into the next prompt",async()=>{
  const seen=new Set(),repaired=[];
  const env=fixture(async(_,o)=>{
    const p=o.messages[1].content;
    if(!p.includes("<program>")) return {response:"ANSWER: 1"};
    const g=groupIn(p);
    if(seen.has(g) && p.includes("Your previous program:") && p.includes("but produced 0.")) {
      repaired.push(g);
      return {response:"<program>"+REFERENCE[g]+"</program>"};
    }
    seen.add(g);
    return {response:"<program>0</program>"};
  });
  env.FORGE_ROUNDS="1";
  await step(env,8);
  assert(repaired.includes("refund") && repaired.includes("balance"));
  const f=await feed(env);
  assert(f.brain.forge.every(x=>x.round===1));
  assert(f.brain.forge.some(x=>x.ok && x.detail.feedbackDay<x.day && x.detail.feedbackDay));
});

test("issued bills keep their tariff across policy changes and settlement",()=>{
  const w=createWorld(2026),paid=new Map();
  let checked=0;
  for(let day=1;day<=230;day++){
    advance(w,true);
    for(const [,,v,k,ref] of w.life.flows) if(k==="bill") paid.set(Number(ref),v);
    for(const b of w.bills) if(b.paid && Math.floor(b.day/45)!==Math.floor(w.day/45)) {
      const r={...w.rules,...b.tariff};
      const t=renderCase({kind:"bill",p:{...b,payDay:b.paid},rules:r},"hi");
      assert.equal(t.truth,paid.get(b.no));
      checked++;
    }
    const t=makeTask(w,"bill");
    if(t && t.p.payDay===t.p.paid) assert.equal(t.truth,paid.get(t.p.no));
  }
  assert(checked>500);
});

test("posted adjustments reflect direction, magnitude and available funds",()=>{
  const w=createWorld(2026);advance(w,true);
  for(const [kind,parsed,want] of [["refund",2701,1],["refund",3360,660],["bill",3360,-660],["water",2600,100],["balance",99999,10000],["bill",-1,0]]) {
    const town=structuredClone(w), t={kind,truth:2700,record:"test"}, before=town.bal.C0;
    const result=resolve(town,0,0,t,parsed);
    assert.equal(result.adjustment,want);
    assert.equal(town.bal.C0,before+want-result.cost);
    assert(auditWorld(town).conserved);
  }
  const none=structuredClone(w);
  assert.equal(resolve(none,0,null,{kind:"bill"},999).cost,0);
  assert.deepEqual(w,none);
});

test("playground rejects the flat-minimum error missed by the original 84 checks",async()=>{
  const program=REFERENCE.refund.replaceAll(/max\(flat, (floor\([^)]+\))\)/g,"$1");
  assert(verify(program,probeSet("refund",10)).ok);
  const r=await worker.fetch(new Request("https://town.test/api/verify",{method:"POST",body:JSON.stringify({group:"refund",seed:10,program})}),fixture());
  const data=await r.json();
  assert(!data.ok && data.total>84 && data.counterexample.source==="counterfactual");
});

test("old checks survive new policies and every task has a chance of a matched baseline",async()=>{
  const env=fixture(async(_,o)=>{
    const p=o.messages[1].content;
    if(p.includes("Copy values from the document")) return {response:oracleRead(p)};
    if(p.includes("<program>")) {
      const g=groupIn(p);
      const program=g==="refund" && !p.includes("current library program")?REFERENCE[g].replace(" - clerkage_per_passenger * passengers",""):REFERENCE[g];
      return {response:"<program>"+program+"</program>"};
    }
    return {response:"ANSWER: 1"};
  });
  env.FORGE_ROUNDS="1";
  await step(env,10);
  const read=()=>env.db.prepare("SELECT cases_json FROM skill_checks WHERE grp='refund' AND version=1").get().cases_json;
  const saved=read();
  for(let day=11;day<=135;day++)await cycle(env,"hour-"+day);
  const f=await feed(env);
  assert.equal(read(),saved);
  const upgraded=f.brain.forge.find(r=>r.grp==="refund" && r.ok && r.day>=90);
  assert(upgraded);
  assert.equal(upgraded.detail.cases.saved,JSON.parse(saved).length);
  assert(verify(upgraded.program,JSON.parse(saved)).ok);
  for(const g of ["refund","balance","bill","water"])assert(f.curve.some(r=>r.kind===g&&r.route==="skill"&&r.plain!=null),g);
});

test("a fallback answer is excluded from a different primary model's pair",async()=>{
  const env=fixture(async(model,o)=>{
    const p=o.messages[1].content;
    if(p.includes("<program>")) return {response:"<program>"+REFERENCE[groupIn(p)]+"</program>"};
    if(p.includes("Copy values from the document"))return {response:oracleRead(p)};
    if(model==="primary")throw Error("unavailable");
    return {response:"ANSWER: 0"};
  });
  Object.assign(env,{MODEL:"primary",FALLBACK_MODELS:"secondary"});
  await step(env,8);
  const f=await feed(env,40);
  assert(f.items.some(r=>r.comparisons.plain?.excluded==="different model"));
  assert(f.curve.filter(r=>r.route==="skill").every(r=>r.plain==null));
});

test("unresolved experiments cannot count as refutations",()=>{
  const open=[{id:1,day:1,params:{grp:"bill",lang:"hi",field:"units"},family:"misread",target:6}];
  const trial=wrong_control=>({hypothesis:1,wrong_lang:[],wrong_control});
  const check=experiments=>labStep({open,obs:[],day:45,experiments}).decisions[0].status;
  assert.equal(check(Array.from({length:40},()=>trial([]))),"inconclusive");
  assert.equal(check(Array.from({length:6},()=>trial(["units"]))),"refuted");
});

test("households learn and trade under elected rules without breaking the books",()=>{
  const a=createWorld(32),b=createWorld(32);
  for(const w of [a,b])for(let d=0;d<410;d++)advance(w,true);
  assert.deepEqual(a,b);
  const s=a.life.community;
  assert(s.births && s.elections>12 && s.trades>0 && s.exchanges>0);
  assert(a.citizens.every(c=>c.mind.turns>10 && c.mind.memory.length<=5));
  assert(s.districts.every(d=>d.votes>0 && d.fund>=0));
  assert.equal(s.population,a.citizens.length+s.births-s.deaths);
  assert(auditWorld(a).conserved);
});

test("independent towns compete for contracts and conserve aggregate trade",async()=>{
  const {compete}=await import("./experiments/towns.mjs");
  const ranking=compete({count:4,days:90});
  assert(ranking.some(t=>t.sold>0));
  assert.equal(ranking.reduce((n,t)=>n+t.net,0),0);
  assert.equal(ranking.reduce((n,t)=>n+t.bought-t.sold,0),0);
});

test("plans use experience, compare alternatives and survive a restart",async()=>{
  const {advanceRegion}=await import("./region.js");
  const w=createWorld(732);
  for(let i=0;i<55;i++)advanceRegion(w);
  const s=w.life.community.learning;
  assert(s.paired>0 && s.active>0 && s.frozen>0 && s.n>s.paired);
  assert(w.citizens.some(c=>c.mind.adoptions>0));
  assert(w.citizens.some(c=>c.mind.decision.top[0].source==="Recombined" || c.mind.repertoire.length>1));
  for(const {mind:m} of w.citizens) {
    assert(m.repertoire.length<=4 && m.memory.length<=5 && m.energy>=0 && m.energy<=100);
    assert.equal(m.decision.day,w.day);
    assert(m.decision.count>=7 && m.decision.count<=13);
    const [a,b,c]=m.decision.top;
    assert(a.score>=b.score && b.score>=c.score);
    assert.equal(m.policy.give,a.give);
  }
  const next=JSON.parse(JSON.stringify(w));
  advanceRegion(w);advanceRegion(next);
  assert.deepEqual(next,w);
  assert(auditWorld(w).checks.region);
});

test("a better learned forecast changes a choice without changing the market",async()=>{
  const {decide}=await import("./agency.js");
  const a=createWorld(2201);
  advance(a,true);
  const b=structuredClone(a);
  for(const [w,job] of [[a,1],[b,4]]) {
    const m=w.citizens[0].mind;
    m.energy=100;
    m.preferences=[12,3,3,3,3,3];
    for(const [i,r] of m.model.entries()) r.splice(0,4,40,i===job?80:-80,0,0);
    decide(w);
  }
  assert.equal(a.citizens[0].job,"Teacher");
  assert.equal(b.citizens[0].job,"Electrician");
  assert.deepEqual(a.bal,b.bal);
  assert.deepEqual(a.rng,b.rng);
});

test("a family can ask willing neighbours for surplus without taking their dinner",async()=>{
  const {share}=await import("./community.js");
  const w=createWorld(320);advance(w,true);
  const [a,b]=w.citizens;
  for(const c of w.citizens) c.mind.policy.give=0;
  a.food=1;
  a.mind.family=[{health:94},{health:88}];
  b.food=3;b.mind.family=[{health:90}];
  share(w);
  assert.equal(a.food,1);
  b.mind.policy.give=2;
  share(w);
  assert.equal(a.food,2);assert.equal(b.food,2);
  assert(a.mind.ties[b.i]>0);
});

test("the live region joins in place and settles once with an isolated reference",async()=>{
  const env=fixture(async()=>{throw Error("offline")});
  await step(env,3);
  const before=await feed(env);
  env.REGION="1";
  assert((await feed(env)).town.regionPending);
  for(let i=4;i<=28;i++) await cycle(env,"hour-"+i);
  const f=await feed(env);
  assert.equal(f.history[2].digest,before.town.digest);
  assert.equal(f.town.region.length,3);
  assert.equal(f.town.region[0].since,4);
  assert(f.town.checks.region && f.town.checks.trade && f.history.at(-1).protocol.regional);
  assert.deepEqual(f.town.region,(await get(env,"/api/day?day=28")).region);
  const {state}=env.db.prepare("SELECT state FROM world WHERE id=?").get(EPOCH);
  assert(Buffer.byteLength(state)<1200000);
  const w=JSON.parse(state);
  assert.deepEqual(w.neighbours,w.control.neighbours);
  assert((await cycle(env,"hour-28")).skipped);
  assert.equal(env.db.prepare("SELECT state FROM world WHERE id=?").get(EPOCH).state,state);
  w.neighbours[0].life.port.net++;
  assert(!auditWorld(w).conserved);
  assert(auditWorld(w.control).conserved);
});

test("market orders match the cheapest offer, respect liquidity and reject broken receipts",async()=>{
  const {advanceRegion,clearMarket}=await import("./region.js");
  const w=createWorld(735);advanceRegion(w);
  const [a,b]=w.neighbours;
  for(const t of [w,a,b]) {
    const l=t.life;
    for(const c of t.citizens) c.mind.policy.store=1;
    l.port.buffer=10;
    const stock=t===w?0:100;
    l.produced+=stock-l.stock;
    l.stock=stock;
    l.port.margin=t===a?0:9;
  }
  w.bal["@EMPLOYER"]+=w.bal.MARKET-29;w.bal.MARKET=29;
  clearMarket([w,a,b]);
  assert.deepEqual(w.life.port.orders,[{partner:a.life.port.name,portions:2,price:14}]);
  assert.equal(w.bal.MARKET,1);
  assert(auditWorld(w).conserved);
  a.life.port.orders[0].price++;
  assert(!auditWorld(w).conserved);
});

test("frozen pay models and adaptive agents share a checkpoint without future observations",async()=>{
  const {evaluate}=await import("./experiments/learning.mjs");
  const e=evaluate({days:90,seeds:2,first:324});
  for(const {adaptive,frozen} of e.pairs) {
    assert.equal(frozen.mae,frozen.checkpointMae);
    assert(adaptive.shifts>0 && adaptive.mae!==adaptive.checkpointMae);
  }
  assert.throws(()=>evaluate({days:45}),/Invalid/);
});

test("long-term desk evidence uses later, same-model pairs and keeps revisions on the same clock",async()=>{
  const env=fixture();await feed(env);
  for(const [day,status] of [[5,"retired"],[83,"active"]])
    env.db.prepare("INSERT INTO skills(epoch,grp,day,status,verified) VALUES(?,?,?,?,?)").run(EPOCH,"refund",day,status,"{}");
  const insert=env.db.prepare("INSERT INTO tasks(epoch,day,kind,reward,model,taught,created_at) VALUES(?,?,?,?,?,?,'fixture')");
  for(const [day,kind,r,alt,model="primary"] of [[5,"refund",1,0],[6,"refund",0,1],[50,"refund",1,0],[51,"refund",1,1],
    [96,"refund",1,0],[97,"refund",1,0,"fallback"],[97,"refund",null,0],[99,"canary_refund",1,0],[100,"refund",0,null]]) {
    insert.run(EPOCH,day,kind,r,"primary",JSON.stringify({route:"skill",comparisons:{plain:{model,reward:alt}}}));
  }
  const f=await feed(env);
  assert.deepEqual(f.brain.cohorts.map(x=>[x.period,x.n,x.wins,x.losses]),[[1,2,1,1],[2,1,0,0],[3,1,1,0]]);
});

import assert from "node:assert/strict";
import test from "node:test";
import worker, {createWorld, stepDay, cycle, feed, teach, probes, summarize, digest} from "./worker.js";
import {fingerprint, renderCase, auditWorld} from "./kernel.js";
import {advance, resolve, snapshot} from "./society.js";
import {fixture} from "./test_db.mjs";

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
  assert(f.items.every(t=>t.parsed==="42" && t.truncated));
  assert(opts.every(o=>o.max_tokens===500 && o.temperature===0));
  assert(opts.some(o=>o.messages[1].content.includes("Verified example")));
  const saved=env.db.prepare("SELECT state FROM world WHERE id=3").get();
  assert.equal(f.town.digest,await fingerprint({version:4,state:JSON.parse(saved.state)}));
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
  env.db.prepare("INSERT INTO world VALUES(?,?,?,?)").run(3,JSON.stringify(legacy),15,"2026-12-10");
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

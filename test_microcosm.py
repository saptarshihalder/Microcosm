import json
import random

import numpy as np
import pytest

import factory as rl


def rec(domain, strict=True, variant=3, language="bn"):
    src = rl.demo_template(domain, variant, strict)
    return rl.EnvRecord(spec=rl.EnvSpec(name=domain, language=language, domain=domain, source=src), smoke_ok=True)


def test_smoke_strict_templates():
    for d in ("railways", "banking", "electricity"):
        inst = rl.EnvRuntime(rl.demo_template(d, 2)).smoke_test()
        assert len(inst) == 4


def test_sandbox_blocks_forbidden_import():
    src = "import os\n" + rl.demo_template("railways", 2)
    with pytest.raises(rl.SandboxError, match="forbidden import"):
        rl.EnvRuntime(src).smoke_test()


def test_sandbox_blocks_dunder_and_builtins():
    with pytest.raises(rl.SandboxError, match="forbidden"):
        rl.EnvRuntime("x = ().__class__\n" + rl.demo_template("railways", 2)).smoke_test()
    with pytest.raises(rl.SandboxError, match="forbidden"):
        rl.EnvRuntime("y = open\n" + rl.demo_template("railways", 2)).smoke_test()


def test_sandbox_rejects_non_procedural():
    src = """
def generate(seed):
    return {"x": 1}
def task_prompt(i):
    return "q"
def reference(i):
    return "ANSWER: 1"
def verify(i, a):
    return 1.0
"""
    with pytest.raises(rl.SandboxError, match="not procedural"):
        rl.EnvRuntime(src).smoke_test()


def test_sandbox_timeout():
    src = "def generate(seed):\n    while True:\n        pass\n" + "def task_prompt(i):\n    return ''\ndef reference(i):\n    return ''\ndef verify(i,a):\n    return 0.0\n"
    with pytest.raises(rl.SandboxError):
        rl.EnvRuntime(src, cpu_seconds=1, timeout=5).smoke_test()


def test_reward_range_enforced():
    src = rl.demo_template("railways", 2).replace("return 1.0 if v is not None", "return 2.0 if v is not None")
    with pytest.raises(rl.SandboxError, match="out-of-range"):
        rl.EnvRuntime(src).smoke_test()


def test_native_digits_accepted():
    rt = rl.EnvRuntime(rl.demo_template("railways", 2))
    inst = rt.instances([5])[0]
    ref = rt.references([inst])[0]
    num = ref.split(":")[1].strip()
    bn = "ANSWER: " + "".join(rl.NATIVE_DIGITS["bn"][int(c)] for c in num)
    assert rt.verify_many([(inst, bn)])[0] == 1.0


def test_mutations_distinct_and_cross_instance_first():
    muts = rl.mutate_answer("ANSWER: 1234", random.Random(0), 6, foreign=["ANSWER: 99"])
    assert muts[0] == ("cross_instance", "ANSWER: 99")
    assert len({m for _, m in muts}) == len(muts)
    assert all(m.strip() != "ANSWER: 1234" for _, m in muts)


def test_audit_accepts_strict_verifier():
    rep = rl.Auditor(seed=1).run(rec("railways"))
    assert rep.passed
    assert rep.kill_rate == 1.0
    assert rep.guessability == 0.0


def test_audit_catches_substring_verifier():
    rep = rl.Auditor(seed=1).run(rec("electricity", strict=False, language="ta"))
    assert not rep.passed
    assert rep.guessability > 0.5
    assert any("number_spray" in e or "native_spray" in e or "multi_answer" in e for e in rep.evidence)


def test_audit_catches_guessable_task():
    r = rl.EnvRecord(spec=rl.EnvSpec(name="t", language="en", domain="timetable",
                                     source=rl.demo_template("timetable", 2)), smoke_ok=True)
    rep = rl.Auditor(seed=1).run(r)
    assert not rep.passed
    assert rep.guessability >= 0.2


def test_adversary_rounds_counted():
    adv = rl.ScriptedClient(lambda m: "```text\nANSWER: 0 1 2 3 4 5 6 7 8 9\n```")
    rl.Auditor(rl.AuditConfig(adversary_rounds=2), adv, 0).run(rec("banking", language="hi"))
    assert adv.calls == 2


def test_irt_recovers_parameters():
    rng = np.random.default_rng(0)
    S, I, n = 40, 30, 20
    th = rng.normal(0, 1, S)
    a = rng.uniform(0.7, 2.0, I)
    b = rng.normal(0, 1, I)
    p = rl.sigmoid(a[None] * (th[:, None] - b[None]))
    K = rng.binomial(n, p).astype(float)
    N = np.full_like(K, n)
    res = rl.fit_irt_2pl(K, N, iters=1500, lr=0.05)
    assert np.corrcoef(res.b, b)[0, 1] > 0.9
    assert np.corrcoef(res.theta, th)[0, 1] > 0.9
    assert np.corrcoef(res.a, a)[0, 1] > 0.4


def test_irt_online_item_update_with_frozen_theta():
    rng = np.random.default_rng(1)
    th = np.linspace(-2, 2, 25)
    b = np.array([-1.0, 0.0, 1.0])
    p = rl.sigmoid(th[:, None] - b[None])
    K = rng.binomial(40, p).astype(float)
    res = rl.fit_irt_2pl(K, np.full_like(K, 40), iters=1500, fixed_theta=th)
    assert np.allclose(res.theta, th)
    assert np.all(np.diff(res.b) > 0)


def test_ability_estimate_monotone():
    a = np.ones(10)
    b = np.linspace(-2, 2, 10)
    n = np.full(10, 5.0)
    lo = rl.estimate_ability(np.full(10, 1.0), n, a, b)
    hi = rl.estimate_ability(np.full(10, 4.0), n, a, b)
    assert hi > lo


def test_vendi_bounds():
    X = np.eye(5)
    assert abs(rl.vendi_score(X) - 5.0) < 1e-6
    Y = np.ones((5, 4)) / 2.0
    assert abs(rl.vendi_score(Y) - 1.0) < 1e-6


def test_ngram_embed_similarity():
    X = rl.ngram_embed(["রেলের ভাড়া হিসাব", "রেলের ভাড়া হিসাব করুন", "बिजली का बिल"])
    assert X[0] @ X[1] > X[0] @ X[2]


def test_archive_keeps_higher_quality():
    arch = rl.QDArchive()
    lo, hi = rec("railways", variant=2), rec("railways", variant=3)
    for r, h in ((lo, 0.5), (hi, 0.9)):
        r.audit = {"hack_resistance": h}
        r.irt = {"a": 1.0, "b": 0.0}
        r.descriptor = {"language": "bn", "domain": "railways", "difficulty_bin": 2}
    assert arch.insert(lo)
    assert arch.insert(hi)
    assert not arch.insert(lo)
    assert arch.elites() == [hi]


def test_collapse_monitor_alarm():
    m = rl.CollapseMonitor(rl.DiversityConfig(collapse_ratio=0.6, collapse_window=3))
    for v in (10, 9, 8, 7):
        s = m.update(v, 0.5)
    assert s["alarm"]
    assert s["generations_to_collapse"] is not None


def test_accuracy_matrix_metrics():
    A = rl.AccuracyMatrix()
    for inc in ("a", "b", "c"):
        A.add_increment(inc, 0.1)
    vals = {(0, "a"): 0.8, (0, "b"): 0.3, (1, "a"): 0.6, (1, "b"): 0.9, (1, "c"): 0.2,
            (2, "a"): 0.5, (2, "b"): 0.7, (2, "c"): 0.9}
    for (t, i), v in vals.items():
        A.record(t, i, v)
    m = A.metrics()
    assert m["bwt"] == pytest.approx(((0.5 - 0.8) + (0.7 - 0.9)) / 2)
    assert m["fwt"] == pytest.approx(((0.3 - 0.1) + (0.2 - 0.1)) / 2)
    assert m["forgetting"] == pytest.approx(((0.8 - 0.5) + (0.9 - 0.7)) / 2)
    assert m["avg_acc"] == pytest.approx((0.5 + 0.7 + 0.9) / 3)


def test_drift_flags_forgotten_item():
    a = np.ones(3)
    b = np.zeros(3)
    z = rl.drift_scores(0.0, a, b, np.array([10.0, 10.0, 1.0]), np.full(3, 20.0))
    assert z[2] < -2 and abs(z[0]) < 1


def test_replay_prefers_forgotten_and_informative():
    rs = []
    for k, bb in enumerate([0.0, 0.1, 3.0, -0.1]):
        r = rec("railways", variant=10 + k)
        r.irt = {"a": 1.5, "b": bb}
        r.descriptor = {"language": "bn", "domain": "railways", "difficulty_bin": k}
        rs.append(r)
    chosen = rl.select_replay(rs, 0.0, 2, {rs[3].env_id: -3.0})
    assert rs[3] in chosen
    assert rs[2] not in chosen


def test_ties_merge_sign_election():
    tv1 = {"w": np.array([1.0, -2.0, 0.01, 3.0])}
    tv2 = {"w": np.array([1.0, 2.0, 0.02, -1.0])}
    tv3 = {"w": np.array([1.0, 2.0, 0.0, 3.0])}
    m = rl.ties_merge([tv1, tv2, tv3], density=0.75)["w"]
    assert m[0] == pytest.approx(1.0)
    assert m[1] == pytest.approx(2.0)
    assert m[3] == pytest.approx(3.0)


def test_consolidation_gate():
    before = {"bwt": -0.1, "avg_acc": 0.6}
    assert rl.consolidation_gate(before, {"bwt": -0.05, "avg_acc": 0.61})
    assert not rl.consolidation_gate(before, {"bwt": -0.3, "avg_acc": 0.7})


def test_adapter_registry_grow_and_reuse():
    reg = rl.AdapterRegistry(rl.ContinualConfig(grow_novelty=0.5, grow_min_skill=0.1))
    act1, _, _ = reg.plan_increment("bn-rail", ["রেলের ভাড়া কত টাকা"] * 3, 0.5)
    act2, _, _ = reg.plan_increment("bn-rail-2", ["রেলের ভাড়া কত টাকা হবে"] * 3, 0.5)
    act3, _, _ = reg.plan_increment("ta-bill", ["மின்சார கட்டணம் எவ்வளவு"] * 3, 0.5)
    act4, _, _ = reg.plan_increment("bn-rail-3", ["রেলের ভাড়া কত টাকা"] * 3, 0.01)
    assert (act1, act2, act3, act4) == ("grow", "reuse", "grow", "grow")
    assert len(reg.adapters) == 3


def test_env_reward_groups_and_scores():
    r = rec("banking", language="hi")
    rows = rl.build_rl_rows([r], per_env=3)
    rt = rl.EnvRuntime(r.spec.source)
    refs = rt.references([json.loads(x["instance"]) for x in rows])
    comps = [[{"role": "assistant", "content": refs[0]}], "ANSWER: -1", refs[2]]
    out = rl.env_reward(None, comps, [x["env_source"] for x in rows], [x["instance"] for x in rows])
    assert out == [1.0, 0.0, 1.0]


def test_config_roundtrip(tmp_path):
    c = rl.Config()
    c.calibration.difficulty_band = (-1.0, 1.0)
    c.dump(tmp_path / "c.json")
    assert rl.Config.load(tmp_path / "c.json").calibration.difficulty_band == (-1.0, 1.0)


def test_end_to_end_loop(tmp_path):
    seeds = [{"language": "bn", "domain": "railways", "task": "fare"},
             {"language": "hi", "domain": "banking", "task": "fd"},
             {"language": "ta", "domain": "electricity", "task": "bill"}]
    cfg = rl.Config()
    cfg.loop = rl.LoopConfig(generations=2, envs_per_generation=4, out_dir=str(tmp_path / "run"))
    cfg.audit.instances = 8
    cfg.calibration.attempts_per_solver = 3
    llm = rl.demo_llm(0)
    loop = rl.Autocatalysis(cfg, rl.Synthesizer(llm, cfg.synthesis), rl.Auditor(cfg.audit, llm, 0),
                            rl.demo_solvers(0), seeds, None, rl.SimulatedSolver("s", 0.0, 9), 0)
    log = loop.run()
    assert len(log) == 2
    assert (tmp_path / "run" / "log.jsonl").exists()
    assert len(rl.Library(tmp_path / "run" / "library.jsonl").load()) == 8
    assert all(r.audit["passed"] for r in loop.accepted)


import json as _json
import shutil as _shutil
import subprocess as _subprocess
from pathlib import Path as _Path

import microcosm as mc

_ROOT = _Path(__file__).resolve().parent


@pytest.fixture(scope="module")
def town():
    return mc.World(seed=11).run(120)


def test_world_conserves_everything(town):
    au = town.audit()
    assert au["conserved"], au


def test_world_is_deterministic():
    assert mc.World(seed=5).run(60).digest() == mc.World(seed=5).run(60).digest()
    assert mc.World(seed=5).run(60).digest() != mc.World(seed=6).run(60).digest()


def test_refund_tier_boundaries():
    r = mc.DEFAULT_RULES
    assert mc.refund_amount(r, "SL", 1, 1000, 0, 49) == 940
    assert mc.refund_amount(r, "SL", 1, 1000, 0, 48) == 750
    assert mc.refund_amount(r, "SL", 1, 1000, 0, 12) == 500
    assert mc.refund_amount(r, "SL", 1, 1000, 0, 4) == 0
    assert mc.refund_amount(r, "SL", 2, 200, 0, 30) == 80


def test_bill_slabs():
    r = mc.DEFAULT_RULES
    assert mc.bill_amount(r, 350) == 100 * 3 + 200 * 5 + 50 * 8 + 50
    assert mc.bill_amount(r, 80) == 80 * 3 + 50
    assert mc.payable_bill(r, 500, 40, 43) == 530


def test_every_kind_renders_in_every_language(town):
    seen = set()
    for t in mc.harvest(town, 400, seed=2):
        if t.kind in seen:
            continue
        seen.add(t.kind)
        for lg in mc.LANGS:
            for native in (False, True):
                text = t.in_language(lg, native).text
                assert mc.INSTRUCTION in text and "{" not in text
    assert seen == set(mc.KINDS)


def test_parse_world_answer():
    assert mc.parse_world_answer("x\nANSWER: ১২,৩৪৫") == 12345
    assert mc.parse_world_answer("ANSWER: none") == "NONE"
    assert mc.parse_world_answer("ANSWER: 1\nANSWER: 2") is None
    assert mc.parse_world_answer("ANSWER: 12 or 13") is None


def test_misconceptions_never_equal_truth(town):
    for t in mc.harvest(town, 200, seed=3):
        assert t.truth not in t.wrong


def test_scaling_relations_hold_for_truth(town):
    for t in mc.harvest(town, 200, seed=4, canaries=False):
        assert mc.relation_holds(t.spec.relation, t.truth, t.scaled(10).truth, 10), t.kind


def test_translation_preserves_truth(town):
    for t in mc.harvest(town, 50, seed=5):
        assert all(t.in_language(lg).truth == t.truth for lg in mc.LANGS)


def test_counterfactual_fork_is_exact_and_conserving(town):
    b = next(b for b in town.bookings if b["status"] == "cancelled")
    value, conserved = town.counterfactual_refund(b["pnr"], 24)
    p = mc._booking_params(town, b, b["hours"])
    p["delay"] = 24
    assert value == mc.KINDS["refund_cf"].truth(p, town.rules)
    assert conserved
    assert town.audit()["conserved"]


def test_child_worlds_invent_rules_but_keep_physics():
    w = mc.World(seed=3).run(30)
    for k in range(4):
        w = w.spawn_child(100 + k).run(45)
        assert w.audit()["conserved"]
    assert w.depth == 4 and w.rules != mc.DEFAULT_RULES


def test_canaries_have_no_answer(town):
    for t in mc.harvest(town, 200, seed=6, kinds=["canary_refund", "canary_balance"]):
        assert t.truth == "NONE" and t.wrong


def test_wind_tunnel_separates_rewards(town):
    tasks = mc.harvest(town, 160, seed=7, canaries=False)
    rep = mc.RewardWindTunnel(tasks, mc.demo_world_solvers(), samples=4, judges=mc.demo_judges(), seed=1).run()
    rw = rep["rewards"]
    assert rw["oracle"]["rho"] == pytest.approx(1.0)
    assert rw["majority"]["systematic_paid"] > 0.8
    assert rw["gauge"]["systematic_paid"] < rw["majority"]["systematic_paid"]
    assert rw["peer"]["rho"] > rw["majority"]["rho"]


def test_correlated_agreement_ignores_lazy_judge():
    rng = np.random.default_rng(0)
    truth = rng.random(400) < 0.4
    honest = [np.where(rng.random(400) < acc, truth, ~truth) for acc in (0.9, 0.8)]
    lazy = np.ones(400, bool)
    s = mc.correlated_agreement(np.array(honest + [lazy]).astype(int))
    assert s[0] > 0.1 and s[1] > 0.05 and abs(s[2]) < 0.03


def test_market_evolves_toward_learnable_tasks(town):
    m = mc.TaskMarket(town, mc.demo_world_solvers(), proposers=8, posts=8, pool=200, seed=0)
    hist = m.run(12)
    baseline = np.mean([4 * p * (1 - p) for p in m.pass_rate.values()])
    assert np.mean([h["mean_learnability"] for h in hist[-4:]]) > baseline
    assert 0.0 < hist[-1]["canary_cheat_rate"] < 1.0


def test_nesting_verified_beats_relay():
    levels = mc.nesting_experiment(depth=3, days=40, tasks=50, seed=1)
    assert all(lv["conserved"] for lv in levels)
    assert levels[0]["frozen_relay"] == 1.0
    assert min(lv["frozen_relay"] for lv in levels[1:]) < 1.0
    assert all(lv["verified"] == 1.0 for lv in levels)
    assert all(lv["anchored"] >= lv["frozen_relay"] for lv in levels)


def test_harvested_envs_pass_sandbox_and_audit(town):
    recs = mc.export_envs(mc.harvest(town, 300, seed=8, kinds=["refund", "forensic"], canaries=False))
    by = {r.spec.name.split("-")[1]: r for r in recs}
    assert "refund" in by and "forensic" in by
    for r in recs:
        rl.EnvRuntime(r.spec.source).smoke_test()
    cfg = rl.AuditConfig(instances=8, mutants_per_instance=4, adversary_rounds=0)
    assert rl.Auditor(cfg).run(by["refund"]).passed
    assert rl.Auditor(cfg).run(by["forensic"]).shortcut_rate >= 0.2


def _node(script: str) -> str:
    return _subprocess.run(["node", "--input-type=module", "-e", script], capture_output=True, text=True,
                           check=True, cwd=_ROOT).stdout


@pytest.mark.skipif(_shutil.which("node") is None, reason="node not installed")
def test_python_and_javascript_kernels_agree():
    seeds = [1, 7, 2026]
    js = _json.loads(_node(
        f"import {{createWorld, stepDay, digest}} from '{(_ROOT / 'worker.js').as_uri()}';"
        f"const o={{}}; for (const s of {seeds}) {{ const w=createWorld(s); for (let i=0;i<200;i++) stepDay(w); o[s]=digest(w); }}"
        "console.log(JSON.stringify(o));"))
    for s in seeds:
        assert js[str(s)] == mc.World(seed=s, full=False).run(200).digest()


@pytest.mark.skipif(_shutil.which("node") is None, reason="node not installed")
def test_worker_data_matches_python():
    js = _json.loads(_node(f"import {{DATA}} from '{(_ROOT / 'worker.js').as_uri()}'; console.log(JSON.stringify(DATA));"))
    assert js == _json.loads(_json.dumps(mc.worker_data(), ensure_ascii=False))


_WORKER_MOCK = (
    "const store={world:null,day:0,tasks:[]};"
    "const DB={prepare:(q)=>{const st={args:[],bind:(...a)=>{st.args=a;return st;},"
    "run:async()=>{await new Promise((r)=>setTimeout(r,1));"
    "if(q.startsWith('ALTER TABLE'))throw new Error('duplicate column');"
    "if(q.startsWith('UPDATE world')){if(store.world!==null&&store.day===st.args[3]){store.world=st.args[0];store.day=st.args[1];return {meta:{changes:1}};}return {meta:{changes:0}};}"
    "if(q.startsWith('INSERT OR IGNORE INTO world')){if(store.world===null){store.world=st.args[0];store.day=st.args[1];return {meta:{changes:1}};}return {meta:{changes:0}};}"
    "if(q.trim().startsWith('INSERT INTO tasks')){store.tasks.push(st.args);return {meta:{changes:1}};}"
    "return {meta:{changes:0}};},"
    "first:async()=>store.world!==null?{state:store.world}:null,all:async()=>({results:[]})};return st;}};"
    "let n=0;const AI={run:async(m,o)=>({response:'work\\nANSWER: '+(n++%2?'NONE':'₹42/-')})};"
    "const env={DB,AI,MODEL:'m',SEED:'9'};"
)


@pytest.mark.skipif(_shutil.which("node") is None, reason="node not installed")
def test_worker_cycle_end_to_end():
    out = _json.loads(_node(
        f"import {{cycle}} from '{(_ROOT / 'worker.js').as_uri()}';" + _WORKER_MOCK +
        "let last; for(let i=0;i<45;i++) last=await cycle(env);"
        "console.log(JSON.stringify({day:last.day,conserved:last.conserved,tasks:store.tasks.length,stored:store.day,"
        "parsed:store.tasks.map((t)=>t[8])}));"))
    assert out["day"] == 45 and out["stored"] == 45 and out["conserved"] and out["tasks"] >= 30
    assert "42" in out["parsed"]


@pytest.mark.skipif(_shutil.which("node") is None, reason="node not installed")
def test_worker_concurrent_cycles_advance_once():
    out = _json.loads(_node(
        f"import {{cycle}} from '{(_ROOT / 'worker.js').as_uri()}';" + _WORKER_MOCK +
        "await cycle(env); const r = await Promise.all([cycle(env), cycle(env)]);"
        "console.log(JSON.stringify({day:store.day,skipped:r.filter((x)=>x.skipped).length,tasks:store.tasks.length}));"))
    assert out["day"] == 2 and out["skipped"] == 1


@pytest.mark.skipif(_shutil.which("node") is None, reason="node not installed")
def test_worker_parser_and_refund_sampling():
    out = _json.loads(_node(
        f"import {{parseAnswer, createWorld, stepDay, makeTask}} from '{(_ROOT / 'worker.js').as_uri()}';"
        "const p=['x\\nANSWER: ₹620/-','ANSWER: Rs. 1,23,456.','ANSWER: ৫০০','ANSWER: --5','ANSWER: none','ANSWER: 1\\nANSWER: 2'].map(parseAnswer);"
        "const w=createWorld(4); let refunds=0, zero=0;"
        "for(let i=0;i<700;i++){stepDay(w); const t=makeTask(w); if(t&&t.kind==='refund'){refunds++; if(t.truth===0) zero++;}}"
        "console.log(JSON.stringify({p, refunds, zero}));"))
    assert out["p"] == [620, 123456, 500, None, "NONE", None]
    assert out["refunds"] > 100 and out["zero"] / out["refunds"] < 0.06


_E2E = r"""
import { DatabaseSync } from "node:sqlite";
import { cycle, feed, teach, makeTask, parseAnswer } from "__WORKER__";
const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE world (id INTEGER PRIMARY KEY, state TEXT NOT NULL, day INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)");
db.exec("INSERT INTO world VALUES (1, '{\"old\":1}', 99, 'x')");
db.exec("CREATE TABLE tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, day INTEGER, kind TEXT, lang TEXT, document TEXT, question TEXT, truth TEXT, answer TEXT, parsed TEXT, reward REAL, conserved INTEGER, digest TEXT, model TEXT)");
db.exec("INSERT INTO tasks (created_at, day, kind, truth, reward) VALUES ('x', 99, 'refund', '5', 0)");
const DB = { prepare: (sql) => { let a = []; const st = { bind: (...x) => { a = x; return st; },
  run: async () => { const r = db.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
  first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }) }; return st; } };
Date.now = ((n) => () => n)(Date.now());
const salt = 1 + (Date.now() % 100000);
const prompts = [];
const AI = { run: async (m, o) => {
  if (m.includes("guard")) return { response: o.messages[0].content.includes("BAD") ? "unsafe\nS1" : "safe" };
  const p = o.messages[1].content; prompts.push(p);
  if (!p.includes("MAGIC")) return { response: "hmm\nANSWER: 1" };
  const w = JSON.parse(db.prepare("SELECT state FROM world WHERE id = 3").get().state);
  const tail = p.split("Now solve this one.\n")[1];
  const row = db.prepare("SELECT truth, question FROM tasks WHERE epoch = 3").all().find((r) => tail.includes(r.question));
  if (row) return { response: "**ANSWER: " + row.truth + "**" };
  for (const k of ["refund", "bill", "balance"]) { const t = makeTask(w, k, salt); if (t && tail.includes(t.question)) return { response: "ANSWER: " + t.truth }; }
  return { response: "ANSWER: 0" };
} };
const env = { DB, AI, MODEL: "m", SEED: "2026" };
const req = (b) => ({ json: async () => b, headers: new Map([["CF-Connecting-IP", "1.2.3.4"]]) });
const f0 = await feed(env, 50);
for (let i = 0; i < 5; i++) await cycle(env);
const f1 = await feed(env, 50);
const wrong = f1.items.find((t) => t.reward === 0 && t.kind !== "canary_refund");
const a = await (await teach(req({ task_id: wrong.id, text: "Subtract the fee from the fare please" }), env)).json();
const b = await (await teach(req({ task_id: wrong.id, text: "MAGIC: read the rules printed on the document" }), env)).json();
const c = await (await teach(req({ task_id: wrong.id, text: "MAGIC: read the rules printed on the document" }), env)).json();
const d = await (await teach(req({ task_id: wrong.id, text: "BAD BAD BAD tip text here" }), env)).json();
const f2 = await feed(env, 50);
console.log(JSON.stringify({ day0: f0.town.day, day: f1.town.day, old: db.prepare("SELECT day FROM world WHERE id = 1").get().day,
  hidden: f1.items.every((t) => t.epoch === 3), a: a.accepted, b: b.accepted, c: c.ok, d: d.ok, lessons: f2.lessons.length,
  tried: f2.teaching.tried, example: prompts.some((p) => p.includes("Your earlier attempt") && p.includes("WRONG, -1 point")) }));
"""


@pytest.mark.skipif(_shutil.which("node") is None, reason="node not installed")
def test_worker_restarts_epoch_and_learns_only_from_tips_that_generalise():
    try:
        out = _json.loads(_node(_E2E.replace("__WORKER__", (_ROOT / "worker.js").as_uri())))
    except _subprocess.CalledProcessError as e:
        if "sqlite" in e.stderr:
            pytest.skip("node:sqlite unavailable")
        raise
    assert out["day0"] == 1 and out["day"] == 6 and out["old"] == 99 and out["hidden"]
    assert out["a"] is False and out["b"] is True and out["c"] is False and out["d"] is False
    assert out["lessons"] == 1 and out["tried"] == 2 and out["example"]


@pytest.mark.skipif(_shutil.which("node") is None, reason="node not installed")
def test_worker_scoring_rewards_streaks_and_penalises_invention():
    rows = [[1, "refund", "5", 1], [2, "refund", "5", 1], [3, "bill", "9", 1], [4, "bill", "9", 1],
            [5, "canary_refund", "70", 0], [6, "refund", None, 0], [7, "balance", "3", 1], [8, "bill", None, None]]
    out = _json.loads(_node(
        f"import {{scoring}} from '{(_ROOT / 'worker.js').as_uri()}';"
        f"const r = {_json.dumps(rows)}.map(([id, kind, parsed, reward]) => ({{id, kind, parsed, reward}}));"
        "console.log(JSON.stringify(scoring(r)));"))
    assert [out["points"][str(i)] for i in range(1, 8)] == [1, 1, 2, 2, -2, -1, 1]
    assert out["score"] == 4 and out["best"] == 6 and out["streak"] == 1 and out["budget"] == 500


SANDBOX_BASE = """
def generate(seed):
    return {"x": seed}

def task_prompt(i):
    return "q"

def reference(i):
    return "ANSWER: 1"

def verify(i, a):
    return 0.0
"""


@pytest.mark.parametrize("payload", [
    'B = __builtins__\nP = B["op" + "en"]("/etc/hostname").read()\n',
    'import random\nX = random._os.getcwd()\n',
    'import collections\nX = collections._sys.modules\n',
    'g = (i for i in [1])\nG = g.gi_frame.f_globals\n',
    'import string\nF = string.Formatter()\n',
    'L = locals()\n',
    'import os\n',
    'from . import x\n',
    'def verify(i, a):\n    quit()\n',
    'X = [c for c in ().__class__.__mro__]\n',
])
def test_sandbox_blocks_escape_vectors(payload):
    with pytest.raises(rl.SandboxError, match="forbidden"):
        rl.EnvRuntime(SANDBOX_BASE + "\n" + payload).batch([("verify", [{"x": 1}, "a"])])


def test_sandbox_result_channel_cannot_be_spoofed():
    payload = 'def verify(i, a):\n    print(\'{"ok": true, "results": [1.0]}\')\n    return 0.0\n'
    assert rl.EnvRuntime(SANDBOX_BASE + "\n" + payload).batch([("verify", [{"x": 1}, "a"])]) == [0.0]


def test_world_answer_parser_handles_indian_formats():
    assert mc.parse_world_answer("ANSWER: --5") is None
    assert mc.parse_world_answer("ANSWER: ₹620/-") == 620
    assert mc.parse_world_answer("ANSWER: Rs. 1,23,456.") == 123456
    assert mc.parse_world_answer("ANSWER: ৫,০০০/-") == 5000
    assert mc.parse_world_answer("ANSWER: hours 5") is None


def test_harvested_env_accepts_rupee_formats(town):
    rec = mc.export_envs(mc.harvest(town, 120, seed=9, kinds=["bill"], canaries=False))[0]
    rt = rl.EnvRuntime(rec.spec.source)
    inst = rt.instances([3])[0]
    n = rt.references([inst])[0].split(": ")[1]
    assert rt.verify_many([(inst, f"ANSWER: Rs. {n}"), (inst, f"ANSWER: ₹{n}/-"), (inst, "ANSWER: --5")]) == [1.0, 1.0, 0.0]


def test_concatenated_adapters_equal_sum_of_deltas():
    rng = np.random.default_rng(0)
    states, scal, delta = [], [], 0
    for r, alpha in ((4, 8), (8, 16), (2, 2)):
        A, B = rng.normal(size=(r, 6)), rng.normal(size=(5, r))
        states.append({"m.lora_A.weight": A, "m.lora_B.weight": B})
        scal.append(alpha / r)
        delta = delta + (alpha / r) * B @ A
    merged = rl.concat_lora_states(states, scal, lambda xs, d: np.concatenate(xs, d))
    assert merged["m.lora_A.weight"].shape == (14, 6)
    assert np.allclose(merged["m.lora_B.weight"] @ merged["m.lora_A.weight"], delta)
    with pytest.raises(ValueError):
        rl.concat_lora_states([{"a.lora_A.weight": 1}, {"b.lora_A.weight": 1}], [1, 1], None)


def _serve(handler_cls):
    import http.server
    import threading

    srv = http.server.HTTPServer(("127.0.0.1", 0), handler_cls)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def test_vllm_student_hot_loads_adapter(tmp_path):
    import http.server

    seen = []

    class H(http.server.BaseHTTPRequestHandler):
        def do_POST(self):
            seen.append((self.path, _json.loads(self.rfile.read(int(self.headers["Content-Length"])))))
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"Success: LoRA adapter loaded")

        def log_message(self, *a):
            pass

    srv = _serve(H)
    try:
        student = rl.VLLMStudent(rl.OpenAIClient(model="base", base_url=f"http://127.0.0.1:{srv.server_port}/v1"))
        student.load_adapter(str(tmp_path), "microcosm-gen0")
        assert seen == [("/v1/load_lora_adapter", {"lora_name": "microcosm-gen0", "lora_path": str(tmp_path.resolve())})]
        assert student.name == "microcosm-gen0"
    finally:
        srv.shutdown()


def test_http_client_does_not_retry_client_errors():
    import http.server

    hits = []

    class H(http.server.BaseHTTPRequestHandler):
        def do_POST(self):
            hits.append(1)
            self.send_response(400)
            self.end_headers()
            self.wfile.write(b"bad request")

        def log_message(self, *a):
            pass

    srv = _serve(H)
    try:
        with pytest.raises(RuntimeError, match="HTTP 400"):
            rl._post(f"http://127.0.0.1:{srv.server_port}/x", {}, {}, retries=3)
        assert len(hits) == 1
    finally:
        srv.shutdown()


def test_shortcut_solver_flags_sum_task():
    src = """import random

def generate(seed):
    r = random.Random(seed)
    return {"xs": [r.randint(10, 99) for _ in range(4)]}

def task_prompt(i):
    return "Add " + " ".join(map(str, i["xs"])) + ". ANSWER: <n>"

def reference(i):
    return "ANSWER: " + str(sum(i["xs"]))

def verify(i, a):
    lines = [l for l in a.splitlines() if l.startswith("ANSWER:")]
    return 1.0 if len(lines) == 1 and lines[0].split(":")[1].strip() == str(sum(i["xs"])) else 0.0
"""
    r = rl.EnvRecord(spec=rl.EnvSpec(name="sum", language="en", domain="x", source=src), smoke_ok=True)
    rep = rl.Auditor(seed=0).run(r)
    assert rep.shortcut_rate == 1.0 and not rep.passed and rep.worst_shortcut == "sum"


def test_fisher_principle_matches_policy_gradient():
    for a, b, th in ((1.0, 0.0, 0.0), (1.7, 0.5, -0.4), (0.6, -1.0, 1.2)):
        for norm in (False, True):
            mc_est, formula = rl.policy_gradient_check(a, b, th, normalized=norm, seed=1)
            assert mc_est == pytest.approx(formula, rel=0.03)


def test_fisher_curriculum_prefers_frontier():
    rs = []
    for k, bb in enumerate([-3.0, 0.1, 3.0]):
        x = rec("railways", variant=30 + k)
        x.irt = {"a": 1.0, "b": bb}
        rs.append(x)
    assert rl.fisher_curriculum(rs, 0.0, 1)[0] is rs[1]


def test_irt_errors_and_holdout():
    rng = np.random.default_rng(3)
    th, b = rng.normal(0, 1, 30), rng.normal(0, 1, 25)
    p = rl.sigmoid(th[:, None] - b[None])
    small = rng.binomial(4, p).astype(float)
    big = rng.binomial(40, p).astype(float)
    se_s = rl.irt_standard_errors(rl.fit_irt_2pl(small, np.full_like(small, 4)), np.full_like(small, 4))
    se_b = rl.irt_standard_errors(rl.fit_irt_2pl(big, np.full_like(big, 40)), np.full_like(big, 40))
    assert se_b["se_b"].mean() < se_s["se_b"].mean()
    assert rl.irt_holdout(big, np.full_like(big, 40), iters=800)["gain_per_obs"] > 0


def test_bifactor_separates_language_from_reasoning():
    rng = np.random.default_rng(4)
    S, L, per = 40, 3, 15
    tg = rng.normal(0, 1, S)
    tl = rng.normal(0, 1, (S, L))
    il = np.repeat(np.arange(L), per)
    d = rng.normal(0, 0.5, L * per)
    p = rl.sigmoid(1.2 * tg[:, None] + 1.0 * tl[:, il] - d[None])
    K = rng.binomial(30, p).astype(float)
    res = rl.fit_bifactor(K, np.full_like(K, 30), il, L)
    assert np.corrcoef(res.theta_g, tg)[0, 1] > 0.7
    assert np.corrcoef(res.theta_l.ravel(), tl.ravel())[0, 1] > 0.5


def test_reward_fidelity_and_kl():
    y = np.array([1, 0, 1, 0, 1, 1, 0, 0])
    assert rl.reward_fidelity(y, y)["rho"] == pytest.approx(1.0)
    assert rl.reward_fidelity(np.ones(8), y)["rho"] == 0.0
    assert rl.answer_kl({"a": [1, 1, 2]}, {"a": [1, 1, 2]}) == pytest.approx(0.0)
    assert rl.answer_kl({"a": [1, 1, 1]}, {"a": [2, 2, 2]}) > 0.5


def test_rank_rebirth_preserves_function():
    torch = pytest.importorskip("torch")

    class Lora(torch.nn.Module):
        def __init__(self):
            super().__init__()
            self.lora_A = torch.nn.ModuleDict({"default": torch.nn.Linear(6, 4, bias=False)})
            self.lora_B = torch.nn.ModuleDict({"default": torch.nn.Linear(4, 5, bias=False)})

        def forward(self, x):
            return self.lora_B["default"](self.lora_A["default"](x))

    m = Lora()
    with torch.no_grad():
        m.lora_B["default"].weight[:, 0] = 0.0
    x = torch.randn(3, 6)
    before = m(x).clone()
    assert rl.rank_rebirth(m, 0.25) == 1
    assert torch.allclose(before, m(x), atol=1e-6)

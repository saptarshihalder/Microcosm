import json
import random

import numpy as np
import pytest

import robolab as rl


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

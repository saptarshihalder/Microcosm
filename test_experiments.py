import json
import subprocess

import numpy as np
import pytest

import factory
import microcosm


def test_partitions_remain_disjoint_across_translations_and_training_rows():
    world = microcosm.World(seed=13).run(65)
    cases = microcosm.harvest(world, 130, seed=5, kinds=["bill"])
    envs = microcosm.export_envs(cases)
    assert len(envs) > 1
    seen = {split: {"world": set(), "case_id": set(), "prompt": set()} for split in ("train", "calibration", "eval")}
    for rec in envs:
        rt = factory.EnvRuntime(rec.spec.source)
        for split, keys in seen.items():
            for row in rt.instances(list(range(32)), split=split):
                for key, vals in keys.items():
                    vals.add(row[key])
        for row in factory.build_rl_rows([rec], per_env=2, seed_base=20000):
            assert json.loads(row["instance"])["world"] == "root:13"
    for a, b in (("train", "eval"), ("train", "calibration"), ("calibration", "eval")):
        for key in seen[a]:
            assert seen[a][key].isdisjoint(seen[b][key])


def test_signed_reward_distinguishes_inverse_and_constant():
    y = np.array([0,1,1,0,1,0])
    assert factory.reward_fidelity(1-y, y)["rho"] == pytest.approx(1)
    assert factory.reward_fidelity(1-y, y)["direction"] == -1
    assert factory.reward_fidelity(y, y)["direction"] == 1
    assert factory.reward_fidelity(0*y, y)["direction"] == 0
    assert factory.reward_fidelity(y, 0*y)["direction"] is None


def test_unsupported_scripted_pair_and_rounding():
    synth = factory.Synthesizer(factory.demo_llm())
    bad = synth.from_seed({"domain":"railways", "language":"hi", "task":"fare"})
    assert not bad.record.smoke_ok
    assert not factory.matches_script("বাংলা ভাষায় একটি প্রশ্ন", "hi")
    world = microcosm.World(seed=3).run(40)
    task = microcosm.harvest(world, 1, kinds=["balance"])[0]
    assert not microcosm.relation_holds("linear", 200, 2001, 10, task)


def test_rations_reach_their_owners_only_on_collection_day():
    world = microcosm.World(seed=0)
    for _ in range(26):
        world.run(1)
        for home in world.citizens:
            delivered = sum(n for card in world.ration if card["i"] == home["i"] for d,n in card["collections"])
            assert world.grain.bal["H"+str(home["i"])] == delivered
        assert world.audit()["collections_due"]


def test_unfunded_markets_never_record_a_partial_sale():
    world = microcosm.World(seed=2026).run(44)
    for account in ("@BUYER", "MUNI"):
        world.money.transfer(account, "@EMPLOYER", world.money.bal[account])
    world.money.transfer("@EMPLOYER", "MUNI", 15000)
    world.step()
    sales = [s for s in world.mandi if s["day"] == 45]
    assert sales
    settled = sum(sum(microcosm.mandi_split(world.rules, s["qty"], s["moisture"], s["crop"])) for s in sales)
    assert 0 < settled <= 15000
    assert world.money.bal["@BUYER"] + world.money.bal["MUNI"] == 15000 - settled
    assert world.audit()["conserved"]


def test_bank_reserves_cover_interest_when_opening_deposits():
    world = microcosm.World(seed=2026).run(14)
    world.money.transfer("@BANK", "@EMPLOYER", world.money.bal["@BANK"])
    world.step()
    assert not world.fds
    assert world.audit()["conserved"]


def test_frozen_benchmark_and_runtime_parsers_agree():
    raw = subprocess.check_output(["node","--input-type=module","-e",
        "import {refundPack} from './frozen-cases.mjs';console.log(JSON.stringify(refundPack()))"])
    cases = json.loads(raw)["cases"]
    assert len({r["id"] for r in cases}) == 80
    for label in {r["scenario"] for r in cases}:
        rows = [r for r in cases if r["scenario"] == label]
        assert len({r["expected"] for r in rows}) == 1
        assert len({r["lang"] for r in rows}) == 10
    examples = ["notes\n**ANSWER: ₹১২,৩৪৫/-**", "ANSWER: 4*5", "ANSWER: 625\nmore",
                "ANSWER: NONE", "ANSWER: 1\nANSWER: 2", "ANSWER: -20", "ANSWER: ₹1,23,456."]
    js = "import {parseAnswer} from './kernel.js';console.log(JSON.stringify(JSON.parse(process.argv[1]).map(parseAnswer)))"
    values = json.loads(subprocess.check_output(["node","--input-type=module","-e",js,json.dumps(examples)]))
    assert [microcosm.parse_world_answer(s) for s in examples] == values == [12345,None,None,"NONE",None,-20,123456]


def test_compressed_adapters_use_weight_deltas(tmp_path):
    torch = pytest.importorskip("torch")
    tensor = pytest.importorskip("safetensors.torch")
    paths = []
    for i in range(2):
        path = tmp_path / str(i)
        path.mkdir()
        (path/"adapter_config.json").write_text(json.dumps({"r":1,"lora_alpha":1}))
        tensor.save_file({"m.lora_A.weight":torch.tensor([[1.,0.]]), "m.lora_B.weight":torch.tensor([[2.],[0.]])},str(path/"adapter_model.safetensors"))
        paths.append(path)
    dest = factory.merge_lora_deltas(paths, tmp_path/"compact", 1)
    merged = tensor.load_file(dest+"/adapter_model.safetensors")
    assert torch.allclose(merged["m.lora_B.weight"] @ merged["m.lora_A.weight"], torch.tensor([[2.,0.],[0.,0.]]), atol=1e-5)


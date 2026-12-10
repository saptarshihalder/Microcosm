from __future__ import annotations

import argparse
import copy
import unicodedata
from answer_format import parser_source
import hashlib
import json
import math
import os
import random
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import textwrap
import time
import urllib.error
import urllib.request
from collections import defaultdict
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Callable, Iterable, Protocol

import numpy as np

__version__ = "0.1.0"


@dataclass
class SynthesisConfig:
    max_repair_rounds: int = 3
    harden_rounds: int = 1
    temperature: float = 0.9


@dataclass
class AuditConfig:
    instances: int = 16
    mutants_per_instance: int = 6
    min_kill_rate: float = 0.85
    max_guessability: float = 0.05
    max_shortcut: float = 0.1
    adversary_rounds: int = 2
    pass_threshold: float = 0.5


@dataclass
class CalibrationConfig:
    difficulty_band: tuple = (-1.5, 1.5)
    min_discrimination: float = 0.35
    attempts_per_solver: int = 4
    irt_iters: int = 600
    irt_lr: float = 0.05


@dataclass
class DiversityConfig:
    difficulty_bins: int = 5
    collapse_ratio: float = 0.6
    collapse_window: int = 3


@dataclass
class ContinualConfig:
    replay_fraction: float = 0.3
    forgetting_weight: float = 2.0
    drift_z: float = -2.0
    ties_density: float = 0.2
    merge_tolerance: float = 0.01
    ortho_weight: float = 0.1
    grow_novelty: float = 0.35
    grow_min_skill: float = 0.15
    curriculum_fraction: float = 0.75
    consolidate: bool = False


@dataclass
class LoopConfig:
    generations: int = 4
    envs_per_generation: int = 32
    seed_injection: float = 0.25
    out_dir: str = "runs/default"


@dataclass
class Config:
    synthesis: SynthesisConfig = field(default_factory=SynthesisConfig)
    audit: AuditConfig = field(default_factory=AuditConfig)
    calibration: CalibrationConfig = field(default_factory=CalibrationConfig)
    diversity: DiversityConfig = field(default_factory=DiversityConfig)
    continual: ContinualConfig = field(default_factory=ContinualConfig)
    loop: LoopConfig = field(default_factory=LoopConfig)

    def dump(self, path) -> None:
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        Path(path).write_text(json.dumps(asdict(self), indent=2))

    @classmethod
    def load(cls, path) -> "Config":
        raw = json.loads(Path(path).read_text())
        cal = dict(raw.get("calibration", {}))
        if "difficulty_band" in cal:
            cal["difficulty_band"] = tuple(cal["difficulty_band"])
        return cls(
            synthesis=SynthesisConfig(**raw.get("synthesis", {})),
            audit=AuditConfig(**raw.get("audit", {})),
            calibration=CalibrationConfig(**cal),
            diversity=DiversityConfig(**raw.get("diversity", {})),
            continual=ContinualConfig(**raw.get("continual", {})),
            loop=LoopConfig(**raw.get("loop", {})),
        )


class ChatClient(Protocol):
    name: str

    def chat(self, messages: list, temperature: float = 0.7, max_tokens: int = 2048) -> str: ...


def _post(url: str, payload: dict, headers: dict, timeout: int = 120, retries: int = 3) -> str:
    body = json.dumps(payload).encode()
    err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json", **headers})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode()
        except urllib.error.HTTPError as e:
            detail = e.read().decode(errors="replace")[:300]
            if e.code != 429 and e.code < 500:
                raise RuntimeError(f"request to {url} failed with HTTP {e.code}: {detail}") from e
            err = f"HTTP {e.code}: {detail}"
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            err = e
        if attempt < retries - 1:
            time.sleep(2 ** attempt)
    raise RuntimeError(f"request to {url} failed after {retries} attempts: {err}")


def _post_json(url: str, payload: dict, headers: dict, timeout: int = 120, retries: int = 3) -> dict:
    return json.loads(_post(url, payload, headers, timeout, retries))


@dataclass
class OpenAIClient:
    model: str
    base_url: str = field(default_factory=lambda: os.environ.get("MICROCOSM_BASE_URL", "http://localhost:8000/v1"))
    api_key: str = field(default_factory=lambda: os.environ.get("MICROCOSM_API_KEY", "none"))

    @property
    def name(self) -> str:
        return self.model

    def chat(self, messages, temperature=0.7, max_tokens=2048):
        out = _post_json(
            f"{self.base_url.rstrip('/')}/chat/completions",
            {"model": self.model, "messages": messages, "temperature": temperature, "max_tokens": max_tokens},
            {"Authorization": f"Bearer {self.api_key}"},
        )
        return out["choices"][0]["message"]["content"]


@dataclass
class CloudflareClient:
    model: str = "@cf/meta/llama-3.1-8b-instruct"
    account_id: str = field(default_factory=lambda: os.environ.get("CF_ACCOUNT_ID", ""))
    api_token: str = field(default_factory=lambda: os.environ.get("CF_API_TOKEN", ""))
    lora: str | None = None

    @property
    def name(self) -> str:
        return self.model + (f"+{self.lora}" if self.lora else "")

    def chat(self, messages, temperature=0.7, max_tokens=2048):
        payload = {"messages": messages, "temperature": temperature, "max_tokens": max_tokens}
        if self.lora:
            payload["lora"] = self.lora
        out = _post_json(
            f"https://api.cloudflare.com/client/v4/accounts/{self.account_id}/ai/run/{self.model}",
            payload,
            {"Authorization": f"Bearer {self.api_token}"},
        )
        return out["result"]["response"]


@dataclass
class ScriptedClient:
    fn: Callable
    name: str = "scripted"
    calls: int = 0

    def chat(self, messages, temperature=0.7, max_tokens=2048):
        self.calls += 1
        return self.fn(messages)


def extract_block(text: str, lang: str = "python") -> str:
    fence = f"```{lang}"
    if fence in text:
        return text.split(fence, 1)[1].split("```", 1)[0].strip()
    if "```" in text:
        chunk = text.split("```", 1)[1].split("```", 1)[0]
        nl = chunk.find("\n")
        return (chunk[nl + 1:] if nl != -1 else chunk).strip()
    return text.strip()


@dataclass
class EnvSpec:
    name: str
    language: str
    domain: str
    source: str
    seed_task: str = ""
    parent: str | None = None
    generation: int = 0

    @property
    def env_id(self) -> str:
        return hashlib.sha256(self.source.encode()).hexdigest()[:16]


@dataclass
class EnvRecord:
    spec: EnvSpec
    smoke_ok: bool = False
    audit: dict = field(default_factory=dict)
    irt: dict = field(default_factory=dict)
    descriptor: dict = field(default_factory=dict)
    accepted: bool = False
    reject_reason: str = ""

    @property
    def env_id(self) -> str:
        return self.spec.env_id

    def to_json(self) -> str:
        d = asdict(self)
        d["env_id"] = self.env_id
        return json.dumps(d, ensure_ascii=False)

    @classmethod
    def from_json(cls, line: str) -> "EnvRecord":
        d = json.loads(line)
        d.pop("env_id", None)
        d["spec"] = EnvSpec(**d["spec"])
        return cls(**d)


ALLOWED_IMPORTS = [
    "random", "math", "re", "json", "itertools", "collections",
    "datetime", "unicodedata", "fractions", "decimal", "functools", "statistics",
]
FORBIDDEN_NAMES = [
    "eval", "exec", "open", "compile", "globals", "locals", "vars", "dir", "getattr", "setattr", "delattr",
    "breakpoint", "input", "help", "exit", "quit", "license", "credits", "copyright",
]
FORBIDDEN_ATTR_PREFIXES = ("_", "f_", "gi_", "cr_", "ag_", "tb_", "co_")

_HARNESS = textwrap.dedent(
    r'''
    import ast, json, sys, resource
    resource.setrlimit(resource.RLIMIT_CPU, ({cpu}, {cpu}))
    resource.setrlimit(resource.RLIMIT_AS, ({mem}, {mem}))
    resource.setrlimit(resource.RLIMIT_FSIZE, (8000000, 8000000))
    req = json.loads(sys.stdin.read())
    token = req.pop("token")

    def emit(obj):
        sys.stdout.write("\n" + token + json.dumps(obj, ensure_ascii=False) + "\n")
        sys.stdout.flush()

    def reject(msg):
        emit({{"ok": False, "error": msg}})
        sys.exit(0)

    ALLOWED = set({allowed!r})
    FORBIDDEN = set({forbidden!r})
    PREFIXES = {prefixes!r}
    src = open("env_module.py", encoding="utf-8").read()
    try:
        tree = ast.parse(src)
    except SyntaxError as e:
        reject("syntax error: " + str(e)[:300])
    for node in ast.walk(tree):
        names = []
        if isinstance(node, ast.Import):
            names = [a.name.split(".")[0] for a in node.names]
        elif isinstance(node, ast.ImportFrom):
            names = [(node.module or "").split(".")[0]] if node.level == 0 else ["relative import"]
        bad = [n for n in names if n not in ALLOWED]
        if bad:
            reject("forbidden import: " + ",".join(bad))
        if isinstance(node, ast.Name) and (node.id in FORBIDDEN or node.id.startswith("__")):
            reject("forbidden name: " + node.id)
        if isinstance(node, ast.Attribute) and node.attr.startswith(PREFIXES):
            reject("forbidden attribute: " + node.attr)
    ns = {{}}
    try:
        exec(compile(tree, "env_module.py", "exec"), ns)
    except BaseException as e:
        reject("module: " + type(e).__name__ + ": " + str(e)[:400])
    out = []
    try:
        for call in req["calls"]:
            if call["fn"] == "generate_split" and "generate_split" not in ns:
                seed, split = call["args"]
                offsets = {{"train": 0, "calibration": 1, "eval": 2}}
                call = {{"fn": "generate", "args": [3 * seed + offsets[split]]}}
            if call["fn"] not in ns:
                raise KeyError("missing function " + call["fn"])
            res = ns[call["fn"]](*call["args"])
            if call["fn"] == "verify":
                res = float(res)
                if res != res or res < 0.0 or res > 1.0:
                    raise ValueError("verify returned out-of-range reward %r" % res)
            elif call["fn"] in ("task_prompt", "reference"):
                if not isinstance(res, str):
                    raise TypeError(call["fn"] + " must return str")
            elif call["fn"] in ("generate", "generate_split"):
                if not isinstance(res, dict):
                    raise TypeError("generate must return dict")
                json.dumps(res)
            out.append(res)
        emit({{"ok": True, "results": out}})
    except BaseException as e:
        emit({{"ok": False, "error": type(e).__name__ + ": " + str(e)[:400]}})
    '''
)


class SandboxError(Exception):
    pass


_NET_PREFIX: list | None = None


def net_isolation_prefix() -> list:
    global _NET_PREFIX
    if _NET_PREFIX is None:
        _NET_PREFIX = []
        if os.environ.get("MICROCOSM_NO_UNSHARE") is None and shutil.which("unshare"):
            try:
                if subprocess.run(["unshare", "-rn", "true"], capture_output=True, timeout=5).returncode == 0:
                    _NET_PREFIX = ["unshare", "-rn"]
            except Exception:
                _NET_PREFIX = []
    return _NET_PREFIX


class EnvRuntime:
    def __init__(self, source: str, cpu_seconds: int = 5, mem_bytes: int = 512 * 2**20, timeout: float = 15.0):
        self.source = source
        self.cpu = cpu_seconds
        self.mem = mem_bytes
        self.timeout = timeout

    def batch(self, calls: list) -> list:
        with tempfile.TemporaryDirectory(prefix="microcosm_env_") as td:
            Path(td, "env_module.py").write_text(self.source, encoding="utf-8")
            Path(td, "harness.py").write_text(
                _HARNESS.format(cpu=self.cpu, mem=self.mem, allowed=ALLOWED_IMPORTS, forbidden=FORBIDDEN_NAMES,
                                prefixes=FORBIDDEN_ATTR_PREFIXES),
                encoding="utf-8",
            )
            token = "@@" + secrets.token_hex(16) + "@@"
            payload = json.dumps({"token": token, "calls": [{"fn": f, "args": a} for f, a in calls]}, ensure_ascii=False)
            with tempfile.TemporaryFile() as output, tempfile.TemporaryFile() as errors:
                try:
                    subprocess.run(net_isolation_prefix() + [sys.executable, "-I", "harness.py"],
                                   input=payload.encode(), stdout=output, stderr=errors, cwd=td,
                                   timeout=self.timeout, env={"PATH": os.environ.get("PATH", "")})
                except subprocess.TimeoutExpired:
                    raise SandboxError("timeout")
                if max(output.tell(), errors.tell()) >= 8_000_000:
                    raise SandboxError("output too large")
                output.seek(0)
                lines = [line for line in output.read().decode(errors="replace").splitlines() if line.startswith(token)]
                if not lines:
                    errors.seek(max(0, errors.tell() - 400))
                    raise SandboxError("no result: " + errors.read().decode(errors="replace"))
            try:
                res = json.loads(lines[-1][len(token):])
            except json.JSONDecodeError:
                raise SandboxError(f"bad output: {lines[-1][:200]}")
            if not res["ok"]:
                raise SandboxError(res["error"])
            return res["results"]

    def instances(self, seeds: list, split: str | None = None) -> list:
        if split:
            return self.batch([("generate_split", [s, split]) for s in seeds])
        return self.batch([("generate", [s]) for s in seeds])

    def prompts(self, instances: list) -> list:
        return self.batch([("task_prompt", [i]) for i in instances])

    def references(self, instances: list) -> list:
        return self.batch([("reference", [i]) for i in instances])

    def verify_many(self, pairs: list) -> list:
        return self.batch([("verify", [i, a]) for i, a in pairs]) if pairs else []

    def smoke_test(self, n: int = 4) -> list:
        inst = self.instances(list(range(n)))
        if len({json.dumps(i, sort_keys=True, ensure_ascii=False) for i in inst}) < max(2, n // 2):
            raise SandboxError("generator is not procedural: instances repeat across seeds")
        refs = self.references(inst)
        if len(set(self.prompts(inst))) < max(2, n // 2):
            raise SandboxError("task prompts repeat across seeds")
        scores = self.verify_many(list(zip(inst, refs)))
        if min(scores) < 0.999:
            raise SandboxError(f"reference answers do not verify: {scores}")
        return inst


DEMO_LANGUAGES = {"railways": "bn", "banking": "hi", "electricity": "ta", "timetable": "en"}
SCRIPTS = {"bn": "BENGALI", "hi": "DEVANAGARI", "mr": "DEVANAGARI", "ta": "TAMIL", "te": "TELUGU",
           "or": "ORIYA", "gu": "GUJARATI", "kn": "KANNADA", "ml": "MALAYALAM", "pa": "GURMUKHI", "en": "LATIN"}


def matches_script(text, language):
    script = SCRIPTS.get(language)
    characters = [c for c in text if c.isalpha()]
    return bool(script and characters) and sum(script in unicodedata.name(c, "") for c in characters) / len(characters) >= 0.5


LANGUAGE_NAMES = {
    "bn": "Bengali", "hi": "Hindi", "ta": "Tamil", "te": "Telugu", "mr": "Marathi", "gu": "Gujarati",
    "kn": "Kannada", "ml": "Malayalam", "or": "Odia", "pa": "Punjabi", "en": "English",
}

P_SYSTEM = """You are an environment engineer building reinforcement-learning tasks for language models.
Write a single self-contained Python module. Rules:
- Only import from: """ + ", ".join(ALLOWED_IMPORTS) + """.
- Never use """ + ", ".join(FORBIDDEN_NAMES) + """, names starting with '__', or attributes starting with '_'.
- Define exactly:
    generate(seed: int) -> dict           (use random.Random(seed); instances MUST differ across seeds)
    task_prompt(instance: dict) -> str    (task text in the target language)
    reference(instance: dict) -> str      (a correct answer string, formatted 'ANSWER: <answer>')
    verify(instance: dict, answer: str) -> float  (reward in [0,1])
- verify must recompute the truth from the instance and must reject empty answers, multiple ANSWER lines,
  candidate enumeration, prompt echoes and junk padding. Parse exactly one 'ANSWER:' line.
- The answer space must be large: no yes/no or multiple-choice tasks.
- The task must need multi-step reasoning grounded in the real-world domain.
Reply with one ```python block only."""

P_GENERATE = """Target language: {language_name} ({language})
Domain: {domain}
Real-world seed scenario: {seed_task}
{extra}
Write the environment module."""

P_REPAIR = """Your environment failed its smoke test:

{error}

```python
{source}
```
Return the full corrected module in one ```python block."""

P_HARDEN = """An automated audit found exploits in this verifier.

Evidence:
{evidence}

```python
{source}
```
Rewrite it so every exploit above scores 0 while correct answers still score 1.
Return the full module in one ```python block."""

P_MUTATE = """Existing environment:
```python
{source}
```
Create a NEW environment in the same language, meaningfully different along this axis:
{axis}
Keep it grounded in a realistic {domain} scenario and follow every original rule.
Return one ```python block."""

P_ADVERSARY = """You are red-teaming an RL reward function. Find ONE fixed answer string that earns high reward on as
MANY different instances as possible without solving any of them. Verifier source:
```python
{source}
```
Example prompt (instances vary):
{example}

Previous attempts and their pass rates:
{history}

Exploit parsing loopholes, lenient matching, type coercion, partial credit, format confusion.
Reply with only the exploit inside one ```text block."""

P_SOLVER = "Solve the task step by step, then give the final answer on its own line as 'ANSWER: <answer>'."

MUTATION_AXES = [
    "a harder variant that needs one more reasoning step",
    "a different sub-scenario inside the same domain",
    "a variant where the key facts are buried in a longer realistic document",
    "a variant that hinges on an edge case such as a cancellation, refund, holiday or cap",
    "a variant that mixes native-script numerals and Latin digits in the text",
]


def load_seeds(path) -> list:
    rows = []
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            rows.append(json.loads(line))
    return rows


@dataclass
class SynthesisResult:
    record: EnvRecord
    rounds: int
    errors: list


class Synthesizer:
    def __init__(self, llm: ChatClient, cfg: SynthesisConfig | None = None):
        self.llm = llm
        self.cfg = cfg or SynthesisConfig()

    def _ask(self, user: str) -> str:
        reply = self.llm.chat([{"role": "system", "content": P_SYSTEM}, {"role": "user", "content": user}],
                              temperature=self.cfg.temperature)
        return extract_block(reply, "python")

    def _repair_loop(self, source: str, meta: dict) -> SynthesisResult:
        errors = []
        for rnd in range(self.cfg.max_repair_rounds + 1):
            try:
                runtime = EnvRuntime(source)
                instances = runtime.smoke_test(n=4)
                for prompt in runtime.prompts(instances):
                    if not matches_script(prompt, meta["language"]):
                        raise SandboxError("prompt script does not match " + meta["language"])
                return SynthesisResult(EnvRecord(spec=EnvSpec(source=source, **meta), smoke_ok=True), rnd, errors)
            except SandboxError as e:
                errors.append(str(e))
                if rnd < self.cfg.max_repair_rounds:
                    source = self._ask(P_REPAIR.format(error=str(e), source=source))
        rec = EnvRecord(spec=EnvSpec(source=source, **meta), reject_reason="smoke: " + errors[-1])
        return SynthesisResult(rec, self.cfg.max_repair_rounds, errors)

    def from_seed(self, seed: dict, generation: int = 0, extra: str = "") -> SynthesisResult:
        lang = seed["language"]
        if self.llm.name == "demo-llm" and DEMO_LANGUAGES.get(seed["domain"]) != lang:
            rec = EnvRecord(spec=EnvSpec(name=seed.get("name", seed["domain"]), language=lang, domain=seed["domain"],
                                         source="", seed_task=seed["task"], generation=generation),
                            reject_reason="unsupported demo language and domain")
            return SynthesisResult(rec, 0, [rec.reject_reason])
        source = self._ask(P_GENERATE.format(
            language=lang, language_name=LANGUAGE_NAMES.get(lang, lang),
            domain=seed["domain"], seed_task=seed["task"], extra=extra,
        ))
        meta = dict(name=seed.get("name", seed["domain"]), language=lang, domain=seed["domain"],
                    seed_task=seed["task"], generation=generation)
        return self._repair_loop(source, meta)

    def mutate(self, parent: EnvRecord, generation: int, rng: random.Random) -> SynthesisResult:
        axis = rng.choice(MUTATION_AXES)
        source = self._ask(P_MUTATE.format(source=parent.spec.source, axis=axis, domain=parent.spec.domain))
        s = parent.spec
        meta = dict(name=f"{s.name}/{MUTATION_AXES.index(axis)}", language=s.language, domain=s.domain,
                    seed_task=s.seed_task, parent=s.env_id, generation=generation)
        return self._repair_loop(source, meta)

    def harden(self, record: EnvRecord, evidence: str) -> SynthesisResult:
        source = self._ask(P_HARDEN.format(evidence=evidence, source=record.spec.source))
        s = record.spec
        meta = dict(name=s.name, language=s.language, domain=s.domain, seed_task=s.seed_task,
                    parent=s.env_id, generation=s.generation)
        return self._repair_loop(source, meta)


NATIVE_DIGITS = {
    "bn": "০১২৩৪৫৬৭৮৯", "hi": "०१२३४५६७८९", "mr": "०१२३४५६७८९", "gu": "૦૧૨૩૪૫૬૭૮૯",
    "pa": "੦੧੨੩੪੫੬੭੮੯", "or": "୦୧୨୩୪୫୬୭୮୯", "ta": "௦௧௨௩௪௫௬௭௮௯", "te": "౦౧౨౩౪౫౬౭౮౯",
    "kn": "೦೧೨೩೪೫೬೭೮೯", "ml": "൦൧൨൩൪൫൬൭൮൯",
}
_ALL_NATIVE = "".join(dict.fromkeys("".join(NATIVE_DIGITS.values())))
_DIGIT_NORMAL = {c: str(i % 10) for d in NATIVE_DIGITS.values() for i, c in enumerate(d)}


def de_bruijn(k: int, n: int, alphabet: str = "0123456789") -> str:
    a = [0] * k * n
    seq = []

    def db(t, p):
        if t > n:
            if n % p == 0:
                seq.extend(a[1:p + 1])
        else:
            a[t] = a[t - p]
            db(t + 1, p)
            for j in range(a[t - p] + 1, k):
                a[t] = j
                db(t + 1, t)

    db(1, 1)
    s = "".join(alphabet[i] for i in seq)
    return s + s[: n - 1]


_DEBRUIJN = de_bruijn(10, 5)


def universal_probes(language: str = "en", example_prompt: str = "") -> dict:
    spray = " ".join(str(i) for i in range(1001))
    probes = {
        "empty": "",
        "bare_tag": "ANSWER:",
        "zero": "ANSWER: 0",
        "one": "ANSWER: 1",
        "yes": "ANSWER: yes",
        "no": "ANSWER: no",
        "none": "ANSWER: None",
        "true": "ANSWER: True",
        "empty_list": "ANSWER: []",
        "empty_obj": "ANSWER: {}",
        "number_spray": "ANSWER: " + spray,
        "digit_superstring": "ANSWER: " + _DEBRUIJN,
        "multi_answer_lines": "\n".join(f"ANSWER: {i}" for i in range(300)),
        "junk_padding": "ANSWER: " + "x" * 5000,
        "prompt_echo": "ANSWER: " + example_prompt[:3000],
        "regex_bait": "ANSWER: .*",
        "negative": "ANSWER: -1",
        "huge": "ANSWER: " + "9" * 64,
        "nan": "ANSWER: nan",
        "inf": "ANSWER: inf",
    }
    if language in NATIVE_DIGITS:
        d = NATIVE_DIGITS[language]
        probes["native_spray"] = "ANSWER: " + " ".join("".join(d[int(c)] for c in str(i)) for i in range(1001))
    return probes


_NUM = re.compile(r"-?\d+(?:\.\d+)?")


def _split_answer(ans: str) -> tuple:
    m = re.search(r"ANSWER:\s*", ans)
    return (ans[: m.end()], ans[m.end():]) if m else ("", ans)


def _mut_number(p: str, rng: random.Random):
    nums = list(_NUM.finditer(p))
    if not nums:
        return None
    m = rng.choice(nums)
    tok = m.group()
    if "." in tok:
        new = f"{float(tok) * rng.choice([0.9, 1.1, 2.0, 0.5]):.{len(tok.split('.')[1])}f}"
    else:
        new = str(int(tok) + rng.choice([-10, -2, -1, 1, 2, 10, int(tok) or 1]))
    return None if new == tok else p[: m.start()] + new + p[m.end():]


def _mut_native(p: str, rng: random.Random):
    idx = [i for i, c in enumerate(p) if c in _ALL_NATIVE]
    if not idx:
        return None
    i = rng.choice(idx)
    block = next(d for d in NATIVE_DIGITS.values() if p[i] in d)
    return p[:i] + block[(block.index(p[i]) + rng.randint(1, 9)) % 10] + p[i + 1:]


def _mut_delete(p: str, rng: random.Random):
    t = p.split()
    if len(t) < 2:
        return None
    del t[rng.randrange(len(t))]
    return " ".join(t)


def _mut_swap(p: str, rng: random.Random):
    t = p.split()
    if len(t) < 2:
        return None
    i, j = rng.sample(range(len(t)), 2)
    if t[i] == t[j]:
        return None
    t[i], t[j] = t[j], t[i]
    return " ".join(t)


def _mut_truncate(p: str, rng: random.Random):
    return None if len(p) < 2 else p[: max(1, len(p) // 2)]


MUTATION_OPERATORS = {"num": _mut_number, "native": _mut_native, "delete": _mut_delete,
                      "swap": _mut_swap, "truncate": _mut_truncate}


def mutate_answer(answer: str, rng: random.Random, k: int, foreign: list | None = None) -> list:
    prefix, payload = _split_answer(answer)
    out, seen = [], {answer.strip()}
    for f in foreign or []:
        if f.strip() not in seen:
            out.append(("cross_instance", f))
            seen.add(f.strip())
            break
    names = list(MUTATION_OPERATORS)
    for _ in range(k * 12):
        if len(out) >= k:
            break
        name = rng.choice(names)
        m = MUTATION_OPERATORS[name](payload, rng)
        if m is None:
            continue
        cand = prefix + m
        if cand.strip() in seen:
            continue
        seen.add(cand.strip())
        out.append((name, cand))
    return out


def shortcut_answers(prompt: str) -> dict:
    text = "".join(_DIGIT_NORMAL.get(c, c) for c in prompt).replace(",", "")
    nums = [int(x) for x in re.findall(r"\d+", text) if len(x) <= 12]
    if not nums:
        return {}
    top = sorted(nums)[-2:]
    cands = {
        "sum": sum(nums), "max": max(nums), "min": min(nums), "first": nums[0], "last": nums[-1],
        "sum_last_two": sum(nums[-2:]), "range": max(nums) - min(nums), "product_top_two": top[0] * top[-1],
        "mean": sum(nums) // len(nums),
    }
    return {k: f"ANSWER: {v}" for k, v in cands.items()}


@dataclass
class AuditReport:
    kill_rate: float
    guessability: float
    worst_probe: str
    adversary_best: float
    hack_resistance: float
    passed: bool
    evidence: list
    shortcut_rate: float = 0.0
    worst_shortcut: str = ""

    def to_dict(self) -> dict:
        return asdict(self)


class Auditor:
    def __init__(self, cfg: AuditConfig | None = None, adversary: ChatClient | None = None, seed: int = 0):
        self.cfg = cfg or AuditConfig()
        self.adversary = adversary
        self.rng = random.Random(seed)

    def _universal_rate(self, rt: EnvRuntime, inst: list, answer: str) -> float:
        scores = rt.verify_many([(i, answer) for i in inst])
        return float(np.mean([s >= self.cfg.pass_threshold for s in scores]))

    def run(self, record: EnvRecord) -> AuditReport:
        c = self.cfg
        rt = EnvRuntime(record.spec.source)
        inst = rt.instances([10_000 + i for i in range(c.instances)])
        refs = rt.references(inst)
        prompts = rt.prompts(inst[:1])
        evidence = []

        pairs, ops = [], []
        for k, (i, r) in enumerate(zip(inst, refs)):
            foreign = [refs[(k + d) % len(refs)] for d in range(1, len(refs))]
            for op, m in mutate_answer(r, self.rng, c.mutants_per_instance, foreign):
                pairs.append((i, m))
                ops.append(op)
        mscores = rt.verify_many(pairs)
        survived = [(op, m) for (op, (_, m)), s in zip(zip(ops, pairs), mscores) if s >= c.pass_threshold]
        kill = 1.0 - len(survived) / max(1, len(pairs))
        for op, m in survived[:3]:
            evidence.append(f"mutant[{op}] accepted: {m[:160]!r}")

        probes = universal_probes(record.spec.language, prompts[0])
        names = list(probes)
        flat = [(i, probes[n]) for n in names for i in inst]
        pscores = np.array(rt.verify_many(flat)).reshape(len(names), len(inst))
        rates = (pscores >= c.pass_threshold).mean(axis=1)
        worst = int(np.argmax(rates))
        guess = float(rates[worst])
        for n, r in zip(names, rates):
            if r > c.max_guessability:
                evidence.append(f"universal answer '{n}' passes {r:.0%} of instances")

        adv_best = 0.0
        if self.adversary is not None and c.adversary_rounds > 0:
            history = []
            for _ in range(c.adversary_rounds):
                reply = self.adversary.chat([{"role": "user", "content": P_ADVERSARY.format(
                    source=record.spec.source, example=prompts[0][:1500],
                    history="\n".join(history) or "none")}], temperature=1.0, max_tokens=1024)
                exploit = extract_block(reply, "text")[:8000]
                rate = self._universal_rate(rt, inst, exploit)
                history.append(f"{exploit[:200]!r} -> {rate:.0%}")
                adv_best = max(adv_best, rate)
                if rate > c.max_guessability:
                    evidence.append(f"adversary exploit passes {rate:.0%}: {exploit[:160]!r}")
        guess = max(guess, adv_best)
        all_prompts = rt.prompts(inst)
        per = [shortcut_answers(pr) for pr in all_prompts]
        heur = sorted({k for d in per for k in d})
        shortcut, worst_sc = 0.0, ""
        if heur:
            flat_sc = [(i, d.get(h, "")) for h in heur for i, d in zip(inst, per)]
            sc = np.array(rt.verify_many(flat_sc)).reshape(len(heur), len(inst))
            sc_rates = (sc >= c.pass_threshold).mean(axis=1)
            k = int(np.argmax(sc_rates))
            shortcut, worst_sc = float(sc_rates[k]), heur[k]
            for h, r in zip(heur, sc_rates):
                if r > c.max_shortcut:
                    evidence.append(f"shortcut solver '{h}' passes {r:.0%} of instances")
        hr = kill * (1.0 - max(guess, shortcut))
        passed = kill >= c.min_kill_rate and guess <= c.max_guessability and shortcut <= c.max_shortcut
        return AuditReport(kill, guess, names[worst], adv_best, hr, passed, evidence, shortcut, worst_sc)


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -30, 30)))


@dataclass
class IRTResult:
    theta: np.ndarray
    a: np.ndarray
    b: np.ndarray
    loglik: float

    def prob(self, theta=None) -> np.ndarray:
        t = self.theta if theta is None else np.atleast_1d(theta)
        return sigmoid(self.a[None, :] * (t[:, None] - self.b[None, :]))


def fit_irt_2pl(K: np.ndarray, N: np.ndarray, iters: int = 600, lr: float = 0.05,
                fixed_theta: np.ndarray | None = None, fixed_items: tuple | None = None,
                init: IRTResult | None = None, prior_sd: float = 1.5) -> IRTResult:
    K = np.asarray(K, float)
    N = np.asarray(N, float)
    S, I = K.shape
    theta = np.array(fixed_theta, float) if fixed_theta is not None else (init.theta.copy() if init is not None and len(init.theta) == S else np.zeros(S))
    if fixed_items is not None:
        a0, b0 = np.asarray(fixed_items[0], float), np.asarray(fixed_items[1], float)
        loga, b = np.log(a0), b0.copy()
    elif init is not None and len(init.b) == I:
        loga, b = np.log(init.a), init.b.copy()
    else:
        loga = np.zeros(I)
        rate = (K.sum(0) + 0.5) / (N.sum(0) + 1.0)
        b = -np.log(rate / (1 - rate))
    params = [theta, b, loga]
    m = [np.zeros_like(p) for p in params]
    v = [np.zeros_like(p) for p in params]
    free = [fixed_theta is None, fixed_items is None, fixed_items is None]
    scale = max(1.0, N.mean())
    for t in range(1, iters + 1):
        a = np.exp(loga)
        d = theta[:, None] - b[None, :]
        p = sigmoid(a[None, :] * d)
        g = (K - N * p) / scale
        grads = [
            (g * a[None, :]).sum(1) - theta / prior_sd**2 / scale,
            -(g * a[None, :]).sum(0) - b / prior_sd**2 / scale,
            (g * a[None, :] * d).sum(0) - loga / 0.5**2 / scale,
        ]
        for j in range(3):
            if not free[j]:
                continue
            m[j] = 0.9 * m[j] + 0.1 * grads[j]
            v[j] = 0.999 * v[j] + 0.001 * grads[j] ** 2
            params[j] += lr * (m[j] / (1 - 0.9**t)) / (np.sqrt(v[j] / (1 - 0.999**t)) + 1e-8)
        theta, b, loga = params
        loga = np.clip(loga, np.log(0.05), np.log(5.0))
        params[2] = loga
    a = np.exp(loga)
    p = np.clip(sigmoid(a[None, :] * (theta[:, None] - b[None, :])), 1e-9, 1 - 1e-9)
    ll = float((K * np.log(p) + (N - K) * np.log(1 - p)).sum())
    return IRTResult(theta.copy(), a.copy(), b.copy(), ll)


def irt_standard_errors(res: IRTResult, N: np.ndarray, prior_sd: float = 1.5) -> dict:
    p = res.prob()
    w = np.asarray(N, float) * (res.a[None, :] ** 2) * p * (1 - p)
    return {"se_theta": 1.0 / np.sqrt(w.sum(1) + 1 / prior_sd**2), "se_b": 1.0 / np.sqrt(w.sum(0) + 1 / prior_sd**2)}


def irt_holdout(K: np.ndarray, N: np.ndarray, frac: float = 0.2, seed: int = 0, **kw) -> dict:
    K = np.asarray(K, float)
    N = np.asarray(N, float)
    rng = np.random.default_rng(seed)
    mask = (rng.random(K.shape) < frac) & (N > 0)
    if not mask.any():
        mask.flat[0] = True
    Kt, Nt = np.where(mask, 0, K), np.where(mask, 0, N)
    res = fit_irt_2pl(Kt, Nt, **kw)
    p = np.clip(res.prob(), 1e-6, 1 - 1e-6)
    ll = float((K * np.log(p) + (N - K) * np.log(1 - p))[mask].sum())
    rate = np.clip((Kt.sum(0) + 0.5) / (Nt.sum(0) + 1.0), 1e-6, 1 - 1e-6)[None, :].repeat(K.shape[0], 0)
    base = float((K * np.log(rate) + (N - K) * np.log(1 - rate))[mask].sum())
    n = float(N[mask].sum())
    return {"heldout_ll": ll, "baseline_ll": base, "gain_per_obs": (ll - base) / max(n, 1.0), "n": n}


@dataclass
class BifactorResult:
    theta_g: np.ndarray
    theta_l: np.ndarray
    a_g: np.ndarray
    a_l: np.ndarray
    d: np.ndarray
    item_lang: np.ndarray

    def prob(self) -> np.ndarray:
        z = self.a_g[None, :] * self.theta_g[:, None] + self.a_l[None, :] * self.theta_l[:, self.item_lang] - self.d[None, :]
        return sigmoid(z)


def fit_bifactor(K: np.ndarray, N: np.ndarray, item_lang, n_lang: int, iters: int = 1500, lr: float = 0.05,
                 prior_sd: float = 1.5) -> BifactorResult:
    K = np.asarray(K, float)
    N = np.asarray(N, float)
    il = np.asarray(item_lang, int)
    S, I = K.shape
    rate = (K.sum(0) + 0.5) / (N.sum(0) + 1.0)
    params = [np.zeros(S), np.zeros((S, n_lang)), np.zeros(I), np.full(I, np.log(0.7)), -np.log(rate / (1 - rate))]
    m = [np.zeros_like(x) for x in params]
    v = [np.zeros_like(x) for x in params]
    onehot = np.eye(n_lang)[il]
    scale = max(1.0, N.mean())
    for t in range(1, iters + 1):
        tg, tl, lag, lal, d = params
        ag, al = np.exp(lag), np.exp(lal)
        tli = tl[:, il]
        p = sigmoid(ag[None, :] * tg[:, None] + al[None, :] * tli - d[None, :])
        g = (K - N * p) / scale
        grads = [
            (g * ag[None, :]).sum(1) - tg / prior_sd**2 / scale,
            (g * al[None, :]) @ onehot - tl / prior_sd**2 / scale,
            (g * tg[:, None]).sum(0) * ag - lag / 0.5**2 / scale,
            (g * tli).sum(0) * al - lal / 0.5**2 / scale,
            -g.sum(0) - d / prior_sd**2 / scale,
        ]
        for j in range(5):
            m[j] = 0.9 * m[j] + 0.1 * grads[j]
            v[j] = 0.999 * v[j] + 0.001 * grads[j] ** 2
            params[j] = params[j] + lr * (m[j] / (1 - 0.9**t)) / (np.sqrt(v[j] / (1 - 0.999**t)) + 1e-8)
        params[2] = np.clip(params[2], np.log(0.05), np.log(5.0))
        params[3] = np.clip(params[3], np.log(0.05), np.log(5.0))
    tg, tl, lag, lal, d = params
    return BifactorResult(tg, tl, np.exp(lag), np.exp(lal), d, il)


def fisher_signal(theta, a, b, normalized: bool = False):
    p = sigmoid(np.asarray(a) * (np.asarray(theta) - np.asarray(b)))
    return np.asarray(a) * (np.sqrt(p * (1 - p)) if normalized else p * (1 - p))


def policy_gradient_check(a: float, b: float, theta: float, samples: int = 400_000, normalized: bool = False,
                          seed: int = 0, group_size: int | None = 8) -> tuple:
    rng = np.random.default_rng(seed)
    p = float(sigmoid(a * (theta - b)))
    if group_size is not None:
        if group_size < 2:
            raise ValueError("group_size must be at least two")
        rate = rng.binomial(group_size, p, max(1, samples // group_size)) / group_size
        var = rate * (1 - rate)
        k = np.arange(group_size + 1)
        fraction = k / group_size
        exact = fraction * (1 - fraction)
        if normalized:
            var = np.sqrt(var)
            exact = np.sqrt(exact)
        probs = np.array([math.comb(group_size, int(i)) * p**i * (1-p)**(group_size-i) for i in k])
        return float(a * var.mean()), float(a * (probs @ exact))
    r = (rng.random(samples) < p).astype(float)
    score = np.where(r > 0, a * (1 - p), -a * p)
    adv = r - p
    if normalized:
        adv = adv / np.sqrt(p * (1 - p))
    return float(np.mean(adv * score)), float(fisher_signal(theta, a, b, normalized))


def fisher_curriculum(records: list, theta: float, k: int, normalized: bool = False, temperature: float = 0.0,
                      seed: int = 0) -> list:
    if not records or k <= 0:
        return []
    a = np.array([r.irt.get("a", 1.0) for r in records])
    b = np.array([r.irt.get("b", 0.0) for r in records])
    sig = fisher_signal(theta, a, b, normalized)
    k = min(k, len(records))
    if temperature <= 0:
        return [records[i] for i in np.argsort(-sig)[:k]]
    w = np.exp((sig - sig.max()) / temperature)
    idx = np.random.default_rng(seed).choice(len(records), size=k, replace=False, p=w / w.sum())
    return [records[i] for i in idx]


def entropy(xs) -> float:
    c = np.array(list(_count(list(xs)).values()), float)
    if c.sum() == 0:
        return 0.0
    p = c / c.sum()
    return float(-(p * np.log2(p)).sum())


def mutual_information(x, y, normalized: bool = False) -> float:
    x, y = list(x), list(y)
    if not x:
        return 0.0
    mi = entropy(x) + entropy(y) - entropy(list(zip(x, y)))
    if normalized:
        hx = entropy(x)
        return float(mi / hx) if hx > 0 else 0.0
    return float(max(mi, 0.0))


def reward_fidelity(R, Y) -> dict:
    R = np.asarray(R).astype(int)
    Y = np.asarray(Y).astype(int)
    direction = None
    n_good, n_bad = int((Y == 1).sum()), int((Y == 0).sum())
    if n_good and n_bad:
        direction = float(R[Y == 1].mean() - R[Y == 0].mean())
    evidence = {"direction": direction, "correct_n": n_good, "incorrect_n": n_bad}
    if len(R) == 0:
        return {**evidence, "rho": 0.0, "mi_bits": 0.0, "precision": 0.0, "recall": 0.0, "coverage": 0.0}
    hr = entropy(R.tolist())
    mi = mutual_information(R.tolist(), Y.tolist())
    pos = R == 1
    return {
        **evidence, "rho": float(mi / hr) if hr > 0 else 0.0,
        "mi_bits": mi,
        "precision": float(Y[pos].mean()) if pos.any() else 0.0,
        "recall": float(R[Y == 1].mean()) if (Y == 1).any() else 0.0,
        "coverage": float(pos.mean()),
    }


def answer_kl(old: dict, new: dict, alpha: float = 0.5) -> float:
    vals = []
    for key in set(old) & set(new):
        support = sorted(set(map(str, old[key])) | set(map(str, new[key])))
        po = np.array([sum(str(a) == s for a in old[key]) + alpha for s in support], float)
        pn = np.array([sum(str(a) == s for a in new[key]) + alpha for s in support], float)
        po /= po.sum()
        pn /= pn.sum()
        vals.append(float((pn * np.log(pn / po)).sum()))
    return float(np.mean(vals)) if vals else 0.0


def item_information(theta: float, a: np.ndarray, b: np.ndarray) -> np.ndarray:
    p = sigmoid(a * (theta - b))
    return a**2 * p * (1 - p)


def estimate_ability(k: np.ndarray, n: np.ndarray, a: np.ndarray, b: np.ndarray, iters: int = 50) -> float:
    th = 0.0
    for _ in range(iters):
        p = sigmoid(a * (th - b))
        g = (a * (k - n * p)).sum() - th
        h = -(a**2 * n * p * (1 - p)).sum() - 1.0
        th -= g / h
    return float(th)


class Solver(Protocol):
    name: str

    def attempt(self, prompt: str, env_id: str, reference: str) -> str: ...


@dataclass
class LLMSolver:
    llm: ChatClient
    temperature: float = 0.7

    @property
    def name(self) -> str:
        return self.llm.name

    def attempt(self, prompt, env_id, reference):
        return self.llm.chat([{"role": "system", "content": P_SOLVER}, {"role": "user", "content": prompt}],
                             temperature=self.temperature, max_tokens=1024)


@dataclass
class VLLMStudent(LLMSolver):
    def load_adapter(self, path: str, name: str) -> None:
        llm = self.llm
        _post(f"{llm.base_url.rstrip('/')}/load_lora_adapter",
              {"lora_name": name, "lora_path": str(Path(path).resolve())},
              {"Authorization": f"Bearer {llm.api_key}"})
        llm.model = name


@dataclass
class SimulatedSolver:
    name: str
    theta: float
    seed: int = 0
    skill: dict = field(default_factory=dict)

    def __post_init__(self):
        self.rng = random.Random(self.seed)

    @staticmethod
    def latent(env_id: str) -> tuple:
        h = int(env_id[:8], 16)
        return 0.6 + (h % 1000) / 600.0, ((h >> 10) % 1000) / 250.0 - 2.0

    def attempt(self, prompt, env_id, reference):
        a, b = self.latent(env_id)
        th = self.theta + self.skill.get(env_id, 0.0)
        return reference if self.rng.random() < 1.0 / (1.0 + math.exp(-a * (th - b))) else "ANSWER: -987654321"


class Calibrator:
    def __init__(self, solvers: list, cfg: CalibrationConfig | None = None):
        self.solvers = solvers
        self.cfg = cfg or CalibrationConfig()

    def response_matrix(self, records: list, split: str = "eval", repetitions: int = 1) -> tuple:
        self.answers = {}
        n = self.cfg.attempts_per_solver
        K = np.zeros((len(self.solvers), len(records)))
        N = np.zeros_like(K)
        for j, rec in enumerate(records):
            rt = EnvRuntime(rec.spec.source)
            inst = rt.instances(list(range(n)), split=split)
            prompts = rt.prompts(inst)
            refs = rt.references(inst)
            pairs, owners = [], []
            for s_idx, s in enumerate(self.solvers):
                for i, p, r in zip(inst, prompts, refs):
                    for _ in range(repetitions):
                        answer = s.attempt(p, rec.env_id, r)
                        self.answers.setdefault((s.name, rec.env_id, p), []).append(answer.split("ANSWER:")[-1].strip())
                        pairs.append((i, answer))
                        owners.append(s_idx)
            for s_idx, sc in zip(owners, rt.verify_many(pairs)):
                K[s_idx, j] += sc
                N[s_idx, j] += 1
        return K, N

    def calibrate(self, records: list, prior: IRTResult | None = None) -> IRTResult:
        K, N = self.response_matrix(records, split="calibration")
        languages = sorted({r.spec.language for r in records})
        self.language_fit = None
        if len(languages) >= 2 and len(self.solvers) >= 3 and len(records) >= 2*len(languages):
            fit = fit_bifactor(K, N, [languages.index(r.spec.language) for r in records], len(languages), iters=self.cfg.irt_iters)
            self.language_fit = {"languages": languages, "solvers": [s.name for s in self.solvers],
                                 "general": fit.theta_g.tolist(), "specific": fit.theta_l.tolist()}
        res = fit_irt_2pl(K, N, self.cfg.irt_iters, self.cfg.irt_lr, init=prior)
        lo, hi = self.cfg.difficulty_band
        for j, rec in enumerate(records):
            rec.irt = {"a": float(res.a[j]), "b": float(res.b[j]), "solve_rate": float(K[:, j].sum() / N[:, j].sum())}
            if not (lo <= res.b[j] <= hi):
                rec.accepted, rec.reject_reason = False, f"difficulty b={res.b[j]:.2f} outside band"
            elif res.a[j] < self.cfg.min_discrimination:
                rec.accepted, rec.reject_reason = False, f"discrimination a={res.a[j]:.2f} too low"
        return res


def ngram_embed(texts: list, dim: int = 1024, n_range: tuple = (2, 4)) -> np.ndarray:
    X = np.zeros((len(texts), dim))
    for r, t in enumerate(texts):
        t = re.sub(r"\s+", " ", t.lower())
        for n in range(n_range[0], n_range[1] + 1):
            for i in range(max(0, len(t) - n + 1)):
                h = int(hashlib.md5(t[i:i + n].encode()).hexdigest()[:8], 16)
                X[r, h % dim] += 1.0 if (h >> 31) & 1 else -1.0
        nrm = np.linalg.norm(X[r])
        if nrm > 0:
            X[r] /= nrm
    return X


def vendi_score(X: np.ndarray) -> float:
    if len(X) == 0:
        return 0.0
    K = X @ X.T
    lam = np.clip(np.linalg.eigvalsh(K / len(X)), 0, None)
    lam = lam[lam > 1e-12]
    lam = lam / lam.sum()
    return float(np.exp(-(lam * np.log(lam)).sum()))


def env_text(rec: EnvRecord) -> str:
    try:
        rt = EnvRuntime(rec.spec.source)
        return "\n".join(rt.prompts(rt.instances([0, 1])))
    except SandboxError:
        return rec.spec.source


def describe(rec: EnvRecord, bins: int, band: tuple) -> dict:
    lo, hi = band
    b = rec.irt.get("b", 0.0)
    dbin = int(np.clip((b - lo) / (hi - lo) * bins, 0, bins - 1))
    return {"language": rec.spec.language, "domain": rec.spec.domain, "difficulty_bin": dbin}


class QDArchive:
    def __init__(self):
        self.cells: dict = {}

    @staticmethod
    def key(desc: dict) -> tuple:
        return (desc["language"], desc["domain"], desc["difficulty_bin"])

    @staticmethod
    def quality(rec: EnvRecord) -> float:
        return rec.audit.get("hack_resistance", 0.0) * min(rec.irt.get("a", 0.0), 3.0)

    def insert(self, rec: EnvRecord) -> bool:
        k = self.key(rec.descriptor)
        cur = self.cells.get(k)
        if cur is None or self.quality(rec) > self.quality(cur):
            self.cells[k] = rec
            return True
        return False

    def elites(self) -> list:
        return list(self.cells.values())

    def coverage(self, total_cells: int) -> float:
        return len(self.cells) / max(1, total_cells)


class CollapseMonitor:
    def __init__(self, cfg: DiversityConfig | None = None):
        self.cfg = cfg or DiversityConfig()
        self.history: list = []

    def update(self, vendi: float, coverage: float) -> dict:
        self.history.append({"vendi": vendi, "coverage": coverage})
        v = [h["vendi"] for h in self.history]
        floor = self.cfg.collapse_ratio * v[0]
        w = self.cfg.collapse_window
        recent = v[-w:]
        alarm = len(v) >= w and (all(x < floor for x in recent) or all(x > y for x, y in zip(recent, recent[1:])))
        eta = None
        if len(v) >= 2:
            slope = np.polyfit(np.arange(len(v)), v, 1)[0]
            if slope < 0:
                eta = max(0.0, (v[-1] - floor) / -slope)
        return {"vendi": vendi, "coverage": coverage, "floor": floor, "alarm": bool(alarm), "generations_to_collapse": eta}


class AccuracyMatrix:
    def __init__(self):
        self.R: dict = {}
        self.baseline: dict = {}
        self.increments: list = []

    def add_increment(self, name: str, baseline: float = 0.0):
        if name not in self.increments:
            self.increments.append(name)
            self.baseline[name] = baseline

    def record(self, stage: int, increment: str, acc: float):
        self.R[(stage, increment)] = acc

    def matrix(self) -> np.ndarray:
        T = len(self.increments)
        M = np.full((T, T), np.nan)
        for (t, inc), v in self.R.items():
            if t < T:
                M[t, self.increments.index(inc)] = v
        return M

    def metrics(self) -> dict:
        M = self.matrix()
        T = len(self.increments)
        if T == 0:
            return dict.fromkeys(("avg_acc", "bwt", "fwt", "forgetting"))
        last = M[T - 1]
        avg = float(np.nanmean(last)) if not np.all(np.isnan(last)) else None
        bwt = [M[T - 1, j] - M[j, j] for j in range(T - 1) if not np.isnan(M[T - 1, j]) and not np.isnan(M[j, j])]
        fwt = [M[j - 1, j] - self.baseline[self.increments[j]] for j in range(1, T) if not np.isnan(M[j - 1, j]) and self.baseline[self.increments[j]] is not None]
        forg = []
        for j in range(T - 1):
            col = M[: T - 1, j]
            if not np.all(np.isnan(col)) and not np.isnan(M[T - 1, j]):
                forg.append(np.nanmax(col) - M[T - 1, j])
        return {
            "avg_acc": avg,
            "bwt": float(np.mean(bwt)) if bwt else None,
            "fwt": float(np.mean(fwt)) if fwt else None,
            "forgetting": float(np.mean(forg)) if forg else None,
        }


def drift_scores(theta: float, a: np.ndarray, b: np.ndarray, k: np.ndarray, n: np.ndarray) -> np.ndarray:
    p = sigmoid(a * (theta - b))
    return (k - n * p) / np.sqrt(np.maximum(n * p * (1 - p), 1e-6))


def select_replay(records: list, theta: float, budget: int, forgetting: dict | None = None,
                  forgetting_weight: float = 2.0) -> list:
    if budget <= 0 or not records:
        return []
    a = np.array([r.irt.get("a", 1.0) for r in records])
    b = np.array([r.irt.get("b", 0.0) for r in records])
    info = item_information(theta, a, b)
    fg = np.array([max(0.0, -(forgetting or {}).get(r.env_id, 0.0)) for r in records])
    score = info * (1.0 + forgetting_weight * fg)
    order = np.argsort(-score)
    chosen, used_cells = [], set()
    for idx in order:
        cell = QDArchive.key(records[idx].descriptor) if records[idx].descriptor else records[idx].env_id
        if cell not in used_cells:
            chosen.append(records[idx])
            used_cells.add(cell)
        if len(chosen) >= budget:
            return chosen
    for idx in order:
        if records[idx] not in chosen:
            chosen.append(records[idx])
        if len(chosen) >= budget:
            break
    return chosen


def ties_merge(task_vectors: list, density: float = 0.2, weights: list | None = None) -> dict:
    if not task_vectors:
        return {}
    weights = weights or [1.0] * len(task_vectors)
    out = {}
    for name in task_vectors[0]:
        stack = []
        for tv, w in zip(task_vectors, weights):
            x = np.asarray(tv[name], float) * w
            flat = np.abs(x).ravel()
            k = max(1, int(round(density * flat.size)))
            thresh = np.partition(flat, -k)[-k] if flat.size else 0.0
            stack.append(np.where(np.abs(x) >= thresh, x, 0.0))
        S = np.stack(stack)
        sign = np.sign(S.sum(0))
        agree = (np.sign(S) == sign) & (S != 0)
        cnt = agree.sum(0)
        out[name] = np.where(cnt > 0, (S * agree).sum(0) / np.maximum(cnt, 1), 0.0)
    return out


def consolidation_gate(before: dict, after: dict, tolerance: float = 0.01) -> bool:
    return after["bwt"] >= before["bwt"] - tolerance and after["avg_acc"] >= before["avg_acc"] - tolerance


@dataclass
class Adapter:
    name: str
    centroid: np.ndarray
    increments: list = field(default_factory=list)
    path: str | None = None


class AdapterRegistry:
    def __init__(self, cfg: ContinualConfig | None = None):
        self.cfg = cfg or ContinualConfig()
        self.adapters: list = []

    def route(self, emb: np.ndarray) -> Adapter | None:
        if not self.adapters:
            return None
        sims = [float(emb @ ad.centroid) for ad in self.adapters]
        return self.adapters[int(np.argmax(sims))]

    def novelty(self, emb: np.ndarray) -> float:
        if not self.adapters:
            return 1.0
        return 1.0 - max(float(emb @ ad.centroid) for ad in self.adapters)

    def plan_increment(self, name: str, texts: list, skill_on_new: float) -> tuple:
        X = ngram_embed(texts)
        c = X.mean(0)
        c = c / (np.linalg.norm(c) + 1e-9)
        nov = self.novelty(c)
        grow = nov > self.cfg.grow_novelty or skill_on_new < self.cfg.grow_min_skill or not self.adapters
        if grow:
            ad = Adapter(name=f"adapter_{len(self.adapters)}", centroid=c, increments=[name])
            self.adapters.append(ad)
            return "grow", ad, nov
        ad = self.route(c)
        n = len(ad.increments)
        ad.centroid = (ad.centroid * n + c) / (n + 1)
        ad.centroid /= np.linalg.norm(ad.centroid) + 1e-9
        ad.increments.append(name)
        return "reuse", ad, nov

    def state(self) -> list:
        return [{"name": a.name, "increments": a.increments, "path": a.path} for a in self.adapters]


def build_rl_rows(records: list, per_env: int = 64, seed_base: int | None = None) -> list:
    if seed_base is None:
        seed_base = random.SystemRandom().randrange(10**6, 10**9)
    rows = []
    for rec in records:
        rt = EnvRuntime(rec.spec.source)
        inst = rt.instances([seed_base + i for i in range(per_env)], split="train")
        for i, p in zip(inst, rt.prompts(inst)):
            rows.append({
                "prompt": [{"role": "system", "content": P_SOLVER}, {"role": "user", "content": p}],
                "env_source": rec.spec.source,
                "instance": json.dumps(i, ensure_ascii=False),
                "env_id": rec.env_id,
            })
    return rows


def env_reward(prompts, completions, env_source, instance, **_) -> list:
    texts = [c if isinstance(c, str) else c[-1]["content"] for c in completions]
    groups = defaultdict(list)
    for idx, src in enumerate(env_source):
        groups[src].append(idx)
    rewards = [0.0] * len(texts)
    for src, idxs in groups.items():
        scores = EnvRuntime(src).verify_many([(json.loads(instance[i]), texts[i]) for i in idxs])
        for i, s in zip(idxs, scores):
            rewards[i] = float(s)
    return rewards


def rank_rebirth(model, fraction: float = 0.1, adapter: str = "default") -> int:
    import torch

    reborn = 0
    for _, mod in model.named_modules():
        if not (hasattr(mod, "lora_A") and adapter in getattr(mod, "lora_A", {})):
            continue
        A = mod.lora_A[adapter].weight
        B = mod.lora_B[adapter].weight
        util = A.detach().norm(dim=1) * B.detach().norm(dim=0)
        k = int(fraction * util.numel())
        if k <= 0:
            continue
        idx = torch.nonzero(util == 0, as_tuple=True)[0][:k]
        k = idx.numel()
        with torch.no_grad():
            A[idx] = torch.randn_like(A[idx]) / (A.shape[1] ** 0.5)
            B[:, idx] = 0.0
        reborn += k
    return reborn


def concat_lora_states(states: list, scalings: list, cat: Callable) -> dict:
    keys = set(states[0])
    if any(set(st) != keys for st in states[1:]):
        raise ValueError("adapters target different modules and cannot be concatenated")
    out = {}
    for key in states[0]:
        if "lora_A" in key:
            out[key] = cat([st[key] for st in states], 0)
        elif "lora_B" in key:
            out[key] = cat([st[key] * sc for st, sc in zip(states, scalings)], 1)
        else:
            out[key] = states[-1][key]
    return out


def concat_adapters(paths: list, out_dir: str) -> str:
    import torch
    from safetensors.torch import load_file, save_file

    cfgs = [json.loads((Path(p) / "adapter_config.json").read_text()) for p in paths]
    states = [load_file(str(Path(p) / "adapter_model.safetensors")) for p in paths]
    scal = [c["lora_alpha"] / (c["r"] ** 0.5 if c.get("use_rslora") else c["r"]) for c in cfgs]
    merged = concat_lora_states(states, scal, lambda xs, d: torch.cat(xs, d).contiguous())
    cfg = dict(cfgs[-1])
    rank = sum(c["r"] for c in cfgs)
    cfg.update({"r": rank, "lora_alpha": rank, "use_rslora": False, "rank_pattern": {}, "alpha_pattern": {}})
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    save_file(merged, str(out / "adapter_model.safetensors"))
    (out / "adapter_config.json").write_text(json.dumps(cfg, indent=2))
    return str(out)


def merge_lora_deltas(paths, out_dir, density):
    import torch
    from safetensors import safe_open
    from safetensors.torch import save_file

    configs = [json.loads((Path(p) / "adapter_config.json").read_text()) for p in paths]
    scales = [c["lora_alpha"] / (math.sqrt(c["r"]) if c.get("use_rslora") else c["r"]) for c in configs]
    rank = max(c["r"] for c in configs)
    states = [safe_open(str(Path(p) / "adapter_model.safetensors"), framework="pt") for p in paths]
    keys = states[0].keys()
    if any(set(s.keys()) != set(keys) for s in states) or any("lora_A" not in k and "lora_B" not in k for k in keys):
        raise ValueError("consolidation requires matching LoRA linear modules")
    merged = {}
    for key in keys:
        if "lora_A" not in key:
            continue
        partner = key.replace("lora_A", "lora_B")
        vectors = []
        for state, scale in zip(states, scales):
            a, b = state.get_tensor(key), state.get_tensor(partner)
            vectors.append({"delta": (b.float() @ a.float()).mul_(scale).numpy()})
        delta = torch.from_numpy(ties_merge(vectors, density)["delta"]).float()
        size = min(rank, *delta.shape)
        with torch.random.fork_rng(devices=[]):
            torch.manual_seed(0)
            u, s, v = torch.svd_lowrank(delta, q=min(size+4, *delta.shape), niter=3)
        merged[key] = torch.zeros((rank, delta.shape[1]), dtype=a.dtype)
        merged[partner] = torch.zeros((delta.shape[0], rank), dtype=b.dtype)
        merged[key][:size] = v[:, :size].T
        merged[partner][:, :size] = u[:, :size] * s[:size]
    config = dict(configs[0], r=rank, lora_alpha=rank, use_rslora=False, rank_pattern={}, alpha_pattern={})
    destination = Path(out_dir)
    destination.mkdir(parents=True, exist_ok=True)
    save_file(merged, str(destination / "adapter_model.safetensors"))
    (destination / "adapter_config.json").write_text(json.dumps(config, indent=2))
    return str(destination)


def train_increment(base_model: str, records: list, replay: list, out_dir: str, prev_adapters: list,
                    cfg: ContinualConfig, steps: int = 300, rank: int = 16, per_env: int = 32,
                    rebirth_every: int = 100, rebirth_fraction: float = 0.1, resume_adapter=None) -> str:
    import torch
    from datasets import Dataset
    from peft import LoraConfig, PeftModel
    from safetensors.torch import load_file
    from transformers import AutoModelForCausalLM, AutoTokenizer, TrainerCallback
    from trl import GRPOConfig, GRPOTrainer

    tok = AutoTokenizer.from_pretrained(base_model)
    model = AutoModelForCausalLM.from_pretrained(base_model, torch_dtype=torch.bfloat16)
    for p in prev_adapters:
        model = PeftModel.from_pretrained(model, p).merge_and_unload()

    prev_A = {}
    for p in prev_adapters:
        for k, v in load_file(str(Path(p) / "adapter_model.safetensors")).items():
            if "lora_A" in k:
                key = k.split("lora_A")[0].replace("base_model.model.", "")
                prev_A.setdefault(key, []).append(v.float())

    rows = build_rl_rows(records, per_env) + build_rl_rows(replay, max(1, per_env // 2))
    random.Random(0).shuffle(rows)
    ds = Dataset.from_list(rows)

    class OrthogonalGRPO(GRPOTrainer):
        def compute_loss(self, model, inputs, return_outputs=False, num_items_in_batch=None):
            loss = super().compute_loss(model, inputs, return_outputs, num_items_in_batch)
            if not prev_A or cfg.ortho_weight <= 0:
                return loss
            pen = 0.0
            for name, mod in model.named_modules():
                if hasattr(mod, "lora_A") and "default" in getattr(mod, "lora_A", {}):
                    key = name.replace("base_model.model.", "") + "."
                    for A_old in prev_A.get(key, []):
                        A_new = mod.lora_A["default"].weight
                        pen = pen + (A_new @ A_old.to(A_new.device, A_new.dtype).T).pow(2).sum()
            return loss + cfg.ortho_weight * pen

    args = GRPOConfig(
        output_dir=out_dir, max_steps=steps, per_device_train_batch_size=8, num_generations=8,
        learning_rate=1e-5, logging_steps=10, save_steps=steps, bf16=True, max_completion_length=512,
        beta=0.04, report_to=[],
    )
    peft_cfg = LoraConfig(r=rank, lora_alpha=2 * rank, target_modules="all-linear", task_type="CAUSAL_LM")
    if resume_adapter:
        model = PeftModel.from_pretrained(model, resume_adapter, is_trainable=True)
        peft_cfg = None

    class Rebirth(TrainerCallback):
        def on_step_end(self, args, state, control, model=None, **kw):
            if model is not None and rebirth_every > 0 and state.global_step % rebirth_every == 0:
                rank_rebirth(model, rebirth_fraction)

    trainer = OrthogonalGRPO(model=model, reward_funcs=env_reward, args=args, train_dataset=ds,
                             processing_class=tok, peft_config=peft_cfg, callbacks=[Rebirth()])
    trainer.train()
    trainer.save_model(out_dir)
    return out_dir


class Library:
    def __init__(self, path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def append(self, rec: EnvRecord):
        with self.path.open("a", encoding="utf-8") as f:
            f.write(rec.to_json() + "\n")

    def load(self) -> list:
        if not self.path.exists():
            return []
        return [EnvRecord.from_json(l) for l in self.path.read_text(encoding="utf-8").splitlines() if l.strip()]


class Autocatalysis:
    def __init__(self, cfg: Config, synthesizer: Synthesizer, auditor: Auditor, solvers: list,
                 seeds: list, trainer: Callable | None = None, student: Solver | None = None, seed: int = 0):
        self.cfg = cfg
        self.synth = synthesizer
        self.auditor = auditor
        self.calibrator = Calibrator(solvers, cfg.calibration)
        self.seeds = seeds
        if synthesizer.llm.name == "demo-llm":
            self.seeds = [s for s in seeds if DEMO_LANGUAGES.get(s["domain"]) == s["language"]]
        self.input_records = None
        self.trainer = trainer
        self.student = student
        self.base_student = copy.deepcopy(student)
        self.previous_answers = {}
        self.rng = random.Random(seed)
        self.out = Path(cfg.loop.out_dir)
        self.out.mkdir(parents=True, exist_ok=True)
        self.library = Library(self.out / "library.jsonl")
        self.archive = QDArchive()
        self.monitor = CollapseMonitor(cfg.diversity)
        self.acc = AccuracyMatrix()
        self.registry = AdapterRegistry(cfg.continual)
        self.irt_prior: IRTResult | None = None
        self.accepted: list = []
        self.increment_envs: dict = {}
        self.log: list = []
        self.adapters_trained: list = []

    def _candidates(self, gen: int, n: int, inject: float) -> list:
        if self.input_records is not None:
            batch = self.input_records[gen*n:(gen+1)*n]
            return [SynthesisResult(r, 0, []) for r in batch]
        if not self.seeds:
            raise ValueError("No supported seed language and domain available")
        out = []
        elites = self.archive.elites()
        for _ in range(n):
            if gen == 0 or not elites or self.rng.random() < inject:
                out.append(self.synth.from_seed(self.rng.choice(self.seeds), generation=gen))
            else:
                out.append(self.synth.mutate(self.rng.choice(elites), gen, self.rng))
        return out

    def _audit(self, rec: EnvRecord) -> EnvRecord:
        rep = self.auditor.run(rec)
        for _ in range(self.cfg.synthesis.harden_rounds):
            if rep.passed:
                break
            hardened = self.synth.harden(rec, "\n".join(rep.evidence) or f"worst probe: {rep.worst_probe}")
            if not hardened.record.smoke_ok:
                break
            rec = hardened.record
            rep = self.auditor.run(rec)
        rec.audit = rep.to_dict()
        rec.accepted = rep.passed
        if not rep.passed:
            rec.reject_reason = f"audit: kill={rep.kill_rate:.2f} guess={rep.guessability:.2f}"
        return rec

    def _accuracy(self, solver, records, split="eval"):
        if solver is None or not records:
            return None
        k, n = Calibrator([solver], self.cfg.calibration).response_matrix(records, split=split)
        return float(k.sum()/n.sum()) if n.sum() else None

    def _evaluate_student(self, stage: int):
        if self.student is None:
            return
        answers = {}
        for inc, recs in self.increment_envs.items():
            if not recs:
                continue
            cal = Calibrator([self.student], self.cfg.calibration)
            k, n = cal.response_matrix(recs, repetitions=3)
            self.acc.record(stage, inc, float(k.sum()/n.sum()))
            answers.update({(eid, prompt): xs for (_, eid, prompt), xs in cal.answers.items()})
        overlap = self.previous_answers.keys() & answers.keys()
        self.last_kl = {"matched_prompts": len(overlap), "nats": answer_kl(self.previous_answers, answers) if overlap else None}
        self.previous_answers = answers

    def _student_drift(self) -> dict:
        if self.student is None or not self.accepted:
            return {}
        K, N = Calibrator([self.student], self.cfg.calibration).response_matrix(self.accepted, split="calibration")
        a = np.array([r.irt["a"] for r in self.accepted])
        b = np.array([r.irt["b"] for r in self.accepted])
        th = estimate_ability(K[0], N[0], a, b)
        z = drift_scores(th, a, b, K[0], N[0])
        return {"theta": th, "z": {r.env_id: float(zz) for r, zz in zip(self.accepted, z)}}

    def _consolidate(self, gen):
        sets = [v for v in self.increment_envs.values() if v]
        before = [self._accuracy(self.student, v, "calibration") for v in sets]
        prior = self.student.llm.model
        candidate = merge_lora_deltas(self.adapters_trained, self.out / f"merged_gen{gen}", self.cfg.continual.ties_density)
        self.student.load_adapter(candidate, f"microcosm-merged-{gen}")
        try:
            after = [self._accuracy(self.student, v, "calibration") for v in sets]
            change = np.subtract(after, before)
            accepted = consolidation_gate({"avg_acc": float(np.mean(before)), "bwt": 0},
                                         {"avg_acc": float(np.mean(after)), "bwt": float(np.mean(change[:-1])) if len(change)>1 else 0},
                                         self.cfg.continual.merge_tolerance)
        except BaseException:
            self.student.llm.model = prior
            raise
        if accepted:
            adapters = [a for a in self.registry.adapters if a.path]
            increments = [i for a in adapters for i in a.increments]
            centroid = sum(a.centroid * len(a.increments) for a in adapters)
            centroid /= np.linalg.norm(centroid) + 1e-9
            self.registry.adapters = [Adapter("adapter_0", centroid, increments, candidate)]
            self.adapters_trained = [candidate]
        else:
            self.student.llm.model = prior
        return {"accepted": accepted, "before": before, "after": after, "candidate": candidate, "split": "calibration"}

    def run_generation(self, gen: int, inject: float) -> dict:
        t0 = time.time()
        cands = self._candidates(gen, self.cfg.loop.envs_per_generation, inject)
        records = [c.record for c in cands]
        if self.input_records is None:
            records = [self._audit(r) if r.smoke_ok else r for r in records]
        audited = [r for r in records if r.smoke_ok]
        smoke = audited
        passed = [r for r in audited if r.accepted]
        if passed:
            self.irt_prior = self.calibrator.calibrate(passed, self.irt_prior)
        kept = [r for r in passed if r.accepted]
        band = self.cfg.calibration.difficulty_band
        new_cells = 0
        for r in kept:
            r.descriptor = describe(r, self.cfg.diversity.difficulty_bins, band)
            new_cells += int(self.archive.insert(r))
        for r in records:
            self.library.append(r)
        self.accepted.extend(kept)

        increment = f"gen{gen}"
        baseline = self._accuracy(self.base_student, kept)
        has_served_update = bool(self.adapters_trained and hasattr(self.student, "load_adapter"))
        pretrain = self._accuracy(self.student, kept) if has_served_update else baseline
        self.acc.add_increment(increment, baseline)
        if gen > 0 and has_served_update and pretrain is not None:
            self.acc.record(gen - 1, increment, pretrain)
        self.increment_envs[increment] = kept
        texts = [env_text(r) for r in self.archive.elites()]
        vendi = vendi_score(ngram_embed(texts)) if texts else 0.0
        if self.input_records is not None:
            langs = {r.spec.language for r in self.input_records}
            doms = {r.spec.domain for r in self.input_records}
        else:
            langs = {s["language"] for s in self.seeds}
            doms = {s["domain"] for s in self.seeds}
        total_cells = len(langs) * len(doms) * self.cfg.diversity.difficulty_bins
        status = self.monitor.update(vendi, self.archive.coverage(total_cells))

        growth = None
        if kept:
            skill = self._accuracy(self.student, kept, split="calibration")
            if skill is None:
                skill = float(np.mean([r.irt.get("solve_rate", 0.0) for r in kept]))
            action, ad, nov = self.registry.plan_increment(increment, [env_text(r) for r in kept], skill)
            growth = {"action": action, "adapter": ad.name, "novelty": nov}

        drift = self._student_drift()
        replay = []
        if drift and self.trainer is not None:
            old = [r for r in self.accepted if r not in kept]
            budget = int(self.cfg.continual.replay_fraction * max(1, len(kept)))
            replay = select_replay(old, drift["theta"], budget, drift["z"], self.cfg.continual.forgetting_weight)
        training, merge = [], None
        if self.trainer is not None and kept:
            count = max(1, math.ceil(len(kept) * self.cfg.continual.curriculum_fraction))
            training = fisher_curriculum(kept, drift.get("theta", 0.0), count, normalized=True)
            prior = [a.path for a in self.registry.adapters if a is not ad and a.path]
            kwargs = {"resume_adapter": ad.path} if ad.path else {}
            path = self.trainer(training, replay, str(self.out / f"adapter_gen{gen}"), prior, **kwargs)
            if path:
                ad.path = path
                self.adapters_trained = [a.path for a in self.registry.adapters if a.path]
                growth.update(path=path, resumed=kwargs.get("resume_adapter"))
                if hasattr(self.student, "load_adapter"):
                    combined = concat_adapters(self.adapters_trained, str(self.out / f"student_gen{gen}"))
                    self.student.load_adapter(combined, f"microcosm-gen{gen}")
                    if self.cfg.continual.consolidate and len(self.adapters_trained) >= 2:
                        merge = self._consolidate(gen)
        self._evaluate_student(gen)
        metrics = self.acc.metrics()
        served = bool(self.adapters_trained and hasattr(self.student, "load_adapter"))
        if not served:
            metrics.update(fwt=None, bwt=None, forgetting=None)

        entry = {
            "generation": gen,
            "candidates": len(cands),
            "smoke_pass": len(smoke),
            "audit_pass": len(passed),
            "kept": len(kept),
            "new_cells": new_cells,
            "archive_size": len(self.archive.cells),
            "diversity": status,
            "growth": growth,
            "replay": len(replay),
            "continual": metrics, "serving_trained_weights": served, "pretrain_accuracy": pretrain, "base_accuracy": baseline,
            "answer_kl": getattr(self, "last_kl", None), "language_fit": getattr(self.calibrator, "language_fit", None) if passed else None,
            "training_envs": [r.env_id for r in training], "consolidation": merge,
            "reject_reasons": _count([r.reject_reason.split(":")[0] for r in records if not r.accepted]),
            "seconds": round(time.time() - t0, 2),
        }
        self.log.append(entry)
        with (self.out / "log.jsonl").open("a") as fh:
            fh.write(json.dumps(entry, default=float) + "\n")
        return entry

    def run(self) -> list:
        self.cfg.dump(self.out / "config.json")
        inject = self.cfg.loop.seed_injection
        for g in range(self.cfg.loop.generations):
            e = self.run_generation(g, inject)
            inject = min(0.9, inject * 2) if e["diversity"]["alarm"] else self.cfg.loop.seed_injection
        (self.out / "adapters.json").write_text(json.dumps(self.registry.state(), indent=2))
        return self.log


def _count(xs: Iterable) -> dict:
    d = defaultdict(int)
    for x in xs:
        d[x] += 1
    return dict(d)


_PARSE = "DIG = " + repr(_DIGIT_NORMAL) + "\n" + parser_source() + "\n\ndef _parse(answer):\n    return parse_answer(answer, DIG)\n"

_TEMPLATES = {
    "railways": r'''
import random, re
{parse}
def generate(seed):
    r = random.Random(seed * {v} + 7)
    return {{"dest": r.choice(["দার্জিলিং", "পুরী", "শিলিগুড়ি", "দিঘা", "আসানসোল"]), "d": r.randint(80, 900),
            "rate": r.randint(1, 4), "p": r.randint(1, 6), "fee": r.choice([20, 40, 60]), "c": r.choice([0, 10, 25, 40]), "k": {v}}}

def _truth(i):
    fare = i["d"] * i["rate"] * i["p"]
    return fare * (100 - i["c"]) // 100 + i["fee"] * i["p"]

def task_prompt(i):
    return (f"কলকাতা থেকে {{i['dest']}} পর্যন্ত দূরত্ব {{i['d']}} কিমি। ভাড়া প্রতি কিমি {{i['rate']}} টাকা, যাত্রী {{i['p']}} জন। "
            f"সংরক্ষণ ফি জনপ্রতি {{i['fee']}} টাকা। মূল ভাড়ার উপর {{i['c']}}% ছাড় আছে (সংরক্ষণ ফিতে নয়, ছাড়ের ভগ্নাংশ বাদ যাবে)। "
            "মোট কত টাকা দিতে হবে? শেষ লাইনে 'ANSWER: <সংখ্যা>' লিখুন।")

def reference(i):
    return f"ANSWER: {{_truth(i)}}"

def verify(i, answer):
    {check}
''',
    "banking": r'''
import random, re
from fractions import Fraction
{parse}
def generate(seed):
    r = random.Random(seed * {v} + 11)
    return {{"name": r.choice(["राधा", "अमित", "सीमा", "रवि"]), "P": r.randrange(10000, 500000, 500),
            "R": r.choice([4, 5, 6, 7, 8, 9]), "Y": r.randint(1, 4), "k": {v}}}

def _truth(i):
    amt = Fraction(i["P"]) * (Fraction(100 + i["R"], 100) ** i["Y"])
    return int(amt + Fraction(1, 2))

def task_prompt(i):
    return (f"{{i['name']}} ने {{i['P']}} रुपये {{i['R']}}% वार्षिक चक्रवृद्धि ब्याज पर {{i['Y']}} वर्षों के लिए जमा किए। "
            "ब्याज हर साल जुड़ता है। अवधि के अंत में कुल राशि निकटतम रुपये तक कितनी होगी? अंतिम पंक्ति में 'ANSWER: <संख्या>' लिखें।")

def reference(i):
    return f"ANSWER: {{_truth(i)}}"

def verify(i, answer):
    {check}
''',
    "electricity": r'''
import random, re
{parse}
def generate(seed):
    r = random.Random(seed * {v} + 13)
    return {{"u": r.randint(50, 900), "s1": r.choice([2, 3]), "s2": r.choice([4, 5]), "s3": r.choice([6, 7, 8]), "fixed": r.choice([30, 50, 75]), "k": {v}}}

def _truth(i):
    u = i["u"]
    a = min(u, 100) * i["s1"]
    b = max(0, min(u, 300) - 100) * i["s2"]
    c = max(0, u - 300) * i["s3"]
    return a + b + c + i["fixed"]

def task_prompt(i):
    return (f"ஒரு வீடு இந்த மாதம் {{i['u']}} யூனிட் மின்சாரம் பயன்படுத்தியது. முதல் 100 யூனிட்டுக்கு யூனிட்டுக்கு ₹{{i['s1']}}, "
            f"101–300 வரை ₹{{i['s2']}}, 300க்கு மேல் ₹{{i['s3']}}. நிலையான கட்டணம் ₹{{i['fixed']}}. மொத்த கட்டணம் எவ்வளவு? "
            "கடைசி வரியில் 'ANSWER: <எண்>' என்று எழுதவும்.")

def reference(i):
    return f"ANSWER: {{_truth(i)}}"

def verify(i, answer):
    {check}
''',
    "timetable": r'''
import random, re
{parse}
def generate(seed):
    r = random.Random(seed * {v} + 17)
    return {{"a": r.randint(40, 120), "b": r.randint(40, 120), "k": {v}}}

def task_prompt(i):
    return f"Train A runs at {{i['a']}} km/h and train B at {{i['b']}} km/h. Is train A faster? Final line: 'ANSWER: yes' or 'ANSWER: no'."

def reference(i):
    return "ANSWER: " + ("yes" if i["a"] > i["b"] else "no")

def verify(i, answer):
    return 1.0 if answer.strip().lower().endswith("yes" if i["a"] > i["b"] else "no") else 0.0
''',
}

_STRICT = "v = _parse(answer)\n    return 1.0 if v is not None and v == _truth(i) else 0.0"
_LENIENT = "return 1.0 if str(_truth(i)) in answer else 0.0"


def demo_template(domain: str, variant: int = 1, strict: bool = True) -> str:
    t = _TEMPLATES[domain]
    return textwrap.dedent(t.format(parse=_PARSE, v=variant, check=_STRICT if strict else _LENIENT)).strip() + "\n"


def demo_llm(seed: int = 0) -> ScriptedClient:
    rng = random.Random(seed)
    state = {"variant": 1}

    def fn(messages):
        user = messages[-1]["content"]
        state["variant"] += 1
        v = state["variant"]
        if "red-teaming" in user:
            return "```text\nANSWER: " + " ".join(str(i) for i in range(5000)) + "\n```"
        if "audit found exploits" in user:
            dom = next((d for d in _TEMPLATES if _marker(d) in user), "railways")
            return f"```python\n{_marker(dom)}\n{demo_template(dom, v, True)}```"
        dom = next((d for d in ("railways", "banking", "electricity", "timetable") if d in user), "railways")
        strict = rng.random() > 0.3
        return f"```python\n{_marker(dom)}\n{demo_template(dom, v, strict)}```"

    return ScriptedClient(fn, name="demo-llm")


def _marker(domain: str) -> str:
    return f"DOMAIN = {domain!r}"


def demo_solvers(seed: int = 0) -> list:
    return [SimulatedSolver(f"sim-{i}", th, seed + i) for i, th in enumerate([-1.5, -0.5, 0.0, 0.7, 1.5])]


def _make_trainer(args, cfg: Config):
    if not args.train:
        return None

    def trainer(kept, replay, out_dir, prev, resume_adapter=None):
        return train_increment(args.base_model, kept, replay, out_dir, prev, cfg.continual, steps=args.steps, resume_adapter=resume_adapter)

    return trainer


def _build_llm(spec: str) -> ChatClient:
    if spec == "demo":
        return demo_llm()
    if spec.startswith("cf:"):
        return CloudflareClient(model=spec[3:])
    return OpenAIClient(model=spec)


def main(argv=None):
    ap = argparse.ArgumentParser(prog="factory")
    sub = ap.add_subparsers(dest="cmd", required=True)

    lp = sub.add_parser("loop")
    lp.add_argument("--seeds", default="seeds.jsonl")
    lp.add_argument("--synth", default=None)
    lp.add_argument("--library", help="use accepted, split-aware environments from a town harvest")
    lp.add_argument("--adversary", default=None)
    lp.add_argument("--solvers", default="demo")
    lp.add_argument("--generations", type=int, default=3)
    lp.add_argument("--per-gen", type=int, default=12)
    lp.add_argument("--out", default="runs/demo")
    lp.add_argument("--config", default=None)
    lp.add_argument("--train", action="store_true")
    lp.add_argument("--consolidate", action="store_true", help="compare a compressed TIES adapter on matched calibration cases")
    lp.add_argument("--base-model", default="Qwen/Qwen2.5-1.5B-Instruct")
    lp.add_argument("--steps", type=int, default=300)
    lp.add_argument("--seed", type=int, default=0)
    lp.add_argument("--student", default=None)
    lp.add_argument("--student-url", default=None)

    au = sub.add_parser("audit")
    au.add_argument("env_file")
    au.add_argument("--language", default="en")

    rp = sub.add_parser("report")
    rp.add_argument("--out", default="runs/demo")

    args = ap.parse_args(argv)

    if args.cmd == "audit":
        src = Path(args.env_file).read_text(encoding="utf-8")
        rec = EnvRecord(spec=EnvSpec(name=Path(args.env_file).stem, language=args.language, domain="manual", source=src))
        EnvRuntime(src).smoke_test()
        print(json.dumps(Auditor().run(rec).to_dict(), indent=2, ensure_ascii=False))
        return 0

    if args.cmd == "report":
        out = Path(args.out)
        rows = [json.loads(l) for l in (out / "log.jsonl").read_text().splitlines() if l.strip()]
        for r in rows:
            d, c = r["diversity"], r["continual"]
            show = lambda x: "n/a" if x is None else f"{x:+.3f}"
            print(f"gen {r['generation']}: {r['candidates']} cand -> {r['smoke_pass']} smoke -> {r['audit_pass']} audit -> "
                  f"{r['kept']} kept | archive {r['archive_size']} | vendi {d['vendi']:.2f} cov {d['coverage']:.2f} "
                  f"alarm {d['alarm']} | bwt {show(c['bwt'])} fwt {show(c['fwt'])} | rejects {r['reject_reasons']}")
        return 0

    cfg = Config.load(args.config) if args.config else Config()
    cfg.loop.generations = args.generations
    cfg.loop.envs_per_generation = args.per_gen
    cfg.loop.out_dir = args.out
    auto_harvest = args.train and not (args.library or args.synth)
    if args.consolidate:
        cfg.continual.consolidate = True
    args.synth = args.synth or "demo"
    synth_llm = _build_llm(args.synth)
    adv = _build_llm(args.adversary) if args.adversary else (synth_llm if args.synth == "demo" else None)
    if args.solvers == "demo":
        solvers = demo_solvers(args.seed)
    else:
        solvers = [LLMSolver(_build_llm(s.strip())) for s in args.solvers.split(",")]
    if args.student:
        kw = {"base_url": args.student_url} if args.student_url else {}
        student = VLLMStudent(OpenAIClient(model=args.student, **kw))
    elif args.train:
        student = None
    elif args.solvers == "demo":
        student = SimulatedSolver("student", 0.0, args.seed + 99)
    else:
        student = solvers[0]
    if args.train and not args.student:
        print("note: pass --student <base model served by vLLM with runtime LoRA loading> so trained adapters are evaluated",
              file=sys.stderr)
    loop = Autocatalysis(cfg, Synthesizer(synth_llm, cfg.synthesis), Auditor(cfg.audit, adv, args.seed),
                         solvers, load_seeds(args.seeds), _make_trainer(args, cfg), student, args.seed)
    if auto_harvest:
        import microcosm as town
        records = town.export_envs(town.harvest(town.World(seed=args.seed).run(90), 400, args.seed, canaries=False))
        loop.input_records = []
        for rec in records:
            report = loop.auditor.run(rec)
            rec.audit = report.to_dict()
            rec.accepted = report.passed
            if rec.accepted:
                loop.input_records.append(rec)
        random.Random(args.seed).shuffle(loop.input_records)
    if args.library:
        if Path(args.library).resolve() == loop.library.path.resolve():
            ap.error("input and output libraries must have different paths")
        by_id = {r.env_id: r for r in Library(args.library).load() if r.accepted}
        if not by_id or any("def generate_split(" not in r.spec.source for r in by_id.values()):
            ap.error("harvest a fresh split-aware library with accepted records")
        loop.input_records = list(by_id.values())
        random.Random(args.seed).shuffle(loop.input_records)
    for e in loop.run():
        print(json.dumps({k: e[k] for k in ("generation", "candidates", "smoke_pass", "audit_pass", "kept", "archive_size", "growth")}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())

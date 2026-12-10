import argparse
import json
import subprocess
from pathlib import Path

from factory import P_SOLVER, _build_llm
from microcosm import INSTRUCTION, parse_world_answer


def main():
    parser = argparse.ArgumentParser(description="Render or run the frozen refund benchmark")
    parser.add_argument("--solver", help="a Cloudflare or OpenAI-compatible model")
    parser.add_argument("--lang")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    code = "import {refundPack} from './frozen-cases.mjs'; console.log(JSON.stringify(refundPack()))"
    pack = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=root))
    if args.lang:
        pack["cases"] = [case for case in pack["cases"] if case["lang"] == args.lang]
        if not pack["cases"]:
            parser.error("unknown language")
    if args.solver:
        llm = _build_llm(args.solver)
        pack["model"] = llm.name
        for case in pack["cases"]:
            prompt = case["document"] + "\n\n" + case["question"] + "\n" + INSTRUCTION
            try:
                reply = llm.chat([{"role": "system", "content": P_SOLVER}, {"role": "user", "content": prompt}],
                                 max_tokens=500, temperature=0)
                case.update(reply=reply, parsed=parse_world_answer(reply), correct=parse_world_answer(reply) == case["expected"])
            except (OSError, RuntimeError, ValueError) as error:
                case.update(reply=None, correct=None, error=type(error).__name__)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(pack, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()


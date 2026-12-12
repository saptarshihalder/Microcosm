#!/usr/bin/env python3
"""Serve local GGUF models to the experiment harness, one request at a time.

    python experiments/llm_server.py --models qwen2.5-coder-1.5b=PATH.gguf,qwen2.5-3b=PATH.gguf

POST / {"model", "messages", "max_tokens", "temperature"} returns the Workers AI shape:
{"response", "usage": {"prompt_tokens", "completion_tokens"}, "finish_reason", "ms"}.
Decoding is greedy at temperature 0, so a run is repeatable on the same build.
"""
import argparse, json, time
from http.server import BaseHTTPRequestHandler, HTTPServer

from llama_cpp import Llama

ap = argparse.ArgumentParser()
ap.add_argument("--models", required=True, help="name=path pairs, comma separated")
ap.add_argument("--port", type=int, default=8099)
ap.add_argument("--threads", type=int, default=4)
ap.add_argument("--ctx", type=int, default=8192)
args = ap.parse_args()
PATHS = dict(pair.split("=", 1) for pair in args.models.split(","))
loaded = {}


def model(name):
    if name not in PATHS:
        raise KeyError(f"unknown model {name}; have {sorted(PATHS)}")
    if name not in loaded:  # models stay resident: switching would reload weights and lose the prompt cache
        loaded[name] = Llama(model_path=PATHS[name], n_ctx=args.ctx, n_threads=args.threads, seed=0, verbose=False)
    return loaded[name]


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            started = time.time()
            out = model(req["model"]).create_chat_completion(
                messages=req["messages"], max_tokens=int(req.get("max_tokens", 512)),
                temperature=float(req.get("temperature", 0)), seed=0)
            choice = out["choices"][0]
            body = {"response": choice["message"]["content"], "usage": out["usage"],
                    "finish_reason": choice["finish_reason"], "ms": round(1000 * (time.time() - started))}
            status = 200
        except Exception as e:  # report, keep serving
            body, status = {"error": f"{type(e).__name__}: {e}"}, 500
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    print(f"serving {sorted(PATHS)} on 127.0.0.1:{args.port}", flush=True)
    HTTPServer(("127.0.0.1", args.port), Handler).serve_forever()

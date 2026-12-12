#!/usr/bin/env bash
# Runs the offline experiments one after another against experiments/llm_server.py.
set -u
cd "$(dirname "$0")/.."
for job in "$@"; do
  echo "=== $(date -u +%H:%M:%S) $job"
  node $job || echo "!!! failed: $job"
done
echo "=== $(date -u +%H:%M:%S) queue done"

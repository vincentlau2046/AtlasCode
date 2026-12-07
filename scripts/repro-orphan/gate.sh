#!/usr/bin/env bash
# §3-first 门禁：host-gone（死管道对端）孤儿遏制 gate——独立可执行，零外部状态。
# 流程：build（可跳）→ 顺序跑 b1/b2/b3 → 断言孤儿有界退（30s 内退场）。
# 判别核心：「orphan exited t+Ns」在场 + 「STILL ALIVE」缺席；exit code 不作判别位
# （③ fire 时点 mid-turn→1 / 收尾→0 双态，见 tests/func/cli-print-stdin-guard-fs.test.ts）。
# 任一场景无界存活（STILL ALIVE）即非零退出。
# usage: gate.sh [--skip-build]
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
ENGINE_DIR="${ENGINE_DIR:-$(cd "$ROOT/../.." && pwd)}"

FAIL=0
if [ "${1:-}" != "--skip-build" ]; then
  echo "=== build ==="
  if ! (cd "$ENGINE_DIR" && bun run build); then
    echo "GATE FAIL: build failed"
    exit 1
  fi
fi

for SC in b1 b2 b3; do
  echo ""
  echo "=== scenario $SC ==="
  LOG="$(mktemp "${TMPDIR:-/tmp}/atlas-repro-gate-XXXXXX")"
  bash "$ROOT/run-scenario.sh" "$SC" 2>&1 | tee "$LOG"
  RC="${PIPESTATUS[0]}"
  if [ "$RC" -ne 0 ]; then
    echo "GATE FAIL: scenario $SC run-scenario rc=$RC"
    FAIL=1
  elif grep -q "orphan STILL ALIVE" "$LOG"; then
    echo "GATE FAIL: scenario $SC orphan unbounded (STILL ALIVE after 30s)"
    FAIL=1
  elif ! grep -q "orphan exited" "$LOG"; then
    echo "GATE FAIL: scenario $SC orphan exit evidence missing"
    FAIL=1
  else
    echo "scenario $SC: orphan bounded-exit OK"
  fi
  rm -f "$LOG"
done

echo ""
if [ "$FAIL" -ne 0 ]; then
  echo "GATE FAIL"
  exit 1
fi
echo "GATE PASS"

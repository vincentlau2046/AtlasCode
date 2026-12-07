#!/usr/bin/env bash
# Run one orphan repro scenario and measure the orphaned engine:
#   usage: run-scenario.sh <b1|b2|b3>
# Self-contained: starts its own stub gateway, cleans up the orphan (自清)
# and the gateway on exit. Run artifacts land in a mktemp dir (not in tree).
# Env: ENGINE_DIR (default repo root), REPRO_ORPHAN_PORT (default 18999).
set -u
SC="$1"
ROOT="$(cd "$(dirname "$0")" && pwd)"
ENGINE_DIR="${ENGINE_DIR:-$(cd "$ROOT/../.." && pwd)}"
PORT="${REPRO_ORPHAN_PORT:-18999}"
OUT="$(mktemp -d "${TMPDIR:-/tmp}/atlas-repro-orphan-XXXXXX")"
NODE_BIN="$(command -v node)"
echo "scenario=$SC out=$OUT engine=$ENGINE_DIR"

cleanup() {
  # 孤儿自清 + gateway 回收（均为本脚本自建进程，本脚本负责清理）
  if [ -f "$OUT/engine.pid" ]; then
    EPID="$(cat "$OUT/engine.pid")"
    [ -d "/proc/$EPID" ] && kill -9 "$EPID" 2>/dev/null
  fi
  if [ -f "$OUT/gateway.pid" ]; then
    GPID="$(cat "$OUT/gateway.pid")"
    [ -d "/proc/$GPID" ] && kill "$GPID" 2>/dev/null
  fi
}
trap cleanup EXIT

mkdir -p "$OUT"

# 0. stub gateway (self-contained, PORT)
nohup "$NODE_BIN" "$ROOT/stub-gateway.cjs" "$PORT" > "$OUT/gateway.log" 2>&1 &
echo $! > "$OUT/gateway.pid"
for _ in $(seq 1 20); do
  (echo > /dev/tcp/127.0.0.1/"$PORT") 2>/dev/null && break
  sleep 0.25
done

# 1. sandbox config dir
CFG="$OUT/cfg"; mkdir -p "$CFG"
cat > "$CFG/settings.json" <<EOF
{
  "model": "stub-model",
  "defaultRole": "small",
  "availableModels": ["small", "premium", "fast"],
  "modelRoles": {
    "small":   { "provider": "stub", "models": [{ "model": "stub-model" }] },
    "fast":    { "provider": "stub", "models": [{ "model": "stub-model" }] },
    "premium": { "provider": "stub", "models": [{ "model": "stub-model" }] }
  },
  "providers": {
    "stub": {
      "baseURL": "http://127.0.0.1:$PORT/v1",
      "apiKey": "sk-stub",
      "api": "openai-completions",
      "defaultContextWindow": 100000,
      "defaultMaxTokens": 8192,
      "models": [{ "id": "stub-model", "name": "stub-model", "contextWindow": 100000, "maxTokens": 8192 }]
    }
  },
  "env": { "DISABLE_AUTOUPDATER": "1" },
  "mcpServers": {}
}
EOF

# 2. run parent (it SIGKILLs itself, orphaning the engine)
env -i \
  HOME="$HOME" PATH="$PATH" TERM=dumb \
  ATLAS_CONFIG_DIR="$CFG" \
  OPENAI_AUTH_TOKEN="sk-stub" \
  ATLAS_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL=1 \
  ATLAS_DISABLE_ASCEND_MARKETPLACE_AUTOINSTALL=1 \
  ATLAS_DISABLE_ATLAS_MARKETPLACE_AUTOINSTALL=1 \
  ATLAS_DISABLE_NONESSENTIAL_TRAFFIC=1 \
  DISABLE_AUTOUPDATER=1 \
  "$NODE_BIN" "$ROOT/repro-parent.cjs" "$SC" "$OUT" \
    "$NODE_BIN" "$ENGINE_DIR/dist/cli.js" \
    -p "hello" --output-format stream-json --verbose --approval-channel stream-json \
  > "$OUT/parent-stdio.log" 2>&1
PARENT_RC=$?
echo "parent gone (rc=$PARENT_RC, SIGKILL expected)"

EPID="$(cat "$OUT/engine.pid" 2>/dev/null || true)"
if [ -z "$EPID" ]; then echo "NO ENGINE PID"; exit 1; fi

# 3. cwd-deleted form (orphans had cwd deleted)
WS="$OUT/ws"
sleep 0.3
rm -rf "$WS" 2>/dev/null

# 4. sample orphan: alive? cpu ticks over 3s? exit within 30s?
sample() {
  if [ -d "/proc/$EPID" ]; then
    awk '{print $14+$15}' "/proc/$EPID/stat" 2>/dev/null || echo 0
  else
    echo 0
  fi
}
S1="$(sample)"; sleep 3; S2="$(sample)"
echo "cpu-ticks-3s: s1=$S1 s2=$S2 delta=$(( ${S2:-0} - ${S1:-0} ))"

DEADAT=""
for i in $(seq 1 30); do
  if [ ! -d "/proc/$EPID" ]; then DEADAT="t+${i}s"; break; fi
  sleep 1
done
if [ -z "$DEADAT" ]; then
  echo "orphan STILL ALIVE after 30s"
  S3="$(sample)"; sleep 3; S4="$(sample)"
  echo "cpu-ticks-3s-second-window: s3=$S3 s4=$S4 delta=$(( ${S4:-0} - ${S3:-0} ))"
  echo "orphan cmdline: $(tr '\0' ' ' < /proc/$EPID/cmdline 2>/dev/null | cut -c1-160)"
  echo "orphan ppid: $(awk '{print $4}' /proc/$EPID/stat 2>/dev/null)"
else
  echo "orphan exited $DEADAT"
fi

echo "--- engine stderr tail ---"
tail -5 "$OUT/engine-stderr.log" 2>/dev/null
echo "--- parent log ---"
cat "$OUT/parent.log" 2>/dev/null
echo "--- artifacts preserved at: $OUT ---"

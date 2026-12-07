#!/usr/bin/env bash
# Probe a spinning orphan: syscall profile + thread CPU + wchan.
set -u
EPID="$1"
DUR="${2:-3}"
echo "=== pid=$EPID ==="
echo "--- status (ppid, threads) ---"
grep -E "PPid|Threads" /proc/$EPID/status
echo "--- syscall profile (${DUR}s, all threads) ---"
timeout $DUR strace -f -c -p "$EPID" 2>&1 | tail -25
echo "--- per-thread cpu ticks ---"
for t in /proc/$EPID/task/*; do
  tid=$(basename "$t")
  awk -v t="$tid" '{print t": utime+stime="$14+$15" wchan="}' "$t/stat" 2>/dev/null | head -1
  cat "$t/wchan" 2>/dev/null; echo
done

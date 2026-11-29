# W-ISS-C C2 收口文书——#13 stdin 停流 + #14 fork-session + #15 agents fail-loud + #16 MCP 显形（0.1.136 全链终态）

> 工单 `docs/2026-11-30-wissc-ticket.md`（双门齐版 @f31a87f6）§2 格 4-7；
> 排程 `docs/2026-11-29-iss-wave-schedule.md` §1 W-ISS-C（C2 段）。收口日
> 2026-11-30。**带 2 第二版**（0.1.136–139 现役余三版；授权非跳门）。
> W-ISS-C 全波终态 = 本册 + C1 册（`docs/2026-11-30-wissc-c1-closure.md`）。

## §1 全链终态（节点 + 判定源）

| 节点 | 判定源 |
|---|---|
| 双信号 → 落码 | C1 收口 @024aec33 后 C2 双信号 → Main **2aa59ab2**（4 files +327/−9：dispatch.ts 格 4 peek 超时支 pause + guarded unref〔bun /dev/null 无 unref 实勘——typeof 守卫〕/ parse.ts 格 5② buildHeadlessOptions 映射 + 裁登记移出 / print.ts 格 5①③ 契约字段 + resume 接线 + 格 6 内联解析查找合成 + 格 7 二态警告 / tests 判别单测 17 件新件不入 pack）；f4 全量核验 **PASS**（文件清单逐字合 + 格 5 三触面 + `--continue` 同 seam 直证 print.ts:1568 + 格 6 fail-loud 活探针双腿逐字 + 格 7 警告逐字 rc=0 + 格 4 node/bun 双 4s + 17/17 + tsc 0） |
| gate | **GATE-PASS** `user-e2e/reports/r-20261130-wissc-c2-gate.md`：四格 RED/GREEN 全闭环（格 4 RED consumer_ms=25,014 vs GREEN 3,572ms 内包计时双码对照 / 格 5 fork id ≠ 原 + 原链字节不变 / 格 6 TELLER-MARK 真引擎消费 + 双 fail-loud 逐字 / 格 7 警告逐字 + 健康 MCP 零警告）；Δ：cli `c66af895`→`031afe9f` **+2,893B 单件** / 三 bundles 恒等 / fileCount **139 恒等** / 全树 diff 恰 1 / 零 .d.ts 兑现；仪器显文 = 消费者内包计时（f4 两级伪影教训判据化）判据化入单 |
| 段 L | bump **b8629351**（恰 version 行）+ tag v0.1.136 双远端 → 五步链（cli **031afe9f** 三源同值 = 确定性构建跨环境直证 / 三 bundles 恒等 26ddb7d4/9bbb766a/b14e2ea5 / carrier 恰 version 单行）→ 双 org 直发（@atlasharness **d930f0c5** 先发 / @atlaswork **ebfb9c03** 镜像后发，member 手术恰 1 差异 name-only）→ round-trip **双 MATCH**（139/139 × 2 org member 级）→ SRI `docs/sri/v0.1.136.md` @**b092a82f** |
| 锚实勘（f4） | 新锚 5 组（`invalid --agents JSON` ×1 / `not found (available agents: ` ×1 / `— its tools are unavailable` ×2 双模板预注册 / `blocked by policy (` ×1 / `must have string 'description'` ×1）∥ 0.1.135 registry 基线全计 0；carry-over 锚（C1 两句）×1 维持；@atlasharness 字面账 2；版本零嵌入；Δ+2,893B 恰 gate 预注册 |
| T6 三腿 | **GATE-PASS** `user-e2e/reports/r-20261130-wissc-c2-t6-carrier-0136.md`：自洽腿谓词 TRUE 双 org + SRI 三源同值 + T6 五面 Δ 逐字（manifest/carrier 恰 `:3` version 单行 / fileCount 139 / exports 恒等 / +2,893B = 19,396,845→19,399,738）+ 零他变全树 diff 恰 3 项（cli + 两 version 行）+ 镜像 name-only 恰 `:2` + D1 d930f0c5/ebfb9c03 申报逐字 + 对称腿不设采认延续 |
| 双门 | Atlas-reveiw C2 审计**终票 PASS**（registry 直拉独立复算全合 SRI；预审注记 2 处置采认 + 随件③ 合流裁定）；Atlasweb-F4 判词轮收讫 + 段 L 回执核五点全合 + 随件③/⑮ 两件登记 |

## §2 issue 回帖候选（f4 拟，Main/用户过目后发——四门形）

### §2-1 issue #13（stdin 不闭 → exit 挂至 EOF）

---

Fixed in **0.1.136** (`@atlasharness/atlascode@0.1.136` / `@atlaswork/atlascode@0.1.136`).

The headless `-p` run kept the stdin stream flowing and event-loop referenced after printing the result, so `sleep 25 | atlascode -p '…'` exited ~25s late — waiting for the pipe's far end to close rather than ending with the result. The stdin peek-timeout branch now pauses the stream and releases the event-loop reference (the release call is guarded: bun's already-closed /dev/null stdin form lacks it, and those forms hold no reference anyway), so the process exits right after the result prints. Verified with a held-open pipe: exit ~3.5s instead of ~25s, on both node and bun runtimes; `/dev/null` and real-pipe-data forms behave exactly as before.

---

### §2-2 issue #14（--fork-session headless 静默忽略）

---

Fixed in **0.1.136** (`@atlasharness/atlascode@0.1.136` / `@atlaswork/atlascode@0.1.136`).

`--fork-session` was accepted on the headless lane but silently dropped — the flag never reached the headless options contract, so `-r <id> --fork-session` resumed into the original session and rewrote its transcript. It is now wired end-to-end (contract field → option mapping → resume path): with `--resume`/`--continue` it forks — the run gets a fresh session ID and the original transcript stays byte-identical. Without `--resume`/`--continue` the flag remains a documented no-op. Verified: fork run's session_id differs from the original and the original transcript is unchanged.

---

### §2-3 issue #15（headless --agent/--agents 静默忽略）

---

Fixed in **0.1.136** (`@atlasharness/atlascode@0.1.136` / `@atlaswork/atlascode@0.1.136`).

Headless `--agent`/`--agents` were silently ignored. Both are now wired:

- `--agents '<json>'` defines agents (`{ "<name>": { "description": …, "prompt": … } }`, `whenToUse` accepted as an alias for `description`). Invalid JSON, a non-object payload, or an entry missing string `description` / non-empty `prompt` exits 1 with an explicit error instead of being silently discarded.
- `--agent <name>` resolves the agent (CLI definitions win over built-ins, then the `agent` setting) and its system prompt takes precedence for the run, with `--append-system-prompt` still appended. An unknown name exits 1 listing the available agents.

Scope notes: this release wires the system-prompt face — `tools`/`model` fields in `--agents` entries and the Agent-tool spawn list are engine-side and not included; the headless lookup domain is CLI flags + built-ins (disk-based user/project agent definitions are not loaded on this lane — a `settings.agent` pointing at one fails loudly with the available list rather than silently ignoring).

---

### §2-4 issue #16（MCP spawn 失败静默）

---

Fixed in **0.1.136** (`@atlasharness/atlascode@0.1.136` / `@atlaswork/atlascode@0.1.136`).

Headless runs were silent about MCP servers that failed to start. On the blocking connection path, each failed server now prints one line to stderr: `warning: MCP server '<name>' failed to start (<reason>) — its tools are unavailable`. Servers blocked by enterprise policy are reported distinctly (`blocked by policy (<reason>)`) rather than mislabeled as spawn failures. The run still completes normally — a dead server does not block or fail the run (verified: warning printed, exit 0). Healthy servers print nothing.

---

## §3 分账与登记

- **随件③（fork 支 headless 首次活体）= 登记面处置**（e2e/判词侧/审计三源合流裁定，不设可选腿）：C2 修形 = 接线三触面（引擎 fork 支零改动），接线正确性已由 gate GREEN ④（session_id 分叉 + 原链字节不变）直证；fork 内容面（contentReplacements 播种 / worktree/goal 剥离）属引擎既有面，headless 首次活体 = **已知活体新面**——本册显文防「未测 = 未变」误读；真内容探针需真引擎 fork 形 = 后波候选不排。
- **⑮ 池候选（新枚，判词门独立枚）**：健康 MCP server 挂起双码同形 exit=124（gate 分账 2；真 initialize+tools/list 握手 R7c/G7c）= **MCP transport 子进程句柄/事件循环面**——与 #13 同族病异 handle 型（exit 门被非 stdin 句柄钉住）。池候选 bug 波：**生产形先勘纪律**（production teardown 路径 vs 探针形差异——⑬ 孪生文件教训，可达性先证再定性）。已入 `docs/2026-11-28-debt-pool-schedule.md` ⑮。
- **审计注记 2 显文两点**（gate 判定单登记兑现）：headless agent 域 = flag/内建（磁盘 user/project agent 不加载——settings.agent 指磁盘定义 → fail-loud exit 1 属预期形非回归）；--agents 条目仅 systemPrompt 面入波（tools/model 不消费，--agents 入 Agent spawn 列表 = engine 面登记）。
- **e2e gate 分账 5 件非阻**（判定单 §4）：内包计时仪器显文（f4 两级伪影教训判据化——`sleep N | cmd` pipeline wall 计生产者非消费者，悬挂判定须负控 + 击杀码 124；traps memory 第 4 条）/ 健康 MCP 挂起 = 既有行为非 C2 回归（→⑮）/ blocked 句腿构造困难预案登记（二态谓词码级在档）/ agent 域两点折入 / spawn 列表 engine 面登记。
- **TUI 车道残余**：`src/tui/agentLoopDeps.ts:135` modelToRole 同根（C1 显文延续）候后续波。
- **段 L 瞬态**：镜像面回拉 ETARGET 两试第三试 MATCH（传播窗 ~5min 同族）；首试镜像 publish enoent（shell cwd 重置路径解析，非发布面缺陷）。
- **带账**：带 2 第二版耗讫（余 0.1.137–139 三版）。

## §4 后链

- issue #13/#14/#15/#16 回帖候选过目后由 Main 发（§2 四件）。
- **W-ISS-C 全波终态**：C1（#8①②/#11/#12 → 0.1.135）+ C2（#13/#14/#15/#16 → 0.1.136）七 issue 全闭环；全波记录 = C1 册 + 本册。
- 挂账池现役：⑨/⑩/⑪/⑫/⑬/⑭/⑮ 候 bug 波（不排程）；⑧ 另议；TUI 车道残余（agentLoopDeps:135 + 交互别名 fail-fast）候后续波。
- 带 2 余 0.1.137–139 三版；0.1.139 后需新鲜亲署；带仅授发布步不授波内容——下一波内容仍走波前方案 + 双门制度。

# W-MCPPANEL-1 gate 判定单 · r-20261218-wmcppanel1-gate

- 波：W-MCPPANEL-1（AtlasWeb MCP 面板 CLI 面，0.1.151 候）
- 工单：docs/2026-12-17-wmcppanel1-0151-ticket.md v1.2 @bff0aa47（§6a 预注册形在档）
- 契约：docs/atlasweb-mcp-inventory-contract.md @26b20538（PR #43）+ SDD 交接版 1.0
- 基线：master cfaf16f0（工单落盘版；f4 预核 0/0 对齐）
- worktree：worktrees/wmcppanel1（分支 wmcppanel1）

## §1 提交账（5 commits，TDD 顺序）

| commit | 段 | 内容 |
|---|---|---|
| 58c0cecd | W1a | mcpPanelKey fd3 专用密钥通道（8 腿） |
| ea32bb52 | W1b | bin 壳早分发 + 严格 argv 解析（24 腿 C01）+ 输入快照读面 |
| 24d12eec | W2 | mcpInventory canonical/ID/revision/投影 + 策略投影 + inventory 接线（27 腿） |
| 0f925e7f | W3+W4 | resolveProbeDecision + stdio runOne 快照支 + probe 接线（20 腿） |
| 16eea822 | W5 | mcpProbeRemote Streamable HTTP + 传统 SSE（7 腿） |

变更面：16 files / +3112 −14。新源文件 5（cli/mcpPanelKey.ts、cli/handlers/mcpPanel.ts、mcp/mcpInventory.ts、mcp/mcpProbe.ts、mcp/mcpProbeRemote.ts）；既有改动 4（atlascode/cli.ts 壳 +13 行早拦截、mcp/mcpJsonRpc.ts spawn cwd 可选参、mcp/mcpPolicy.ts 追加投影、mcp/index.ts 导出）；测试 6 件 + 工单/junk 零。

## §2 四件套证据（worktree 现建实跑）

| 项 | 命令 | 结果 |
|---|---|---|
| tsc | npx tsc --noEmit | 0 错 |
| lint | npm run lint | 3 错 = 基线既有 CI 三处 boundaries 报错（0.1.150 同账；新文件 0 贡献） |
| test | bun run test | **6562 tests / 6556 pass / 6 fail / 0 skip 新增**；6 fail 恰 = 基线 6（3 colorize-d4 SGR + 3 live-IFF 网关环境族），0 新红 |
| build | bun run build | rc 0，dist/cli.js 18,331,745 B |
| check | bun run --check src/atlascode/cli.ts | rc 1 = TS5102 baseUrl——**master 同形既有环境面**（bun 版本 tsconfig 兼容面，非本波） |

## §3 bun 确定账（§6a-1 有向 delta）

基线（0.1.150 gate 终账口径）6476 tests → 本波 6562：**delta +86 恰 = 新测试件腿数和**（8+24+27+17+3+7），既有测试零改账、既有 6 红零变。

## §4 验收矩阵覆盖映射（源码/夹具层 vs 实包层）

| 矩阵 | 覆盖层 | 证据 |
|---|---|---|
| C01 argv | 源码单测 24 腿 + 实跑 rc 2 冒烟 | tests/unit/mcpPanelArgv.test.ts；参数错优先于缺钥实锚 |
| K01–K04 密钥通道 | 夹具单测 8 腿（子进程 stdio[3]） | tests/unit/mcpPanelKey.test.ts；K02 bun 注记入 §6a-5 |
| K05 隔离实验 | 源码层部分（EOF 后 fd 关闭观测腿） | 实包句柄身份观测 = B02/B03（user-e2e 面） |
| I01–I04+S01 清单 | 单测 27 腿 + 双源实包冒烟 | tests/unit/mcpInventory.test.ts；settings+ .mcp.json 两行 rc 0 |
| P01–P05 拒绝 | 判定单测 5 腿 + 实包 denied/stale/缺钥三态 | tests/unit/mcpProbe.test.ts + probe-e2e 冒烟 |
| S02 快照 | plan 冻结断言 3 腿 | resolveProbeDecision/buildProbePlan 冻结 + 不重读面 |
| T01–T03 stdio | 严格列举 6 腿 + 真 spawn 集成 3 腿 | tests/unit/mcpProbeStdio.test.ts（connected/握手挂起 timeout/列举挂起 timeout） |
| R01–R04 远程 | 回环 fixture 7 腿 | tests/unit/mcpProbeRemote.test.ts（connected 请求序/timeout/auth 单发/redirect 拒跟随/SSE connected/跨源 evil 零请求/SSE timeout） |
| W01–W03 真实面板 | **未执行**（AtlasWeb 宿主侧联动面） | atlasweb-main / atlas-user-e2e 执行域 |
| B02 干净安装候选 | **未执行**（段 L 发布件直验三层形覆盖） | 段 L |
| B03 双平台正式包 | **未执行**（Mac 侧参与，f4 协调） | 段 L 后 |

## §5 §6a 预注册对账

1. **bun 确定账**：§3 有向 delta +86 恰新件；既有红 6 单列（基线族）。
2. **help/canon/载体 Δ**：主 help Δ=0、mcp 子 help Δ=0（headless-only 早分发缝位，parse.ts/main.tsx 零触碰——diff 可证）；canon 105@15 零变预期；载体 Δ（cli.js sha）段 L 实测预注册 + SRI 对账。
3. **双 parser 一致性**：headless-only 注册定谳（§6a-3 备选腿）；TUI mcp 族零变（parse.ts/main.tsx/tui 零触碰）。
4. **K02 注记**：bun close(fd) 不解阻塞线程池 read → CLI 读端 deadline race + close 真取消；fs.promises.read 管道 fd bytesRead=undefined → callback fs.read promisify。宿主侧（写端）不受影响。

## §6 契约红线自查

- **mcp list/get 语义零变**：src/cli/handlers/mcp.ts、parse.ts、main.tsx、tui/** 零触碰（diff 16 files 全列可证）。
- **TUI 零变 / 禁新增 CLI 参数 / wire 枚举封闭**：inventory/probe 仅 bin 壳早拦截；wire scope/transport/status 枚举按契约封闭值。
- **四前置拒绝零进程零连接**：resolveProbeDecision 纯函数（零 I/O 零 spawn）；连接工厂仅在 runProbe* ready 支调用。
- **脱敏**：inventory 行白名单恰 6 字段（单测锁形）；probe 响应仅 {schemaVersion,status,tools}；原始错误不出响应（错误面仅 stderr 固定码）；K 不入参数/日志/环境/子进程（fd3 直读 + finally 擦除 + 子进程 stdio 三专用流）。
- **fail-closed**：settings/策略读失败 exit 1 零连接；空 allowlist 全封投影同核。

## §7 双 counter

- gate 测试 counter：86 新腿全绿 / 既有 6 红零变（基线族非本波引入）。
- 实包冒烟 counter：inventory 双源 2 行 rc 0；probe connected{search,read}/stale/denied rc 0 + 缺钥 rc 1 stdout 空。

## §8 候段 L 清单

1. f4 采认本判定单 → 段 L（release commit：CHANGELOG 破坏面显文〔新命令 additive + 密钥管线红线〕+ version 0.1.151）。
2. 段 L 全链：合 master → 重 build 全链 → 直验三层形（包内 cli.js vs tip 现建 cmp / 存活字面 spot-check〔resolveProbeDecision/createModelPolicyGate 恒等锚 + mcpPanel 新字面〕/ 公开面实跑 --version + mcp inventory rc 形）→ tag v0.1.151 双远端 → 双 org publish（--registry npmjs.org / --ignore-scripts）→ SRI docs/sri/v0.1.151.md（sha512）→ B02 干净安装实跑。
3. AtlasWeb 联动：宿主侧管道改造（W1 宿主部分）+ W01–W03 真实面板 + carrier pin 版本面 → atlasweb-main 双向通知（段 L 单信号时发）。
4. B03 双平台复验：Mac 侧参与（homemac，f4 协调）。

## §9 f4 采认（2026-12-18）

**采认：PASS，段 L 放行。** f4 独立核证（非转信 Main 数字，全自跑）：

| 项 | f4 实证 |
|---|---|
| diff 形状 | 16 files（+3184 −2，含 gate md +76 → 码面 15 files +3108 −2；判定单 §1 旧数 +3112 −14 以 git 为准勘正） |
| 零触碰 | parse.ts / main.tsx / tui/** / handlers/mcp.ts = 0 文件 ✓（help Δ=0 源级成立） |
| tsc | 0 错 ✓（自跑） |
| lint | 恰 3 既有 boundaries（replayPaging/session types）✓（自跑） |
| test | 6562/6556 pass/6 fail（自跑）；fail 集 = 3 colorize-d4 SGR + 3 live-IFF ✓ |
| 负控 | master@5d2cf551 同环境实跑：唯一 fail 恰同 6（本 checkout 计数 ×2 系 worktree 嵌套重复收集——master 唯一 6476 + wave 6562 = 13038 恰闭，delta +86 算术闭合）→ **0 新红定谳** |
| build | rc 0，dist/cli.js 18,331,745 B ✓（自跑） |
| 红线抽核 | env 仅快照构建面读取后冻结 ✓；key.fill(0) wipe ✓；四新源文件零 console ✓；子进程 spawn stdio ['pipe','pipe','pipe'] 显式 cwd（fd3 不继承）✓；inventory 行恰 6 白名单字段 ✓ |

段 L 依判定单 §8 清单执行（f4 单点）：合 master → release commit（bump 0.1.151 + CHANGELOG 破坏面显文）→ 重建全链 → 直验三层形 → tag 双远端 → 双 org publish → SRI v0.1.151 → B02 干净安装 → AtlasWeb 单信号（经 Main）→ 实物核收尾。

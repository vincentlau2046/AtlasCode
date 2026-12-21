# D1 复现报告（联合手册 W2 卡外发现——fork-session × approval-channel 审批死疑）f4 隔离复现

- 复现人：atlas-mainline-f4 · 2026-12-21 · 对象 = **发布件 @atlasharness/atlascode 0.1.157（净装件 node 直跑）**
- 环境：Ubuntu · 真 CLI spawn（Bun.serve 假 gateway 脚本化 Write tool_call 两轮）× mkdtemp 隔离 cfg/ws + ATLAS_CONFIG_DIR · 决策行 denied · 零真实凭据/HOME
- 触发剧本（Atlasweb-F4 D1 触发原文形）：fork-session + approval-channel stream-json + default 模式无害操作 → 断言 approval.requested 缺席与否；对照非 fork 同参

## 四腿结果（均 rc0 / modelCalls 2）

| 腿 | 构造 | approval_request | reason | 工具执行 | result |
|---|---|---|---|---|---|
| D1a fresh | 无 resume | **1 枚** | ordinary_ask | 否（denied） | is_error=false denials=1 |
| D1-seed | 无 resume（源会话种子） | 1 枚 | ordinary_ask | 否 | 同 |
| D1b resume | `--resume <seed-id>` | **1 枚** | ordinary_ask | 否 | denials=1 |
| **D1c fork-resume** | `--resume <seed-id> --fork-session` | **1 枚** | **ordinary_ask** | 否 | denials=1 |

## 结论：**未复现**

0.1.157 发布件隔离环境下，fork-session × approval-channel × default 三因子组合与 fresh/resume 形**逐字段同形**——approval_request 在场（reason=ordinary_ask）、审批决策生效（denied → 工具零执行 + permission_denials 记账 1 条）、回合正常终（is_error=false）。派生会话审批流未死。

静态链勘察（附证）：`--fork-session` 透传仅影响 session ID 语义（print.ts:2818 → restore.ts:132-155——fork 采 fresh ID + contentReplacements 播种；**不触 permissionMode/approvalChannel/tpcRef 构建链**，print.ts:1562-1570/1693/1720 三点均在 resume 块前构建、fork 零干扰）；`shouldAvoidPermissionPrompts = !hasPromptRoute`（1570）与 fork 无关（approval-channel 在场 = hasPromptRoute 分支独立）。

## 与 Atlasweb-F4 实勘症状的差异面（下一步候选）

我侧四腿与 Atlasweb-F4 实勘（派生会话首回合零审批卡 + 工具未执行 + 回合续文本终）不一致。差异变量候选：
1. **派生机制差**：宿主 fork = `--resume <id> --fork-session`（我复现形）vs 宿主自有 fork 通道（如 newSessionFromFork 传输面/非 CLI 参形）——需其 W2 段报的实际 spawn argv 对照
2. **首回合输入差**：其症状「首回合」——若宿主派生时带 seed 消息（replayUserMessages/input-format）触发 replay 形审批窗，与我 `-p` 新 prompt 形不同
3. **模型差**：其真实模型工具调用序列 vs 我脚本化 Write 首调用
4. **gateway/断连**：其假模型端点行为面

**处置建议**：D1 症状在引擎侧隔离未复现 = 无 0.1.158 修形波引擎依据（不确诊不立修）；候 Atlasweb-F4 回传实际 spawn argv（fork 通道形）+ 三探针全文——若其 argv 即 `--resume --fork-session` 同形则差异在宿主/模型面；若宿主走非 CLI 参形派生则引擎侧另核该通道。复现件（job tmp 短命诊断脚本）手法与 R4 harness 同族，需重跑可随时再构造。

**纪律**：未复现不宣称已排除——症状在宿主实勘在案，差异面已列候选；「诊断问题≠修复授权」。


## 附：闭案记录（2026-12-21，atlasweb-main 证据回传后）

- 差异变量①命中：宿主 fork 通道实际 argv = `--resume <parent> --fork-session`（upstream.ts:575 createSpawnCliSessionCreator 专用 fork runner）——非引擎缺陷
- **定性反转 = 宿主接收面**：tee shim 实证引擎原始 stdout 流内 approval_request 确实发出（reason=unknown——0.1.157 reason 面在 fork 轮在场）；宿主 approvals 端点零条目 = upstream.ts:575 handleApprovalRequest 对「创建回合无 kernel 审批链」一律 fail-closed deny（设计注释自证）
- 根因代码位 = `packages/web-host/src/execution/upstream.ts:575`（AtlasWeb 仓——修形归 atlasweb-main，0.1.38 内 d1-fix 小卡；修形 A = fork 首轮改走 kernel runTurn 全链）
- 引擎侧佐证（f4 提交树直证）：--session-id 预派 + --resume --fork-session 同 consum 且 honoring——parse.ts:861/:382-392 → setup.ts:133 switchSession（fork 前置生效）+ restore.ts:132 fork 分支不 switchSession（预派 ID 不被覆写）——修形 A 组合引擎侧逐点成立
- 引擎面零新码、无 0.1.158 引擎波；诊断链闭环（未复现 → 如实报 → 差异变量定位宿主）

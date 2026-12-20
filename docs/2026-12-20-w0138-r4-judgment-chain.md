# R4 复现报告 · Code 判定链（联合手册 §02-R4 → B 卡 AC-03 枚举输入）

- 复现人：atlas-mainline-f4 · 2026-12-20 · 复现对象：**发布件 @atlasharness/atlascode 0.1.156（registry 件直跑）+ 源码树 @2bf5f5da 对照，两形同果**
- 环境：Ubuntu · 真 CLI spawn（`node dist/cli.js` / `bun run src/atlascode/cli.ts`）× 假 OpenAI gateway（本机 Bun.serve，脚本化 Write tool_call → 终文两轮）× mkdtemp 隔离 cfg/ws + `ATLAS_CONFIG_DIR` · **零真实凭据/零真实 HOME/零推理外联**（决策行统一 denied，危险路径零落盘）
- 手段：三腿对照（D=default 隐式 + 无害 Write；B=bypassPermissions + 同一无害 Write；S=bypassPermissions + Write `.gitconfig`〔DANGEROUS_FILES @ `src/tui/utils/permissions/filesystem.ts:60`〕），观测 permission_mode 回执 + approval_request 在场性与其顶层字段 + 工具执行与否 + exit code。

## 复现结论：**确定性复现（两形同果）**

| 腿 | 回执 requested/effective | approval_request | 工具执行 | 判定来源（引擎内部 decisionReason） |
|---|---|---|---|---|
| D default+无害 | default/default | **1 枚** | 否（host denied） | 3 终端 passthrough→ask（ordinary ask，无规则命中） |
| B bypass+无害 | bypassPermissions/bypassPermissions | **0 枚** | **是**（marker 落盘） | 2a 模式直放 |
| S bypass+`.gitconfig` | **bypassPermissions/bypassPermissions** | **1 枚** | 否（host denied） | **1g safetyCheck bypass-immune**（`src/permissions/permissions.ts:306-313`——判定序 1d deny/1f 内容 ask/1g safety check 均先于 2a bypass 直放） |

**故障形**（= 手册 R4「回执确为 Bypass 仍待批」）：腿 S——回执明确 `requested:"bypassPermissions", effective:"bypassPermissions"`，approval_request 照发。**引擎侧行为按设计正确**（安全检查/显式内容 ask 规则 bypass-immune 是刻意语义，单测在案 `tests/unit/permissions.test.ts:258/279`）；但——

## 结构化缺口（AC-03 直接输入）

approval_request wire v2（0.1.154 冻结）顶层字段实测：

```
approval_id, input_digest, kind, operation_id, session_id, tool_name, type
```

**零 reason/判定来源字段**——腿 D（ordinary ask）与腿 S（safety check）的 approval_request 在 wire 上**逐字段不可区分**。宿主无从判定「Bypass 失效」「Bypass 按设计拦下安全检查」「显式内容规则 ask」，只能一律当待批或误报模式失效——与手册核对点④「当前审批通道缺少足以可靠区分这些原因的结构化字段」逐字吻合。

链条定位（缺口注入点）：
1. 引擎内部**已有**完整判定来源：`permissions.ts` decisionReason 七变体联合（rule/mode/subcommandResults/classifier/workingDir/safetyCheck/other）
2. **print.ts ask 分支（:1775-1802）丢字段**：`approvalChannel.requestApproval({toolName, input, sessionId, ruleOffer})`——decisionReason 未传
3. approvalChannel wire v2 无 reason 面（`approvalChannel.ts` 契约注释只有 kind/purpose/input_digest/operation_id）
4. SDK lane 已有半残先例：`structuredIO.ts:708 decision_reason` 存在但 `serializeDecisionReason`（:92）**剥掉 rule/mode/subcommandResults**（仅 classifier/workingDir/safetyCheck/other 的 reason 字符串过）——旧仓 feature 早退支逐字，非可复用形

## AC-03 枚举映射表（B 卡 SDD 原料）

| 枚举值（拟） | 引擎判定来源（decisionReason） | bypass 态行为 |
|---|---|---|
| `ordinary_ask` | 3 终端 passthrough→ask（无规则命中，mode default/acceptEdits） | 转 2a 直放 |
| `explicit_ask` | 1b/1b-p/1f 规则 ask（type:'rule'，ruleBehavior:'ask'） | **bypass-immune 仍 ask** |
| `safety_check` | 1g（type:'safetyCheck'） | **bypass-immune 仍 ask** |
| `policy_denied` | 1a/1a-p/1d deny（规则 deny/工具自拒） | 不产 approval_request（deny 非待批）——落**拒绝事件面**非审批面 |
| `unknown` | decisionReason 缺失/其余变体 | fail-closed 呈 unknown |

## 对故障②的引擎侧归因贡献

用户报「执行仍要求审批」双解释面：① 宿主 UI 缺陷（Atlasweb-F4 已定：模型失败清确认勾 → W3 折入）② **引擎侧本形**——Bypass 态遇 safety-class/规则-class 操作按设计待批，且 wire 无 reason 字段使宿主无法区分设计与失效。腿 B 证明 Bypass 普通操作通路完好（直放+落盘），故障②非「Bypass 整体失效」。

## 脱敏与回归锚

- 证据全隔离：workspace_id/session_id = mkdtemp 一次性 ID；无真实路径/凭据/用户数据；gateway 仅计数调用。
- 复现件：job tmp 短命脚本（诊断件不入仓——`诊断≠清理授权` 纪律）；**入仓回归腿归 B 卡实施**（Main lane）——建议 A-T 之外另立 R4 回归腿三枚（D/S 两腿断言 reason 字段形 + B 腿直放）。
- 单测既有锚：`tests/unit/permissions.test.ts` 26 pass（1f/1g bypass-immune 在案）。

→ 喂 B 卡（AC-02/03/04）SDD：reason 枚举 + wire 字段名/版本协商（approval_request v3 或 additive optional 字段——旧消费者零破坏）候 B 卡工单冻结。

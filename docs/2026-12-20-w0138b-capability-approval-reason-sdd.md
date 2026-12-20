# W-0138B 能力预检 + 强制审批解释 + 执行回执契约 SDD 草案 v0.9（AC-02/03/04）

- 出单：atlas-mainline-f4 · 2026-12-20 · 源 = 联合手册 §03-B（AC-02 能力预检 / AC-03 强制审批解释 / AC-04 执行回执）
- 基线：AtlasCode master 8d485e33（0.1.156 在役）；需求锚 = **R4 判定链复现报告** `docs/2026-12-20-w0138-r4-judgment-chain.md` @f291d5a0（发布件直跑实证）+ 手册 §03-B 五条
- 触发：Atlasweb-F4 2026-12-20「B 卡 SDD 即出草案，不必候 02b——B 的输入已齐（R4 + 02 报告）」
- 状态：**草案 v0.9——候 Atlasweb-F4 双向冻结（含宿主消费判据）→ Atlas-reveiw 审计（以 R4 文档为需求锚对照审）→ 触发信号实施**

## 0. 需求锚（手册 §03-B 逐条）

1. 按实际选择的模型与恢复会话核对能力，启动时同源重验；预检不触发推理；配置漂移不允许沿用旧通过结果
2. 保留 `permissions capabilities --json --version-contract 1` 及现有规则接口；旧调用无新增必填项；v1 的 session_id=null 不假装查到续轮配置；新语义先定版本协商
3. permissionGate 保留判定受控类别，沿 print 审批通道传给界面；枚举 `ordinary_ask | explicit_ask | safety_check | policy_denied | unknown`；硬拒绝不能变为可批准；禁回传原始规则/环境变量/提示词/未脱敏路径
4. 回执核对 v/workspace_id/session_id/requested/effective；0.1.156 结构化失败主要覆盖 Auto，不可猜测其他模式失败原因；补可判定的拒绝和失败面；明确无会话前失败、零工具轮、重连、非零退出与旧消费者行为；禁无提示降级；校验在引擎副作用之前
5. 测试老 Web + 新 Code、新 Web + 旧 Code、新新配对；原消费者逐字段验证；新增字段/事件按 schema 规则预注册

## 1. 现状锚点活码重核（f4 提交树直证 @8d485e33 + R4 发布件实测）

| 面 | 锚 | 现状 | 缺口（B 卡增量） |
|---|---|---|---|
| 能力判定单源 | `src/permissions/resolvePermissions.ts:64` | 已有：纯函数 snapshot 判定链，五 reason 枚举（policy_denied/workspace_untrusted/model_unsupported/classifier_unavailable/scope_denied），fail-closed 依序；查询/执行共用（:115 注释显文） | ① 快照组装用**默认模型面**（`readModelFace()`），非「实际选择的模型」② 无 resume 会话上下文输入 |
| capabilities 命令 | `src/cli/permissionsCapabilitiesCore.ts`（W1b-ii，0.1.156 在役） | 已有：六键投影（capabilities/permission_mode/allowlist/classifier/rules/exclusions） | ③ v1 无 `session_id` 输入面（null 恒定——手册「不能假装查到续轮配置」现在满足，扩展须协商） |
| 审批 wire | `src/cli/approvalChannel.ts` wire v2（0.1.154 冻结） | 已有：approval_request 七顶层字段（approval_id/input_digest/kind/operation_id/session_id/tool_name/type）+ rule_offer；R4 实测 **零 reason 字段** | ④ **核心缺口**：print.ts ask 分支（:1775-1802 requestApproval 调用未传判定来源）+ wire 无 reason 面 |
| 引擎判定来源 | `src/permissions/permissions.ts` decisionReason 七变体（rule/mode/subcommandResults/classifier/workingDir/safetyCheck/other） | 已有：完整内部来源 | ⑤ 七变体 → AC-03 五枚举映射须钉（R4 报告映射表已备） |
| SDK lane 半残先例 | `src/cli/structuredIO.ts:92 serializeDecisionReason` | 已有：classifier/workingDir/safetyCheck/other 的 reason 字符串过；**rule/mode/subcommandResults 剥掉**（旧仓 feature 早退支逐字） | ⑥ 不可直接复用；B 卡 reason 面 = 闭集枚举非自由字符串（脱敏边界收紧） |
| 回执 v1 | `src/cli/print.ts:1939`（permission_mode 双事件 + Auto fail-closed :1900-1931） | 已有：v/workspace_id/session_id/requested/effective；零工具轮也发；Auto fail-closed 独立事件 + rc1 | ⑦ 非 Auto 模式失败原因面缺失（手册④）；requested 含 auto 可寻址 |
| 启动重验 | print.ts:1903 `resolvePermissions` 在启动时实调 | 已有：Auto 全输出格式统一判定 + 零静默降级 | ⑧ 同源重验已对 Auto 成立；「配置漂移不沿用旧通过」语义 = 进程内每次启动重解析（结构已满足——快照组装点每次启动现算，无持久「通过」态）；显文记档即可 |

## 2. 契约提案 v1（候冻结——与 A 卡同一 0.1.157 或分版，由触发信号定）

### 2.1 AC-03：approval_request 增 `reason` 字段（additive optional，旧消费者零破坏）

```
{"type":"approval_request","approval_id","tool_name","session_id",
 "kind","purpose","input_digest","operation_id",
 "reason": "ordinary_ask" | "explicit_ask" | "safety_check" | "policy_denied" | "unknown"}   ← 新增 optional
```

- **枚举五值闭集**（R4 映射表钉源）：

| 枚举 | 引擎判定来源（decisionReason） | bypass 态行为 | 宿主呈现语义 |
|---|---|---|---|
| `ordinary_ask` | 3 终端 passthrough→ask（无规则命中） | 转 2a 直放 | 普通审批 |
| `explicit_ask` | 1b/1b-p/1f 规则 ask（type:'rule', ruleBehavior:'ask'） | **bypass-immune 仍 ask** | 显式规则要求确认——「即使 Bypass 也需确认」标明 |
| `safety_check` | 1g（type:'safetyCheck'） | **bypass-immune 仍 ask** | 安全检查拦截——「即使 Bypass 也需确认」标明 |
| `policy_denied` | 1a/1a-p/1d deny（规则 deny/工具自拒） | 不产 approval_request（deny 非待批） | **落拒绝事件面非审批面**（见 §2.3） |
| `unknown` | decisionReason 缺失/其余变体（workingDir/other/classifier） | — | fail-closed 显 unknown，禁猜 |

- **用途集合显文（手册③）**：`reason` **仅**用于——宿主审批卡呈现触发原因 + 区分「Bypass 失效 vs 按设计拦截」+ `explicit_ask`/`safety_check` 强制审批 UI 标明。**禁用于**——自动批准逻辑、权限升级决策、日志/分享/导出/诊断包（脱敏边界：枚举值本身非敏感，但 approval_request 全文照 0.1.154 脱敏纪律）。
- **硬红线**：硬拒绝（deny）**不得**经 reason 字段变为可批准——`policy_denied` 只出现在拒绝事件（§2.3），永不进入 approval_request 可批准载荷。
- **版本协商**：字段 additive optional——旧消费者（Web 0.1.37）不识别即忽略，零破坏；新消费者按 `--approval-preview-version`（0.1.154 语义）不变，reason 跟随 approval_request 本体（无需新版本旗标——**候 Atlasweb-F4 冻结时定**：复用既有 v2 面 or 加 `--approval-reason-version 1` 显式 opt-in）。

### 2.2 decisionReason 七变体 → 五枚举映射（print.ts ask 分支注入点）

```
rule(ruleBehavior:'ask') → explicit_ask     // 1b/1b-p/1f
safetyCheck             → safety_check      // 1g
rule(deny) / tool-self-deny → policy_denied // 落 §2.3 拒绝事件
其余（mode/subcommandResults/classifier/workingDir/other/缺失）→ unknown
无 decisionReason 的终端 ask → ordinary_ask // 3 终端 passthrough→ask
```

- 映射落点 = print.ts canUseTool verdict.ask 分支（:1775 前）——verdict 已含 decisionReason（PermissionDecision 面），requestApproval 增传映射值；approvalChannel wire 序列化闭集校验（未知值 fail-closed → unknown）。

### 2.3 AC-04 扩展：拒绝事件面（非 Auto 模式失败/硬拒绝可见性）

现状：Auto 有 `permission_mode_failed`（启动期）；**运行中 deny**（含 1a/1d 硬拒）对宿主 = 零结构化事件（仅工具结果差）。

提案：`approval_denied` 事件（stream-json system subtype，additive optional）：

```
{"type":"system","subtype":"approval_denied","v":1,"workspace_id","session_id",
 "tool_name","reason":"policy_denied"|"explicit_ask_deny"|...,"source":"hard_rule"|"tool_self"|"host_decision"}
```

- **候裁（Atlasweb-F4 冻结时定）**：a) 全量 deny 事件（含宿主 denied 决策回执——0.1.154 已有 decision 通道，不重复）→ 限**引擎侧硬拒**（1a/1a-p/1d 工具自拒——宿主无从分辨的「执行仍要求审批→其实已被引擎拒」面）；b) 事件名/字段定形。
- 禁无提示降级：deny 路径现在也无静默（工具结果面已有）——本事件 = 结构化补充非行为变化。

### 2.4 AC-02：capabilities 按实际模型 + resume 上下文（v1 → v1.1 协商）

- 保留 v1 全兼容（旧调用零新增必填）：`--model <id>` 可选参（显式选定时快照 `modelSupported` 按该模型判）——现 `readModelFace()` = 默认面，增 `--model` 时走 modelConfigQuery 该模型解析链（**零推理**——纯配置判定）。
- resume 会话上下文：v1 `session_id: null` 恒定保留；`--session-id <uuid>` 可选参（恢复场景宿主传入 → 回执/capabilities 反映该会话 requested effective——**候裁**：读取会话持久态是否引入副作用/是否 v1.1 范围）。
- **版本协商**：以上均 additive optional 参数 → `version-contract 1` 不动（可选参不破坏 v1 消费者）；若 resume 面语义超 additive 则升 `--version-contract 2`（**候 Atlasweb-F4 冻结**）。

### 2.5 失败面 / D6

- approval_request reason 校验失败（内部序列化遇未知值）→ fail-closed `unknown`（不拒发请求——审批流不因 reason 面中断）。
- capabilities `--model` 不可解析 → rc0 `invalid_request`（语义违规，A 卡同文分界）；语法形 rc2；内部 rc1。

## 3. 明确排除（v1 不做）

- 会话记忆/全局 Bypass 持久（手册③「会话记忆由 Web 宿主管理，不要求引擎全局保存 Bypass」——0.1.156 回执语义已合）
- 判定优先级改动（1d/1f/1g → 2a 序**保持既有**——reason 仅投影不改判定）
- 原始规则/环境变量/提示词/未脱敏路径回传（零新增载荷——枚举闭集即脱敏边界）
- classification 器 delta（单动作块投影 v1）→ 已记下波 load.ts 工单，不混本卡

## 4. 失败测试清单

| ID | 场景 | 期待 |
|---|---|---|
| B-T01 | default 无害 Write（R4-D 腿回归入仓） | approval_request.reason = `ordinary_ask` |
| B-T02 | bypass 无害 Write（R4-B 腿回归入仓） | 零 approval_request + 工具执行（直放不变） |
| B-T03 | bypass + .gitconfig（R4-S 腿回归入仓） | approval_request.reason = `safety_check` + 回执 effective=bypassPermissions + 零落盘 |
| B-T04 | 规则 ask（Bash(npm publish:*) 内容特规）| reason = `explicit_ask` |
| B-T05 | 硬拒（deny 规则命中） | 零 approval_request + `approval_denied` 事件（若 §2.3 采认）+ 工具零执行 |
| B-T06 | decisionReason 缺失/other 变体 | reason = `unknown`（fail-closed） |
| B-T07 | 旧消费者形（解析器忽略未知字段） | v2 消费者对带 reason 的请求零破坏（逐字段验证） |
| B-T08 | capabilities --model 显式参 | modelSupported 按该模型判；无推理调用（模型调用计数=0） |
| B-T09 | 回执 v1 兼容 | 既有 v1 消费者逐字段不变（requested/effective/v/workspace_id/session_id） |
| B-T10 | 禁降级红线 | reason 面故障（序列化异常）→ 审批流不中断（fail-closed unknown），不静默跳过审批 |
| B-T11 | 脱敏红线 | reason 枚举值外零附加载荷；无规则原文/路径/env 进 wire |

## 5. 实施结构（指示性——Main 段位自主）

- ① print.ts ask 分支映射注入 + requestApproval 增 reason 参
- ② approvalChannel wire 序列化 + 闭集校验（未知→unknown）
- ③ `approval_denied` 事件（若采认）：print.ts deny 路径 + schema 预注册
- ④ capabilities `--model`/`--session-id` 可选参（modelConfigQuery 判定链复用，零推理）
- ⑤ R4 三腿回归测试入仓（B-T01/02/03）+ 全组
- ⑥ help/canon Δ 预注册：capabilities 新可选参进 help；reason 字段 = wire 面（canon 无新字面除非命令行变化）

## 6. 待裁决（Atlasweb-F4 冻结时逐项）

1. reason 字段协商形：复用 approval_request v2 面（additive，无新旗标）vs `--approval-reason-version 1` 显式 opt-in
2. `approval_denied` 拒绝事件面：采认与否 + 事件名/字段定形 + 范围（仅引擎硬拒 vs 含宿主决策）
3. capabilities `--session-id` resume 面：v1 范围内 vs 移 v1.1/另波
4. 版本分片：A/B 同 0.1.157 一版 vs B 卡 0.1.158 分版（配对 Web 0.1.38/0.1.39）
5. `policy_denied` 枚举进 approval_request reason 闭集与否（现提案 = 不进——deny 不产审批请求；若宿主需统一枚举面再裁）

## 7. 移交

- Atlasweb-F4 冻结（含宿主消费判据——审批卡「触发原因」列 + 强制审批标明 + Bypass 失效 vs 设计拦截分辨）→ Atlas-reveiw 审计（R4 文档为需求锚对照审）→ 触发信号 → Main 实施 → gate → 段 L（授权带内，门禁照旧）

---

*f4 出单。字段级修订请批注 v0.9→v1.0 或逐条回消息。*

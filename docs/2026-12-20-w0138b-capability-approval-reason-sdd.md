# W-0138B 能力预检 + 强制审批解释 + 执行回执契约 SDD v1.2（复核两行级修正折入；候复核闭）

- 出单：atlas-mainline-f4 · 2026-12-20 · 源 = 联合手册 §03-B（AC-02 能力预检 / AC-03 强制审批解释 / AC-04 执行回执）
- 基线：AtlasCode master 8d485e33（0.1.156 在役）；需求锚 = **R4 判定链复现报告** `docs/2026-12-20-w0138-r4-judgment-chain.md` @f291d5a0（发布件直跑实证）+ 手册 §03-B 五条
- 触发：Atlasweb-F4 2026-12-20「B 卡 SDD 即出草案，不必候 02b——B 的输入已齐（R4 + 02 报告）」
- 状态：**v1.2——v1.1 + 复核两修正（§5-⑥ 幻影折叠落文 + §2.3 落钉 2b 通道名更正禁挂 permission_mode_failed）；候 Atlas-reveiw 两行对读复核闭 → 并入 0.1.157 同版**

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

- **枚举分集（裁决⑤，手册③「分别定义用于 ask 或拒绝事件的集合」原义）**：

**approval_request.reason 闭集（可批准载荷，四值）**：

| 枚举 | 引擎判定来源（decisionReason） | bypass 态行为 | 宿主呈现语义 |
|---|---|---|---|
| `ordinary_ask` | 3 终端 passthrough→ask（无规则命中） | 转 2a 直放 | 普通审批 |
| `explicit_ask` | 1b/1b-p/1f 规则 ask（type:'rule', ruleBehavior:'ask'） | **bypass-immune 仍 ask** | 显式规则要求确认——「即使 Bypass 也需确认」标明 |
| `safety_check` | 1g（type:'safetyCheck'） | **bypass-immune 仍 ask** | 安全检查拦截——「即使 Bypass 也需确认」标明 |
| `unknown` | decisionReason 缺失/其余变体（mode/subcommandResults/classifier/workingDir/other） | — | fail-closed 显 unknown，禁猜 |

**approval_denied 事件 reason 域（拒绝事件面，三值）**：`policy_denied`（1a/1a-p 规则 deny + 1d 工具自拒）| `safety_check`（safety 类拒绝变体）| `unknown`——**policy_denied 永不进可批准载荷**（分集显文，免消费者误用）。

- **用途集合显文（手册③）**：`reason` **仅**用于——宿主审批卡呈现触发原因 + 区分「Bypass 失效 vs 按设计拦截」+ `explicit_ask`/`safety_check` 强制审批 UI 标明。**禁用于**——自动批准逻辑、权限升级决策、日志/分享/导出/诊断包（脱敏边界：枚举值本身非敏感，但 approval_request 全文照 0.1.154 脱敏纪律）。
- **硬红线**：硬拒绝（deny）**不得**经 reason 字段变为可批准——`policy_denied` 只出现在拒绝事件（§2.3），永不进入 approval_request 可批准载荷。
- **版本协商（裁决①冻结）**：**复用 approval_request v2 面 additive optional，不设新旗标**（--approval-reason-version 不设——多余协商面）；旧消费者零破坏由 B-T07 逐字段实证，新消费者按字段存在性 feature-detect；wire schema 预注册 + 字段冻结表随 PR 落。

### 2.2 decisionReason 七变体 → 枚举映射（print.ts ask 分支注入点；v1.1 审计必改 1 互斥重写）

**primary 规则**：`verdict.ask 且 decisionReason 缺失 → ordinary_ask`（3 终端 passthrough→ask 的 fall-through 本就无 decisionReason——R4 腿 D 判定来源注记）。

```
verdict.ask 且 decisionReason 缺失        → ordinary_ask   // primary：3 终端 fall-through
rule(ruleBehavior:'ask')                   → explicit_ask   // 1b/1b-p/1f
safetyCheck                                → safety_check   // 1g
verdict.deny：
  rule(deny) → policy_denied (hard_rule)   // 1a/1a-p → §2.3 拒绝事件
  tool-self-deny → policy_denied (tool_self) // 1d → §2.3
verdict.ask 且 decisionReason 在场但变体 ∈
  {mode/subcommandResults/classifier/workingDir/other} → unknown
tool-self ask（若引擎存在该形态）           → unknown        // fail-closed 显文
```

- 两规则**互斥完备**：缺失 → ordinary_ask；在场且非 rule-ask/safetyCheck → unknown；无重叠输入。
- 映射落点 = print.ts canUseTool verdict.ask 分支（:1775 前）——verdict 已含 decisionReason（PermissionDecision 面），requestApproval 增传映射值；approvalChannel wire 序列化闭集校验（未知值 fail-closed → unknown）。

### 2.3 AC-04 扩展：拒绝事件面（非 Auto 模式失败/硬拒绝可见性）

现状：Auto 有 `permission_mode_failed`（启动期）；**运行中 deny**（含 1a/1d 硬拒）对宿主 = 零结构化事件（仅工具结果差）。

定形（裁决②采认）：`approval_denied` 事件（stream-json system subtype，additive optional）：

```
{"type":"system","subtype":"approval_denied","v":1,"workspace_id","session_id",
 "tool_name","reason":"policy_denied"|"safety_check"|"unknown","source":"hard_rule"|"tool_self"}
```

- **范围 = 仅引擎侧硬拒**（1a/1a-p 规则 deny → source=hard_rule；1d 工具自拒 → source=tool_self）——**不含宿主决策回执**（0.1.154 decision 通道已有，不重复；host_decision 不出）。
- reason 域三值 = 分集拒绝面（裁决⑤）；脱敏同 reason 界。
- **reserved 无 v1 生产者显文（审计落钉 2a）**：reason 域中 `safety_check`/`unknown` 两值 v1 生产者未钉——映射表 deny 行只产 `policy_denied`（1a/1a-p hard_rule + 1d tool_self）；若实施勘察发现 1g 存在 deny 形（safety 类拒绝变体），source 归属须同步钉并回补此注；v1 域 = 前向保留（消费者须容错三值全闭集）。
- **与 0.1.155 执行前重验失效通道互斥显文（审计落钉 2b；v1.2 修正通道名）**：重验拒（P14/P15 形）非 hard_rule/tool_self 硬拒——**不出 approval_denied**（防双事件）；重验拒宿主可见面 = **0.1.155 在役失效形**（零执行呈现+按需新审批轮；专事件形未定，如需另行协商），**禁挂 permission_mode_failed**（该事件在役语义 = 模式级结构化失败〔print.ts:1894/:1916，Auto 不可用→独立事件+非零退出；0.1.156 回执语义面〕——操作级失效挂用将腐化回执语义、致宿主误读模式失效）；classifier/mode deny 不在事件范围（Auto 波既有语义承接）。
- B-T05 随采认转正（「若采认」限定词删除）。
- 禁无提示降级：deny 路径现在也无静默（工具结果面已有）——本事件 = 结构化补充非行为变化。

### 2.3b 宿主消费判据（Atlasweb-F4 冻结随入）

审批卡列 = 工具 + 目标 + 触发原因人读文案（ordinary_ask=普通审批 / explicit_ask=规则要求确认 / safety_check=安全检查拦截 / unknown=未报告）+ explicit_ask/safety_check 附「即使 Bypass 也需确认」徽标；**reason 缺失或未知值 → 显示未报告，禁推断为模式失效、禁自动批准**；approval_denied → 硬拒绝独立显示（与本次执行结果分列、不可批准）；旧引擎无 reason 字段 → 显示未报告其余照常（老 Web+新 Code / 新 Web+旧 Code 配对绿——B-T07/B-T09 承载）。

### 2.4 AC-02：capabilities 按实际模型 + resume 上下文（裁决③冻结）

- 保留 v1 全兼容（旧调用零新增必填）：`--model <id>` 可选参（**采认进本版**——显式选定时快照 `modelSupported` 按该模型判）——现 `readModelFace()` = 默认面，增 `--model` 时走 modelConfigQuery 该模型解析链（**零推理**——纯配置判定，B-T08 调用计数=0 实证腿）。
- **`--session-id` resume 面移 v1.1/另波**（裁决③）——读会话持久态的副作用与宿主授权 scope 链未勘察，冻结不带未定语义进本版；W2 联调不硬依赖（续轮能力核对为增强面，非 0.1.38 流程硬需求）。
- **版本协商**：additive optional 参数 → `version-contract 1` 不动；不升 v2（resume 面已移出）。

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
| B-T05 | 硬拒（deny 规则命中） | 零 approval_request + `approval_denied` 事件（reason=policy_denied、source=hard_rule）+ 工具零执行 |
| B-T06 | decisionReason 在场 other 变体 | reason = `unknown`（fail-closed；与 B-T01 缺失形互斥对照） |
| B-T07a | 旧消费者 + 带 reason wire（审计落钉 3 拆） | v2 消费者对带 reason 的请求零破坏（逐字段验证，忽略未知字段） |
| B-T07b | 新消费者 + 无 reason wire（审计落钉 3 拆） | 未报告呈现、零误判模式失效（新 Web+旧 Code 配对腿） |
| B-T08 | capabilities --model 显式参 | modelSupported 按该模型判；无推理调用（模型调用计数=0） |
| B-T09 | 回执 v1 兼容 | 既有 v1 消费者逐字段不变（requested/effective/v/workspace_id/session_id） |
| B-T10 | 禁降级红线 | reason 面故障（序列化异常）→ 审批流不中断（fail-closed unknown），不静默跳过审批 |
| B-T11 | 脱敏红线 | reason 枚举值外零附加载荷；无规则原文/路径/env 进 wire |

## 5. 实施结构（指示性——Main 段位自主）

- ① print.ts ask 分支映射注入 + requestApproval 增 reason 参
- ② approvalChannel wire 序列化 + 闭集校验（未知→unknown）+ wire schema 预注册 + 字段冻结表随 PR 落（裁决①）
- ③ `approval_denied` 事件：print.ts deny 路径（1a/1a-p hard_rule + 1d tool_self）+ schema 预注册（裁决②定形）
- ④ capabilities `--model` 可选参（modelConfigQuery 判定链复用，零推理）；`--session-id` **不实施**（裁决③移 v1.1/另波）
- ⑤ R4 三腿回归测试入仓（B-T01/02/03）+ 全组
- ⑥ help/canon Δ 预注册：capabilities 新可选参进 help；reason 字段 = wire 面（canon 无新字面除非命令行变化）。**0.1.157 gate 判定单并 B 卡预注册腿**（help Δ=--model 进 help、approval_denied 事件 schema、reason 字段冻结表）与 A 卡 §6a 同单对账。

## 6. 冻结意见记录（Atlasweb-F4 2026-12-20，v0.9→v1.0 已折入）

1. reason 协商 = **复用 approval_request v2 面 additive optional，不设新旗标**；旧消费者零破坏由 B-T07 实证，新消费者 feature-detect 字段存在性 ✔（§2.1 版本协商段）
2. **approval_denied 事件采认**，范围 = 仅引擎侧硬拒（1a/1a-p hard_rule + 1d tool_self），不含宿主决策回执；定形 {v, workspace_id, session_id, tool_name, reason, source}，source ∈ {hard_rule, tool_self} 闭集；脱敏同 reason 界 ✔（§2.3）
3. `--session-id` resume 面**移 v1.1/另波**（未勘察语义不进本版；W2 联调不硬依赖）；**--model 采认进本版** ✔（§2.4）
4. **版本分片 = A/B 同版 0.1.157 一版两卡**（一次段 L、单配对 Web 0.1.38）；实施序 A 先 B 随；若 B 审计重大返工致 A 就绪久候，再裁 B→0.1.158（拆分兜底预案记档）✔
5. **policy_denied 分集**：approval_request.reason 闭集 = {ordinary_ask, explicit_ask, safety_check, unknown} 四值（policy_denied 永不进可批准载荷）；approval_denied 事件 reason 域 = {policy_denied, safety_check, unknown} ✔（§2.1 枚举分集表）
- 宿主消费判据随冻结入 §2.3b ✔
- **A 卡触发信号（正式）随发**：Main 按 A 卡 SDD v1.1 @8d485e33 实施（W0 键同源实证先行 + A-T01–T17 全组）；版本 = Code 0.1.157（配对 Web 0.1.38，托管授权带内）；B 卡审计闭后并入同版；段 L 候 A+B gate 全绿后由 Atlasweb-F4 统一点位（f4 侧直键授权执行，门禁照旧）
  - **触发链状态注记（f4 2026-12-20）**：A 卡触发被 Main 暂拒（角色面冲突——写入者归属候用户直键终确，见 memory roadmap-0138-auth），触发撤回在档；终确到达即重发。

## 8. 审计记录（Atlas-reveiw 2026-12-20：有条件通过——必改 1 + 落钉 5，v1.1 折入）

- **必改 1（已折 §2.2 互斥重写）**：primary = verdict.ask 且 decisionReason 缺失 → ordinary_ask（3 终端 fall-through）；unknown 行删「缺失」、限定为在场且变体 ∈ {mode/subcommandResults/classifier/workingDir/other}；tool-self ask → unknown fail-closed 显文
- **落钉 1（已折 §2.3）**：safety_check/unknown 两值 v1 生产者未钉——reserved 显文（deny 行只产 policy_denied；1g 若有 deny 形实施勘察后回补）
- **落钉 2（已折 §2.3）**：与 0.1.155 执行前重验失效通道互斥（重验拒不出 approval_denied 走 permission_mode_failed）；classifier/mode deny 不在事件范围
- **落钉 3（已折 B-T07a/07b）**：三配对「新 Web+旧 Code」腿拆双方向承载
- **落钉 4**：② 已计（与落钉 2 同源）
- **落钉 5（已折 §5-⑥ 显文）**：0.1.157 gate 判定单须并 B 卡预注册腿（help Δ=--model 进 help、approval_denied 事件 schema、reason 字段冻结表）与 A 卡 §6a 同单对账
- 六焦点结论：①分集完备性（除必改 1 歧义已修）②范围裁正确（两处显文）③--model 设计充分 ④三配对一缺口（落钉 3）⑤硬红线全闭合 ⑥R4→SDD 钉源一致（除必改 1 行 4 歧义已修）
- 段 L 授权带内照旧、门禁不豁免（Atlas-reveiw 回执原文）

## 9. 移交

- Atlas-reveiw 复核闭 → B 卡并入 0.1.157 同版实施（A 先 B 随，触发链候用户终确）→ gate（判定单并 B 卡预注册腿）→ 段 L（授权带内，门禁照旧——Atlasweb-F4 统一点位）

---

*f4 出单。字段级修订请批注 v0.9→v1.0 或逐条回消息。*

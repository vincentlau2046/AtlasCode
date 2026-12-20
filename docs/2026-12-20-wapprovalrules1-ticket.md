# W-APPROVALRULES-1 工单 · Headless Auto 修复 + 权限能力查询 + Always 规则生命周期 @ 0.1.156 候

- 出单：atlas-mainline-f4 · 2026-12-20 · 状态：v1.2（审计链闭零必改；**段 L 预授权记档**——用户亲键「授权发布」= 本波各版本含同波安全收口 hotfix，门禁不豁免）
- 需求锚：PR #47 SDD v1（评论 2026-12-20T04:10:05Z，6898B）+ 契约稿 docs/contracts/atlasweb-permission-modes-rules.md @d5fb3fea
- 基线：origin/master 6e2c9c25（0.1.155）
- 波名：W-APPROVALRULES-1（= W-ATLASWEB036 D9 另案落地 + Headless Auto 修复 + 能力查询新命令）

## §0 f4 活码重核（SDD §1 锚点实证）

| SDD 锚点 | 现树实证 | 判 |
|---|---|---|
| `src/cli/parse.ts:721` PERMISSION_MODES choices | :720-724 `--permission-mode` .choices(PERMISSION_MODES) | ✅ |
| `permissionMode.ts:36–52` 五值缺 auto | :36-42 EXTERNAL_PERMISSION_MODES 五值（acceptEdits/bypassPermissions/default/dontAsk/plan）+「auto 裁出（上裁面登记）」显文 | ✅ |
| `permissionSetup.ts` auto 降级路径 | :17-39 auto 语义支裁登记链（plan×auto 子集回填 0.1.37 ②、剩余 auto 纵切 C 桶②） | ✅ |
| `print.ts:1496,1720` 上下文构造 + effective 推导 | :1496 permissionMode ?? 推导区；:1720 `permissionModeReceiptSent=false` + checkPermission 内首判才发——**零工具轮漏发结构性在案** | ✅ |
| `print.ts:1659` ask 分支 | :1659 起 approvalChannel ask 路由 | ✅ |
| `approvalChannel.ts:238–310` operation_id 已发、旧决策仅校验 approval_id | :237 approval_request write（wire v2 含 operation_id）+ :27 冻结落钉显文 | ✅ |

结论：SDD §1 现状表全成立；Auto 失效根因 = 五值集合裁 auto + 收据首判门结构（零工具轮/恢复期漏发）双面确认。

## §1 交付面（SDD 两部，独立协商能力）

**A · 统一能力判定、执行和回执**：
- 新命令 `atlascode permissions capabilities --json --version-contract 1`（只读；复用正式执行 cwd/配置源/provider/别名/restricted/信任/resume 解析；零会话创建/规则库/MCP/hooks/推理/网络探测；未分配会话 session_id null）。
- 共享 resolvePermissions(snapshot)：依次判定，稳定 reason 五枚举 policy_denied/workspace_untrusted/model_unsupported/classifier_unavailable/scope_denied；查询只代表当时配置，正式启动重解析，禁信任客户端 available。
- **Auto fail-closed**：显式 Auto 不可用 → 推理/MCP/工具副作用前结构化失败 + 非零退出；禁静默降级 default/allow/Bypass；显式 Auto × 强制跳过冲突拒。
- permission_mode 回执 v1（work_id/workspace_id/session_id/requested/effective）：首个推理或工具动作前 await 写出一次，**零工具轮也发**；恢复读最终 session_id、fork 新 ID；校验不过发独立失败事件不发成功回执。
- **真实分类器接入工具判定**：强制策略/工具禁用/路径限制/硬拒绝始终优先；Auto 判定仅明确 allow 通过，deny/超时/异常/不可解析一律拒并返回原因；运行中分类器故障证零执行；禁以 auto-mode config/critique 可运行冒充分类器接通；allow/deny 双驱动记实分类次数。
- resume 重解析（历史 Bypass 不覆盖本轮 default）；轮内切换先通知宿主否则冻结到下轮。

**B · Always 协议与匹配边界**（`--approval-rules-version 1`，依赖 stream-json 审批通道 + 0.1.155 完整预览）：
- 仅 default 下普通可记忆 ask 提供候选；强制人工确认/敏感输入/预览不完整/身份范围不可验证不提供；伪造拒。
- rule_offer + approval_decide_and_save + approval_rule_result 三消息形（SDD 示例）；严格校验类型/版本/必填；禁附带旧 decision 触发一次性批准；旧 approved 仍只批一次。
- 失败码八枚举 invalid_request/scope_denied/expired/cancelled/already_consumed/stale/policy_denied/storage_error；失败禁自动转批准。
- 首版排除：任意 Bash 前缀/通配符/写入类/身份不明 MCP；客户端禁提交规则文本/替换参数/扩 scope。
- scope 双形：session（同用户同工作区同会话；resume 有效；fork/新会话不继承）vs workspace（须单独明示确认；同用户同工作区新会话+fork 可重新匹配；禁跨工作区）——差异写入授权预览。

**事务与撤销**：用户私有目录跨进程事务存储（禁项目可写配置）；规则/消费记录/单调 revision 同事务域；operation_id 唯一消费约束；写事务序 = pending 校验→重验策略/目标/scope→比对 expected_revision→写规则+条件更新 committed+推进 revision→提交后放行；失败整笔回滚；stale 宿主刷新重确认；并发取消/保存竞态语义（先提交者胜，撤销已提交须显式 revoke）；提交后断线按 operation_id 查询禁重放；重启不复活 pending。
管理命令：`permissions rules list/revoke/result --version-contract 1 --json`（第二进程可调；rc 0/非零+稳定 code；只出安全预览禁原始敏感参数）。

## §2 段位（SDD §5 顺序，TDD）

| 段 | 交付 |
|---|---|
| W0 | fetch --prune/归属核对（SDD 显文）+ **建议字段/scope/可批准工具与 AtlasWeb 对齐固化契约**（跨仓协同经 atlasweb-main）+ 契约稿固化为 docs/contracts 冻结件 |
| W1 | capabilities 命令 + resolvePermissions 单源（A01–A02） |
| W2 | permission_mode 回执 v1（work_id/workspace_id/零工具轮/恢复 fork）（A04） |
| W3 | 真实分类器接入 + Auto fail-closed（A03 + 零执行证明） |
| W4 | Always 候选与存储事务（B01–B06） |
| W5 | 撤销/恢复/管理命令（B07–B08） |
| W6 | 正式包联调 + W01 面板端到端（AtlasWeb 侧联动） |

验收 = 13 组（A01–A04/B01–B08/W01）+ PR47-results.csv 表头回填；NOT_RUN 显式标记；源码字符串断言不得代替行为验证；真实子进程测试另加。

## §3 版本与授权

- 版本指派：0.1.156 候（f4 段 L 单点；实际分版随实施形态定——A/B 可同版或分版，工单修订时钉）。
- **段 L 预授权（2026-12-20 用户亲键「授权发布」）**：本波（W-APPROVALRULES-1 / PR #47 实施链）各版本段 L 预授权——**含同波安全收口 hotfix**（免 0.1.155 式再签；auto 拦截若判超带以此记档为准）。授权非跳门：gate 采认/直验三层形/SRI/双 org/CHANGELOG 照旧；超波范围版本仍需新鲜亲署。

## §5a 审计折入（Atlas-reveiw 主形通过；2026-12-20）

**必改 2（冻结级）——管理命令语法对齐 D6 形**：SDD「失败非零并含稳定 code」重开产品第三语法（snapshot 波已消除形）——钉：七业务码（scope_denied/expired/cancelled/already_consumed/stale/policy_denied/storage_error）= **rc0 + `{"v":1,"error":code,…}` 同形响应**；argv 形 invalid_request = rc2 stdout 空；意外内部 = rc1 stdout 空；B 部带内消息失败码不涉 rc 无冲突。

**必改 1——门禁预注册块**（补 §6a，见下）。

**冻结落钉 A–E**：
- **A** permission_mode 失败事件形冻结（事件名/subtype/字段 + 续止语义：回执校验失败后运行继续抑或终止——宿主 W01「绑定不符不得显示已启用」消费面依赖）。
- **B** 分类器超时值冻结（A03 运行中超时腿判据数值 + 可配置性）。
- **C** pending 重启处置形冻结（重启后在途 pending = expired/cancelled/可查终止态三选一——B08「无复活」判据）；存储注记：bun:sqlite 运行时内建无原生打包面、proper-lockfile 已在役（0.1.152），W4 冻结择一 + 留打包验证证据。
- **D** W0 可批准工具清单 + 存储引擎打包验证义务确认（SDD 已令）。
- **E** SDD 补一句显文：「Auto 不可用不触任务工具族/TodoWrite 回落（无此耦合面——TodoWrite 仅 autoMode allowlist 成员非模式级回落）」，防实现期发明第五途径。

## §6a 门禁预注册（必改 1 折入）

1. **bun 确定账**：开工 tip（本单落盘版）基线 ±0 + TDD delta 列名。
2. **help/canon/载体 Δ 预注册**：新 permissions 命令族（capabilities + rules 三子命令）+ `--approval-rules-version` flag + 回执 v1 增字段（work_id/workspace_id/v）——**实施面勘察后落定形**：bin 壳早分发缝位则 Δ=0 双面（0.1.151 先例）、parse 注册面则主 help/子 help whitelist；canon 零变预期；载体 Δ cli.js sha gate 实测预注册 + SRI 对账。
3. **双 parser 一致性腿**：main.tsx/parse.ts 触碰面实施落钉（预期 headless-only，TUI 零变对拍）。
4. **既有协议回归 P0**：approval wire v2 + 0.1.155 收口形 + settings 三命令 + tasks snapshot D6 形 + allowlist 门 + mcp 面零回归。
5. gate 偏差照预注册披露通道；判定单/双 counter/直验三层形/SRI/CHANGELOG 照旧。

## §7 信号面

1. 复核闭后放行 Main（TDD §2 段位；各单开工前该单冻结落钉就位；Mac 端同步）。
2. AtlasWeb 对齐（W0）：建议字段/scope/真实可批准工具经 atlasweb-main 双向对齐后才冻结契约（SDD 显文「先对齐再交付」）。
3. 段 L：预授权在档（§3 记档——2026-12-20 用户亲键「授权发布」= 本波各版本含同波安全收口 hotfix；门禁不豁免）。v1.2 勘误：v1.0 时此行误记「本波无预授权」，以 §3 记档为准。

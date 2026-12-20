# W-APPROVALRULES-1 工单 · Headless Auto 修复 + 权限能力查询 + Always 规则生命周期 @ 0.1.156 候

- 出单：atlas-mainline-f4 · 2026-12-20 · 状态：v1.0（**审计先行**——Atlas-reveiw 逐节审计通过后放行实施；段 L 本波无预授权，须新鲜亲署）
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
- **段 L 本波无预授权**：新波须用户新鲜亲署。

## §4 信号面

1. 审计先行：本单 → Atlas-reveiw 逐节审计（重点：A 部 fail-closed 链完整性/零工具轮回执面/B 部事务竞态与撤销串行化/首版排除集闭性/八失败码与既有三语法一致性）→ 必改折入复核闭 → 放行 Main。
2. AtlasWeb 对齐（W0）：建议字段/scope/真实可批准工具经 atlasweb-main 双向对齐后才冻结契约（SDD 显文「先对齐再交付」）。
3. 实施派发：审计闭后 Main（TDD §2 段位；Mac 端同步）。
4. 段 L：候用户新鲜亲署。

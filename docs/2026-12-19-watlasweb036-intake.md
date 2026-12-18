# W-ATLASWEB036 采纳入库单 · PR #45/#46（Task 快照 + 审批预览）

- 出单：atlas-mainline-f4 · 2026-12-19 · 状态：采认 + 提案审计派发（**实施候用户裁决**——提案无 SDD 裁决，按 4 级新方案先呈用户制）
- 需求锚：PR #45 `docs/contracts/atlasweb-tasks-v1-proposal.md` @c6c2aedb + PR #46 `docs/contracts/atlasweb-approval-v1-proposal.md` @d134c1ba
- 基线：提案自载 master 15903ec5 / npm 0.1.152 双 org 双平台（macOS @atlasharness + Ubuntu @atlaswork、隔离 HOME/CONFIG_DIR、localhost 脚本化推理）

## §1 PR #45 · Task 快照与运行时回归（AtlasWeb 0.1.36）

**报缺陷两件（需求侧双平台实机复现）**：
1. **TUI /tasklist 崩**：四任务 + blockedBy 链就绪后 `/tasklist` → `<Box> can't be nested inside <Text component>`；列表/过滤/详情/返回全崩。f4 活码核证：FileTaskDialog 详情渲染区 Text 嵌套结构违规类在案（tasklist.tsx:10 → FileTaskDialog.tsx:273-329 详情支，Text 内嵌套子元素含 Box 支）——码面成立，精确行归实施 RED。
2. **headless TaskStop 找不到刚启动作业**：双后台 Bash（run_in_background）经审批通道放行后，TaskStop 以返回 id 停首个 → InputValidationError `No task found with ID`（双平台；无系统任务事件）。f4 活码核证：taskStopTool.ts:140 仅查 `appState.tasks` 注册表——后台 Bash 任务对该表的可见性（注册时点 race 或域归属 gap）即开放点；stopTask.ts:65 同形。

**提案 v1（只读首交付）**：`atlas tasks snapshot --session-id <uuid> --json --schema-version 1`（宿主授权 cwd+config root 同执行面；拒外部/歧义域；session 独立于新进程 ID 解析；零推理零 hooks零写）+ `--task-snapshot-version 1` opt-in（同 -p 调用启用 Task 工具族；unsafe 域先推理前 fail）+ system subtype `task_snapshot`（提交变更后 + 终局和解各一次，含删后空表）+ 查询单行 JSON 同快照；快照形 `{schemaVersion,sessionId,revision,mode:"tasks",tasks:[{id,subject,status,owner?,blockedBy}]}`（revision 不透明恒等 token；仅未决依赖；过滤内部记录/裸元数据/prompt/路径/密钥）；错误 `{error:"invalid_request"|"scope_denied"|"unavailable"|"inconsistent"|"too_large"}` 非零退出；禁静默回落 Todo。验收含 hook 回滚/拒 TaskCompleted/TUI 并发/跨会话同号/fork 隔离/读零副作用。

## §2 PR #46 · 可核验审批（AtlasWeb 0.1.36）

**报缺陷一件**：`approval_request.input_digest.command` 恰 200 字符截断（210 字符 Bash 命令，尾部丢失）——摘要不可作完整预览。f4 定性：digest 是完整性用途非显示用途，需求侧"完整预览"诉求合理但须新 wire 面（不动 legacy 摘要语义）。

**提案 v1（P0 wire，评审后再实施）**：opt-in `--approval-preview-version 1` + stream-json 审批通道；未知版本先推理前 fail；`approval_request` 保留旧字段 + `preview {schemaVersion,kind:command|file|network|other,state:complete|redacted|truncated|unavailable,purpose?,reason,command?,target?,operationId}`；operationId 服务侧绑本 pending action+session+cwd，决策仍按 approval_id 键，应用前重校验实际操作（input/cwd 变更须新审批）；complete 命令 ≤8192 UTF-8 字节含末参无终端控制，不安全/部分/不确定 → 省略 command 标 noncomplete；**noncomplete 不可批准（含伪造肯定响应）**；purpose 系模型供给非引擎理由；evidence/history/debug 零裸命令；验收 199/200/201、隐藏尾参、多行、Unicode、密钥、策略拒绝、取消、重连。
**权限模式回执**：opt-in system subtype `permission_mode {requested,effective}`（六值既有）；引擎在副作用前拒不可用模式；bypass 仍逐轮显式。
**Always/规则生命周期显文延后**：现 approved/denied/expired 无法表达规则 scope——引擎签发窄规则建议+scope 枚举+原子 decide+save+版本化 listing/revocation+resume 持久+fork 隔离须先 ship，**Always 选项不得先上**；独立裁决不阻塞本 P0。

## §3 f4 采认与开放裁决点（候用户）

1. **采认**：两提案为 AtlasWeb 0.1.36 需求锚；「仅契约提案」形态 = 候 SDD 裁决（同 #43/#44 先例：用户 D 系裁决落 SDD → f4 工单 → 审计 → 实施）。
2. **缺陷一（/tasklist 崩）**：0.1.152 在役 TUI 实机崩——**独立热修波候裁**（可不等快照契约；版本 0.1.153 候，段 L 需亲署）。
3. **缺陷二（TaskStop 域）**：候裁定语义——A 后台 shell 显式 unsupported（先推理前）+ 工具描述显文；B 扩 appState.tasks 注册使 TaskStop 覆盖后台 shell（lifecycle 归属改动，面较大）。
4. **快照契约**：`tasks snapshot` 新命令 + `--task-snapshot-version` opt-in——总体 read-only 低险；候裁点：revision 算法（建议 mcp 面板 HMAC 形复用+域分离）、session 所有权校验深度、blockedBy 过滤口径（"仅未决依赖"）。
5. **审批预览契约**：operationId 服务侧绑定 + noncomplete 不可批准为正确 fail-closed 形；候裁点：preview 8192 上限、kind 枚举闭合性、与 `--approval-channel` 既有面的版本协商形。
6. **Always 延后**：同意独立裁决；其规则生命周期涉 web-session-runtime decision schema 变更 = 跨仓破坏面，届时双向知会。

## §4 信号面

- Atlas-reveiw：两提案优先面审计（#45 = 只读快照与作用域；#46 = 完整性与脱敏边界——提案 body 明示优先级）。
- Main：待用户裁决 + SDD 后放行（提案态不派实施）；缺陷一热修候裁同步呈报。
- 版本占位：缺陷热修 0.1.153 候 / 快照+预览契约实施 0.1.154+ 候（随用户裁决定）。

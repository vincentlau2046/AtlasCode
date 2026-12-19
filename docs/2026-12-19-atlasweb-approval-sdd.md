# 可核验审批与权限模式回执 · SDD v1.0

[PR #46](https://github.com/vincentlau2046/AtlasCode/pull/46) @c6c2aedb · 主线 @089dd6f2 · 正式包 0.1.152 · **D7–D9 已裁决，待独立审计，未放行实施**

本版承接[入库单 v1.2](2026-12-19-watlasweb036-intake.md)，纠正其中关于决策枚举和权限模式数量的假设。草稿原文附后。[验收矩阵](2026-12-19-atlasweb-approval-acceptance.csv)仅登记预期，未经实测。

## 1. W-APPROVALPREVIEW-1 范围

按[总顺序](2026-12-19-atlasweb-tasks-sdd.md)由 vince-pc 的 f4 出单，Atlas-reveiw 先审计，必改项复核通过后 Main 实施。与任务快照分别验收。e2e 跑全 gate，段 L 另需亲署。W-APPROVALRULES-1 独立设计，不阻塞本单。

src/cli/approvalChannel.ts:35–50 用 slice 截取 200 个 JS 字符串代码单元。仅凭 input_digest 无法判断末尾是否完整。src/cli/print.ts:1633–1641 当前 approved 即放行，:1686–1695 在拒绝时记录原始输入，:1936、2374 又经 permission_denials 返回。预览、执行前复核及所有输出必须一起审计。

## 2. 显式协商

在现有 `-p --output-format stream-json --verbose --approval-channel stream-json` 上追加 `--approval-preview-version 1`。仅 v1 提供 preview 和权限模式事件。缺少配套参数、未知版本或不可用模式，启动阶段拒绝，零推理、零工具副作用。宿主依据实际发布版能力启用。旧版 digest 不能当完整预览，禁止静默退回仅凭摘要批准。无新参数时保持原 CLI、事件和决策兼容。

approval_request 保留 type、approval_id、tool_name、session_id、input_digest，新增附录定义的 preview。以下例子是超限时的安全投影，标识仅作占位。

```json
{"type":"approval_request","approval_id":"<pending>","session_id":"<session>","tool_name":"Bash","input_digest":{},"preview":{"schemaVersion":1,"kind":"command","state":"truncated","reason":"unknown","operationId":"<opaque>"}}
```

## 3. D7 完整性和可披露范围

| kind | 工具映射 | v1 放行前必须能核验 |
|---|---|---|
| command | Bash 及显式登记的命令工具 | 最终完整命令，包括末参、换行及影响操作的参数。无法充分表达实际动作时不可批。 |
| file | Read、Edit、Write | 操作类型与安全、完整、工作区相对目标。变更内容未提供可核验方案前，不允许仅凭路径批准写操作。 |
| network | WebFetch、WebSearch | 操作类型与安全目标，不能靠删除关键地址部分伪造完整性。 |
| other | 未登记工具 | 无可靠展示规范时 unavailable，禁止批准。 |

工具映射以真实执行工具身份为准。冻结每类可展示字段、可判定条件和负例。文件写入及复杂网络目标若需扩展 wire，先报审，禁止用模型描述代替缺失事实。此约束针对进入 ask 的审批，不得把策略硬拒绝转为可审批。

- complete 仅表示操作可核验，仍须用户明确批准并经过 D8。命令内容必须与最终输入逐字一致，不得修剪、替换或规范化后当作原文。允许普通 LF 多行；拒绝终端控制、误导性方向控制、不可安全显示的文本。按 UTF-8 字节计算，8192 字节可进入完整性检查，超出即 truncated 且无 command。
- 敏感内容为 redacted，不能可靠判别为 unavailable。state 非 complete 时不发命令正文或片段，禁止批准，包括伪造 approved。宁可拒绝也不把未知内容当作安全。引擎生成安全投影，浏览器不自行猜测。
- reason 仅用 policy、outside_workspace、sensitive、unknown。purpose 可省略，仅代表模型自述。建议单行最多 256 UTF-8 字节，超限或不安全时省略，UI 标注“模型提供，未经验证”。不得用于授权，也不得回显环境、凭据、文件内容、绝对路径或原始诊断。
- v1 input_digest 只从安全投影派生，禁止从原始输入另行截取。非完整命令不得通过其他字段或日志补全。只有授权用户的实时待批页面允许显示安全完整命令，终态、取消、过期或断线后清除临时展示。

### 端到端数据边界

执行所需原始输入仅在受信执行路径使用。逐个追踪 assistant/tool_use、流式增量、approval_request、工具回显、permission_denials[].tool_input、reason、错误终态、stderr、遥测、证据、历史、导出及重连回放。禁止将原始命令或秘密经旁路送达浏览器、报告及调试日志。结构化字段需保留类型时使用安全投影或空对象。不能等待审批完成后再过滤已发出的流式片段。不得以删改执行输入或破坏会话恢复来实现脱敏。

审计表须标明每个出口由引擎或 AtlasWeb 哪一侧负责、过滤发生在何处、哪些私有恢复记录不可直接导出。未完成跨端验证前不得宣称全链脱敏。使用合成哨兵检查分片拼接后的输出，仅记录是否命中。

## 4. D8 操作绑定及一次性决策

1. 引擎在取得最终工具输入和实际 cwd 后构造不可变待批记录，绑定唯一 approval_id、不透明 operationId、会话、工具身份、参数、目标、权限上下文和生命周期。operationId 不包含原始输入，浏览器不能重建或替换绑定。
2. 响应仍为 `{"type":"approval_response","approval_id":"<pending>","decision":"approved"}`。合法 decision 仅 approved、denied、expired。取消沿用既有 abort 生命周期。v1 拒绝未知动词、额外规则字段、错会话、过期及重复响应，禁止忽略附带的 Always 请求后仍批准。错误输入不得泄漏到诊断或无限续期。
3. 仅 complete 且当前 pending 可进入批准路径。按现有审批超时权威处理 EOF、到期、取消和断线，不新增竞争计时器。旧 ID 不得复活。决策一次性消费，处理并发时禁止串单。
4. 执行前以实际工具、完整参数、会话和 cwd 复核，重新应用当前权限策略。输入、目录或目标变化使旧批准失效，需要新审批。策略收紧可直接拒绝，不能沿用旧批准。核对 Hook 改写、权限切换及执行器最后一次参数转换。最终检查和工具调用必须使用同一份已核实输入，防止仅在显示层绑定。
5. 对拒绝、过期、失效及不可预览操作，使用真实工具调用计数证明零执行。对重复批准证明最多执行一次。

### 权限模式回执

首次工具前发送 system subtype permission_mode，含 schemaVersion=1、requested、effective，与会话关联。requested 表示调用方请求，effective 取引擎实际权限上下文。无显式请求时建议用 default，显式 bypass 快捷参数按实际含义映射。冻结与 permission-prompts none、restricted、会话恢复和显式模式的组合矩阵。运行中有效值变化，必须先重发再调工具。不可用模式在副作用前拒绝，不静默降级。bypass 只接受本轮显式请求，恢复不继承。

src/cli/parse.ts:87、714 从 src/permissions/permissionMode.ts 导入运行时枚举。当前五值为 default、acceptEdits、bypassPermissions、dontAsk、plan。附录中“六值”不作为本版扩展依据。对两组织正式包逐值实测，核对双解析器。auto 不因类型存在而恢复，若发布件结果不同，先复核再冻结 schema。

## 5. D9 Always 独立立项

本期无 Always UI、规则写入或隐式授权。后续 W-APPROVALRULES-1 另出 SDD，覆盖引擎签发且绑定具体操作的窄规则、安全展示、session 与 workspace 作用域、resume 延续、fork 隔离、带版本的列表和撤销、并发修改及原子 decide+save。禁止浏览器自拟 shell 匹配规则、越域、未核验复合命令和全局永久授权。保存失败、版本冲突必须零执行。另审 web-session-runtime 决策 schema。查询和撤销共同交付后才可启用 Always。

## 6. 放行证据

隔离 HOME、ATLAS_CONFIG_DIR 与脚本化本地推理端点。先重现 0.1.152 的 200 单元截断，再按矩阵验证候选件。使用临时无害工具及独立计数，禁止把完整命令写入证据。macOS、Ubuntu 各跑正式消费方和旧参数回归。全 gate 含 Bun、类型、lint、help、严格协议解码、现建 dist 与干净试装。判定单入 user-e2e/reports/。段 L 获准后双组织实拉并核 SRI、版本、预览、权限模式与拒绝路径。AtlasWeb 只在真实兼容版本确认后启用。

## 附录 · #46 原文 @c6c2aedb

# AtlasWeb 0.1.36 — verifiable approvals, proposed opt-in v1

Baseline 15903ec5. Both npm 0.1.152 distributions, macOS and Ubuntu, isolated scripted localhost provider. In -p --output-format stream-json --verbose --approval-channel stream-json ask Bash to run "sleep 0 # " + 210 x characters + " END", description "print fixture". approval_request.input_digest.command has 200 characters, no END or completeness. Denial returned permission denied. Digest is not safe to display as a complete preview. No heuristics about raw secret safety in browser.

## P0 proposed wire (review before implementation)

- Explicit --approval-preview-version 1 with stream-json approval channel. Legacy argv and response grammar unchanged. Unknown versions fail before inference. Host checks supported published version. approval_request retains old fields and adds preview object {schemaVersion:1,kind:"command"|"file"|"network"|"other",state:"complete"|"redacted"|"truncated"|"unavailable",purpose?:string,reason:"policy"|"outside_workspace"|"sensitive"|"unknown",command?:string,target?:string,operationId:string}. operationId opaque and bound server-side to this exact pending action, session and cwd. Decision remains keyed by unique approval_id. Revalidate actual operation before applying, changed input or cwd requires new approval. Reject stale, expired and repeated decisions.
- Only complete commands include command, exact multiline including final arguments, no terminal controls, max 8192 UTF-8 bytes. If secret, misleading control text, partial or uncertain, omit command and mark noncomplete. Only safe bounded relative targets and sanitized optional purpose, no environment, raw policy diagnostics, URL credentials, file contents or tokens. Purpose is model supplied, not the engine reason. Omit unsafe fields even in legacy digest on opt-in channel. No raw command in evidence, history export or debug logs. Host to expose only to authorized live pending view. Noncomplete command cannot be approved, including forged positive response. Unknown operation unsupported. Verify 199/200/201, hidden suffix, multiline, Unicode, secrets, policy denial, cancel and reconnect.
- Support effective permission mode acknowledgment before first tool via opt-in system subtype permission_mode {schemaVersion:1,requested,effective} using existing six --permission-mode values. Engine rejects unavailable mode before side effects. Bypass remains explicit per turn and subject to engine restrictions.

## Separate follow-up required before Always UI

Current approved/denied/expired cannot express rule scope. Need engine-issued narrow rule suggestion bound to operation, exact safe display, allowed scopes session/workspace, explicit atomic decide+save, versioned listing/revocation, persistence across -p --resume and isolation on fork. No browser-authored shell patterns. Reject unsafe compound commands, scope escalation, stale revisions and failed saves with zero execution. Include web-session-runtime decision schema changes or a versioned equivalent. No Always option until listing and revocation ship together. Please settle this extension separately without delaying safe preview.

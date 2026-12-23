# CD · W47 审查、恢复与交付的 AtlasCode 配套 SDD

[总入口](2026-12-23-web-01x-index.md) · 对应计划 Web **0.1.47（Code 0.1.174）**。主责为 AtlasCode 实施组，Web W47 执行人协审。共同协议面见 [线规格 v1](2026-12-23-web-01x-code-wire-v1.md)。前置为 W46 验收发布（Code 0.1.173 + Web 0.1.46 锁定配对）。

## 已实勘现状（实施前必读）

- `src/cli/approvalChannel.ts` `V1_NONAPPROVABLE_FILE_TOOLS = {'Edit','Write','NotebookEdit'}`，`buildApprovalDigest` 对其返回 `{state:'unavailable', reason:'sensitive'}`（约 194 行）。Web 当前用正则/transcript 扫描猜文件变化，`upstream.ts` legacy 路径含 `MultiEdit` 但 Code 不可审批集合没有 MultiEdit，v1 保持 MultiEdit 不可预览。
- `fileHistory` 已从引擎裁掉；`--rewind-files` 仅 parse 不实现；TUI `/rewind` 返回 skip。恢复子系统需新建。
- 审批决策校验在 approvalChannel 约 484/547 行：`decision==='approved' && digest.state!=='complete'` → denied。

## CD0 · file_preview 审批臂（Write / Edit）

### CD0a · 契约形

`approval_request` 新增 additive 键 `file_preview`（镜像既有 `plan` 臂展开形，approvalChannel 约 408 行）：

```json
{"v":1,"operation":"write","path_display":"src/app.ts","pre_sha256":"absent","post_sha256":"<64hex>","content_state":"complete","diff":"<可选，≤128KiB>","binary":false}
```

封闭枚举与规则：

- `operation: write|edit`（NotebookEdit v1 保持 fail-closed，不加臂）。
- `content_state: complete|too_large|sensitive|unavailable`。
- `path_display`：工作区相对 POSIX 路径，无前导 `/`、无 `..`。文件 ≤256 KiB 才可为 complete；敏感路径（`.env*`、密钥/凭证类，复用既有敏感检查）→ `sensitive`。
- `pre_sha256`：目标现存文件 sha256（64 位小写 hex），不存在为 `'absent'`。
- 仅当臂合法、`content_state==='complete'` 且装配时哈希核验通过，才设 `input_digest.state='complete'`。

### CD0b · 决策期绑定

`requestApproval` 增加 `filePreviewArm` 入参；决策校验改为：`effectiveDigest = filePreviewArm ? digestFromFilePreviewArm(filePreviewArm) : digest`，且**决策时重哈希目标文件**，当前 sha256 ≠ `pre_sha256` 时 approved → denied（fail closed）。

`approval_response` 键不变：`{type:'approval_response', approval_id, decision, session_id?}`。Web 不发送 target_sha256，绑定在引擎侧完成。

### CD0c · 实施步骤

1. RED：`tests/unit/filePreviewArm.test.ts`——Write/Edit 产生 file_preview 臂；NotebookEdit 不产生；敏感路径 content_state=sensitive 且 digest unavailable；决策时目标被改 → denied；臂缺失 → fail closed。
2. 实现：arm 构造 + digestFromFilePreviewArm + 决策校验扩展；Edit 的 post 内容复用 `src/engine/tools/files/` 纯替换函数（arm 与 fileEditTool 同一实现，禁止第二套编辑逻辑）。
3. `print.ts` `settleApprovalViaChannel`（约 1883-1958 行）装配 arm（异常 → arm undefined → fail closed），approved 文件决策返回 `{allowed:true, writeBinding:{expectedPreSha256: arm.pre_sha256}}`。
4. GREEN：`bun test --isolate tests/unit/filePreviewArm.test.ts`。

## CD1 · 写入 CAS 与文件检查点子系统

### CD1a · 引擎侧写入绑定

- `GateVerdict`（`src/engine/pipeline/toolExecution.ts:181`）加可选 `writeBinding?:{expectedPreSha256:string}`；gate 放行后（约 587 行 callInput 前）合入传给 tool.call 的 context。
- `FilesToolUseContext`（`src/engine/tools/files/filesToolInput.ts:126`）加可选 `writeBinding`。
- 原子写助手 `writeFileSyncAndFlush_DEPRECATED`（`src/engine/tools/files/fileUtils.ts:423`，writeTextContent 与 fileWriteTool 均使用）选项加 `expectedPreSha256?`：temp 写/rename 前对 symlink-resolved 实际字节（或 absent）重哈希，不匹配抛类型化 `FileWriteConflictError`（code `file_changed_since_approval`，零写入）。注意 `src/kernel/utils/fileFlush.ts` 存在遗留同名副本，核对 import 确保引擎文件路径用扩展后的这份并在文档登记两者。
- `fileWriteTool.ts`（call 约 311 行）与 `fileEditTool.ts`（call 约 436 行）catch `FileWriteConflictError` → 结构化工具错误（含 code 与 checkpoint 结果），不抛未捕获崩溃。

1. RED：`tests/unit/writeCas.test.ts`——批准后外部改文件 → 写入被拒、零字节变更、错误 code 正确；正常写入不受影响。
2. 最小实现 + GREEN。

### CD1b · 检查点子系统（新建，engine 自有）

模块 `src/engine/files/checkpoints/`，`attribution:'tool_only'`（Write/Edit 之外，含 shell/bash 变更，明确排除）。

- Write/Edit 预写（CAS 校验后、变更前）存 preimage 字节（或 `pre_sha256:'absent'` 标记）+ 写后 post_sha256，落 `getAtlasConfigHomeDir()/checkpoints/<sha256(cwd_realpath)前32位>/`，目录 0700 文件 0600，tmp+rename 原子。每 turn 一个 manifest JSON：`checkpoint_id`(UUID)、`session_id`、`turn_id|execution_id`（在则带）、`created_at`、`items:[{path_rel, pre_sha256, post_sha256, size, skipped?, reason?}]`。
- 上限：1 MiB/文件、200 文件/turn。超限 item 记 `skipped`+`checkpoint_cap_exceeded`，写入继续，证据面 `checkpoint_complete:false`，不宣称可恢复。

公共 CLI（早期拦截，D6 退出码，`--json --version-contract 1 [--cwd <dir>]`）：

| 命令 | stdin | 成功 stdout 形 |
|---|---|---|
| `atlas files checkpoints list` | 无 | `{"v":1,"items":[{"checkpoint_id":"<uuid>","created_at":"...","file_count":2,"attribution":"tool_only","complete":true}]}` |
| `atlas files checkpoints preview --checkpoint-id <uuid>` | 无 | 逐文件 `{path_rel, action:'overwrite'|'restore_missing', current_sha256, expected_current_sha256, state:'clean'|'conflict'|'absent'}` |
| `atlas files checkpoints restore --checkpoint-id <uuid>` | ≤64 KiB 5s EOF：`{"expected_current_sha256":{"<path_rel>":"<hex>"},"confirmed":true,"remove_created":false}` | 逐文件封闭枚举 `restored|conflict|failed|skipped` + 封闭 reason |

恢复规则：信任门与 tasks 写路径同族；逐文件校验 `expected_current_sha256`，不符 → conflict；`pre_sha256:'absent'` 的文件仅当 `remove_created:true` 且当前 sha === 记录 post_sha256 才删除，否则 skipped/conflict。**永不**`git reset`/`git checkout --`/`git clean`，永不触碰工作区 realpath 之外文件。

1. RED：`tests/unit/fileCheckpoints.test.ts`——写前有 manifest、恢复 conflict 逐文件回执、remove_created 语义、路径逃逸拒绝、权限位 0600/0700。
2. 最小实现 + GREEN。

## CD2 · changes 只读命令与结构化命令证据

- `atlas changes list --json --version-contract 1 [--cwd <dir>]`：只读 `git status --porcelain=v2 -z`（execFile argv，`GIT_OPTIONAL_LOCKS=0`，禁 shell 拼接）；非 Git 目录 → D6 `{"v":1,"error":"not_git_repo"}`；永不 stage/clean。输出 item 带封闭 `source:'tool_checkpoint'|'git_worktree'`，两类分开。
- 命令/测试证据：从真实工具执行记录导出（tool_use_id、命令类别、exit_code、started_at/ended_at、截断标记），stream-json 结构化 `command_result` 或等价只读查询；**永不**解析 Agent 文本生成通过状态。

1. RED：`tests/unit/changesList.test.ts`——干净仓空 items、非 Git error=not_git_repo、读零副作用（index/配置不变）。
2. 最小实现 + GREEN。

## CD3 · 正式包与交叉验收

发布 Code 0.1.174，锁配对行，`@atlaswork` 清洁安装 0.1.174 + Web 0.1.47 跑全量场景。

| ID | 场景 | Code 侧通过证据 | 对应 Web |
|---|---|---|---|
| CD-01 | 既有修改 + 本轮修改 + 用户并发改 | file_preview pre/post 分明，用户内容不丢 | D1 |
| CD-02 | 新增/修改/删除/二进制/超限/敏感 | content_state 如实，截断可见 | D2 |
| CD-03 | 批准后目标被改、双窗口、旧请求重放 | 决策时重哈希 fail closed，决定至多一次 | D3 |
| CD-04 | CAS 冲突 | 零写入，file_changed_since_approval 结构化错误 | D4 |
| CD-05 | 检查点恢复冲突/取消/部分失败 | 逐文件回执，取消零写，无 git reset/clean | D5 |
| CD-06 | remove_created 边界 | 仅 hash 相符且显式确认才删除，否则 skipped | D6 |
| CD-07 | changes 非 Git / 权限不足 | D6 error 闭集，读零副作用 | D7 |
| CD-08 | 旧 Web + 新 Code | 旧 approval_response 键不变，旧端无感知 | D8 |

**停止条件**：approval_response 增键、第二套编辑逻辑、git reset/clean/clean 模拟恢复、检查点越界写入、Agent 文本当测试证据。出现即停。

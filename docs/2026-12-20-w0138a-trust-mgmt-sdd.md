# W-0138A 工作区信任管理契约 SDD v1.0（冻结意见折入，候 Atlas-reveiw 审计）

- 出单：atlas-mainline-f4 · 2026-12-20 · 源 = 联合手册 `AtlasWeb/docs/2026-12-20-atlasweb-atlascode-roadmap.md` §03-A（AC-01）
- 基线：AtlasCode master ab542620（0.1.156 在役）
- 状态：**v1.0——Atlasweb-F4 冻结意见六条 + 骑缝两条（2026-12-20）已折入；候 Atlas-reveiw 审计 → 审计闭候 Atlasweb-F4 触发信号实施（0.1.157 候，配对 Web 0.1.38）**

## 0. 需求锚（手册 §03-A 逐条）

1. `permissions trust status|grant|revoke --json --version-contract 1`，当前目录由宿主指定
2. 返回 `v, workspace_id, revision, direct, inherited, effective, allowed_actions`
3. 写请求绑定 `workspace_id, expected_revision, operation_id`；原子更新；重复请求幂等；冲突重新读取
4. 覆盖路径替换/配置损坏/父级继承；禁状态查询副作用
5. 复用 TUI 判定与存储规则（同 config 键/同锁/同原子写）

## 1. 现状锚点活码重核（f4 提交树直证 @2122ae5e）

| 锚 | 位置 | 现状 | 缺口 |
|---|---|---|---|
| 读投影（祖先遍历） | `src/cli/permissionsCapabilitiesCore.ts:121 readPersistedWorkspaceTrust` | 已有：dir+祖先 `hasTrustDialogAccepted===true` 只读遍历，fail-closed（读/解析失败→false）；deps 注入可单测 | ① 无 revision/直接 vs 继承区分 ② 无写路径 ③ 键归一化与 TUI 需收敛（裁决⑧） |
| workspace_id 单源 | `src/permissions/workspaceIdentity.ts:25 computeWorkspaceId` | 已有：`w-`+sha256(`user\n normalized root`) 前 16 hex；0.1.156 已冻结进回执 v1 + capabilities | 无缺口；直接复用 |
| TUI 读判定 | `src/tui/utils/config.ts:606 checkHasTrustDialogAccepted` | 已有：会话内 latch + 三路（会话态/gitRoot 键/祖先遍历） | 会话态/home-dir 内存信任为 TUI 语义，CLI 契约不导出（§4-R4） |
| TUI 写路径 | `TrustDialog.tsx:154` → `config.ts:1519 saveCurrentProjectConfig` → `saveConfigWithLock`（config.ts:1057） | 已有：proper-lockfile 锁内重读→merge→filter→时间戳备份轮换≤5→0600 写；GH #3117 防回写丢 auth | 契约写复用此链，零新写机制 |
| 写键解析 | `config.ts:1459 getProjectPathForConfig` = `findCanonicalGitRoot(originalCwd)`（`kernel/utils/git.ts:197`） | git 存在→canonical root（worktree 归并主仓、防 symlink 借 `.git` 回链）；git 缺→normalize 后 originalCwd | 契约 status/grant 键必须与 TUI 完全同源（裁决⑧显文） |
| 配置根/文件 | `kernel/utils/env.ts:15 getGlobalClaudeFile`（legacy `.config.json` 优先→`ATLAS_CONFIG_DIR ?? homedir()/.atlas.json`） | 已有单源 | 契约禁第二实现；capabilities 核内联镜像（W6 残留「trust/config mirror 单源收敛」）合并归本卡实施义务（§7） |
| **filter 透传预勘（裁决②附条件）** | `config.ts:1129 pickBy` 过滤 = 值与默认值比对 | f4 预勘：`trustRevision` 不在 createDefault → `jsonStringify(值) ≠ jsonStringify(undefined)` → **透传保留** | 实施仍须实证复核（单测腿）；若实证被剥则退回内容哈希方案并记勘 |

## 2. 契约 v1（v1.0 冻结形）

### 2.1 输入

```
atlascode permissions trust status  --json --version-contract 1 [--cwd <dir>]
atlascode permissions trust grant   --json --version-contract 1 [--cwd <dir>] --workspace-id <w-…> --expected-revision <n> --operation-id <uuid>
atlascode permissions trust revoke  --json --version-contract 1 [--cwd <dir>] --workspace-id <w-…> --expected-revision <n> --operation-id <uuid>
```

- `--cwd` 缺省 = 进程 cwd（Web 任务子进程 = 宿主指定）。**禁传任意 config 根**——config 根恒由引擎单源解析。
- cwd 经与 TUI 完全同源解析：`getProjectPathForConfig()` 语义（gitRoot canonical 归并）→ 此为**写键**。
- `--workspace-id`：实算 `computeWorkspaceId(写键)` 不符 → `workspace_mismatch`（防路径替换/链接换目标后旧 ID 撞写）。

### 2.2 输出（status 成功）

```json
{
  "v": 1,
  "workspace_id": "w-xxxxxxxxxxxxxxxx",
  "revision": 3,
  "direct": false,
  "inherited": true,
  "effective": true,
  "inherited_from": "/home/u/projects",
  "allowed_actions": ["grant", "revoke"]
}
```

- `revision` = config 顶层 `trustRevision` 单调计数（裁决②附条件见 §1 末行）；`workspace_id` 同 0.1.156 回执源。
- `direct` = 写键处 `hasTrustDialogAccepted===true`；`inherited` = 严格祖先命中；`effective = direct || inherited`；`inherited_from` = 继承链最近真祖先键（仅 inherited=true 时出现）。
- **脱敏红线（裁决⑥）**：`inherited_from` 及一切绝对路径**禁入日志/分享/导出/诊断包**，仅本机 UI 呈现——W1 工单落钉此红线。
- 只读零副作用：不写文件、不创建会话、零推理/零 MCP/零网络。

### 2.3 grant / revoke

成功（rc0）：`{ "v":1, "workspace_id":"…", "revision":4, "result":"granted"|"revoked" }`

- **原子性**：复用 `saveConfigWithLock` 全链（锁内重读→merge→filter→备份→写）——零新写机制（CLI 不 import TUI，经 kernel seam 同核两壳，§3-㊥）。
- **跨进程幂等 = expected_revision 主担（裁决①）**：重试撞已升 revision → `revision_conflict` → 宿主重读 status：已达目标态即幂等成功呈现；首试未写则 revision 未变可安全重试——全情形闭合。**operation_id = 关联/审计标签，不进判定**：回执原样携带供宿主关联请求与审计对账；进程内重放（LRU = 进程生命周期）属实现细节非契约面。**`operation_expired` 枚举不进 v1**（新进程无法区分「从未见过」与「已过期」——该期待不成立）。
- **状态幂等（骑缝⑦）**：`direct` 已 false 时 revoke = 幂等成功（`result:"revoked"`、**revision 不变**、expected_revision 仍须匹配），不抛 invalid_request；grant 对 `direct` 已 true 同理（`result:"granted"`、revision 不变）——恢复路径重复撤销常见，不设错。
- **只动写键直接记录**：grant = 写键 `hasTrustDialogAccepted=true`（保留条目其余字段，如 allowedTools——A-T13）；revoke = 置 false **不删条目**（A-T14；与 TUI spread 语义一致）。父级信任不受影响。
- **revision 计数**：仅**状态实际变更**的 grant/revoke +1（状态幂等轮不加——骑缝⑦）。
- **expected_revision 覆盖范围 = 仅 trust 域（裁决④，显文）**：trustRevision 只随 trust grant/revoke 递增；其他字段并发写由锁内 merge 保证不丢、不经本 revision 仲裁。

### 2.4 失败面（与 0.1.156 管理命令 D6 形严格对齐）

| 类 | 形 |
|---|---|
| 业务错误（rc0 + JSON error 同形） | `revision_conflict`（含 current_revision）/ `workspace_mismatch` / `config_corrupted`（锁内重读解析失败——**禁重建覆盖**，fail-closed 直拒）/ `read_failed`（status 读失败）/ `storage_error` / `invalid_request`（枚举内参数错） |
| argv/参数错（rc2 stdout 空） | 缺 `--expected-revision`/`--operation-id`/`--workspace-id`、非法数字、未知子命令 |
| 内部错（rc1 stdout 空） | 未预期异常 |

硬红线：硬拒绝不得执行；**禁借信任修改权限模式或 Always 规则**（本卡零权限面触碰——只动 hasTrustDialogAccepted 一键 + trustRevision 计数）。

### 2.5 退出码与读失败形（裁决③）

- status 成功 rc0；**读失败 = 业务错误 rc0 形** `{v, error:"config_corrupted"|"read_failed"}`，**禁返回 effective/direct 字段**——fail-closed 全拒。不采纳提案 C 半状态（`effective:false` + 注记可被宿主误消费为「未信任」）。
- grant/revoke 按 §2.4 表。

## 3. 与 TUI 的同源纪律（红线）

- ㊤ **键规范化（裁决⑧：同源 = 唯一选项）**：capabilities 核与 TUI 写键若有语义叉，一律收敛到 TUI 同源——**Web 信任 = TUI 信任**是手册核对点①硬需求，无折中位。实施勘察后在 W0 冻结落钉「已收敛实证」。
- ㊥ **写路径**：CLI 不得从 `src/tui/` import（手册显文）——`saveCurrentProjectConfig` 经 kernel 化 seam 提纯函数核，TUI 与 CLI 同核两壳（W3 残留「trust/config mirror 单源收敛」候此合并做）。
- ㊦ **配置根**：恒 `getGlobalClaudeFile()` 链，CLI 侧禁第二实现（capabilities 核内联缝合并归本卡实施义务）。

## 4. 明确排除（v1 不做）

- R1 会话内内存信任（TUI home-dir 特例）不导出——契约面只反映持久状态
- R2 不新增信任撤销传播（撤销父级 → 子目录 inherited 由读取时遍历自然失效，无失效传播写）
- R3 不接受宿主传任意路径白名单——只 direct 单键
- R4 不做「仅打开」面（Web 宿主 UX 状态，非引擎契约）
- R5 不动 `.atlas/settings.local.json` 工作区级配置
- R6 `operation_expired` 不进 v1（裁决①）；跨进程幂等 = expected_revision 语义本身，**不设时间窗（裁决⑤）**

## 5. 实施结构（指示性——Main 段位自主）

- ① 新核 `src/cli/permissionsTrustCore.ts`（与 capabilitiesCore 同域）：deps 注入（fs/锁/时钟）供零真实盘单测；写面经 kernel seam 消费 TUI 同源锁函数族（㊥）
- ② revision = `config.trustRevision` 单键（裁决②附条件：filter 透传实证腿先行，被剥退内容哈希记勘）；operation_id = 审计标签（进程内 LRU 重放 = 实现细节）
- ③ bin 壳早拦截三枚（cli.ts 分派与 capabilities/rules 同先例——W5 D6 形完全对齐）
- ④ help 面：新命令族进 print help；canon 字面清单回表登记（§6a 预注册先例）
- ⑤ 单测腿映射 §6 全组

## 6. 失败测试清单（v1.0 形）

| ID | 场景 | 期待 |
|---|---|---|
| A-T01 | 空配置无信任 status | direct=false/inherited=false/effective=false/revision=0，零文件创建 |
| A-T02 | 直接授权 → 另进程 status | direct=true/revision=1 |
| A-T03 | 父级授权子目录 status | direct=false/inherited=true/inherited_from=父键 |
| A-T04 | 直接+继承并存 → revoke 直接 | effective 仍真（inherited），revision+1 |
| A-T05 | 撤销后仍继承复读 | 同上 |
| A-T06 | 同名不同父两目录 | 各自键独立互不串 |
| A-T07 | 符号链接换目标（键含 canonical 归并） | git 存在→canonical 键；身份不符 → workspace_mismatch |
| A-T08 | 配置损坏（truncate/坏 JSON） | status 返回 `{v,error:config_corrupted\|read_failed}` rc0 且**无 effective/direct 字段**；grant/revoke config_corrupted 拒写零覆盖 |
| A-T09 | 并发两写（同 expected_revision） | 至多一笔生效，败者 revision_conflict + current_revision |
| A-T10 | 状态幂等（骑缝⑦） | direct 已 false 再 revoke = `result:"revoked"` revision 不变；direct 已 true 再 grant = `result:"granted"` revision 不变；expected_revision 仍须匹配 |
| A-T11 | 新进程 + 旧 operation_id + 陈旧 expected_revision | **revision_conflict**（宿主重读 status 即达目标态幂等呈现——裁决①语义腿） |
| A-T12 | 策略环境禁写（只读 FS 模拟） | storage_error 拒写 |
| A-T13 | grant 保留同 projects 条目其余字段 | allowedTools 等不丢 |
| A-T14 | revoke 置 false 不删条目 | 条目仍在 |
| A-T15 | status 零副作用 | 全程 fs 写计数=0 |
| A-T16 | filter 透传实证（裁决②附条件） | trustRevision 经 saveConfigWithLock 写后另进程读回非零不丢；被剥则退内容哈希记勘 |
| A-T17 | inherited_from 脱敏红线 | 该字段不出现于日志/诊断输出（本机 stdout JSON 契约面除外） |

## 7. 移交与后续

- Atlas-reveiw 审计 → 审计闭 → **Atlasweb-F4 触发信号** → Main 实施（W0 键同源收敛实证 → W1 核+透传腿 → W2 bin壳/全测试 → gate → 段 L 0.1.157 候）
- W6 残留「trust/config mirror 单源收敛」= 本卡 ㊥/㊦ 合并完成义务（实施时一并收，不另开波）
- headless 分类器 delta → B 卡域（AC-02），不混本卡

## 8. 冻结意见记录（Atlasweb-F4 2026-12-20，v0.9→v1.0 已折入）

1. operation_id 幂等：修订提案 A——不持久化、降为关联/审计标签；跨进程幂等由 expected_revision 主担（全情形闭合论证）；operation_expired 不进 v1 ✔
2. revision = trustRevision 单键采纳，附 filter 透传实证条件（f4 已预勘透传成立——§1 末行）✔
3. status 读失败 = 业务错误 rc0 形、禁 effective 字段（否决提案 C 半状态）✔
4. expected_revision 覆盖 = 仅 trust 域（显文已入 §2.3）✔
5. 幂等期：不设时间窗；进程内 LRU = 实现细节 ✔
6. inherited_from 进 v1 + 脱敏红线（禁入日志/分享/导出/诊断包）✔
- 骑缝⑦：revoke/grant 状态幂等（result 回放、revision 不变、expected_revision 仍须匹配）✔
- 骑缝⑧：键归一化同源 = 唯一选项（无折中位）✔

随报：02 复现进展（Atlasweb-F4）——故障①正确环境不复现 + 模型失败清确认勾=残留缺陷折 W3；故障②未复现待补两腿。B 卡候 f4 R4（Code 判定链隔离复现）。

---

*v1.0 冻结意见已折入；本档送 Atlas-reveiw 审计。*

# W-0138A 工作区信任管理契约 SDD 草案 v0.9（候 Atlasweb-F4 双向冻结 + Atlas-reveiw 审计）

- 出单：atlas-mainline-f4 · 2026-12-20 · 源 = 联合手册 `AtlasWeb/docs/2026-12-20-atlasweb-atlascode-roadmap.md` §03-A（AC-01）
- 基线：AtlasCode master ab542620（0.1.156 在役）；触发 = Atlasweb-F4 回执「A 卡 SDD 草案可先出（不依赖复现）」
- 状态：**草案——字段冻结前不接生产，双方（atlas-mainline-f4 × Atlasweb-F4）逐字段对齐后才可实施**

## 0. 需求锚（手册 §03-A 逐条）

1. `permissions trust status|grant|revoke --json --version-contract 1`，当前目录由宿主指定
2. 返回 `v, workspace_id, revision, direct, inherited, effective, allowed_actions`
3. 写请求绑定 `workspace_id, expected_revision, operation_id`；原子更新；重复请求幂等；冲突重新读取
4. 覆盖路径替换/配置损坏/父级继承；禁状态查询副作用
5. 复用 TUI 判定与存储规则（同 config 键/同锁/同原子写）

## 1. 现状锚点活码重核（f4 本日提交树直证）

| 锚 | 位置 | 现状 | 缺口 |
|---|---|---|---|
| 读投影（祖先遍历） | `src/cli/permissionsCapabilitiesCore.ts:121 readPersistedWorkspaceTrust` | 已有：dir+祖先 `hasTrustDialogAccepted===true` 只读遍历，fail-closed（读/解析失败→false）；deps 注入可单测 | ① 无 revision/直接 vs 继承区分（布尔单值）② 无写路径 ③ 无幂等/operation_id ④ key 归一化与 TUI 键规范化**不完全同源**（见 §3-㊤） |
| workspace_id 单源 | `src/permissions/workspaceIdentity.ts:25 computeWorkspaceId` | 已有：`w-` + sha256(`user\n normalized root`) 前 16 hex；0.1.156 已冻结进回执 v1 + capabilities | 无缺口；本卡直接复用 |
| TUI 读判定 | `src/tui/utils/config.ts:606 checkHasTrustDialogAccepted` | 已有：会话内 latch + 三路（会话态/gitRoot 键/祖先遍历） | 会话态与 home-dir 内存信任为 TUI 语义，CLI 契约**不导出**（见 §4-R4） |
| TUI 写路径 | `TrustDialog.tsx:154` → `config.ts:1519 saveCurrentProjectConfig` → `saveConfigWithLock`（config.ts:1057） | 已有：proper-lockfile 锁内重读→merge→filter→**带时间戳备份轮换（≤5）**→0600 写；GH #3117 防回写丢 auth | **写目标键 = `getProjectPathForConfig()`（gitRoot canonical）非 cwd**——契约写须显式对齐此语义（见 §4-R1） |
| 写键解析 | `config.ts:1459 getProjectPathForConfig` = `findCanonicalGitRoot(originalCwd)`（`kernel/utils/git.ts:197`）| git 存在→canonical root（worktree 归并主仓、防 symlink 借 `.git` 回链）；git 缺→normalize 后 originalCwd | 同上：契约 status/grant 的 key 必须与 TUI 完全同源，否则 Web 信任 ≠ TUI 信任（手册核对点 ① 即此风险） |
| 配置根/文件 | `kernel/utils/env.ts:15 getGlobalClaudeFile`（legacy `.config.json` 优先→`ATLAS_CONFIG_DIR ?? homedir()/.atlas.json`） | 已有单源 | capabilities 核（permissionsCapabilitiesCore 内联镜像注释自证两源差）→ 本卡**禁再内联**，W6 残留「trust/config mirror 单源收敛」候此合并（见 §7） |
| 首验 | `TrustDialog.tsx:127` `checkHasTrustDialogAccepted()` | 已有 | — |

## 2. 契约 v1（提案——候冻结）

### 2.1 输入

```
atlascode permissions trust status  --json --version-contract 1 [--cwd <dir>]
atlascode permissions trust grant   --json --version-contract 1 [--cwd <dir>] --expected-revision <n> --operation-id <uuid>
atlascode permissions trust revoke   --json --version-contract 1 [--cwd <dir>] --expected-revision <n> --operation-id <uuid>
```

- `--cwd` 缺省 = 进程 cwd（Web 任务子进程 = 宿主指定，即「当前目录由宿主指定」落点）。**禁传任意 config 根**——config 根恒由引擎单源解析（`ATLAS_CONFIG_DIR` 语义不变），契约只收 cwd。
- cwd 经与 TUI 完全同源解析：`getProjectPathForConfig()` 语义（gitRoot canonical 归并，worktree/主仓同键）→ 此为**写键**。status 的 `direct` 判定用同键。

### 2.2 输出（status）

```json
{
  "v": 1,
  "workspace_id": "w-xxxxxxxxxxxxxxxx",
  "revision": 3,
  "direct": false,
  "inherited": true,
  "effective": true,
  "inherited_from": "/home/u/projects",   // 仅 inherited=true 时出现；继承链最近真祖先键
  "allowed_actions": ["grant", "revoke"]
}
```

- `revision` = **全局 config projects 域修订计数**（见 §5-②）；`workspace_id` = `computeWorkspaceId(写键)`（同 0.1.156 回执源）。
- `direct` = 写键处 `hasTrustDialogAccepted===true`；`inherited` = 严格祖先命中（`readPersistedWorkspaceTrust` 同遍历）；`effective = direct || inherited`。
- `allowed_actions`：`direct=false` 且有写权限 → `["grant"]`；`direct=true` → `["revoke"]`；只读面恒含 `["status"]` 之外的动作按状态列。
- 只读零副作用：不建目录（空配置除外——见 §6-N1）、不写文件、不创建会话、零推理/零 MCP/零网络。

### 2.3 grant / revoke

成功（rc0）：

```json
{ "v": 1, "workspace_id": "…", "revision": 4, "result": "granted" | "revoked" }
```

语义：
- **原子性**：复用 `saveConfigWithLock` 全链（锁内重读→merge→filter→备份→写）——本卡**零新写机制**，只经注入 updater 调 TUI 既有函数族（或其 CLI 可 import 的等价核，见 §5-①）。
- **expected_revision 乐观并发**：锁内重读后 revision ≠ expected_revision → 拒写 `{"v":1,"error":"revision_conflict","current_revision":n}` rc0（D6 业务错误同形，见 §2.5）。并发同版本写至多一笔生效——锁 + 乐观校验双保证。
- **operation_id 幂等**：操作前置检查——**提案 A（推荐）**：内存 LRU 最近 N=64 操作记录（operation_id → 结果 + revision），重复 operation_id 同参 = 直接回放首结果（幂等窗口期内）；过期/重启后 = `{"v":1,"error":"operation_expired"}`（落钉 C 同族）。**不持久化操作记录**（写入 config 会膨胀全局文件且与 TUI 写路径互斥——待审）。
- **只动写键的直接记录**：grant = 写键 `hasTrustDialogAccepted=true`（保留该 projects 条目其余字段）；revoke = 写键 `hasTrustDialogAccepted=false`（**只置 false 不删条目**，保 allowedTools 等其他字段——与 TUI `saveCurrentProjectConfig(_temp5)` spread 语义一致）。父级信任不受影响（撤销直接授权而父级仍信 → effective 仍真）。
- **revision 计数**：每笔成功 grant/revoke +1（存 config 顶层 `trustRevision`？——**提案 B（候裁）**：revision 存 `config.trustRevision` 单键，初始 0；或 = projects 条目内容哈希代数。前者简单可逆推，待双向冻结。）

### 2.4 失败面（与 0.1.156 管理命令 D6 形严格对齐——审计必改 2 先例）

| 类 | 形 |
|---|---|
| 业务错误（rc0 + JSON error 同形） | `revision_conflict`（含 current_revision）/ `operation_expired` / `workspace_mismatch`（expected workspace_id ≠ 实算）/ `config_corrupted`（锁内重读解析失败——**禁重建覆盖**，fail-closed 直拒）/ `storage_error` / `invalid_request`（枚举内参数错） |
| argv/参数错（rc2 stdout 空） | 缺 `--expected-revision`/`--operation-id`、非法数字、未知子命令 |
| 内部错（rc1 stdout 空） | 未预期异常 |

- 硬红线：**硬拒绝不得执行、禁借信任修改权限模式或 Always 规则**（本卡零权限面触碰——只动 hasTrustDialogAccepted 一键）。

### 2.5 退出码

`status` 恒 rc0（含 fail-closed 读失败——返回 `direct=false` + `error` 注记？**提案 C（候裁）**：读失败返回 `"direct":false,"inherited":false,"effective":false` + `"read_error":"config_corrupted"` 可选字段，仍 rc0——与 capabilities「只读零副作用」一致；或业务错误 rc0 形。待冻）。grant/revoke 如上表。

## 3. 与 TUI 的同源纪律（红线）

- ㊤ **键规范化**：TUI `normalizePathForConfigKey`（config.ts）与 capabilities 核 `defaultNormalizeKey` 若有语义差（正斜杠/case/UTF 归一），status/grant 必须与 **TUI 写键**完全一致——否则 Web 授权 ≠ TUI 判定（手册核对点①）。实施勘察后钉「同源或收敛」二选一（W0 冻结落钉）。
- ㊥ **写路径**：CLI 不得从 `src/tui/` import（手册显文）——`saveCurrentProjectConfig` 需经 kernel 化 seam（W3 残留「trust/config mirror 单源收敛」候此并做）或提 shared/kernel 纯函数核，TUI 与 CLI 同核两壳。实施归属 Main lane。
- ㊦ **配置根**：恒 `getGlobalClaudeFile()` 链（legacy .config.json 优先），CLI 侧禁第二实现（capabilities 核内联注释已自证此缝——合并归本卡实施义务）。

## 4. 明确排除（v1 不做——手册边界 + 会话级裁决）

- R1 会话内内存信任（TUI home-dir 特例）不导出——契约面只反映持久状态
- R2 不新增信任撤销传播（撤销父级 → 子目录 inherited 自动失效由读取时遍历保证，无失效传播写）
- R3 不接受宿主传任意路径白名单/黑名单——只 direct 单键
- R4 不做「仅打开」面（那是 Web 宿主 UX 状态，非引擎契约）
- R5 不动 `.atlas/settings.local.json` 工作区级配置（那是 W-ALLOWLIST/设置面域）

## 5. 实施结构（指示性——Main 段位拆分自主）

- ① 新核 `src/cli/permissionsTrustCore.ts`（与 capabilitiesCore 同域）：deps 注入（fs/锁/时钟）供零真实盘单测；写面经 kernel seam 消费 TUI 同源锁函数族（㊥）
- ② revision 存储提案 B 落定；operation LRU 提案 A 落定
- ③ bin 壳早拦截三枚（cli.ts 分派与 capabilities/rules 同先例——W5 D6 形完全对齐）
- ④ help 面：新命令族进 print help；canon 字面清单回表登记（§6a 预注册先例）
- ⑤ 单测腿映射 §6 失败测试清单全组 + 并发/幂等/损坏腿

## 6. 失败测试清单（手册 §03-A「先写失败测试」逐条 → 测试 ID）

| ID | 场景 | 期待 |
|---|---|---|
| A-T01 | 空配置无信任 status | direct=false/inherited=false/effective=false/revision=0，零文件创建 |
| A-T02 | 直接授权 → 另进程 status | direct=true/revision=1 |
| A-T03 | 父级授权子目录 status | direct=false/inherited=true/inherited_from=父键 |
| A-T04 | 直接+继承并存 → revoke 直接 | effective 仍真（inherited），revision+1 |
| A-T05 | 撤销后仍继承（同 A-T04 复读） | 同上 |
| A-T06 | 同名不同父两目录 | 各自键独立互不串 |
| A-T07 | 符号链接换目标（键含 canonical 归并） | git 存在 → canonical 键；变更后目标不符 → workspace_mismatch/键随新根 |
| A-T08 | 配置损坏（truncate/坏 JSON） | status fail-closed（提案 C 形）+ grant/revoke `config_corrupted` 拒写零覆盖 |
| A-T09 | 并发两写（同 expected_revision） | 至多一笔生效，败者 revision_conflict + current_revision |
| A-T10 | 重复 operation_id 同参 | 回放首结果不二次变更 |
| A-T11 | 过期 operation_id（LRU 淘汰/新进程） | operation_expired rc0 |
| A-T12 | 策略环境禁写（只读 FS 模拟） | storage_error 拒写 |
| A-T13 | grant 保留同 projects 条目其余字段 | allowedTools 等不丢 |
| A-T14 | revoke 置 false 不删条目 | 条目仍在 |
| A-T15 | status 零副作用 | 全程 fs 写计数=0（除 legacy 首建——N1 见 §2.5 注） |

## 7. 移交与后续

- 双向冻结后 → Atlas-reveiw 审计（审计先行序）→ Main 实施（W0 键同源勘察 → W1 核 → W2 bin壳/测试 → gate → 段 L 0.1.157 候——**触发信号由 Atlasweb-F4 发**，版本配对 Web 0.1.38）
- W6 残留「trust/config mirror 单源收敛」= 本卡 ㊥/㊦ 合并完成义务（实施时一并收，不另开波）
- headless 分类器 delta（单动作块投影 v1）→ B 卡域（AC-02），不混本卡

## 8. 待裁决清单（双向冻结时逐项定，未决不实施）

1. 提案 A（operation_id 内存 LRU 幂等，不持久化）vs 持久化操作记录
2. 提案 B（revision=config.trustRevision 单键）vs 内容哈希代数
3. 提案 C（status 读失败 rc0+read_error 注记）vs 业务错误 rc0 形
4. expected_revision 覆盖范围：仅 trust 域还是全 config 写并发面（手册「revision 覆盖范围必须在 PR 写明」）
5. 幂等期定义（LRU 64/进程生命周期/时间窗）
6. `inherited_from` 是否进 v1（脱敏边界：绝对路径暴露——手册 B 卡脱敏原则同则，或仅返相对深度）

---

*出单 f4 签。字段级修订请在此文档上批注版本（v0.9→v1.0 冻结），或回我消息逐条对齐。*

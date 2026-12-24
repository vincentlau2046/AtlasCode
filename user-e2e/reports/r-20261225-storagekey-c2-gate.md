# Gate 判定单 · 存储键+CT2 卡 2（realpath 入键+getAutoMemBase canonical+迁移面②③+三代读链）——f4 复核线

- 判定：**有条件采认——必改 1 件（窗锚统一）修形后放行段 L（0.1.180 候）**——2026-12-25 atlas-mainline-f4 gate 复核线
- 对象：worktree `worktrees/storagekey-c2`（分支 worktree-storagekey-c2，基 13497ec9=0.1.179 在役 tip）；单提交 60d8c571（8 文件 +438/−52：kernel/engine git 双副本、memory/paths engine+TUI、tasksListCore、eslint 边、tests×2）
- 工单：docs/2026-12-25-storagekey-ct2-ticket.md v1.0 @cbb5d653；勘察基座 @86e36a56

## 一、全 diff 复核（对卡逐条）

**CT2 本体修（双副本同改）**：findCanonicalGitRoot 双实现实勘（kernel/utils/git.ts 工厂形 LRU+engine/worktree/git.ts 函数形）——两副本同加 realpath 终结果解析（resolveCanonicalReal=memoize(realpathSync(resolveCanonicalRoot))，词法回落=不可解析保 0.1.180 前行为；**SECURITY backlink 双校验逐字保留**）；`findCanonicalGitRootLexical` 新导出（0.1.180 前词法形逐字节复现=gen2 读源，禁新消费）。**getAutoMemBase canonical 履行**（engine TODO :192 销项=「TODO: git 域迁移后恢复 canonical root」原文；TUI 侧本已 canonical 经 kernel CT2 形同源收敛）——memory/tasks 键同源化（同仓 worktree/别名入站共享目录，anthropics/claude-code#24382 同病同治）。**memory 三代读链（双副本同构）**：gen1 [canonical+单射]=当前写键→gen2 [字面+单射]（卡 1 era projectKeyDirName(root)）→gen3 [字面+lossy]（sanitizePath(root)=0.1.179 前形）——newest-first 有界禁递归、写恒当前键、只读判定副作用零。**tasks ③**：resolveTaskListReadKey 两代读键选择（realpath 键→词法 canonical 键逐字节复现；窗 30 天锚 2026-12-27T00:00Z=卡 2 发布锚；判据腿独立）接线 tasksListCore list 读面；listRead 零 kernel import 红线保持（seam 落 cli handler 层）。**getTaskPath/快照读侧 UUID 族零变**（0.1.154 落钉承接）。

## 二、候裁三项（Main 随报，f4 裁定）

(a) **eslint 边两条采认**：memory/paths→engine/worktree/git（B 波 git 依赖断开的 scoped override=本卡冻结面明令）+tasksListCore→engine/tasks/tasks（taskSnapshot 先例同型）。(b) **卡 1 腿「恒等键直名零变」改形采认**：卡 2 canonical 后该语义仅非 git projectRoot 成立（git 仓成员键同源化到仓根=预期键变 gen2 兜底）——测试腿改形+注记随档。(c) **project-config 店面（getProjectConfig 键）=另案登记采认**：CT2 后仅 symlink 用户键变（正常路径 realpath≡词法零变）；trust 侧 0.1.161 realpath 等价命中兜底；config 内容=lastSessionId/costs 低值自愈数据——不入卡 2 补腿，候办池登记低优先级候选（存储键家族附注）。

## 三、四件套

1. tsc rc0。2. lint 3 红=基线精确。3. 定向 57/57（卡 2 新套 12+memory-paths 45——RED 先行=导出面缺席）；回归 153 GREEN（卡 1 判据族+wp40w6/wpce2 tasks+projectReadonlyCommands W48 F2 T 系）。4. 全量 unit --isolate **6287 pass / 2 fail=G-1+G-3 基线签名精确**——零卡 2 引入。

## 四、独立活体（gate 自跑，worktree 现建件 dist/cli.js 隔离 HOME）

| 腿 | 实测 |
|---|---|
| **CT0 发现 1 销项（双向）** | realpath ws（git 仓）create→**别名 symlink 入站 list 见同列**（1 task 'CT2 probe2'）；反向 alias create→realpath list 见同列（2 tasks）——键推导双 cwd 同源直证（resolveProjectConfigKey/findCanonicalGitRoot 双 alias≡realpath bun -e 逐字） |
| 键推导同源 | alias/realpath 双入站 resolveProjectConfigKey 均=`/tmp/w48c2svc/realws`（trust 身份=列键身份收敛） |
| 探针注记 | tasks create 需 `--expected-revision`；list 面 trust 同门（W47 L1 既证）——grant 经 `permissions trust grant --workspace-id + --expected-revision + --operation-id`（status 面取 id） |

## 五、必改（1 件，修形后 f4 复验放行段 L）

**memory 链级窗锚统一刷至卡 2 发布锚**：现值 `AUTO_MEM_MIGRATION_ANCHOR_MS=2026-12-26T00:00Z`（卡 1 值承接，双副本）vs tasks ③ `TASKS_MIGRATION_ANCHOR_MS=2026-12-27T00:00Z`（卡 2 发布锚）——**登记 1 终裁「每卡发布刷新全链回退有效期」的字面履行要求卡 2 发布刷新 memory 链锚**；现形注记已称「最新卡锚语义」而值未随（字形-实码 gap）。修形=双副本锚值→`2026-12-27T00:00Z`（与 tasks ③ 一致）+注记对齐；窗组合腿随验（卡 2 窗内 gen3 lossy 末链在场）。

## 六、结论

~~有条件采认：必改 1（§五）修形→f4 复验→放行段 L 0.1.180 候~~ → **复验采认放行段 L（见 §七）**。

## 七、必改 1 复验采认（09ff40d1，2026-12-25）

双副本锚值 2026-12-26T00:00Z→**2026-12-27T00:00Z**（与 tasks ③ 对齐=登记 1「每卡发布刷新」字形-实码 gap 销项）+注记同步；grep src 零 12-26 残值直证；tsc rc0；家族定向 63/63 GREEN（判据腿自锚常量推导无硬编码窗值=窗组合腿结构性随验）；diff 最小 2 文件 +5/−4。

**结论：采认放行段 L 0.1.180 候（合入面=tip 09ff40d1，段 L 前 fetch 核对 tip SHA；更锚约定有效）；锁配对行随记→候办池清**（三卡全闭：colorize-d4/存储键卡 1/卡 2）；worktree storagekey-c2 保留候段 L 后清理授权；project-config 另案登记随候办池附注（低优先级候选）。

## 八、新发现 · 发布件 tasks 写面 storage_error（预先存在，非卡 2 回归——段 L 决策随附）

f4 抽验在役件时抓获（独立证据矩阵，全部隔离 HOME 实证）：

| 面 | packed 0.1.179 | packed 0.1.180 | dev/worktree build（同源同环境） |
|---|---|---|---|
| tasks create（写） | **storage_error** | **storage_error** | ✓（task 落盘 revision 1） |
| permissions trust grant（写） | ✓（.atlas.json trust 键在档） | ✓ | ✓ |
| memory create/list（写+读） | — | ✓（回环在证） | ✓ |
| tasks list（读） | ✓ rc0 | ✓ rc0 | ✓ |

- 判定：**发布 bundle 的 tasks 写面（configWriteCore/proper-lockfile 路径）专属缺陷**——trust 写（异 helper）与 memory 写（文件面）均好、dev 好而 packed 坏=bundling 差异面；proper-lockfile 在 bundle 中在场（grep 7 命中）非缺失，内因被 D6 封闭错误面吞（stderr 零）。
- 预先存在界：≥0.1.179 实证（更早未测——0.1.152 proper-lockfile era 候溯）；**直验三层形公开面腿从未覆盖 tasks 写面=仪器清单缺口**（仪器册候选：storage-touching release 公开面腿须含 tasks create）。
- severity 候判 HIGH（发布 CLI tasks 写面坏→Web carrier 任务写消费疑断；AtlasWeb 侧联合验证历代多用 dev build 未触——候溯证）。root-cause 派 Main（实现 lane）：bundle 内 tasks 写路径实证（storage_error 内因显文化）。
- 段 L 0.1.180 决策随附：卡 2 本体零回归（缺陷预先存在），release 不因本发现被阻；**P1 rider 候卡**与段 L 并行呈 F4。

## 九、§八 改判 · root-cause 定谳（Main 回执采认，2026-12-25）

**根因=bun 打包对动态 require 不内联；破窗非版本区间而是探针布局条件**：messaging 惰性访问器 `createRequire(import.meta.url)('proper-lockfile')`（7ea9aa38 引入）bun 无法静态解析→原样保留于 bundle→**裸解包布局**（tar -x 无 node_modules）运行时 MODULE_NOT_FOUND→engine/tasks 列锁抛→D6 封闭吞成 bare storage_error；kernel 访问器静态可析已内联（trust 写✓解释）。f4 (c) 探针正系裸解包布局（tar -x 直跑）=**踩仪器册 0.5 既有条目自纠**——(a)(b) npm install 布局全版本健康。

**改判三件**：①severity P1/HIGH → **低-卫生级**（npm install=文档消费布局全版本健康，carrier 零影响；裸解包非消费形）——P1 rider 框架消解，修形 A（messaging 访问器改静态 import 与 kernel 归一，实增量≈0）+B（ATLAS_DEBUG_STORAGE stderr 显文化）转卫生卡候 F4 改裁排期；②判定单 §八 HIGH 候判撤；③仪器册 0.5 定谳链接+0.8 注记修正（写面腿仍采，布局条件为主因）。

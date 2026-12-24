# Gate 判定单 · P1 卫生卡（messaging lockfile 静态 import + storage_error 显文）——f4 复核线

- 判定：**采认——合入 master（无独立小版，随下自然版段 L 发布）**——2026-12-25 atlas-mainline-f4 gate 复核线
- 对象：worktree `worktrees/p1-taskswrite`（分支 worktree-p1-taskswrite，基 b52bd7ec）；单提交 57063f92（5 文件 +183/−28：messaging/lockfile+index、tasksWriteCore、tasks.ts 注记、tests×1）
- 工单：快版流（root-cause 定谳 §九 @e0f7f5d5；F4 severity 改裁 P1→低-卫生级；修形 A+B 采认在案）

## 一、全 diff 复核

**修形 A**（engine/messaging/lockfile.ts）：惰性 `createRequire(import.meta.url)('proper-lockfile')` 动态形→**静态 `import * as lockfile`**（与 kernel 访问器形归一——bun 内联→裸解包自包含）；头注裁定注记全形（根因/裸解包机制/惰性优化放弃代价 ~8ms 实增量≈0/判别腿指引）随码。**修形 B**（tasksWriteCore 三 storage_error 封闭面接 reportStorageDebug）：`ATLAS_DEBUG_STORAGE=1` stderr 单行内因（scope+错误体），默认恒静默对外 JSON 契约零变+_storageDebugScopes 站点名册。tasks.ts/index.ts 旧 createRequire 先例注记同步换装（文档漂移随修）。

## 二、判别腿（gate 两件+单测六腿）

1. **单测 6/6 GREEN**（RED 先证：helper 缺位模块导入即败；源码反回归剥注释形/静态 import 在场/真锁往返/显文默认静默/显文内因/接线引用链全形）。
2. **gate 伪影腿 1**：新 build dist grep 动态形 `createRequire(...)("proper-lockfile")` **零命中**（余 4 createRequire=bun 运行时 shim ×2+ripgrep 二进制 resolve 预存在——后者登记候选不属本卡）。
3. **gate 伪影腿 2（f4 独立复跑）**：裸解包布局（dist 孤立目录+node）trust grant ✓→**tasks create ✓** `{"v":1,"task_id":"1","revision":1,...}` stderr 0 字节——修形前同布局 storage_error 直接对照销项。

## 三、四件套

tsc rc0；改面 lint 0；定向 6/6；全量 unit --isolate（f4 独立复跑）**6293 pass / 2 fail=G-1+G-3 基线签名精确**——零卡引入。

## 四、裁定

**合入 master（无独立小版）**：hygiene 级（npm install=文档消费布局全版本健康，发布件裸解包非消费形零消费者压力）；随下自然版段 L 发布（现建门照常）；避免版本 churn。**登记随行**：ripgrep.ts `createRequire().resolve` 同族动态形（裸解包下 rg 解析亦败）=下卫生卡候选（或并入直验清单写面腿扩展）；worktree p1-taskswrite 保留候合入后清理授权。

## 五、结论

采认合入 master（ff/merge 随 Main lane 惯例；无段 L 无发布槽）；候办池序维持（G-1/G-3→本卡合入讫销→pump×2/project-config/ripgrep 新候选）。

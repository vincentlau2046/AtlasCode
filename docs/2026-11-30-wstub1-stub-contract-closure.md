# W-STUB-1 收口文书——stub 契约七格（0.1.137 全链终态）

> 工单 `docs/2026-11-30-wstub1-stub-contract-ticket.md`（双门齐版 @2429ca33，
> sha256 5dea89bf…b969）§1 七格。收口日 2026-11-30。**带 2 第三版**
> （0.1.137 后余 0.1.138–139 两版；授权非跳门）。

## §1 全链终态（节点 + 判定源）

| 节点 | 判定源 |
|---|---|
| 双信号 → 落码 | 工单双门齐版 @2429ca33 → Main worktree 落码 **d205ca61**（6 files +271/−12：`src/tui/bootstrapState.ts` 11 枚 getter truthy `(() => ({}))` → 契约惰性哨兵（null ×7 / [] ×2 / false ×1；九 setter + 先例四枚不动）/ `src/tui/hooks/notifs/useNpmDeprecationNotification.tsx` 格 6 安装面模板化（UPDATE_PKG_SPEC 运行时求值 + 反引号转义）/ `tests/unit/wstub1-stub-contract.test.ts` 新 22 tests / 三 func 测试侧凭据供凭）→ cherry-pick master **194a1871** → 双远端 push 2429ca33..194a1871 ALIGNED → worktree 移除 |
| RED→GREEN | 判别单测先 RED **16 fail**（修形前）→ GREEN **22/22**；格 1 契约直证 `null !== undefined === true`（`cached !== undefined` 命中判断下诚实 null = 「已知无凭据」短路）；格 5 `({})?.add(1)` toThrow(TypeError) 活码形（消费面全带 `?.`） |
| 四件套 | 判别 22/22 + `tsc --noEmit` exit 0 + eslint touched ×6 0w + 全量 `FORCE_COLOR=3 CI=true bun test --isolate tests/` **6350 pass / 0 fail** EXIT=0 |
| f4 核验 | **PASS**（对象 194a1871 双远端确认）：diff 逐字合工单 §1 spec（九 setter / 池项 ⑰+ / loadPluginCommands:434-437 / REPL.tsx:754 零触）；格 6 主面渲染逐字不变（UPDATE_PKG_SPEC 主面值 = @atlasharness/atlascode）；独立重跑判别 22/22 + tsc 0 + 三 func **14/14**（与无修形对照 14 pass 自洽） |
| gate | **GATE-PASS** `user-e2e/reports/r-20261130-wstub1-gate.md` + **裁定 A+C 采 / B 不采**：gate 期发现既有 TUI REPL boot 崩面（非本波引入，headless 零涉）——格 2/3/6/7 TUI 行为腿降级登记（源级锚充判），gate 按可用腿闭环，0.1.137 段 L 不阻；崩面独立挂账 P0 级（§5） |
| 段 L | bump **4291a124**（恰 version 行）+ tag v0.1.137 双远端 → 双 org 直发（@atlasharness **9d45a35a** / @atlaswork **b9547ef7** 镜像）→ round-trip → SRI `docs/sri/v0.1.137.md` @**3294cc1d** |
| T6 三腿 | **GATE-PASS** `user-e2e/reports/r-20261130-wstub1-t6-carrier-0137.md`（lane 侧零尾项） |
| 收口侧 | f4 挂账池翻转 @**523ad0e4**（双远端）：⑨⑬⑭⑯⑫ 五枚销 @0.1.137 全链终态（七格逐枚对照 + 格 1 连带测试面显文折入）+ action-stub 族单列账 + census 候选编号顺延 ⑰→⑱+ |

## §2 落码定形登记（f4 核验四件全采）

1. **判词随件 3 `?.` 勘误**：判词原文三处漏 `?.`，活码消费面（gitOperationTracking.ts :211/:231/:247）全带 `?.`——修形真 no-op 安全，测试按活码写。
2. **格 6 两细节**：模板串内嵌裸反引号须转义（`` \`atlascode\` ``）；import 相对路径从 `src/tui/hooks/notifs/` 是 `../../utils/updateCheck.js`（tsc 拦截 = fail-closed 面正常工作）。
3. **格 1 诚实化连带测试面（不拆 commit，f4 采认）**：`auth.ts:208-218` CI/test 分支依赖 `getApiKeyFromFileDescriptor()` truthy 短路——旧 `{}` 垃圾值经 `cached !== undefined` 命中契约被当「有钥」返出（auth 谎报 loggedIn 根 = 格 1 销项目标本体）；诚实 null 穿透 env 检查 → 无凭据 fail-loud throw「OPENAI_API_KEY or ATLAS_OAUTH_TOKEN env var is required」。5 个 func 测试此前靠谎报存活 = **真回归非 flaky**（patch 法基线对照：无修形 14 pass → 有修形 5 fail → 修后 14 pass）。处置 = 测试侧显式供凭据 `ATLAS_OAUTH_TOKEN='func-test-credential'`（save/restore 同各文件既有 ATLAS_CONFIG_DIR 惯例 + 根因注记），诚实路径非 mock。§5-6 最小处置界内，单 commit 票面维持。
4. **全量基线 6350**。

## §3 事故账与方法论：patch 法立为 RED 实证标准动作

- **stash 误 pop 二犯（恢复链完核）**：stash 仓库级跨 worktree 共享；① master 恢复条目被 worktree 裸 pop 误弹（patch 副本恢复 + master 回栈）；② 判别实验 stash push 因 untracked 文件被 pathspec 拒整体失败（`&&` 链断测试未跑），`;` 链的 pop 仍执行又弹 master 条目进 worktree（docs 两文件 checkout 恢复，master stash@{0} 重建无损）。
- **标准动作（f4 采认，后续波工单 §0 惯例引用）**：RED 实证/判别实验一律 **patch 法**回避 stash 栈——`git diff <paths> > fix.patch && git checkout -- <paths>` → 验证 → `git apply fix.patch`；必用 stash 时 pop 必带显式引用且先 `git stash list` 核对条目归属，未跟踪文件须 `-u`。
- **census 方法论（工单 §5-10）**：后续 census 须含 action-stub 型活消费穷举（getter-only 盲区教训——格 1 auth 链即 census 盲区外连带发现）；census 候选编号顺延 ⑰→⑱+（⑰ 已定向崩面，§5）。

## §5 崩面新池枚 ⑰（P0 独立挂账，gate 期发现）

- **池档**：f4 挂账池翻转 @523ad0e4（双远端）——**⑰ = TUI REPL boot set-once 二次注入硬错（P0 级，已排程 0.1.138 候 = 带 2 第四版）**。
- **三组件归因**（判词门勘正版，折入池档）：S3b 5382d0d3 × S1 f92aea7e × P0-1 d3259e2e——gate 报告原「S3b 守卫」单归因经 f4 判词门勘正为三组件叠加。
- **根因链**：`cli.ts:100` / `factory.ts:296`——双组合根对同槽 set-once 守卫二次 claim。
- **证据链（五点同形直证）**：0.1.133 / 0.1.134 / 0.1.135 / 0.1.136 / GREEN 五点同形；headless 零涉，非 W-STUB-1 引入（gate 期发现）。
- **波前 §0 两补勘预注记**（f4 波前方案义务）：① 引入窗 0.1.127–0.1.132 复核；② 触发条件分异变量勘定（seeded-HOME 复刻配置形 boot 生产形勘定）。
- **P0 险面（生产形勘定，f4 read-only）**：用户 ×13 存活 TUI 实例 etime 全 ≥2d7h（2026-11-28 前启动，早于 0.1.133 发布窗）——**不构成 boot 正常证据**（存活性 ≠ 新 boot 可达）。用户面已提示：修复落地前勿重启现役 TUI 会话。
- **amendment（判词门非阻注记，P0 §0 /proc 直证勘销）**：上「×13 现役 TUI 会话」前提已勘销——22 进程 = e2e 探针遗存（cwd /tmp/atlasweb-e2e-* + ATLAS_CONFIG_DIR 空 cfg 重定向），**非用户实机会话**；SRI v0.1.137 §5 按段 L 时点快照维持不回改（钉版纪律），本行显文防「勿重启指引」与「×13 非用户会话」并存误导。用户面实态：现装 0.1.133 重启必崩（达 REPL 渲染的 boot ≥0.1.126 必崩，headless 免疫），实态归 P0 工单新判别变量（boot 是否达 REPL transcript 渲染）管辖；「勿重启现役会话」指引照旧有效。

## §4 后链

- issue 面本波无绑定（无回帖义务）维持。
- **下波 = 崩面修形波 0.1.138 候波前方案**（f4 起 §0 活码重核含两补勘，完成后按例双门；落码归 Main）。
- 带账：带 2 余 **0.1.138–139 两版**；0.1.139 后需新鲜亲署；带仅授发布步不授波内容。
- 挂账池现役（翻转后）：⑩/⑪/⑮ 等候续；TUI 残余（agentLoopDeps:135）候微波；#294 flaky；#395 2 push 安全 findings；issue #10 CLOSE 翻转候用户亲署；GitHub Releases 停 0.1.122。

# W-D1-RIDER gate 判定单（fork × forced session-id 转录继承解耦，0.1.158 候）

- 出单：AtlasCode 架构实施 Main lane · 2026-12-21 · 实施依据 = SDD v1.1 @44f4956b（`docs/2026-12-21-d1-rider-sdd.md`，Atlas-reveiw 快审通过 + 落钉 3 折入）+ 判据锚 = D1 复现 harness 形（`docs/2026-12-21-d1-fork-approval-repro.md`）
- 工作树：worktrees/wd1rider（分支 wd1rider，基于 origin/master @44f4956b）；时序硬约束（d1 腿转绿钉 0.1.38 gate 前）在案——实施当窗完成

## 1. 落码面（三件最小 diff + 调用点分义）

- **engine/session/restore.ts fork 分支双形化**：
  - forced-id 形（`opts.sessionIdOverride` 在场）：① `switchSession(预派)` + `resetSessionFilePointer()` 配对（落钉 1——两调用成对，非 fork 分支同形为证）；② 父消息链经既有写面 `recordTranscript` 落新转录（等价 TUI fork mount 的 useLogMessages 全量首写语义；撞号形 = 部分继承 by UUID dedup——落钉 2 显文不扩裁）；③ `contentReplacements` 播种（sessionId 盖章 = 预派 id）。空父链 = 零消息不触发 insertMessageChain（落钉 3 / R-T07）。
  - fresh-id 形（override 缺席）：现役分支**逐字保留**（仅 contentReplacements 播种——R-T01/R-T06 零动锚；FROZEN 误分类防注释逐字保留在位）。
- **调用点分义（关键裁定，见 §2 Ruling 1）**：HeadlessOptions 增 `customSessionId`（parse.ts buildHeadlessOptions 映射 `--session-id`，additive optional）；print.ts loadResumedMessages 调用 `sessionIdOverride: fork 形 ? options.customSessionId : resumedId`——非 fork 形恒 = 被恢复父 id（resume 语义零变），fork 形 = 预派 id（缺席 undefined = fresh-id fork 零动）。
- 破坏面：fork+forced id 新现组合（0.1.157 宿主修形 A 引入）无在役消费者；非 fork resume / 非 forced-id fork 零动。TUI 车道（tui/utils/sessionRestore.ts 551L 变体）零触碰。

## 2. Rulings（Main 段位自主裁定，候 f4 复核）

1. **SDD 第 1 件键形分义（plan defect 修形）**：SDD 原文「`opts.sessionIdOverride` 在场时 switchSession」按调用形勘察不可直采——两调用点（headless print.ts:2818 / TUI main.tsx:2666）`sessionIdOverride` 恒 = **被恢复父 id**，非预派 id；按字面采纳 = fork 写穿父转录（fork 语义销毁）。修形 = 调用点 fork 形改传预派 id（`--session-id` 经 HeadlessOptions.customSessionId 透传，runCliSetup 已 switchSession 前置生效——引擎侧 switchSession 幂等 noop，SDD「setup 已切则幂等 noop」文保真）；引擎键形保持 SDD 字面。TUI fork 不经引擎分支（自有 551L 变体），零影响。
2. **播种写面选型**：`recordTranscript`（既有写面，非裸 insertMessageChain）——自带 cleanMessagesForLogging 过滤 + getSessionMessages UUID 去重（撞号形 = 部分继承语义的天然实现）+ 前缀跟踪 parentUuid 链推进；与 loop 首 record 全量写同函数 = 语义等价（SDD「等价 TUI fork mount 的 useLogMessages recordTranscript 全量首写语义」）。
3. **空父链零写形**：`messages.length > 0` 显式守卫（R-T07）——零消息不触发 recordTranscript；fresh-id 新文件零物化（惰性物化语义保持）。

## 3. R-T01–T07 腿映射

| ID | 承载 | 结果 |
|---|---|---|
| R-T01 | func live（真 spawn 双段：源会话 → 非 forced fork）+ func 真盘（env 不翻转 + 父链零播种零物化） | fresh id 现役零动 ✔ |
| R-T02 | func live（`--session-id <预派> --resume <源> --fork-session`）+ func 真盘 | result.session_id = 预派 id + 新转录含源消息 UUID ✔ |
| R-T03 | func 真盘 loadTranscriptFile(新文件) 重建断言 + live 全量继承断言（行数 ≥ 源） | 父上下文可见（L1 形承载）✔ |
| R-T04 | func 真盘 | content-replacement entry 戳 = 预派 id 落对文件 ✔ |
| R-T05 | 既有 func「resume 链重建端到端（非 fork）」组（P-S5 同文件） | 现役语义零动 ✔ |
| R-T06 | func 真盘（fresh fork 无 replacements 零错）+ 既有 unit fork 腿 | 跳播种零错 ✔ |
| R-T07 | func 真盘（forced fork 空父链零物化）+ unit（空 messages 零异常，零盘纪律保持） | 零写零挂零异常 ✔ |

## 4. 验证汇总

- `npx tsc --noEmit` 0；触碰面 eslint 0（src 3 + tests 3）
- 单测/func：engine-session-restore（unit）+ engine-session-restore-fs（func 6/6 含 R-T 组）+ wd1rider-fork-forced-fs（live 2/2）+ engine-session + resume-missing-file-path = **72 pass / 0 fail**
- live 两腿 = 真 CLI spawn bin 同源 × 假 gateway × mkdtemp 隔离（零真实凭据/零真实 HOME/零工具调用纯文本）

## 5. 候合并 gate

f4 gate 复核（本单 + 全量复验）→ 段 L 0.1.158（中间版本授权带内，门禁不豁免——四件套 + 直验三层形照旧）。d1 腿转绿钉 0.1.38 gate 前时序约束：宿主（atlasweb-main）A 形 spawn 复用在 0.1.158 在役后。

## 4. f4 gate 复核采认（2026-12-21，atlas-mainline-f4）

复核对象：wd1rider @4146fc1a（64bdc693 修形 + 5b61e840 测试 + 4146fc1a 判定单）；工作树 0 改动。

**终验（f4 独立实跑）**：tsc 0 ✓；lint 3 错 = 恰 base ✓；build rc0 ✓；全量 unit = 5933/3（fail 集 = colorize-d4 三腿环境红，0.1.157 gate §8 已定谳，零交集）✓；rider 测试三件自跑 29/0 ✓。diff shape 7 文件 +551 −2 ✓。

**红线抽核（提交树 git show 直证）**：
- 落钉 1：fork forced-id 分支 switchSession + resetSessionFilePointer **两调用成对**（restore.ts 新分支 141-143 行域）✓
- 落钉 2：撞号形「部分继承 by UUID dedup」显文注释在案 ✓
- 落钉 3：空父链 `result.messages.length > 0` 守卫零写零挂 ✓；fresh-id fork 分支逐字保留（FROZEN 注释在位）✓
- **Ruling 1（plan defect 修形）采认**：调用点分义正确——print.ts fork 形 `sessionIdOverride = customSessionId`（预派 id）/ 非 fork 形 = resumedId（resume 语义零变）；「按 SDD 字面直采 = fork 写穿父转录」的缺陷判定成立（两调用点 sessionIdOverride 恒父 id 勘察在案），修形保真 SDD「setup 已切幂等 noop」文。

**live 独立复验（f4 probe 四腿 + 转录继承度量）**：fresh / resume / fork / **fork+forced-id** 四腿 approval_request 全在场（reason=ordinary_ask——审批流活）；**forced-id 腿回执 session_id = 预派 id 逐字**；**父转录继承 = shared-uuids 8/8 全量**（seed 会话消息 UUID 完整出现在 forced-id 新转录 + fork 新消息续链 uuid-chain 无断）——R-T02/R-T03 判据独立实证。probe 勘误记档：首轮继承=0 系 probe 自身未共享 workspace（resume 优雅降级空转录）——仪器面教训（probe 缺陷非产品缺陷，共享 ws 修正后全绿）。

**结论：采认通过**——rider gate 闭，段 L 0.1.158 开链（中间版本授权带内，门禁照旧：直验三层形含 fork 转录继承公开面腿 + SRI/双 org/CHANGELOG）。

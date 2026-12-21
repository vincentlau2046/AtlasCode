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

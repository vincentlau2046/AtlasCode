# CP0 回执 · Plan 公开工具真实规划流（2026-12-23）——headline 发现两张

- 卡号：CP0（PR #49 plan SDD「先跑正式件，禁止把单测当可达性」）；基线 master 656524dc（0.1.168 同内容树）；真实 CLI stream-json + 确定性假网关脚本化 **真实工具流 EnterPlanMode→ExitPlanMode（计划载荷经模型 tool_call 原生提交，零测试替身塞 input.plan）**；trust 预授；隔离环境。
- 执行者：atlas-mainline-f4。

## 矩阵活体四格（首轮；resume/fork 续测注记见尾）

| 格 | approval_request kind=plan | plan 臂上 wire | 转录事实 | 判定 |
|---|---|---|---|---|
| **default+批准** | ✓ 发射 | ✓（content_state=complete 全臂） | 「User has approved your plan」+ success | **全对形**：人工审阅+wire 可见+显式回执 |
| **auto+批准** | ✗ 零发射 | ✗ | 「User has approved your plan」+ success；gwCalls=4（分类器车道） | **CP0-F1 [HIGH]**：分类器代批 |
| **bypass+批准** | ✗ 零发射 | ✗ | 「User has approved your plan」+ success；gwCalls=3（无分类器，gate 直通） | **CP0-F2 [HIGH]**：零审阅放行 |
| default+不批准 | ✓ 发射+臂 | ✓ | pending 挂起（15s 观察窗零自动续跑） | pending-gated 守恒 ✓ |

## 发现

**CP0-F1 [HIGH] auto 模式分类器代批**：ExitPlanMode 的 plan 审批在 auto 模式由分类器裁决（shouldBlock:false → allow → 工具执行 = 计划「批准」+模式迁移）——**计划正文宿主全程不可见（arm 零发射）即被批准**。分类器对象=工具安全 allow/deny，「批准某计划」非其可代决语义（工单 §审查同款论证）。机制同源 = W-P40-5 模式短路族（auto 分支先于 approval 分支且两路 return）——W-P40-5 前置支仅覆盖 ASK_USER_QUESTION_TOOL_NAME，ExitPlanMode 未在其列。

**CP0-F2 [HIGH] bypass 模式零审阅放行**：bypass 起始会话（EnterPlanMode 直通入 plan 模式后）ExitPlanMode 无 approval_request 零 wire 可见，计划「批准」+执行续跑零人工面——SDD「absent 的旧语义不能用作批准隐藏的计划」的活体等价形（此格连 absent 形都无：载荷完全不上 wire）。

**两发现同构定谳**：与 C2（AskUserQuestion answers:{} 空答）同族但更重——ask 空答惰性不执行语义，plan 代批 = **推进性语义（批准+模式迁移+执行放行）**。W-P40-5 的 deny 形修形候选同源（review 预注 3② 路由：mode short-circuit deny 族或 channel-required 形，另立卡）。

## 处置路由（照 SDD/预注 3②）

- **本卡不修引擎**（CP1–CP4 未冻结禁新增参数/事件/放开批准；CP0 = 现行能力实测）。
- F1/F2 → **新卡候选**（mode short-circuit deny 族 / channel-required 形，与 W-P40-5 deny 形同源；或并入 CP1 plan-review 协商一期钉形）——候 Atlasweb-F4 调度。
- **Web 侧实现分界即时生效**：auto/bypass 会话中宿主**不得承诺**计划审阅能力（计划不可见即被批准）——Web 可先消费 default 模式 v1 完整计划（arm 全形可达已证）。

## 续测回执（2026-12-23 同日；0.1.169 发布件 B02 布局 /tmp/b02-169；PL-4 并账）

基座升级注记：headline F1/F2 已由 W-P40-7（0.1.169）销项——本节续测全部对 **0.1.169 在役形**复测（B02 六格反转矩阵另见 docs/sri/v0.1.169.md ③）。

**续测矩阵**（cp0x-live.ts + cp0x2-live.ts，真实工具流，隔离 HOME/CONFIG，trust 预授）：

**X1. absent 语义 × 三模式（0.1.169 短路覆盖复测）**：ExitPlanMode 空参 `{}` × default/auto/bypass + 通道，三格均 `approval_request kind=plan` 臂上发射、零分类器（gw=3）——0.1.169 路由对 absent 形同覆盖，无模式分叉。臂形：`plan:{v:1,content_state:"absent"}`（absent 显文在场）+ `input_digest:{state:"complete",fields:{}}` + `reason:ordinary_ask`。批准后转录回执变体「User has approved **exiting plan mode**」（无计划正文，区别于带文批准的「approved your plan」）。

**X2. resume/fork：pending 计划审批不跨进程恢复**：父会话 default+通道 pending（ExitPlanMode 挂起即杀）→ `--resume` × {default,auto,bypass} 与 `--resume --fork-session` 四格：approval_request **零重发**（approval_requests=0）、新 turn 全新模型驱动（gw=1 即答）。W-P40-5 ask 通道「恢复形重发原 ask 幂等」保证**不延及 plan kind**（0.1.169 未规格化 plan 恢复形）——宿主影响：resume 后挂起计划审批不可重放，模型须重新提交 ExitPlanMode 才能再入审批。fork 新 session id、审批态同样不随转录继承（与 W-D1-RIDER 解耦语义一致）。

**X3. CP0-F3 [MED] 磁盘回退执行对象分叉（absent 臂批准 → 磁盘正文执行）**：二相实证——phase1（default+通道）带文提交 PLAN-A 批准落盘（`$ATLAS_CONFIG_DIR/plans/{slug}.md`，slug 随 session 持久，resume 经 setPlanSlug 回挂）→ phase2 `--resume`（default 与 auto 各一格）ExitPlanMode 空参：臂上 `content_state:"absent"`（wire 零计划正文）→ 宿主批准空臂 → 工具执行 `inputPlan ?? getPlan()` 磁盘回退（exitPlanModeV2Tool.ts:216-218）→ 转录写入「**## Approved Plan (edited by user)**: PLAN-A 全文」。**批准对象（absent 臂）与执行对象（磁盘正文）结构性分叉**；且「edited by user」显文与实情不符（正文来自磁盘回退，非宿主编辑）。宿主非被隐瞒（absent 显文在场、计划落盘路径在回执中披露），但「批准空形 = 批准任一磁盘正文」语义未钉死。触发形 = CCR 宿主 no-edit 路径（{} 载荷为设计内 absent 形，:212-215 注释）叠加磁盘残留计划。
**处置路由**：非 0.1.x 热修（属 v1 plan arm 契约语义协商）→ **CP1 协商期钉形候选**：content_state=absent 批准语义三选一（①absent 即 deny/plan_review_unavailable ②absent=无计划退出且转录禁宣称 Approved Plan ③臂上携磁盘正文 content_state 升 complete-from-disk）——候 Atlasweb-F4 调度轴排入 CP1 议程；Atlas-reveiw 备案。

**证据位**：r4/cp0x-result.json（X1/X2 九格）+ r4/cp0x2-result.json（X3 三格含臂全形 JSON）+ 转录 jsonl（/tmp/atlas-cp0x2b-*，HEAD-MARKER 双 grep）。headline 两发现定谳不依赖本节；X1–X3 为 0.1.169 在役形增量事实。

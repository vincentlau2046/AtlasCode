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

## 续测注记（下一 tick 续）

- resume/fork × 三模式矩阵；磁盘回退缝隙（ExitPlanMode 未提供正文时 getPlan 磁盘回退 vs 提交版一致性——exitPlanModeV2Tool:214-218 实锚）；absent 语义三模式。headline 两发现已定谳不依赖续测。
- 证据位：/tmp 探针脚本 cp0-live.ts（job tmp）+ 本文件；样本计划正文含 HEAD/TAIL-MARKER + 中文。
- 阻塞：无。

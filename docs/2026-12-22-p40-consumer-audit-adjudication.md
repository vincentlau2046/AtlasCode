# P40 联调审计补单——f4 裁定单（2026-12-22）

对象 = PR #48《P40 联调审计｜补 AC-06 两个失败用例和 AC-07 写入前置条件》所附消费端审计补单（C1–C5）。f4 对可测指控实跑复核，裁定如下。**本单不改变既有冻结面；C1 处置为 0.1.164 第三链（与硬化 rider + AC-05 并版，verdict 三链分节记账）。**

## C1 · 答案校验双缺口——实跑实证成立 → 0.1.164 第三链（修复）

f4 以补单复现脚本对 master 树（= 0.1.162 在役面）直跑：**C1a `session_id:42` → reads=1 FAIL；C1b `'constructor'`+空 answers → reads=1 FAIL**。码位：`askChannel.ts:178`（`typeof rec['session_id'] === 'string'` 门使 present-but-wrong-type 视同省略放行）+ `:207`（`!(t in answers)` 原型链判定使 prototype 名问题缺答不结算）。

裁定：
- **C1b [HIGH]**：答案结算原子性破口——问题文本含 `constructor`/`toString` 等 Object.prototype 名即绕全覆盖校验。修法 = 逐题 `Object.hasOwn` 自有属性核验；多问题任一缺答不结算。
- **C1a [MED]**：fail-closed 纪律收紧——closed set 内字段 present-but-invalid ≠ absent：`session_id` 在场须为与待答会话相同的字符串，否则该行跳过继续读（D8 镜像同向从严）。
- 修复随 0.1.164 第三链（`p40-ac06-c1` 分支，两缺口 + 回归腿：非字符串值/未知键/错 ask_id/注记非闭集/重复投递/EOF + prototype 名问题全组负控——补单 C1 表全收）。测试固化进 `tests/unit/wp40ac06-ask-channel.test.ts`。
- 派单：Main（askChannel.ts 单文件，与 AC-05 approvalChannel/print 无交叠，可并行）。

## C2 · 三模式提问路由——采认为 0.1.164 直验/gate 腿（验证，非修复）

`routePermissionVerdict` 条件序（Auto 分类在前/Bypass 直许）下 AskUserQuestion 三模式行为 = 待实测风险，采认。处置：0.1.164 gate/直验加三模式活体腿（default/auto/bypass 各驱动一次真 CLI 脚本化提问，断言 request 次数 + 答案闭合 + 取消/EOF 不产生「已回答」）。若实测有模式跳过提问 → 独立报裁（禁自动批准续跑）；Web 能力边界由裁定结果知会。

## C3–C5 · AC-07 写面前置问题——采认为钉形卡输入（W-P40-4 候裁）

C3（写目标清单绑定）、C4（写版本读源与旧写入口并发保护）、C5（create 丢回执重放区分）= 对在役写面契约的真实设计问题，采认为 **W-P40-4 写面契约钉形卡** 的 SDD 输入（一次一卡，排 0.1.164 收口后）。期间姿态：
- **Web 宿主 Task 写路由维持只读**（与补单「C3–C5 未签认且正式件未验收前 Web 只读 Task」一致——亦与宿主写路由随行卡未开工现态相符）。
- C4 指出的旧写入口（engine TaskCreate/Agent 工具/TUI）绕新 revision 计数器面 = 钉形卡必答题（计数器列级独立命名空间的写者清单收敛）。
- C5 的 create 绑 expected_revision 建议方向 = 钉形卡候裁形（等效并发证明为替代路径）。

## 巡检附记

- master lint 3 errors（`replayPaging.ts`×2 boundaries/entry-point 溯源 2a353f7e F6-PAGE S1；`engine/session/types.ts`×1 溯源 c059be37）= 既有债非 P40 波——独立环境红小修候选（colorize-d4 先例形），不入本单验收面。
- PR #48 保持 draft 候作者 mark ready（f4 不代转正）；合并后本单引用路径生效。


## 附记（2026-12-22，Atlasweb-F4 三链采认 + fallback 精化）

三链并版采认（C1 双缺口实跑实证 HIGH 在役 = 第三链必入非可选）。**fallback 精化生效**：原条件③（AC-05 阻塞超一循环 → 拆版）升级为**安全链优先序**——任一链阻塞超一循环 → 0.1.164 = 安全双链（C1 + 硬化 rider）先行独立版，AC-05 随后 0.1.165——理由 = C1 HIGH 在役 + 碰撞面 HIGH 在役 vs AC-05 功能增量，安全链不被功能链日程挟持。

## C1 gate 采认（2026-12-22，f4——p40-ac06-c1 dedb4d24 基 d5183840）

事故核真先行：共享 stash 栈 ddaa4291 原位回填（stash list grep=1、消息原文在）+ Main worktree 零残留（status 清）——stash 误弹事故处置干净，无遗留。

diff 复核逐条对裁定单：C1a `recSessionId !== undefined` → 非字符串/不同值 warn+跳行（present-but-invalid ≠ absent，D8 镜像从严向）；C1b `Object.prototype.hasOwnProperty.call` 单源（缺答必结算破口封死）；answers 枚举 `Object.entries` own-key（无 for-in 面）；全文件 grep 零残余原型链判定。

四件套 f4 复跑：**RED→GREEN 双向独立复现**（红侧 = f4 于 master 实跑 2 FAIL〔本单采认时〕→ 绿侧 = f4 于修复树实跑 2 PASS 且 warn 行为正确〔wrong session ignored/partial answer ignored〕）+ wp40ac06 套件 16/16 + tsc 0 + scoped lint 0。**C1 gate PASS**——候 review 增量审计线 → 段 L 三链并版。

## C2 直验发现（2026-12-22，0.1.165 发布件 B02 活体）

**发现成立：auto/bypass 模式短路 ask 通道路由**——bypass 实测（真 CLI × 脚本化 AskUserQuestion）：`ask_user_request` 零发射，tool_result = `{questions:[…], answers:{}}`（无伪造答案安全向，但**静默续跑**——触审计 bar「未支持时明确失败或标示不可用，禁止静默续跑」）；auto 同条件族（routePermissionVerdict `!autoDecide` 代码面同短路，探针未达稳态）。default 模式对照腿全绿（ask→答→tool_result 载答）。

**裁定**：非 0.1.165 阻断（三链零回归、先在模式语义、无伪造用户决定）→ **W-P40-5 独立报裁卡**（候 W-P40-4 后）：裁处方向二选一 = (i) 显式失败/不可用标示形（bypass/auto + 显式 --ask-channel 时 tool_result 显 unavailable）或 (ii) 保持 bypass 语义 + 宿主消费判据显文（bypass 会话不期待提问回路）。宿主侧能力边界知会随裁定。

## 0.1.165 直验三层形（2026-12-22，段 L 收尾）

① registry vs local sha256 **双 org MATCH**（938e0294…/40a52c34…）；② registry tgz 特征字面全在（plan_too_large/content_state/plan_slug/wrong session ignored/task_not_found 双 org 同数）；③ **B02 npm-install 布局活体**：**T-13 碰撞腿 PASS**（实 cwd `wsx/a-b` vs `wsx/a/b` 碰撞对 → 两个独立 `-h` 列 `-h4a90…`/`-hd23e…` 各 task 1/rev 1——单射映射发布件活体闭合）+ **C1 活体 PASS**（三线 stdin：warn wrong-session + warn partial 双发、L1/L2 零结算、L3 全答结算、tool_result 双答 d2+p1 皆在）+ C2 default 对照腿绿（见上发现）。**发布事件**：0.1.164 首发 = dist 陈旧（tgz 直发绕过 prepublishOnly——仪器新缝）→ 双 org deprecate → 0.1.165 现建重发；0.1.164 未入任何消费（发布当日 deprecate）。
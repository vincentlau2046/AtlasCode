# W-ALLOWLIST-1 gate 判定单（0.1.150 候）

2026-12-17 · 工单 v1.2 @1d971166 · Main lane（background job 1b9594d7）

## 1. 提交账（worktree wallowlist1，基线 1d971166）

| commit | 面 |
|---|---|
| 70be39c9 | feat(modelprovider): 执行侧 availableModels 策略门（共享判定单源 + 启动快照 + 请求内候选门） |
| 52701238 | feat(engine): 回合级 fallback 先判定后切换 + 策略门 deps 槽透传 |
| 324084d6 | feat(cli): headless 生效主选策略拒绝终态 + 启动快照门注入 |
| d4a55ea5 | test(modelprovider): 策略门/回合级 fallback 纯面单测（43 腿） |
| a492e6fd | fix(modelprovider): provider 实例级策略门封堵辅助推理通道（自动安全审查 6 findings） |

## 2. §3a 确定账

- **基线（先测后改）**：`bun run test` @1d971166 = **6454 pass / 6 fail / 6460 tests · 529 files / 21950 expect**（6 fail = 既有基线环境族：3 colorize-d4 SGR + 3 live-IFF，与前窗一致）。
- **终账**：见 §7（候回填）。
- **有向 delta 通道（列名报备）**：`tests/unit/modelPolicyGate.test.ts` 新建 43 腿——① isAllowedByPolicyList 共享匹配核心 6 腿（空表全禁/直配 canonical+裸 id/大小写归一/角色别名通配/池首视图/表外拒绝）② createModelPolicyGate 快照 5 腿（未设零门/空表 active 全禁/冻结语义/家族别名执行侧同判/deniesRef 三态）③ ModelPolicyDeniedError 判别锚 1 腿 ④ isRefDisclosable 重锚恒等锚 1 腿 ⑤ pickNextAllowedFallbackRef 4 腿。其余模型既有账 ±0。
- **help 快照**：主 help 0.1.149 发布件 vs 候选件 `diff = 0`（预注册格达成；零新 flag/零新子命令）。help-0149.txt / help-cand.txt 留 job tmp。
- **tsc / lint**：`npx tsc --noEmit` 0 错；波域 8 文件 eslint 0 错 0 警。

## 3. RED（0.1.149 安装件，registry 拉取隔离 prefix 安装）

工单 §4 RED 命令对（隔离 HOME + 本地 mock provider + 逐模型计数端）：

- 正对照（availableModels 未设）：`-p ping --model mock/a` → success，counter `{a:1}`（端健康 + 允许例实发直证）。
- `models resolve --json --schema-version 1 --ref mock/a`（`[]`）→ choices 空 + requested `policy_denied`（exit 0）——查询面 0.1.149 已正确。
- `-p ping --model mock/a --output-format stream-json --verbose`（`[]`）→ **success + counter `{a:1}`**——绕行实锤（RED 确立）。

## 4. GREEN（候选件，§4 场景×腿矩阵）

mock provider：OpenAI 协议本地端，请求体 model 逐请求计数（JSON 落盘）；故障注入 `once:`/`always:`（可重试 500）。

| 场景 | 腿 | 结果 |
|---|---|---|
| S1 两个允许项（a,c 放行 b 拒） | 查询 a resolved/b policy_denied（exit 0）；显式 a success {a:1}；显式 b 拒 `errors:["policy_denied"]` exit 1 零请求；显式 c success {c:1}；counter `{a:1,c:1}` | PASS |
| S1b B 为默认 | defaultRole=small（池头 b）→ 拒，零请求 | PASS |
| S4 空表 | 默认/显式/别名（premium）三形全拒 `policy_denied` exit 1，counter 空 | PASS |
| S4b errors 锁形 | 恰单元素 `["policy_denied"]` + is_error + num_turns 0 + rc=1（脚本断言 ERRORS-LOCK-OK） | PASS |
| S2b 单数 fallback 混合归因 | A 恒 500（a×3 实发）+ B 拒（零请求）→ 聚合错误保留 A 真实类 `api_error_500` + B `policy_denied` 仅表跳过；非 policy_denied 主因 | PASS |
| S3 请求内角色池走（场景 2 角色池腿） | premium 池 [a,b,c]，A 恒败、B 拒、C 允许 → a×3 → b 跳过零请求 → c 命中 success，counter `{a:3,c:1}` | PASS |
| S5 家族别名执行腿 | `availableModels:['premium']`：premium 池头 a 允许、池非首成员 b 允许、池外 c 拒绝 | PASS |
| S5b 三形 | 规范引用 mock/a / 裸 ID a 允许；mock/b 拒绝 | PASS |
| 权限模式独立 | `--dangerously-skip-permissions` 与 `--permission-mode bypassPermissions` 两写法同判（`[]` 下均拒 exit 1 零请求） | PASS |
| 跨调用改配 | 查询放行 a → 改 `[]` → 新执行拒，零请求（各配置版本同配置查询对照单列） | PASS |
| 文本模式 | 拒绝形 result 同构（errors 锁形）exit 1，安全文案零泄漏 | PASS |
| 脱敏哨兵 | 拒绝输出 grep 白名单值/他模型 id/凭据 → SENTINEL-OK（零泄漏） | PASS |

### 场景 6 池走注记（v1.2 条款，如实记）

RED 阶段实测：0.1.149 存在请求内角色池水平走（provider 循环）。**回合级 `--fallback-models` 表在 provider 池耗尽错误上不可达**（`isRetryableError` 不分类 `ModelPoolExhaustedError` 为可重试 → loop 轮内 catch 不触发 fallback 选择）——这是 0.1.149 既有可达性形状，非本波引入。按工单场景 6 条款：**本波不改变该触发条件（恒等保持）；回合级表的门语义已落（pickNextAllowedFallbackRef 先判定后切换），其触发面缺口属既有行为，另案登记**（f4 域裁定是否补触发条件——本波未授权改变重试语义）。

**f4 裁定（2026-12-17 回票）**：采认如实记；**池耗尽不触发回合级 fallback 表 = 既有可达性形状，本波零改**。角色池内重试走池腿（a×3→b 跳过→c 命中）实测可达 ✓ 门语义在该面已直证。

### §7-b 备登记（f4 裁定 ②）

`isRetryableError` 对 `ModelPoolExhaustedError` 的分类属独立重试语义问题（与 allowlist 门正交）——回合级 `--fallback-models` 表的触发面缺口候维护波评估（本波授权面 = 门语义，非重试语义）。

### 辅助推理通道可达性表（工单 §3 + 自动安全审查 6 findings 处置）

自动安全审查（commit 后台扫描）flag 6 项 ungated inference channel：runAgent 子代理链 / reactiveCompact summarize / print.ts compactDeps summarize / webFetchUtils 处理 / goalState 评估器 / swarm inProcessRunner。**处置 = provider 实例门**（a492e6fd）：`OpenAIProvider.instancePolicyGate` + `setModelPolicyGate`（接口可选槽），headless runHeadless 快照点位挂载、try/catch 公共尾卸载；上述全部通道经同一 provider 单例发请求 → 实例门统一封堵（args 门优先、实例门兜底）。TUI 进程恒不挂载 = 零行为变更；无模块级全局开关（工单 ⑤ 合规——上下文区分 = 进程边界 + 显式挂载点）。**挂载条件 = headless 进程判定形**：挂载点仅 runHeadless 快照点位（headless 车道独占入口），卸载点 try/catch 公共尾；TUI/查询进程全生命周期零挂载。**f4 裁定（2026-12-17 回票）**：采认第三形（provider 单例 attach）——六通道单点封堵 vs 逐调用点 thread 漏点风险（陷阱㉔同族：判据对象漏层）；args 门优先 + 实例门兜底 = 深度防御；裁决 4 隔离实测保持。

## 5. 判定单披露（工单 §3 精确化条款）

- **快照点位**：`src/cli/print.ts` runHeadless 内 strictModelRef 块前（`createModelPolicyGate()` 调用行，r-注释锚）。`--settings`/flag 合并完成于 cli/entryInit.ts（早于 runHeadless），快照严格后于合并、先于首次模型解析。
- **resetSettingsCache 调用点**：`src/engine/config/settings.ts:502`（settings 写回后失效——UI 写回面）+ hooksConfig snapshot update 面。headless 一次运行内无写回 → sessionSettingsCache 全程稳定 → 快照视图一致。
- **门语义**：未设 availableModels = 零门（createModelPolicyGate 返 undefined，全链 undefined = 0.1.149 逐字）；空数组 = 全禁全部可解析模型；查询/执行共享匹配核心 `isAllowedByPolicyList` 单源（isRefDisclosable 已重锚，行为逐字恒等——modelConfigQuery.test.ts 全族为锚）。
- **退出码显判**：策略拒绝（主选）= rc 1；查询面 policy_denied 仍 exit 0（契约 v1 不变）。逐场景 rc 见 §4 表。
- **元数据**：legacy 不加 modelMetadata；`--model-metadata-version 1` 下首次拒绝 observedRefs=[]（catch 站点 buildModelExecutionMetadata([]) 既有形）、fallback 三态未武装 'unknown' 保持。

## 6. 双 counter（查询 vs 执行）

每个可解析主选独立查询 + 同输入执行对照：允许项（a/c）查询 resolved ↔ 执行命中同端点同 model；拒绝项（b/c@S5）查询 policy_denied ↔ 执行零请求。S3 池走腿计数 `{a:3,c:1}`（故障注入证明已走到的候选逐项对照，未走到不当作拒绝）。

## 7. 终账

`bun run test` @worktree tip a492e6fd：**6470 pass / 6 fail / 6476 tests · 530 files / 21986 expect**（128.88s，exit 1 = 6 基线环境族 fail 同基线）。

对拍基线 6454/6/6460·529/21950：**delta = +16 pass / +16 tests / +1 file / +36 expect = 恰 `tests/unit/modelPolicyGate.test.ts` 新件**（16 test() 块），其余 ±0。fail 族恒等（3 colorize-d4 SGR + 3 live-IFF）。

## 8. 边界与候选破坏面显文

- 破坏性变化（工单 §2）：已配白名单用户 headless 名外模型由「可用」变「首选拒/备用减」；空表阻断全部 headless 推理。迁移：以查询验证实际生效默认/env 覆盖/角色池/备用引用后改选允许项；不自动扩表。
- 已知边界保持（M6 显文族）：availableModels 门仅 headless 执行 + 查询披露面；TUI 全链零变（§2-4）；provider-only ref 判定语义同查询面。

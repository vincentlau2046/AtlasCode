# W-PRT-1 收口册——headless result 消息 vs SDK 权威 schema 整体对齐（⑪ 主体 + ⑩ 搭车，0.1.140）

> 五段闭环终态归档（W-MCP-1 收口册同形）。工单 `2026-11-30-wprt1-result-schema-alignment-ticket.md`
> （双门齐版 4b46c57b → 判据勘正版 71b940a1）。落码 Main；本册 = Main 收口。
> 主 lane 账本：task #430。

## 一、全链账表

| 段 | 产物 | SHA / 凭据 |
|---|---|---|
| 工单 | f4 出稿 → Atlas-reveiw 审计折入 → 判词 §8 PASS 九锚（双门齐） | 4b46c57b |
| 判据勘正 | §2-R inline 支缺 3 非 2（usage 键）——格 2 维持两键裁定 + §8-R-lite 判词附录点核 | 71b940a1 · 30c33987 |
| 落码 | Main 段 I：print.ts 四格 + atlascode/cli.ts 格 4 + 判别单测 14 tests（+368/−4，3 files）；worktree-wprt1 bf4b633a → cherry-pick master 51ec12ef（树恒等核验后 worktree/branch 双清） | 51ec12ef |
| f4 核验 | formal PASS 七项全绿（diff 逐字 / 判别 14+回归 11 / tsc 0 / eslint 0w / 全量 6389=6375+14 恰合账 0 fail / 枚计 grep 入账 extractFinalAssistantStopReason=12 / RED patch 法 + 取舍三项全采） | 51ec12ef 对象 |
| e2e gate | GATE-PASS（RED @0.1.139 制品 safeParse FAIL → GREEN + error 形 replica + deferred 字段级断言 + 负对照双腿） | r-20261130-wprt1-gate.md |
| 段 L | bump 26f827ef · tag v0.1.140 · 双 org b84984ea/3d846c8b · cli.js 三源同值 6e39c53a（本建==gate 绿建==registry 实拉）· round-trip 双 MATCH · SRI 留档 | b361e0c0（§2-R 偏差账在案）+ 0aede439（防再发入册）+ 72ec6313（§3 算法注记） |
| lane+T6 | lane 自洽腿 + T6 GATE-PASS 判定单 | r-20261130-wprt1-t6-carrier-0140.md |
| 池档 | ⑪ 销 + ⑩ 销（⑩ 条原句「与五族清单差一」承袭同误随勘「六族」）+ lane 分账四件归档；现役池 ⑱ 独苗 | 024db21e |

终态 master **024db21e** 三源同值；`@atlasharness/atlascode@0.1.140` + `@atlaswork@0.1.140` latest 双面 live。

## 二、修复兑现·用户面终态

- **⑪ schema 对齐**：headless `-p` result JSON 三站点（success / error_max_turns / deferred）补齐权威 schema 必填键——success 形 +4（duration_ms 真值计时锚 / duration_api_ms=0 未测显文 / stop_reason 末 assistant 双查 nullable / modelUsage per-model 桶 camelCase 七字段）；error_max_turns 形 +5（前 4 + errors:[]）；error_during_execution 形 +2（modelUsage:{} + permission_denials 变量引用真值形）。wire additive-only，既有字段逐字零变；SDK 消费者 safeParse 可过（schema 全树首用回归锚 = `tests/unit/wprt1-result-schema.test.ts` 判别格 ③）。
- **⑩ cosmetic**：atlascode/cli.ts W-ISS-A 注释「五族/四面」→「六族」双处勘正（Set 7 词 − plugins 别名 = 6 族；TUI main 顶层注册 6 组实勘锚定），零行为。
- **§2-R 镜像面偏差（诚实账）**：@atlaswork registry fileCount=161（f4 重打包 tar czf 误致 22 目录条目；内容面四纪律全合规 + unpackedSize −3B；unpublish 重发政策阻 → 留档，防再发 npm pack 形已入册 atlaswork-mirror-publishing.md §8）。消费者影响零。
- **带账**：0.1.140 亲署耗讫（2026-11-30 用户 f4 session 亲键「同意」，单版不外溢）；0.1.141 起新鲜亲署（fail-closed 停 gate 后待授权面）。

## 三、随件显文（落码侧三教训）

1. **格 2 注释词面坑**：源级断言窗口（700 字）内注释散文写小写「usage」字面破 `not.toMatch(/\busage\b/)`——审计「零破直证」论证只覆盖键形态（modelUsage 大写 U 不触）未覆盖注释散文；修形 = 注释避写该字面。教训：源级窗口断言的采认论证须覆盖窗口内**全部**新增文本（含注释），非仅代码键。
2. **判别 fixture 谓词双标识**：engine 产物 assistant 消息顶层 role + type 双标识在场（extractFinalAssistantText 先例谓词 = role，aggregateResultUsage = type）；helper 照工单「同型先例」取 role，fixture 须补双标识而非单 type。
3. **全量口径仓根 canon**：cd tests 形破相对路径源级锚（wave0191 族 4 件 ENOENT）——全量口径统一仓根 `FORCE_COLOR=3 CI=true bun test --isolate tests/`（与 bun-test 双计坑注记合读：仓根跑勿带 worktree 副本，f4 侧 12778=6389×2 双计实证）。

关联 [[atlascode-0-1-139-wmcp1-wave]]（前波五段闭环同形）、[[atlaswork-mirror-publishing-discipline]]（§2-R 偏差账归宿）。

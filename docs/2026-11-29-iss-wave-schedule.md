# W-ISS 系排程单——GitHub issues #7–#17 三波（f4 排程，2026-11-29）

> 出处：用户 2026-11-29「有新的评论了，你去看看」→ f4 issue 三角查（#7–#17，
> 外部实验室 bug 报告 vs 0.1.127–0.1.130）→ 全局特性列表 + 三波方案呈报 →
> 用户亲署「你根据内容进行排期就可以，继续优化吧」+「**另外未来5个版本也直
> 接授权发布**」。本单 = 波划分 + 载体映射 + 波序；各波仍走既定制度（波前
> §0 活码重核 @ 届时 master + §5 审视记录 → 工单双门 → 双信号 → gate →
> 段 L，授权非跳门）。排程依据 @ master `9af1feb1`。

## §1 波划分

| 波 | 内容（issue 号） | 优先 | 版号候 | 域 |
|---|---|---|---|---|
| **W-ISS-A** | **#10** 交互入口五子命令（agents/doctor/auth/plugin/install）seam 死胡同（接缝黑话 + exit 1 / commander 参数错） | P0 | **0.1.133** 候 | AtlasCode bin 壳路由（`src/atlascode/cli.ts` 前向面） |
| **W-ISS-B** | **#7** updater 死区常量（UPDATE_PKG_SPEC/PACKAGE_NAME 仍 @atlasharness；update 动作后 check json 不回写——双组织桥接遮蔽）+ **#9** headless permission-block 与成功不可分辨（exit 0 + subtype success + is_error false；连带 0.1.129 approval-channel 面登记）+ **#17** files 缺 CHANGELOG.md（一行） | P1 | **0.1.134** 候 | AtlasCode updater 面 + print/result 契约 + 打包面 |
| **W-ISS-C** | **#8** 未知模型引用静默 fallback（fail-open 家族）+ **#13** -p stdin 3s 警告后 EOF 阻塞 + **#14** --fork-session no-op + **#15** --agent + inline --agents JSON 在 -p 被忽略 + **#16** 不可 spawn MCP server 静默 + **#11** 404 缺 /v1 误导「检查凭据」+ **#12** 最小首跑配置 premium role 致命 | P2 | **0.1.135+** 候（带 2 授权内） | AtlasCode 多域（逐件波前活码复核定形：修 / 结构化降级 / 登记不修） |

排程依据：#10 = 交互主诉（五命令全灭 + 黑话文案）居首；#7/#9 = 语义正确性
（updater 指错包 + headless 谎报成功）并池一波；C 批 = 七件独立小面，逐件
裁定后或并版或拆版据实记账。

## §2 带状账（两带累积授权）

- **带 1（L4，用户 2026-11-28 亲署）**：0.1.130–134；0.1.130/131/132 已耗，
  余量 **0.1.133–134 两版** → 覆盖 W-ISS-A（0.1.133 候）+ W-ISS-B（0.1.134 候）。
- **带 2（续带，用户 2026-11-29 亲署「未来5个版本也直接授权发布」）**：
  **0.1.135–139 五版** → 覆盖 W-ISS-C 批量修形（0.1.135+ 候）。
- 授权非跳门：各版仍各自 gate PASS + 双门 + 常规段 L 链；0.1.139 之后需新鲜
  亲署（带不外溢）；带仅授发布步，不授波内容（新波仍走波前方案 + 双门）。
- 零版号收口形照旧可用（test-side-only / 字节恒等直证形，不占带）。

## §3 波序与并行面

- **串行链**：W-ISS-A → W-ISS-B（同载体内串行，每版一 gate 一发布链，
  0.1.130 段 L 时序教训）；W-ISS-C 在 A/B 收口后起波（逐件活码复核先行，
  或拆 W-ISS-C1/C2 据实记账）。
- **并行面**：W-ISS-B 的 #9（print/result 契约）与 #7（updater 面）文件族
  不相交，可同波双段推进；W-ISS-C 波前复核可与 W-ISS-A gate 并行（仅
  read 面，不动工作区）。
- **既定版本自动推进**（用户 2026-10-23 裁定）：各波收口后 f4 直接起下波；
  波前方案 + 审视环节照旧（默认自决闭环）。
- Patrol / 挂账 ⑧（另议不排）/ S3b 等维持原口径。

## §4 预注记（开工波前重核项）

- **W-ISS-A**：修形触 `src/atlascode/cli.ts`（bin 壳）→ dist/cli.js 字节变
  → SRI cli 值变（现值 `62bbc6cf…` 四连恒等预期破——本波为**预期变**）；
  runtime/execution 恒等预期；carrier json 随 prepack 自洽（W-FC-4 链）。
  TUI 面五族 handler 为旧仓语义面（doctor/install = native-install 语义）
  ——npm 形态输出语义登记为已知限制，不阻格（判据 = 真执行 + 非 seam
  文案 + sane 退出码）。
- **W-ISS-B**：#7 修形单源化触 `src/tui/utils/updateCheck.ts` +
  `src/shared/identity.ts` → cli.js 变；#9 触 print/result 面同载体；#17 触
  package.json files（打包面）。三面并 0.1.134 单 gate。
- **W-ISS-C**：逐件域勘正风险在案（W-FC-2/3 先例两例）——开工先逐件
  活码定位 + 域定谳，再定形。

## §5 工单状态

| 波 | 工单 | 状态 |
|---|---|---|
| W-ISS-A | `docs/2026-11-29-wissa-interactive-entry-ticket.md`（双门齐版 @b38c52f6） | ✅ **收口** @2026-11-29（全链终态：双门齐→落码 684a44db→gate GATE-PASS `r-20261129-wissa-gate.md`→0.1.133 段 L（bump cecda6ae + tag 双远端 + 双 org 直发 8e94f11d/2acb6051 + round-trip 双 MATCH + SRI e51a7fca 面 `docs/sri/v0.1.133.md` @54067df0）→锚实勘 12/12（Δ 单窗 +190B 恰修形）→T6 GATE-PASS `r-20261129-wissa-t6-carrier-0133.md`（自洽腿 + 五面 Δ + 零他变恰三件）；收口文书 `docs/2026-11-29-wissa-closure.md`（含 issue #10 回帖候选 f4 拟待过目）；分账① → 挂账池 ⑨ / cosmetic → ⑩；带 1 余 0.1.134） |
| W-ISS-B | `docs/2026-11-30-wissb-updater-result-ticket.md`（**双门齐版**：出稿 @07a9ddbc → 审计折 @a9171e70 → 点核顺修 @d89d83cd → 判词 §8 落盘〔sha 94e9fe34…判词门 PASS 九锚 + 随件三则〕+ 随件折入） | ✅ **收口** @2026-11-30（全链终态：双门齐→落码 64362965〔f4 全量 diff 核验 PASS + 13/13 + tsc〕→gate GATE-PASS `r-20261130-wissb-gate.md`（RED 四腿含行为级遮蔽直证 / GREEN 四腿含对称主钉四探针矩阵 + zod 子校验 + reason strip 直证；fileCount 勘正 139 / unpackedSize 勘正 +297,679B）→0.1.134 段 L（bump e06fa058 + tag 双远端 + 双 org 直发 df39d1a5/bae8c75a + round-trip 双 MATCH member 级 + SRI `docs/sri/v0.1.134.md` @16dab4fe）→锚实勘（Δ +1,902B 非单窗形转语义锚四组 + registry 实发制品双面探针含镜像面派生 @atlaswork 直证）→T6 三腿 GATE-PASS `r-20261130-wissb-t6-carrier-0134.md`（五面勘正口径逐字 + 对称腿 registry 复判 bin+TUI 双车道四点全档）；收口文书 `docs/2026-11-30-wissb-closure.md`（含 issue #7/#9/#17 回帖候选三件，#7 含 §0-2 勘正显文）；分账：⑫ deprecation 字面落挂账池 @bc47e824 + 字面归属三源更正 + fileCount 勘正；**带 1（0.1.130–134）全耗讫**，W-ISS-C 走带 2） |
| W-ISS-C | `docs/2026-11-30-wissc-ticket.md`（双门齐版 @f31a87f6：出稿 6af1d3ca → 审计折 329add7a → 判词 §8 PASS〔sha 23f96287〕→ §8+⑬ 折入 + 注记 B 折入；拆 C1/C2 两段） | ✅ **全波收口 @2026-11-30（C1 0.1.135 + C2 0.1.136，带 2 前两版，七 issue 全闭环）**——**C1**：落码 2164342f → gate GATE-PASS `r-20261130-wissc-c1-gate.md` → 段 L（cb318e6b + 双 org 01003fdc/dc69a4fd + SRI @9824bd43）→ T6 三腿 GATE-PASS `r-20261130-wissc-c1-t6-carrier-0135.md`；收口文书 `docs/2026-11-30-wissc-c1-closure.md`（#8/#11/#12 回帖候选）。**C2**：落码 2aa59ab2（4 files +327/−9；f4 核验 PASS + 17/17 + tsc 0 + 格 4 node/bun 双 4s 活探针）→ gate GATE-PASS `r-20261130-wissc-c2-gate.md`（四格 RED/GREEN 全闭环；消费者内包计时仪器显文判据化）→ 段 L（b8629351 + 双 org d930f0c5/ebfb9c03 + round-trip 双 MATCH + SRI @b092a82f；cli 031afe9f Δ+2,893B 预注册逐字 + 新锚 5 组基线计 0）→ T6 三腿 GATE-PASS `r-20261130-wissc-c2-t6-carrier-0136.md`；收口文书 `docs/2026-11-30-wissc-c2-closure.md`（#13/#14/#15/#16 回帖候选四门形 + 随件③ fork 活体显文 + ⑮ 池候选折入）；审计终票 PASS（Atlas-reveiw registry 直拉独立复算）；分账：⑮ MCP transport 句柄面落池 + TUI 车道残余（agentLoopDeps:135）候后续波；带 2 余 0.1.137–139 三版 |

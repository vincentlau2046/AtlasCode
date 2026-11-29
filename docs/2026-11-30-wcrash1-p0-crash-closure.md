# W-CRASH-1 收口文书——P0 崩面修形（TUI REPL boot set-once 二次注入硬错，⑰ 销，0.1.138 全链终态）

> 工单 `docs/2026-11-30-p0-tui-boot-crash-ticket.md`（双门齐版 @a671da0d，
> sha256 afe9e499…）§1 B' 修形 spec。收口日 2026-11-30。**带 2 第四版**
> （0.1.138 后余 0.1.139 一版；0.1.139 后需新鲜亲署；授权非跳门）。

## §1 全链终态（节点 + 判定源）

| 节点 | 判定源 |
|---|---|
| 波前补勘 | 判词门 §0 两轮定谳（2026-11-30）：引入窗 **0.1.126 起**（S1 f92aea7e `git tag --contains` 首入 v0.1.126；P0-1 d3259e2e 首入 **v0.1.8**，判词随件 1 勘正版）+ 版本变量死（0.1.131↔132↔133 崩链面零 diff）+ 判别变量 = boot 是否达 REPL transcript 渲染 + ×13/22 存活实例勘销为 e2e 探针遗存 |
| 双信号 → 落码 | 工单双门齐版 @a671da0d（Atlas-reveiw 审计回票 PASS + 建议 3 全采 + Atlasweb-F4 判词 §8 PASS 锚①-⑪ + 随件三则零阻塞）→ Main worktree 落码 **00964550**（5 files +97/−17：`src/tui/factory.ts` B' 唯一产品码改动点——删 :270-271 两 kernel 槽 set 调用 + 四失引用 imports（:103/:105/:108/:109；armKernelInjectionGuard :104 保留自洽）+ 注释锚 4 行块（「kernel 槽单源 = compose 组合根（S3b lane② 原设计；本根不重注，read 门 fail-closed 兜底）」+ 崩面账）/ `tests/unit/p0crash1-leg1-compose-first-factory-build.test.ts` 新 43 行（armed compose-first 序不抛 + 同引用单源直证）/ `tests/unit/p0crash1-leg2-armed-factory-first-failclosed.test.ts` 新 40 行（armed factory-first build 不抛 + read 抛 /未注入/ fail-closed 直证 + noopSeam 缺省合法）/ `tests/unit/kernel-state-seam.test.ts` ④ 随修（factory 缺席断言两串 + 实标题措辞同步）/ `tests/unit/injection-setonce.test.ts` 白名单收紧恰二 + B' 注记）→ cherry-pick master **90341d69** → 双远端 push 66656110..90341d69 ALIGNED → worktree 移除 |
| RED→GREEN | 两新腿修形前 RED（腿 1 = `set-once 守卫：bootstrapState 二次注入 = 硬错` 崩面同形直证 / 腿 2 = factory port 被注入致 read 不抛）→ 修形后逐文件独立进程跑全绿（leg1 1/1、leg2 1/1、seam 8/8、setonce 7/7）；RED 独立复跑采认不重跑（W-STUB-1 先例形，f4 核验项 7） |
| 四件套 | tsc `--noEmit` exit 0 + eslint touched ×5 = 0 新增（2 pre-existing require 债偏差登记，母版 66656110 在场直证）+ 全量 `FORCE_COLOR=3 CI=true bun test --isolate tests/` **6360 pass / 0 fail EXIT=0**（Main 侧 152.59s / f4 侧 155.97s，520 files） |
| f4 核验 | **PASS**（7 项全绿，对象 90341d69 双远端确认）：diff 逐字 + 判别单测独立复跑逐字 + tsc 0 + pre-existing 偏差核立 + 全量复跑 + 三源同值 + RED 采认；skip 环境形差注记（Main 8 skip vs f4 0 skip，PTY 门控环境形，双侧 0 fail 一致，登记不裁） |
| gate | **GATE-PASS** `user-e2e/reports/r-20261130-wcrash1-gate.md`：R1 h3 崩复刻 × 0.1.126/0.1.131/0.1.137 三版全崩同形（`set-once 守卫：bootstrapState 二次注入`）+ R2 h8 空 cfg 负对照不崩（存活假说兑现）→ G1 同探针成活 + REPL 首帧（Logo 在场直证五站链断点）/ G2 h8 照旧 / G3 headless `-p` 非回归 / G4 载体单点翻绿（旧版腿不翻绿为预期）；§2-3 Δ 预注册兑现（三 web bundles 恒等 / cli.js Δ −201B 不预注符号 / 全树两段式恰 1→恰 3 / fileCount 139） |
| 段 L | bump **ba009780** + tag v0.1.138 双远端 → npm 双 org 直发（@atlasharness **b46d761b** / @atlaswork **cdcbc9c5** 镜像，member 恰 1 name-only）→ round-trip 三向 MATCH **139/139** + cli **945a2feb** registry 双 org 实拉同值（三源同值=发兑现，Δ −201B 单件）+ 三 web bundles 恒等 + 全树恰 3 两段式 → SRI `docs/sri/v0.1.138.md` @**6d92cbb7** 双远端（§1 四值 / §2 round-trip / §3 打包面 / §4 锚实勘枚计表全组 / §5 崩面修复兑现账 / §6 Δ 账） |
| T6 | **GATE-PASS** `user-e2e/reports/r-20261130-wcrash1-t6-carrier-0138.md`（registry 实拉双 org 全账合） |
| 收口侧 | f4 挂账池翻转 @**b49ac199** 双远端（三源同值 b49ac199×3）：**⑰ 销**（全链账折入：工单三段链 ecbb23e5→a671da0d→66656110 双门齐 / 落码 90341d69 / gate / 0.1.138 段 L / SRI @6d92cbb7 / T6）+ **⑱ 新枚落池**（C'' kernel 组合根深归一，架构波候不排程——B' = 覆盖向量消灭，双组合根结构面维持，归一须先勘装配面交集图谱 + 回归面预注册）。现役池余：⑩/⑪/⑮ + ⑱ |

## §2 落码定形登记（f4 核验采认）

1. **B' 修形语义**：factory 卸 kernel 槽重注入 = 回归 S3b lane② 原设计（injection.ts:5-8 明文「compose 全仓唯一装配点，保持单源」）；read 门 fail-closed 兜底（bootstrapState 未注入显式抛错 injection.ts:64-71；noopSeam 缺省 DEFAULT_NOOP_SEAM 合法 :73）；S1 守卫本体零触碰（覆盖向量消灭而非豁免）；零新代码纯卸除。
2. **机械兜底双重**：`setKernelBootstrapState` claim 先 throw 后赋值（:59/:60）→ armed 产品序 factory port 从未生效；0.1.106–125 未 armed 期双根同构造器静默覆盖亦行为恒等 → B' 行为恒等必然。
3. **armed 族同进程互撞预期形**：4 个 armed 族文件（leg1/leg2/kernel-state-seam/injection-setonce）同进程连跑互撞（第二次 armed 首注 = 硬错）——工单 §2-1 落位显文预警的互斥面如实兑现；全量口径 `--isolate` 每文件独立进程零碰撞直证。腿 1/2 独立新测试文件落位显文必要且充分（判词锚⑧）。
4. **eslint pre-existing 偏差**：injection-setonce.test.ts :67/:74 `@typescript-eslint/no-require-imports` 2 errors，母版 66656110 同文件同错直证（f4 核验项 4）= 既有债非本波引入；按预注册纪律不顺手修。
5. **全量基线 6360**（= 前波 6350 + 新腿 2 + 8 skip 维持）。

## §3 判词侧随件兑现（归 Main 显文）

1. **d3259e2e 首入 v0.1.8**（判词随件 1 勘正版，工单钉版「v0.1.10」不改）：本收口文书引证以 **v0.1.8** 为准；P0-1 更早齐备不改变 §0-1「四组件齐备窗 ≥0.1.126」结论（窗口由 S1 f92aea7e 主导）。
2. **路径补全两处**（判词随件 2）：LogoV2 实路径 = `src/tui/components/LogoV2/LogoV2.tsx`；gitFilesystem 实路径 = `src/kernel/utils/git/gitFilesystem.ts`。
3. **kernel-state-seam ④ 实标题**（判词随件 3）：「④ 组合根注入点拓扑（lane② compose 在场 + lane① factory B' 缺席，格 4a 静态面）」——落码措辞已按实标题同步。

## §4 崩面修复兑现（用户面）

- **修复兑现**：0.1.138 载体达 REPL 渲染 boot 成活（G1 Logo 在场直证五站链断点）——≤0.1.137 用户升级 0.1.138 即恢复 TUI 可重启，**「勿重启现役 TUI」警告解除条件成立**（SRI §5 显文）。
- headless `-p` 全版本免疫维持（compose 单根，永不构 factory 根）。
- 死码面（status.tsx 常量折叠 / main.tsx 死 import / spawnUtils 死文件族）非触点，修形零扰。

## §5 后链

- issue 面本波无绑定（无回帖义务）维持。
- 池档：⑰ 销 + C''（⑱）落池归 f4 @b49ac199；census 候选 ⑲+ 顺延。
- 带账：带 2 余 **0.1.139 一版**；0.1.139 后需新鲜亲署；带仅授发布步不授波内容。
- 挂账池现役：⑩/⑪/⑮ 候续；TUI 残余（agentLoopDeps:135）候微波；#294 flaky；#395 2 push 安全 findings；issue #10 CLOSE 翻转候用户亲署；GitHub Releases 停 0.1.122。

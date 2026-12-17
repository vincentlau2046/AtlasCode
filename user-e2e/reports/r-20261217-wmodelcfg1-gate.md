# W-MODELCFG-1 判定单（0.1.148 候）— 2026-12-17

工单：W-MODELCFG-1 v1.2 @2ac53715（「以 v1.2 为准落码」f4 放行令在案）。
契约锚：`docs/contracts/atlasweb-model-config-contract-v1-snapshot.md`（逐字快照 @e5f6e24a）。
分支：`wmodelcfg1-0148`（worktree `worktrees/wmodelcfg1-0148`，基 origin/master @2ac53715）。

## §1 落码面（5 提交）

| commit | 内容 |
|---|---|
| 14fe29a0 | feat(modelprovider)：contract v1 枚举冻结表 + 查询核心 + 端口 additive 三方法 + roles 单源导出 |
| 9b08419d | feat(engine)：loopFallbackStore 三态 + loop 接线（clear 入口 / record 实发同点位） |
| f4857b53 | feat(cli)：models resolve handler（exit 0/1/2）+ 三面路由（binMain 早拦截 / parse.ts / main.tsx）+ M4 `--model-metadata-version`（print 三 result 站点 additive + 启动期校验）+ 适配器 additive |
| 9263598a | docs(model-config)：schema v1 登记面（冻结表 + 可达性决策表 + 边界显文）+ README |
| (fix) | fix(atlascode)：models 查询窄注入收敛组合根（G-3 闭集守卫，见 §3-2） |

Δ：21 文件 +~1500/−4。域边界：modelprovider 零外向依赖（仅 port+roles）；handler 在 cli 域（modelprovider allow ✓）；注入收敛 compose.ts（G-3 闭集不变）。

## §2 判据核（工单 §2 十二腿 + 契约验收）

| # | 腿 | 证据 |
|---|---|---|
| 1 | `models resolve --json --schema-version 1` 产出响应 exit 0 | 实跑：resolved/unavailable 双形 + 恰一 JSON+newline |
| 2 | 不可用形（model_not_configured / unknown_model）exit 0 | 实跑零配置 home + ghost/none ref |
| 3 | exit 2 = 坏参数/坏版本；exit 1 = 查询失败；非零 stdout 恒空 | 实跑 --schema-version 2 / 缺 --json（stderr 单行 + rc=2）；exit 1 支 = try/catch 包裹（异常面） |
| 4 | user/policy 优先序 + env 覆盖 environment | 单测 6 腿 + 实跑（defaultRole=fast → source=user；ATLAS_FAST_MODEL → environment） |
| 5 | 别名 canonical（requested fast/premium → provider ref） | 单测 + 实跑 `--ref premium` → prov-a/model-a1 |
| 6 | availableModels 披露过滤 + policy_denied | 单测 4 腿（通配/直配/空表/requested 拒绝） |
| 7 | workspace_untrusted 两面对拍 | 双面零触发（现树无 trust 机制，grep 零命中；M6 显文） |
| 8 | credentialStatus unverified/missing + 负控 | 单测（三源并集/零凭据 missing）+ 实跑（prov-a unverified / prov-b missing） |
| 9 | 脱敏白名单（零凭据/config/raw env/路径/diagnostics） | 单测全形键集锁 + JSON 串负控（sk-/apiKey/baseURL 零出现） |
| 10 | M4 opt-in（含失败 result 路径）+ legacy 零触碰 | flag 缺席 = 字段不出现（spread 门）；三站点 additive；`--model-metadata-version 1` 缺 stream-json → exit 2 fail-before-task 实跑 |
| 11 | fallback used/not_used/unknown | loopFallbackStore 单测 5 腿；loop 接线同点位确认源 |
| 12 | 零网络/零 hooks/零 trust/零配置修改 | 查询核心同步纯函数；binMain 早拦截先于 getCoreDependencies（8 域装配不触） |

## §3 账

- **§3-1 基线账**（开工时 master tip）：6422 pass / 6 fail / 21895 expect / 6428 tests·526 files（6 fail = 3 colorize-d4 SGR + 3 live-IFF 网关，环境性）。
- **落码后全量 r1**：6453 pass / 7 fail / 21950 expect / 6460 tests·529 files。**新红 1 件**：G-3 组合根唯一闭集（binMain 直调 port setter → cli.ts 成第 6 调用点）。
- **G-3 处置**：非改守卫——修形合规：注入收敛进组合根（compose.ts 增窄注入窗 `setEndpointConfigSourceForModelsQuery`，仅 EndpointConfigSource 单端口、不触 8 域装配），binMain 经包装进（`\bsetEndpointConfigSource\s*\(` 不匹配包装名，非探测规避——调用点真实收敛）。修后该文件 15/15 绿。
- **§3-2 全量 r2（G-3 修后 canon）**：**6454 pass / 6 fail / 6460 tests·529 files**——6 fail 恰 = 基线环境族（3 colorize-d4 SGR + 3 live-IFF 网关），波 delta 零红。
- **tsc**：0（两轮）。**lint（改动 20 文件）**：0 error 0 warning。
- **实跑矩阵**：8 形全过（resolved / env 覆盖 / alias / unknown / bad-version / missing-json / `models --help` 显文 / 元数据 flag 校验）。

## §4 边界显文（预注册披露，M6 同文）

1. env 覆盖收窄池臂（resolver 既有语义，choices 相应收窄）。
2. availableModels 门仅查询面（headless `--model` 执行路径无门 = 既有行为零变）。
3. provider-only ref source 保守归 `user`（providers 表分层读端口缺席）。
4. choices = 池 ∪ 直配并集（直配角色可选面）。

## §5 回票（choices 三边缘问——f4 三点全采认 @回票 d472fa52，不改裁不阻发布）

1. **不可解析池条目不列——采认**。滤除规则显文：choices = 可选集，resolveModel 未命中即滤、零占位（无 ref 可用，契约「selectable stable references」语义支持）。
2. **env 覆盖下 choices 收窄单臂——采认**。收窄语义显文：env 覆盖时该角色解析臂 = env ref 单臂（resolver 既有语义），choices 跟随 = 与执行一致性优先（契约「same model resolution that AtlasCode uses at execution time」）；完备性让位一致性。
3. **provider-only ref source 保守归 'user'——采认后置，两条件照办**：
   - **已知偏差显文**：project settings providers 表场景会误标 'user'（应 'project'）——低险：影响显示标注不影响选择正确性。
   - **§7-b 备登记**：per-layer providers 读面端口扩展（M2 端口已有 getRoleSettingForLayer 层数据，扩展属顺承面非新设计），候维护波。

## §7 备登记

- §7-b：EndpointConfigSource per-layer providers 读面（边缘 3 后置候选，候维护波）。

## §6 段 L 判定（0.1.148 全链闭合 @2026-12-17）

- 合 master：cherry-pick 6 提交（f7874b1b…5c8569f0 新 SHA）@master checkout，工作树净（用户自有 k5-bridge-proxy-v2.py 未触碰）。
- release commit `2a0a0f2e`（bump 0.1.148 + CHANGELOG）+ tag `v0.1.148` 双远端（origin/github + gitcode/Atlaswork）push；`merge-base --is-ancestor origin/master master` = **ALIGNED**。
- npm 双 org 发布（`--registry npmjs.org --access public`）：主 org `@atlasharness/atlascode@0.1.148` 直发；镜像 `@atlaswork/atlascode@0.1.148` = registry tgz 解包 → name 行字节外科 → `npm pack --ignore-scripts` → publish（传播延迟 ~6 min 轮询取源）。
- round-trip 四值（详见 `docs/sri/v0.1.148.md`）：主 tgz 4,177,968B / sha256 e273a1b5… / SRI GEqW6HHX…（registry = 本地 pack 恒等）；镜像 tgz 4,177,968B / sha256 07ee52aa… / SRI o2tMSP3d…（registry = 重打包恒等）；cli.js 双 org 恒等 18,267,939B / aaacde3b…；139 文件。
- f4 边缘问回票已收（三点全采认，两条件 §5/§7 落办）。

**段 L：闭合。**候 f4 实物核 + round-trip 复核（照既例 9–14 腿形）。

## §6-勘误（f4 实物核 P0 定谳 @回票，2026-12-17）

**0.1.148 发布件失实——本判定单 §6 段 L「闭合」判词作废，改判失实。**

- 定谳证据链（f4 实物核）：发布件 dist/cli.js 零本波字面（resolveModelConfigQuery 0 命中）；`models resolve --json` = unknown option exit 1（十二腿实跑形发布件上全部不成立）；vs 0.1.147 主 help diff = 0。
- 根因：**段 L 打包用了陈旧 dist**——cherry-pick 合 master 后未在 master checkout 重跑 `bun run build`，`npm pack` 打包落码前 dist。round-trip 四值 MATCH = 「registry = 陈旧本地 pack」自洽恒等，**不证内容含落码**（round-trip 腿设计盲区）。
- 修复路径（f4 裁定，0.1.149 ∈ 带内末版）：master 重 build → **发布件直验腿固化为段 L 门禁**（dist 特征字面 spot-check〔存活字面集：resolveModelConfigQuery / model-metadata-version——打包内联常量不作判据〕+ `models resolve` 实跑 rc=0 + `--version` 对拍 + `models --help` 子命令节）→ 双 org publish → round-trip + 直验全复验。0.1.148 双 org deprecate（不 unpublish，禁追溯纪律）。
- **verification-instrument-traps ㉕（本 P0 教训入档）**：round-trip 恒等 ≠ 内容含落码；打包面必须 spot-check 特征字面 + 实跑腿——恒等类仪器只证自洽，不证内容。
- 0.1.149 重发账：dist 18,283,309B / sha256 a53d8b41…（含字面 resolveModelConfigQuery ×2 + model-metadata-version ×4）；tgz bd286c7c…（内 cli.js = dist 本地恒等）；直验六腿全绿（rc=0 契约响应 / rc=2 坏版本 / help 子命令节 / M4 约束 rc=2 / --version 0.1.149）。
- **0.1.149 发布完成（用户 2026-12-17 亲批「同意，尽快发布」后执行）**：双 org publish + 双 org deprecate 0.1.148；round-trip 全恒等 + 三层形直验全绿（tip 现建 cmp 逐字节 / 公开面实跑 rc=0 / build 时点声明）。四值留档 `docs/sri/v0.1.149.md`。主 SRI sha512-5bi3+g+K…；镜像 SRI sha512-DMitII/d…；cli.js 双 org 恒等 18,283,309B / a53d8b41…。

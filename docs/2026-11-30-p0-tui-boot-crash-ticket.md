# P0 崩面修形波工单 —— TUI REPL boot set-once 二次注入硬错（⑰，0.1.138 候 = 带 2 第四版）

> f4 波前方案（2026-11-30）。域 = AtlasCode TUI boot 装配面；落码归 Main，
> gate/生产 lane 归 atlas-user-e2e，判词归 Atlasweb-F4，审计归 Atlas-reveiw。
> 上游：W-STUB-1 收口 @523ad0e4 + SRI v0.1.137 §5 崩面诚实账 + 判定单
> `r-20261130-wstub1-gate.md` §4-2。授权 = 带 2 现役（0.1.135–139，用户
> 2026-11-29 亲署），0.1.138 = 第四版，**授权非跳门**。

## §0 波前补勘全档（两轮定谳，2026-11-30 05:3x–06:0x，全源级直证）

> 判词门两预注记 (a) 引入窗空白段 (b) 触发条件分异变量——两轮补勘定谳；
> 第一轮 HOME-lane 中间结论已被第二轮推翻（「以本轮为准」勘正信号已发）。

### §0-1 引入窗勘正：**0.1.126 起**（判词门原记 0.1.127，勘正一格非阻）

- S1 守卫 f92aea7e（11-21 05:22 commit）→ `git tag --contains` 首入
  **v0.1.126**（tag 11-21 07:50）。
- claim#2 触发面 sandboxCompat 78624e4e（2026-09-29）首入 v0.1.0；
  S3b 5382d0d3 首入 v0.1.106；P0-1 d3259e2e 首入 **v0.1.10**（Atlas-reveiw
  审计 tag 直证）。
- 四组件齐备窗 = **≥0.1.126**。

### §0-2 版本变量死：0.1.131↔132↔133 崩链面零 diff

- src/tui 全域 + compose.ts + injection.ts + bootstrapStatePort.ts 三版
  间 **零 diff**；恰 cli.ts 变（W-ISS-A 684a44db 前向清单 widen，bare
  `argv.length===0` 分支零触）。
- ⇒ 崩不随版本演进，属 0.1.126 起恒在形；版本矩阵腿只作行为化直证。

### §0-3 机制五站精链（源码直证，boot → 崩）

1. `src/atlascode/cli.ts:100` TUI 支 `getCoreDependencies()`（compose
   组合根，P0-1 d3259e2e 10-02 前置 wire = claim#1）——compose.ts:580-603
   **先 `armKernelInjectionGuard()` 再装配注入**（arm 实址 :591）
   （:239-240 `setKernelBootstrapState(createKernelBootstrapStatePort())`
   + `setKernelBootstrapNoopSeam(...)`）。
2. REPL 渲染：`src/tui/components/Messages.tsx:548` `!hideLogo`（默认
   false，REPL.tsx 零传点）→ LogoHeader → `LogoV2.tsx:55` **memo-cache
   sentinel 首渲染无条件** `getSandboxManager()`。
3. `src/tui/sandboxCompat.ts:33-35` → `tui/factory.getCoreDependencies()`
   → `factory.ts:301 _coreDeps ??= createCoreDependencies()` 首建。
4. `factory.ts:270-271` **二次注入两 kernel 槽**（同 compose 同款两 set
   调用，同构造器 `createKernelBootstrapStatePort()` =
   `src/tui/bootstrapStatePort.ts:49` 同一导出）。
5. `kernel/state/injection.ts:42-50` armed + `_consumed.bootstrapState`
   已 true → **硬错抛**（`set-once 守卫：bootstrapState 二次注入 = 硬错`）。

死码面（非触点，避免误导修形）：status.tsx:30 `getSandboxManager()` 本
build 死码（`("external" as any) !== 'ant'` 常量折叠）；main.tsx:195 死
import；`tui/utils/swarm/spawnUtils.ts` 死文件族。boot 渲染活触点恰
LogoV2 一枚。

### §0-4 「实机实例存活」勘销：×13/22 全为 e2e 探针遗存

- 22 活进程 /proc 直证：cwd `/tmp/atlasweb-e2e-*/ws (deleted)` + environ
  真 HOME=/home/vince 但 **ATLAS_CONFIG_DIR 重定向空 cfg** + lstart
  11-27 14:41–11-29 01:20 = lane 探针窗。**非用户实机会话**，不构成
  boot 正常证据。
- 装机史直证：现装 @atlaswork/atlascode **0.1.133**（npm-global bin shim
  + cacache 11-29 22:31；11-13→11-29 22:31 零 registry 装机）。

### §0-5 判别变量定谳（HOME lane 勘销换形）

**判别变量 = boot 是否达 REPL transcript 渲染**，非 HOME 本身、非版本：

- configured/seeded cfg（onboarding-completed）→ 达 Messages:548 渲染 →
  触 factory 首建 → **必崩**。
- 空 cfg → onboarding 停留 → 永不达渲染 → 存活（假说，h8 负对照待验）。

lane 显文义务已兑现（`r-20261130-wstub1-gate.md` §4-7）：h3 = 
onboarding-completed 完整 seeded 形（`.atlas.json` hasCompletedOnboarding:
true + settings 模型池 iff 127.0.0.1:8999 三角色池）= RED 腿现成基座，
**零新 prep**；负对照 **h8 空 cfg 形**需新构。

### §0-6 修形设计空间裁定（本工单 §1 依据）

- **C'（撤 cli.ts:100 compose 调用，factory 为 TUI 唯一根）不采**：
  compose/factory 装配体**实质不相交**（compose 独有 hooks⑤ 全套
  setHooksBootstrapEnv/setHookShellPort/setHookConfigProvider/
  captureHooksConfigSnapshot + permissions③ + configDirName + disk
  output④ + managedEnv⑥ + sandbox access⑧ + session⑨；factory 独有
  teammate seams + wireBackends + spawn hooks + it2 持久化 + 真 sandbox
  栈 + execution composition + context host ports）——撤 compose =
  TUI 车道大规模装配缺失，回归面不可控。
- **B'（factory 卸 kernel 槽重注入）采**，见 §1。
- **C''（双根深归一/单装配源合并）**：架构级重构，登记挂账池候后续
  架构波，非 P0 波内容。

## §1 修形 spec：B' —— factory.ts 单文件卸两 kernel 槽 set 调用

### §1-1 改形（唯一产品码改动点）

`src/tui/factory.ts` createCoreDependencies 内：

- **删** :270 `setKernelBootstrapState(createKernelBootstrapStatePort())`
- **删** :271 `setKernelBootstrapNoopSeam(createKernelBootstrapNoopSeam())`
- **删** 随之失引用的 imports（:103/:105 两 setter + :108
  `createKernelBootstrapNoopSeam` + :109 `createKernelBootstrapStatePort`
  ——四枚均唯 :270-271 消费〔Atlas-reveiw 审计补枚 :108〕；Main 核验时
  逐字确认）+ 留一行注释锚明「kernel 槽单源 = compose 组合根（S3b lane
  ② 原设计；本根不重注，read 门 fail-closed 兜底）」。

**injection.ts 零触碰**。**compose.ts 零触碰**。**cli.ts 零触碰**。

### §1-2 fail-closed 性质保持（零新代码，既有 read 门承担）

- bootstrapState：read 门 `getKernelBootstrapState()`
  （injection.ts:64）**未注入显式抛错**（fail-fast）——若未来出现
  factory-first 产品序（未过 compose），首次 read 即硬错 = 序违反
  fail-closed 直证，非静默。
- noopSeam：read 门 `getKernelBootstrapNoopSeam()`（:88）未注入 =
  DEFAULT_NOOP_SEAM 空实现——S3b 原设计明文「不注入 = 缺省合法」
  （injection.ts:73 明文单行）。TUI 车道 compose 先注真缝，非缺省；
  真消费者三文件（kernel/utils/log.ts:340/:343、slowOperations.ts:122、
  gitFilesystem.ts:609——审计补枚）在 compose 先注下 read 序不变。
- set-once 守卫本体（armed 二次注入硬错、armed reset 硬错）**零触碰**，
  对 compose 自身回归仍设防。

### §1-3 行为恒等依据

- kernel bootstrapState port **现役零产品消费者**（`getKernelBootstrapState`
  src 全形扫唯 tests 消费——S3b 契约缝 + e2e probe 车道，非行为面）；
  即便有消费者，双根注入的是**同一构造器**（bootstrapStatePort.ts:49）
  包装**同一 tui bootstrapState 模块态** → read-consume 行为恒等。
- B' 实为**回归 S3b 原设计意图**：injection.ts:5-8 注入拓扑三 lane 明文
  ① TUI 车道 factory 注入 ② headless 车道 compose「**全仓唯一装配点，
  保持单源**」——S3b 实施时 factory 重复接线即缝本体残留；S1 守卫
  （f92aea7e，B0 §7）只是让残留显形为硬错。
- 零新守卫、零新抽象、零语义新增——纯卸除。
- **机械兜底双重（Atlas-reveiw 审计 ④ 补强，恒等依据无需降级）**：
  `setKernelBootstrapState` 内 claim 先 throw 后赋值 → 产品序（armed）
  factory 的 port **从未生效过**；0.1.106–125 未 armed 期双根同构造器
  静默覆盖亦行为恒等 → B' 行为恒等必然。
- **第二 TUI 入口 launcher.ts 亦 compose-first 逐字（P0-1 同款）→
  无 factory-first 产品序旁路**（审计 ③ 直证）。

### §1-4 测试面随修（预注册，非顺手）

- `tests/unit/kernel-state-seam.test.ts:170-172` **源文本断言**：
  `expect(factory).toContain('setKernelBootstrapState(...)')` 随删行 RED
  → 翻转为 factory **缺席断言**（`not.toContain`）+ compose 侧保留在位
  断言。
- `tests/unit/injection-setonce.test.ts:73-77` **调用点穷举白名单**：
  `{injection.ts, compose.ts, factory.ts}` → 收紧为
  `{injection.ts, compose.ts}` 恰二（穷举形同步收紧）。
- 新增判别单测见 §2-1。

## §2 判据

### §2-1 unit 判别单测（Main 落码随件）

1. compose-first 序（armed，compose 注入后）+ factory.getCoreDependencies
   首建 → **不抛**，`getKernelBootstrapState()` 返回即 compose 注入 port
   （同一 port 引用直证单源）。
2. armed factory-first 序（未过 compose——fresh 态 arm 后直构 factory
   根）→ build 本身不抛，首次 `getKernelBootstrapState()` **抛未注入错**
   = 序违反 fail-closed 直证。**落位显文（审计建议 3）**：armed 终态
   不可复位（armed reset = 硬错）——腿 1/2 需 armed 首注序，与既有
   injection-setonce.test.ts 末位 armed 块同文件互斥（同进程第二次
   armed 首注 = 硬错）→ **腿 1/2 须独立新测试文件**；连带
   kernel-state-seam ④ 标题「组合根注入点在场（lane①②）」随 :170 翻转
   语义反转，措辞同步（lane② compose 在场 + lane① B' factory 缺席）。
3. un-armed 测试形（现测试车道语义）逐字不变（现两守卫单测
   injection-setonce / kernel-state-seam 语义腿维持 PASS——源文本腿按
   §1-4 翻转）。
4. headless 车道语义非回归：compose 根装配体九域 wire 断言维持现值。

### §2-2 gate legs（e2e PTY 车道）

**RED（修形前，对象 master 0.1.137）**：

- R1 **h3 崩复刻 × 版本矩阵**：h3 seeded 形 PTY boot × **0.1.126 /
  0.1.131 / 0.1.137** 三版——预期全崩同形（`set-once 守卫：bootstrapState
  二次注入`）；0.1.126 腿 = §0-1 窗首版行为化直证。registry 实拉旧版
  tgz 解包运行（lane 既有先例形）。
- R2 **h8 空 cfg 负对照**（新构）：零 `.atlas.json`/无
  hasCompletedOnboarding 形 PTY boot → 预测**不崩**（onboarding 停留形）。
  **若 RED = 存活假说勘销，改道呈裁（本波判据面暂停，f4 重裁）**。

**GREEN（修形后，0.1.138 候载体）**：

- G1 h3 同探针 boot **成活** + REPL 首帧渲染（Logo 在场直证五站链断点）。
- G2 h8 照旧 onboarding 停留（非回归）。
- G3 headless `-p` run exit 0 非回归（compose 车道零涉直证）。
- G4 R1 矩阵同探针对载体版单点翻绿（修形直证；0.1.126/0.1.131 旧版腿
  不翻绿为预期——修形只在新载体）。

### §2-3 Δ 账预注册（段 L 口径，0.1.137 基线）

- **cli.js 预期变**（factory.ts 入 cli bundle；删两调用+失引用 imports
  → 小负向或微 delta，**不预注符号**，0.1.137 先例形）。
- **三 web bundles 恒等**：injection.ts + factory.ts 均不入 web bundle
  模块图——本日 dist 直证（三 pattern 三 bundle 计 0/0/0）。**计数口径
  显文（审计建议 2）= presence/absence 谓词 + 逐串枚计表**，禁行计
  单一口径：Atlas-reveiw 0.1.137 制品实测 cli.js = 
  claimKernelInjectionSlot ×4 + 二次注入 ×1 + getKernelBootstrapNoopSeam
  ×3（枚计 8 = 行计 8）；gate/T6 复算附全组表防误判 RED（本工单初稿
  「cli.js 计 1」系单 pattern 行计窄口径，以枚计表为准）。
- carrier json + package.json 恰 version 单行；**全树 diff 两段式恰
  1→恰 3**（gate 期恰 1 → 段 L post-bump 恰 3）；fileCount 139 恒等。
- 版本零嵌入（`0.1.138` cli.js 计 0）；@atlasharness 字面账计 1 维持；
  模板形 ×2 维持；carry-over 锚组 7 组维持。

## §3 波序

1. 本工单 path-limited commit（工单 + 池档 ⑰ amendment 同 commit）+
   push 双远端。
2. **双门**：Atlas-reveiw 审计 + Atlasweb-F4 判词 §8；双门齐后 f4 发
   **双信号**（Main 落码 + e2e gate）。审计回票（2026-11-30）：方向
   PASS + 零必改 + 建议 3 全采折入本版 + 注记 4 实址勘正随折
   （d3259e2e→v0.1.10 / arm :591 / 明文 :73 / 消费者三文件补枚）；
   gate §4-2「守卫=S3b 引入」措辞以本工单三组件归因（守卫=S1
   f92aea7e）为勘正口径，gate 单存档不改。
3. Main 落码（§1 spec + §1-4 测试随修 + §2-1 判别单测）→ f4 全量核验
   （diff 逐字 + 单测 + tsc + 全量 tests/ 纯面）。
4. gate（§2-2 RED/GREEN + §2-3 Δ 预注册）→ 0.1.138 段 L（f4 单点：bump
   + tag 双远端 + 双 org 直发 + round-trip 三向 MATCH + SRI）→ T6 载体
   对账 → 收口（池 ⑰ 销 + 收口册三节归 Main + issue 面如涉）。

## §4 用户面（实然级，2026-11-30 定谳）

- 现装 0.1.133（npm-global，11-29 22:31 直证）⇒ **任何 TUI 重启即崩**
 （onboarding-completed 形；空 cfg 停留形除外）。**修复落地前勿重启
 现役 TUI**。headless `-p` 免疫（compose 单根，永不构 factory 根）；
 ≤0.1.137 全版本均在崩窗内（0.1.126 起），headless 全版本免疫。
- 已存活 TUI 会话（≤0.1.131 面启动）不受扰；现存 22 进程 = lane 探针
  遗存，非用户会话。

## §5 审视记录（f4 自决逐点，2026-11-30）

1. **B' 采 / C' 不采**：C' 装配面实质不相交（§0-6 逐域清单），回归面
   不可控；B' 纯卸除 + read 门 fail-closed 零新代码。**自决采 B'**。
2. **C'' 深归一**：架构波候选落池（非本波）；S3b「缝本体」结构性批评
   在案，但 P0 修复与架构重构分离是既定纪律（最小面先止血）。
3. **守卫强度**：injection.ts 零触，set-once 守卫全强度保留；B0 §7
   「产品模式禁静默覆盖」语义不降级（factory 撤注后无任何二次注入
   路径，覆盖向量消灭而非豁免）。
4. **P0-1 修形保持**：cli.ts:100 compose 前置 wire（修空回合）不动。
5. **S4 双车道结构保持**：executionComposition「双车道单源接线」注释
   语义不扰；factory 根继续存在，仅卸 kernel 槽重注入。
6. **noopSeam 缺省合法性**：S3b 原设计明文（injection.ts:73），非静默
   降级；真消费者三文件在 compose 先注下 read 序不变（审计补枚）。
7. **kernel port 零产品消费者**主张已全形扫直证（src 唯 injection.ts
   本体；tests 消费即契约面本身）——**Atlas-reveiw 审计 ④ 采认成立且
   无需降级**（claim 先 throw 后赋值 → factory port 产品序从未生效 +
   0.1.106–125 未 armed 期同构造器静默覆盖亦恒等，机械兜底双重）。
8. **h8 RED 改道呈裁义务**预注册（§2-2 R2）。
9. **测试面两枚随修**预注册（§1-4），非顺手扩格。
10. **带账**：0.1.138 = 带 2 第四版，余 0.1.139 一版；0.1.139 后需新鲜
    亲署；授权非跳门，gate/双门照旧。

## §6 池档与后链

- 池档 ⑰ amendment（两轮补勘定谳 + B' 形）随本工单同 commit 折入
  `docs/2026-11-28-debt-pool-schedule.md`。
- 收口时：⑰ 销 + C'' 架构波候选新枚落池 + census ⑱+ 维持。
- 波名候 = **W-CRASH-1**（若判词门偏好他名随双门回票定）。

## §8 判词侧审视（Atlasweb-F4 §8 落盘，2026-11-30）

对象 = **@a671da0d**（审计折入版；落位双验 = HEAD 链上 + 工作树 diff 0 + 文件
sha256 前 8 **afe9e499** = 申报逐字；ecbb23e5→a671da0d delta = 工单 1 file
+41/−16 纯 doc 面，实质 spec 零变——判词门 diff 直证折入五组：§0-1/§0-3
实址、§1-1 imports 补枚 :108、§1-2 消费者三文件、§1-3 机械兜底④+launcher③、
§2-1 落位显文 + §2-3 枚计表口径 + §3-2 审计回票 + §4 崩窗 + §5-6/7）。
方法 = §0 四组件 tag 考古独立复跑 + 五站逐站源级行位实勘 + §1 修形面独立枚
（含 .tsx 全形扫）+ §2 判据/Δ 复核（制品级）+ §5 十自决 + 带账核。

- **锚① 判读对象与折入保真**：a671da0d 判词侧逐字核合（sha 申报合 + delta
  面 = 审计建议 3 全采折入，spec 零变直证）。
- **锚② §0-1 引入窗独立复跑**：`git tag --contains` 四组件——S1 f92aea7e
  首入 **v0.1.126** ✓（判词门 0.1.127 原预注记勘正确认）；S3b 5382d0d3 首入
  v0.1.106 ✓；sandboxCompat 78624e4e 首入 v0.1.0 ✓；**P0-1 d3259e2e 首入
  v0.1.8**（tag target 4be921a4 = 10-02 10:06，commit message 本身即「P0-1
  TUI 空回合修复」+ `merge-base --is-ancestor` 直证 YES）——工单折入版
  「v0.1.10」勘正两格**非阻**（Atlas-reveiw 直证偏差；§0-1 结论「四组件齐备
  窗 ≥0.1.126」不受影响，P0-1 更早齐）。窗结论维持 ✓。
- **锚③ §0-2 版本变量死复核**：0.1.131↔132 src/ 全域零 diff ✓；
  0.1.132↔133 恰 cli.ts +22/−3（W-ISS-A 684a44db 前向清单，bare
  `argv.length===0` 分支零触）✓——崩不随版本演进、0.1.126 起恒在形成立。
- **锚④ §0-3 五站逐站行位实勘全合**：站 1 = cli.ts:100 TUI 支
  `getCoreDependencies()`（P0-1 注释块逐字）+ compose.ts:**591**
  `armKernelInjectionGuard()` 实址 + compose.ts:239-240 两 set；站 2 =
  Messages.tsx:548 `!hideLogo` 恰行 + LogoV2（实路径
  `src/tui/components/LogoV2/LogoV2.tsx`）:55 memo_cache_sentinel 首渲染
  无条件 `getSandboxManager().isSandboxingEnabled()`；站 3 =
  sandboxCompat.ts:33-35 `return getCoreDependencies().sandbox`（claim#2）；
  站 4 = factory.ts:270-271 两 set 恰行；站 5 = injection.ts:42-50 claim
  硬错（throw 串逐字）。死码面：utils/status.tsx :28 常量折叠
  （`("external" as any) !== 'ant'` 恒真提前返）→ :30 getSandboxManager()
  不可达 ✓ + main.tsx:195 死 import（getSandboxManager 全文件恰 1 行 =
  import 行零调用）✓——boot 渲染活触点恰 LogoV2 一枚维持。
- **锚⑤ §1-1 修形面独立枚**：两 set :270-271 + 四 imports
  :103/:105/:108/:109 在场；factory.ts 内四名出现恰 = imports 四行 + 消费
  两行（:270/:271）——**唯 :270-271 消费**独立直证；
  armKernelInjectionGuard（:104 import）在 :296 getCoreDependencies 消费
  保留自洽（B' 不删 arm）。注释锚要求与 injection.ts:5-8 三 lane 拓扑明文
  一致。
- **锚⑥ §1-2 fail-closed 性质**：read 门 :64-71 未注入显式抛错
  （fail-fast）✓；:73「不注入 = DEFAULT_NOOP_SEAM 空实现，合法」明文恰
  单行 ✓；noopSeam 真消费者三文件行位逐字（log.ts:340/:343 +
  slowOperations.ts:122 + gitFilesystem.ts:609——实路径
  `src/kernel/utils/git/gitFilesystem.ts`）在 compose 先注下 read 序不变 ✓；
  守卫本体（claim :42-50 / armed reset :92-98）零触碰 ✓。
- **锚⑦ §1-3 行为恒等依据直证**：setKernelBootstrapState :58-61 **claim 先
  throw 后赋值**（:59 claim / :60 赋值）= 机械兜底「armed 产品序 factory
  port 从未生效」直证 ✓；injection.ts:5-8 拓扑明文「② headless 车道
  compose（全仓唯一装配点…保持单源）」= B' 回归 S3b 原设计意图依据在场 ✓；
  **getKernelBootstrapState 全 src 形扫零命中**（除本体）= §5-7 零产品消费
  者主张成立、机械兜底双重下无需降级 ✓；launcher.ts:20
  `compose.getCoreDependencies()` compose-first（:14 P0-1 同款注释）= 无
  factory-first 产品序旁路 ✓；bootstrapStatePort.ts:49 同一构造器导出 ✓
  （compose :239 与 factory :270 同引用）。
- **锚⑧ §1-4/§2-1 测试面**：kernel-state-seam.test.ts ④ factory 源文本
  断言恰 :170 + compose 断言 :172（实标题「④ 组合根注入点在场（三 lane
  拓扑 lane ①②，格 4a 静态面）」语义与折入版引述一致）——:170 翻转
  `not.toContain` + :172 保留预注册成立；injection-setonce.test.ts 白名单
  恰 :73-77（`grep -rl` 含 *.tsx 无扩展名盲区；三文件 offenders 滤表
  :76）→ 收紧恰二成立；**末位 armed 块 :83「armed 无退路，进程内终态」
  首 arm** = armed 互斥直证 → §2-1 腿 1/2 独立新测试文件落位显文**必要且
  充分** ✓；④ 标题措辞同步义务（腿 2 落位显文）必要。
- **锚⑨ §2-2 判据面**：R1 h3 × 矩阵 0.1.126/0.1.131/0.1.137（0.1.126 =
  窗首版行为化直证）+ h3 = gate §4-7 lane 显文已兑现的 onboarding-completed
  seeded 形现成基座 ✓；R2 h8 空 cfg 负对照 + **RED 即存活假说勘销改道呈裁
  义务**预注册（本波判据面暂停 f4 重裁）✓；G1 同探针成活 + REPL 首帧
  （Logo 在场 = 五站链断点直证）/ G2 h8 照旧 / G3 headless `-p` 非回归 /
  G4 载体单点翻绿 + 旧版腿不翻绿为预期（修形只在新载体，自洽）✓。判据面
  完整可判。
- **锚⑩ §2-3 Δ 预注册复核**：cli.js 变不预注符号（0.1.137 先例形）✓；
  三 web bundles 恒等——判词侧制品级直证：dist/web-contract/index.js
  （8,074B）/ dist/web-session-runtime/index.js（103,073B）/
  dist/web-session-runtime-execution/index.js（293,288B）三 pattern 枚计
  全 **0/0/0** ✓；cli.js 枚计 claimKernelInjectionSlot ×4 + 二次注入 ×1 +
  getKernelBootstrapNoopSeam ×3 = **8 = 审计枚计表逐字合**（初稿「计 1」
  行计窄口径勘正成立——枚计表口径显文义务兑现）；carrier/package version
  单行 + 两段式恰 1→恰 3 + fileCount 139 + 版本零嵌入 + @atlasharness
  字面账 1 维持 + 模板形 ×2 + carry-over 锚组 7 组——预注册完整可判 ✓。
- **锚⑪ §5 十自决复核成立**：B' 采 / C' 不采（装配面实质不相交）/ C''
  落池 / 守卫全强度（覆盖向量消灭非豁免）/ P0-1 保持 / S4 双车道保持 /
  noopSeam 缺省合法（非静默降级）/ 零消费者主张（锚⑦直证 + 审计④采认
  无需降级）/ h8 呈裁义务 / 测试随修两枚——十条全闭环；带账：0.1.138 =
  带 2 第四版，余 0.1.139 一版，0.1.139 后新鲜亲署，授权非跳门 ✓。
- **随件三则（零阻塞）**：
  1. **d3259e2e→v0.1.8 勘正**：§0-1「v0.1.10（Atlas-reveiw 审计 tag 直证）」
     差两格——tag target 4be921a4 commit message 本身即「P0-1 TUI 空回合
     修复」+ ancestor 直证；**收口文书引证以 v0.1.8 为准**（工单钉版不改，
     Main 核验/落码引用时勘正；§0-1 结论零影响）。
  2. **路径补全两处**：LogoV2 实路径 = `src/tui/components/LogoV2/LogoV2.tsx`
     （§0-3 引名省子目录段）；gitFilesystem 实路径 =
     `src/kernel/utils/git/gitFilesystem.ts`（§1-2 引名省 git/ 段）——同
     W-STUB-1 路径补全先例族，收口文书补全。
  3. **kernel-state-seam ④ 标题引述简写**：实标题「④ 组合根注入点在场（三
     lane 拓扑 lane ①②，格 4a 静态面）」（§2-1 落位显文引「组合根注入点在
     场（lane①②）」简写）——语义一致，Main 落码措辞同步时以实标题为准。
- **报裁项：无**。

**Verdict：PASS**（§0 两轮补勘定谳独立复核全合〔含 d3259e2e 判词门反证勘正
非阻〕+ 五站行位逐字 + B' 修形面独立枚无漏 + fail-closed 性质与行为恒等依据
直证 + 测试面落位显文必要充分 + 判据面完整含 h8 改道呈裁义务 + Δ 预注册
制品级直证〔三 bundles 0/0/0 + cli 枚计 8 合〕+ 十自决成立 + 带账带 2 第四版
核毕）。§3 波序照常——双门齐（审计回票已折 + 本 §8）→ f4 发双信号 → Main
落码（§1 spec + §1-4 + §2-1）→ f4 全量核验 → gate（§2-2/§2-3）→ 0.1.138
段 L（带 2 第四版，授权非跳门）→ T6 → 收口。

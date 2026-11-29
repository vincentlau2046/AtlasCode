# W-ISS-B 工单——#7 updater 面单源化+缓存回写 / #9 headless 拒绝可分辨 / #17 CHANGELOG 随件（0.1.134 候）

> 出处：排程单 `docs/2026-11-29-iss-wave-schedule.md` §1 W-ISS-B（GitHub
> issues #7/#9/#17，外部实验室报告 vs 0.1.127）。落码归 Main；e2e 判据；
> 双门 = Atlasweb-F4 审视 + Atlas-reveiw 审计。波前 §0 活码重核
> @ 2026-11-29 master `15cea8f1`（0.1.133 收口后树）。

## §0 活码重核（2026-11-29 @ `15cea8f1`）

| # | 面点 | 实勘 |
|---|---|---|
| 1 | **#7① 根因（TUI 面死区常量，真缺口）** | ① `UPDATE_PKG_SPEC = '@atlasharness/atlascode'` 硬编码 @ `src/tui/utils/updateCheck.ts:28`（消费 :39 `buildUpdateUpgradeCommand` → `npm install -g <spec>` + :171 `npm view <spec> version` 查 latest）；② MACRO 运行时 polyfill @ `src/tui/main.tsx:28–31`：`PACKAGE_URL: '@atlasharness/atlascode'` 硬编码（VERSION 已同源 `getVersion()` argv[1] 上行——同源先例在场，唯 PACKAGE_URL 未随）；③ MACRO.PACKAGE_URL 消费面 6 文件（行号审计点核精化）：autoUpdater.ts（:326 `npm view ${PACKAGE_URL}@<tag>` / :357 dist-tags / :449–450 install spec）+ localInstaller.ts（:119）+ doctorDiagnostic.ts（:221–222/:543–546）+ nativeInstaller/installer.ts（:1566–1568）+ AutoUpdater.tsx（:183）+ tui/cli/update.ts（:266–298/:391/:406；TUI update face，main.tsx :3252 `program.command('update').alias('upgrade')` 接线）——**@atlaswork 安装跑 TUI 面自动升级/doctor/install 流全部指向主面名**（镜像面遮蔽真缺口）。grep 口径（审计注记 5）：MACRO.PACKAGE_URL 全树 25 处/8 文件 = 6 消费 + main.tsx 定义 + updateCheck:27 注释；发布制品 0.1.133 cli.js 字面 `@atlasharness/atlascode` 3 处（spec + polyfill + identity），修后降 1 属必要非充分（双面对称腿主钉不受扰） |
| 2 | **#7① 勘正（bin 面已自识别——issue 前提部分过时）** | cli bin `update`/`update --check`（parse.ts :955–963 接线 → `src/cli/handlers/update.ts` updateHandler :253）**自 v0.1.0 起零硬编码**（commit 26faa1c0 2026-09-29 + 31f75bd4 2026-09-30，头注明文「自识别（零硬编码包名）：自 process.argv[1] realpath 向上找最近 package.json（含 name）= 包根」）：`--check` 走 `npmViewLatest(pkg.name)`（:279），全量走 `npmChannelUpdate(pkg.name)`（:301 → `npm install -g ${name}@latest`）——**@atlaswork 安装的 bin 面本就 in-place**。issue #7 的「channel regression 覆装死通道」预测对 bin 面不成立；「死通道 frozen at 0.1.126」前提亦过时（双组织 lockstep 自 2026-11-20 镜像纪律起每版双发，@atlasharness latest = @atlaswork latest = 0.1.133）。**issue #7 回帖候选须诚实登记此勘正**（收口随件拟）；报告者 grep 所见 UPDATE_PKG_SPEC 字面 = TUI 面常量，非 bin 面行为 |
| 3 | **#7② 缓存回写缺口（真缺口，双路径）** | `~/.atlas/update-check.json` 写方 = `UpdateCachePort`（`src/tui/utils/updateCheck.ts:78–81` 接口 + :99 `createDiskUpdateCache` + :129 `diskUpdateCache`）；读方 = statusline nudge（updateStore.ts :48 → `resolveLatestVersion` cache-first 24h TTL）。**cli updateHandler 两路径均零回写**：`--check` 支 `npmViewLatest` 查后不写（:279）；全量 npm/git 支升级成功后不写（:301/:302）——handlers/update.ts 全文件无 cache import（grep 直证）。后果：手动 update 后 nudge 状态陈旧 ≤24h 窗；issue 证据 2（2026-11-20 陈旧值存留）与代码合。TUI 面自身（resolveLatestVersion 过期重查支）有写缓存，缺口仅在 cli updateHandler 手动路径 |
| 4 | **#9 根因（result 面不可分辨，真缺口）** | `buildResultMessage` @ `src/cli/print.ts:1521–1549`（行号审计点核精化）：`subtype: loopResult.terminated ? 'success' : 'error_max_turns'` + `is_error: isError \|\| !loopResult.terminated`——权限拒绝不终止 loop → terminated true → **subtype success + is_error false + exit 0**（issue #9 三信号逐字）。拒绝裁定三点（既有流，样例锚非完备——收集点钉 wrapper 层见格 3）：headless ask→auto-deny（:1177「headless 无 prompt 路由：ask 决策转干净 auto-deny」）/ approvalChannel denied/expired/EOF→deny（:1304–1322，0.1.129 C1-b 通道）/ behavior==='deny'（:1349）。issue 复现 `--permission-prompts none` 命中 :1177 支。修形 = **additive 字段**（schedule 预注记：print/result 契约面；在树权威形见格 3） |
| 5 | **#17 一行缺件（真缺口）** | `package.json` `files: ["dist"]`（:10–12）→ CHANGELOG.md（repo 根在盘，实值 291,807 B——判词随件①）不入制品——round-trip 0.1.133 tgz 134 files 无 CHANGELOG（SRI/T6 双证）。issue 附带两面**不入本波**（登记面）：GitHub Releases 停 0.1.122（release notes 发布链 = Main 面另议）；0.1.129 `--approval-channel` `.hideHelp()`（opt-in 显文既有裁定，W-ISS-C 候再议） |
| 6 | 域界（BR-8 红线） | `src/shared/identity.ts:21` `PACKAGE_NAME = '@atlasharness/atlascode'` = **品牌串单一事实源**（UA 品牌 BR-8 面，0.1.21 收口）——**本波不动**（品牌面 vs 更新面语义分立；修形只换更新/安装/doctor 面的目标名派生源，UA/品牌串零变） |
| 7 | 载体面 | 修形触 `src/tui/main.tsx`（polyfill）+ `src/tui/utils/updateCheck.ts`（spec 派生）+ `src/cli/handlers/update.ts`（回写）+ `src/cli/print.ts`（result 字段）+ `package.json`（files 行）→ **cli.js 变 = 打包面 → 0.1.134 候（带 1 末版）**；runtime/execution 恒等预期；fileCount 134→135（#17）Δ 预注册 |

## §1 格与范围

- **格 1（#7① 更新面单源化，窄形）**：TUI 面更新/安装目标名改**自识别派生**
  ——polyfill `PACKAGE_URL` 值 = 安装根 package.json name（`resolvePackageRoot`
  同源解析，dev 态命中 repo 包根）＋ `UPDATE_PKG_SPEC` 同源化（派生自同一
  安装根 name，消 :28 字面）。回落形预注册：解析失败（无包根祖先）回落
  identity `PACKAGE_NAME`（dev/异常态保守回落，行为面显文）。**域界**：
  identity.ts 品牌串零触（§0-6）；`UPDATE_NPM_REGISTRY` 常量不动（双 org 同
  registry）；in-place 语义 = 装哪个 org 升哪个 org（用户双组织裁定延伸：
  本地测试统一走 @atlaswork 面 → @atlaswork 安装自升 @atlaswork）。
  落位裁量归 Main（resolvePackageRoot 现居 cli/handlers；若 tui 面导入
  跨域可提升 util 或内联同源 walk，判据只钉行为面）。
- **格 2（#7② update 面缓存回写）**：cli updateHandler 两支回写——
  `--check` 支 live 查询成功后 `cache.write({latest, checkedAtMs})`；全量
  支升级成功后回写（`{latest: <升级后版本或 null>, checkedAtMs: now}`——
  形面归 Main 落码裁量，判据钉「回写发生 + 内容自洽」）。失败支不写
  （fail 静默现状维持）。port 复用 `UpdateCachePort`（注入形判据，unit
  零真盘）。
- **格 3（#9 additive `permission_denials` result 字段；审计必改 1 折入
  = 在树权威契约形）**：result 消息 `permission_denials` 字段——**形面
  按在树唯一权威** `src/kernel/entrypoints/sdk/coreSchemas.ts:1460–1466`
  `SDKPermissionDenialSchema`：元素 = `{tool_name, tool_use_id,
  tool_input}`（snake_case 三元组）+ `reason` 附加键（zod 默认 strip
  未知键不破 parse；取既有 {allowed:false, reason} 面）；**字段恒在**
  （SDKResultSuccessSchema/ErrorSchema :1480/:1503 已声明必在——零拒绝
  形 = `[]`，非缺席）。收集点 = print.ts checkPermission wrapper 层
  `verdict.allowed === false` 全量记账（审计建议 3：三拒绝源 :1177/
  :1304–1322/:1349 为样例锚非完备枚举——直拒面 wrapper 层收口防漏）；
  可行性已核（审计实证）：PermissionGate 第三参 `callContext`（含
  toolUseId）在 `src/engine/pipeline/toolExecution.ts`:100–107 类型 + :545 实传，
  print.ts:1294 wrapper 现形 2 参丢弃第三参——修形 = wrapper 接第三参 +
  `tool_use_id` 取 `callContext?.toolUseId`（缺省回落 `''` 显文钉值防
  unit 歧义）+ `tool_input` = 既有 input（实路径 =
  `src/engine/pipeline/toolExecution.ts`——判词随件③ 前缀）。既有字段
  （subtype/is_error/exit/usage/…）**逐字零变**（additive-only；在树
  schema 权威 = CC SDK result 面同形，免固化迁移成本——出稿版
  `{toolName, reason}` + 缺席形与权威两处相悖，撤回改采，§5 自决 3）。
- **格 4（#17 files 一行）**：`package.json` `files: ["dist", "CHANGELOG.md"]`
  ——fileCount 134→135 Δ 预注册；CHANGELOG.md 入制品根。
- **格 5（非目标，防扩格）**：identity.ts 品牌串/UA 面（BR-8，零触）；
  auto-updater 策略行为（nudge 频次/TTL/opt-in 门，零触——只换目标名）；
  update 双通道语义（git/npm 支行为，零触）；#9 exit code/subtype 语义
  （零触，additive-only）；GitHub Releases 发布链（另面登记）；hideHelp
  面（登记）；issue #7 「死通道」前提（勘正登记不修——双 org lockstep
  现状即正确）。

## §2 判据格（RED 先行）

1. **RED（0.1.133 制品级）**：① 双面直证——main-face 制品树 `node
   dist/cli.js`（包根 name=@atlasharness）TUI 面消费 `@atlasharness` 字面
   在场（dist grep `UPDATE_PKG_SPEC = "@atlasharness/atlascode"` +
   polyfill 字面）；**mirror-face 制品树（包根 name=@atlaswork）同样指向
   @atlasharness = 遮蔽直证**；② `update --check` 后 update-check.json
   无回写（前照后照）；③ `-p --permission-prompts none` + 工具需批
   prompt → result 事件**无** `permission_denials` 字段 + subtype success
   + exit 0（issue 三信号复现）；④ tgz 无 CHANGELOG.md。
2. **GREEN（0.1.134 制品级 + unit 判别）**：① **双面对称判据**（本波判据
   主钉）：main-face 树（name=@atlasharness）→ 更新/安装目标
   `@atlasharness/atlascode`；mirror-face 树（name=@atlaswork）→ 目标
   `@atlaswork/atlascode`（镜像纪律下同 tgz 仅 name 行异 → 派生自然分叉
   = 零镜像特判直证）；dev 树回落形显文；② `update --check` live 成功后
   update-check.json 回写（前照后变 + 内容自洽 latest/checkedAtMs；
   **联网面预注册**（审计建议 2②：registry 依赖 + cache path =
   getAtlasConfigHomeDir → 隔离 HOME $HOME 前照后照路径））；全量支 unit
   判别（注入 cache port spy + 注入 updater）；③ 拒绝路径 result 含
   `permission_denials` ≥1 元素 + **元素 zod 子校验
   `SDKPermissionDenialSchema.array().parse(...)` 通过** + 零拒绝形 =
   **`[]` 恒在在场** + 既有字段逐字对照 0.1.133 恒等（审计必改 1 折形）；
   **`reason` 断言钉 emit/raw-JSON 面**（判词随件② strip 语义显文钉：
   zod 默认 strip → parse 产物无 reason 非缺陷，防 GREEN 判读在 parse
   产物找 reason 误判）；
   **`-p` 拒绝路径判据环境预注册**（审计建议 2①：真引擎探针 seed/模型/
   网关来源显文——W-FC-2 真引擎探针先例，现役 settings 探针 glm-5；无
   模型环境不可复现面登记）；④ tgz 含 CHANGELOG.md + fileCount 135。
3. **Δ 账预注册**：cli.js 变（预期；首差面归 Main 落码后 f4 锚实勘）；
   runtime/execution 恒等预期；carrier json 恰 version 单行（bundles 恒
   等形特例延续）；**fileCount 134→135**；manifest = version 行 + files
   行两行 diff。
4. **段 L 自洽腿 + T6**：0.1.134 registry 直拉谓词 + 载体对账（W-FC-4
   常态化形）；**双 org 行为对称腿**（mirror-face 树探针 = 格 2-① 判据
   制品级延伸，e2e 判定单预注册）。

## §3 修形定形（落码归 Main）

- **候选 A（采）**：格 1 自识别窄形（resolvePackageRoot 同源/等价 walk，
  polyfill 求值序不变量 §0-1 显文：polyfill 系普通语句 ESM import 提升
  后执行——消费点均运行时读，加载期读 MACRO 的模块禁增）+ 格 2 回写
  （port 注入）+ 格 3 additive 字段（在树权威形：三元组 + 恒在 `[]`）
  + 格 4 files 行。五面单 gate 单载体。
- **候选 B（弃）**：双 org registry 探测（查两 org 择新）——网络面扩张 +
  in-place 语义破 + 镜像纪律对冲；弃。
- **候选 C（弃）**：#9 exit code/subtype 语义变更（blocked→error 类）——
  契约破坏面（additive-only 红线，CC 相容），弃；如用户后续要硬信号，
  独立波另议（契约变更需呈批）。

## §4 信号面

双门齐 → 双信号（Main 落码格 1–4 / e2e 判据 §2 四格）→ gate → **0.1.134
段 L**（带 1 末版，授权非跳门）→ 锚实勘（f4）→ T6 载体对账（含双 org
行为对称腿）→ 收口（排程 §5 翻转 + issue #7/#9/#17 回帖候选——#7 候选
含 §0-2 勘正显文）。

## §5 审视记录（f4 逐点，2026-11-29）

- **自决 1（#7 域勘正第三例）**：§0-2 勘正——bin 面自 v0.1.0 自识别，
  issue「死通道/覆装」前提对 bin 面不成立（W-FC-2/3 域勘正先例同形）；
  修形面收窄为 TUI 面单源化 + 回写，真缺口两件；回帖候选诚实登记勘正。
- **自决 2（判据主钉 = 双面对称）**：镜像纪律（同 tgz 仅 name 行异）使
  「自识别派生」可在制品级双面对称直证——main-face 树 @atlasharness ∥
  mirror-face 树 @atlaswork，零特判零分支；比单面 grep 强一阶（字面消失
  只证 dead 常量移除，不证派生正确）。
- **自决 3（格 3 形面——审计必改 1 折入撤回改采）**：出稿版拟
  `{toolName, reason}` + 零拒绝缺席形（自引「最小 wire 面 + usage 缺席形
  先例同构」）——**撤回**：在树唯一权威 `SDKPermissionDenialSchema`
  （coreSchemas.ts:1460–1466 snake_case 三元组）+ SDKResultSuccess/Error
  Schema :1480/:1503 已声明 `permission_denials` 恒在必填（零拒绝 = `[]`）
  + CC SDK result 面同形——按出稿版落码将固化 SDK 适配迁移成本（审计可
  行性同核：PermissionGate 第三参 callContext 在场，wrapper 接参即达，
  零扩 engine）。折形 = 权威三元组 + reason 附加键 + 恒在 `[]` 形。
- **自决 4（polyfill 求值序不变量）**：§0-1 显文随件格 1——PACKAGE_URL
  派生须守 main.tsx 现行求值序不变量（ESM import 提升后执行；消费点运行
  时读）；加载期读 MACRO 的模块若存在则该点改直接 import（Main 落码裁量，
  判据面 = 行为）。
- **自决 5（fileCount Δ）**：134→135 预注册（#17 入件）；unpackedSize
  Δ = CHANGELOG.md 字节数量级（实值 291,807 B——判词随件①），非 +190B
  形——T6 判读勿套 W-ISS-A 值。
- **自决 6（带账）**：0.1.134 = 带 1 末版（带状账边界：0.1.135 起带 2，
  W-ISS-C 波前再核亲署转述）。
- **自决 7（审计建议 2/3 折入）**：② 判据环境两预注册（`-p` 拒绝路径真
  引擎探针 seed/模型/网关显文 + `update --check` live 联网面/隔离 HOME
  路径）；③ 收集点完备性——钉 wrapper 层 `verdict.allowed===false` 全量
  记账，三源降样例锚（直拒面防漏）。审计注记 4（print result 与 SDK
  schema 整体偏差——duration_ms/stop_reason/modelUsage 等缺席 + `as
  SDKMessage` cast 绕过）→ **挂账池 ⑪** 独立候选，本波零扩；注记 5
  grep 口径 + 注记 6 行号微差随件 §0 精化。
- **报裁项：无**（七项全自决闭环；候选 C 附带显文：#9 硬信号语义若用户
  后续要求，独立波呈批）。

## §6 验收件

RED 确认 + GREEN 判定单（e2e，四格）+ 0.1.134 段 L 全链 + 锚实勘（f4）+
T6 载体对账（双 org 对称腿）+ 排程 §5 翻转 + 收口文书（含 issue
#7/#9/#17 回帖候选三件，#7 含勘正显文）。

## §7 审计采记（Atlas-reveiw 回票 @07a9ddbc，2026-11-29 折入）

- **总判**：方向 PASS + 必改 1 + 建议 2/3 + 注记 3；活码复证全过（四同值
  07a9ddbc 三远端；#7 勘正逐点核真含今日 registry 双 org latest 均
  0.1.133；真缺口行号逐一核真；BR-8/approval-channel 双红线 PASS；双面
  对称主钉可行）。
- **必改 1（已折 §1 格 3 + §2-2③ + §5 自决 3 撤回改采）**：格 3 形面与
  在树权威契约两处相悖——`SDKPermissionDenialSchema`（coreSchemas.ts
  :1460–1466）三元组 snake_case + SDKResultSuccess/ErrorSchema
  （:1480/:1503）`permission_denials` 恒在必填（零拒绝 = `[]`）；出稿版
  `{toolName, reason}` + 缺席形撤回；可行性审计实证（PermissionGate
  callContext 第三参 toolExecution.ts:100–107/:545 + print.ts:1294
  wrapper 2 参丢弃——接参即达零扩 engine）；「若 Main 认为必须偏离
  schema 须显文呈批契约变更，不得默默发明形」采为准绳。
- **建议 2（已折 §2-2②③）**：判据环境两预注册（`-p` 真引擎探针 seed/
  模型/网关——W-FC-2 先例 + 现役 glm-5；`update --check` live 联网面 +
  隔离 HOME cache path）。
- **建议 3（已折 §1 格 3 + §0-4）**：收集点 = wrapper 层
  `verdict.allowed===false` 全量记账；三源 = 样例锚非完备枚举（直拒面
  防漏）。
- **注记 4 → 挂账池 ⑪**：print result 与 SDK schema 整体偏差
  （duration_ms/duration_api_ms/stop_reason/modelUsage 缺席 + `as
  SDKMessage` cast 绕过）独立候选，本波零扩。
- **注记 5（已折 §0-1）**：grep 口径 25 处/8 文件（6 消费 + 定义 + 注释）；
  制品字面 3 处 → 修后降 1 必要非充分。
- **注记 6（已折 §0-4）**：buildResultMessage :1521–1549 行号精化。
- 处置留痕毕 → 审计点核候；判词门并行在途，双门齐才双信号。

## §8 判词侧审视（Atlasweb-F4，2026-11-30）

对象 = 在盘终版 @ d89d83cd（07a9ddbc 出稿 → a9171e70 审计折入 → d89d83cd
点核顺修；判词门对折入后终版判）。方法 = 活码独立实勘（源级逐行 + grep
全档）+ 审计四实证独立复核（判词门不背书门）+ 判据面/格界/带账核。

- **锚① §0-1 活码实勘全成立**：`UPDATE_PKG_SPEC` :28 字面 +
  `buildUpdateUpgradeCommand` :39 + defaultFetchLatest `npm view` :171
  逐行实读；polyfill main.tsx:28–31 `PACKAGE_URL` 字面（VERSION 已同源
  `getVersion()`；:24–26 求值序不变量在码注释与自决 4 同形互证）；消费面
  grep 全档恰 6 文件（autoUpdater 4 点 / localInstaller :119 /
  doctorDiagnostic 4 点 / nativeInstaller/installer :1566–1568 /
  AutoUpdater.tsx :183 / tui/cli/update.ts 8 点）+ main.tsx:3252
  update/upgrade 接线在场。伴生直证：updateCheck.ts:27 码注自称「与
  MACRO.PACKAGE_URL 同源」而实为两处独立硬编码字面——注释即缺口自供状。
- **锚② §0-2 勘正独立复核成立（issue #7 前提对 bin 面不成立）**：
  26faa1c0 原始 handlers/update.ts（154 行）即 argv[1] 安装根自识别
  （.git+package.json 祖先 walk），全文件零 @atlasharness/atlaswork 字面
  （grep 无命中）；31f75bd4 = 双通道扩展 + 「自识别（零硬编码包名）」头注
  + npm 面 pkg.name 参数化（npmViewLatest :164 定义/:279 调用、
  npmChannelUpdate :226 定义/:301 调用，全走 pkg.name）；parse.ts 惰性
  接线在场。勘正成立。
- **锚③ §0-3 回写缺口 grep 直证**：handlers/update.ts 全文件
  cache/UpdateCache/update-check/updateStore 零命中（回写零在）；
  UpdateCachePort :79–82 + createDiskUpdateCache :99 + diskUpdateCache
  :129 在场；读方 updateStore.ts（StatusLine/segments）:48
  resolveLatestVersion（diskUpdateCache 缺省）实读。格 2 有据。
- **锚④ §0-4 三信号代码级成立**：buildResultMessage（:1521–1549 注记 6
  精化形）`subtype: terminated ? 'success' : 'error_max_turns'` +
  `is_error: isError || !terminated`——拒绝不终止 loop → success + exit 0
  直证；三拒绝源 :1177（headless auto-deny 码注逐字）/:1304–1322
  （approvalChannel denied/expired → `{allowed:false, reason:'approval
  denied'|'approval expired'}` 字面）/:1349（behavior deny →
  decision.message）——reason 形三点全在场；`as SDKMessage` cast 在场；
  `--permission-prompts none` flag 在场（parse.ts :701，0.1.59 C9-3）=
  RED ③ 前提成立。
- **锚⑤ §0-5/§0-6 实证**：package.json `files: ["dist"]` :10–12；
  CHANGELOG.md 在盘实值 **291,807 B**（工单 ~289KB → 随件① 实值微勘，
  T6 unpackedSize Δ 判读用实值）；identity.ts:21 PACKAGE_NAME 品牌串 =
  本波零触（BR-8）。
- **锚⑥ 审计四实证独立复核（四点全核真）**：①
  `SDKPermissionDenialSchema` coreSchemas.ts:1460–1466 snake_case 三元组
  `{tool_name, tool_use_id, tool_input}` 逐行；②
  SDKResultSuccess/ErrorSchema 两处 `permission_denials: z.array(...)`
  **恒在必填**（非 optional）——恒在 `[]` 形有权威；③ PermissionGate
  三参签名 + `PermissionCallContext {toolUseId?}` 在
  `src/engine/pipeline/toolExecution.ts:100–107`（审计引文缺 engine/
  前缀，行号正确——随件③）；:545 实传 `{toolUseId: tu.id,
  assistantMessage}` 在场；④ print.ts:1294 checkPermission wrapper 现形
  2 参 `(tool, input)` 丢第三参——接参即达实证。折形采认：在树权威形
  优于出稿缺席形（免固化 SDK 适配迁移成本 + 恒在必填本为权威现状）。
- **锚⑦ 判据面采认**：主钉双面对称腿成立性复核——镜像纪律（同 tgz 仅
  name 行异）使自识别派生可在制品级对称直证，强于字面消失 grep（自决
  2）；GREEN ③ 折形后 zod 子校验断言与 reason 附加键 strip 语义相容
  （zod 默认 strip = parse 通过不破）；RED 四腿 / GREEN 四腿 / Δ 预注册
  （fileCount 134→135 + manifest 两行 + unpackedSize Δ 量级随件①）/
  判据环境两预注册（真引擎探针 + 隔离 HOME）——判定单形完整可判；格 1
  回落形（identity PACKAGE_NAME）与 doctorDiagnostic/installer
  `!== 'atlas'` 守卫相容核真（回落值过守卫，行为面零分支新增）。
- **锚⑧ 格界/候选/非目标**：格 5 六项防扩格逐点核（identity 品牌串/
  策略行为/双通道语义/#9 语义/GitHub Releases/hideHelp）与 0.1.21 BR-8
  收口、W-ISS-C 登记面一致；候选 B/C 弃理由技术面成立；候选 C 附带显文
  （#9 硬信号独立波呈批）在案。
- **锚⑨ 带账 + §5 自决**：0.1.134 = 带 1 末版（l4 账 130–133 已耗余
  134 一版）；0.1.135 起带 2，W-ISS-C 波前再核亲署转述（自决 6 吻合）；
  自决 1/2/4/5/6/7 复核成立，自决 3 撤回改采复核成立（见锚⑥）。
- **报裁项：无**。

**随件（三则，零阻塞）**：

1. **实值微勘**：CHANGELOG.md = 291,807 B（≈285 KiB）——§0-5/自决 5
   「~289KB」改实值引用；T6 unpackedSize Δ 判读锚用实值。
2. **reason strip 语义显文（判读防误判钉）**：格 3 `reason` 附加键不在
   `SDKPermissionDenialSchema` 三元组内——zod 默认 strip = emit/raw-JSON
   消费者可达、权威 parse 消费者被 strip（reason 不存续于 parse 面）。
   本波采 emit 面附加键可接受（#9 核心 ask = headless 可分辨，三元组已
   达；reason 主消费 = raw 调试面）；要求落码/收口显文一句钉语义 +
   判定单断言钉 emit 面（防 GREEN 判读在 parse 产物上找 reason 误判）。
   若后续要 reason 过权威 parse 面 = SDKPermissionDenialSchema 增
   optional reason 键（additive 契约面，须显文呈批）——登记不排。
3. **引文路径微差**：审计/工单「pipeline/toolExecution.ts」实路径 =
   `src/engine/pipeline/toolExecution.ts`（行号 :100–107/:545 正确）——
   收口文书引证时补前缀。

**Verdict：PASS**（双门齐 → 双信号可发；0.1.134 = 带 1 末版，授权非跳
门）。

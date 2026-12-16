# W-MODELCFG-1 @0.1.148 工单——AtlasWeb 生效模型配置契约实施波 v1

> **v1.2 折入账（2026-12-17）**：审计方向 PASS + 必改 2 + 折入点 4 + 建议 2 全折入——
> **必改 1** = 契约锚快照落仓 `docs/contracts/atlasweb-model-config-contract-v1-snapshot.md`
> （PR #41 @e5f6e24a 逐字快照 + provenance 头注；审计 lane 三通道不可达系其查
> AtlasWeb 仓，PR #41 实在 AtlasCode 仓——快照落仓双保险，合并后转历史参照）；
> **必改 2** = §0 两处勘正（availableModels = aliases.ts:18-25 模型 ID/家族别名
> **allowlist** 实况——f4 一手复验；providers models[].name = 未类型化 passthrough
> best-effort 读，非类型化 schema 背书）；**折入点 4** = §2 补腿 5 条（失败 result
> 两形 / flag 约束 / consumer fixture / scenario×leg 矩阵 / null decision table
> 显文）；**建议 2** = M1 bootstrap scope 预声明 + §6 跨仓通知增两项。折入核对 =
> Atlas-reveiw（按快照逐条核引用保真度方闭）。

> 性质：跨仓契约实施波（PR #41 `docs/atlasweb-model-config-contract.md` 契约 v1
> @e5f6e24a 为需求锚；head 分支 codex/web-model-config-contract）。
> 授权面：0.1.148 ∈ pre-0150 带状授权（0.1.141–0.1.149，Main 直接执行）。
> 分工：落码 = Main；gate = e2e lane；工单/判据/核验 = f4；审计 = Atlas-reveiw。
> 契约自钉 release gate = **全 gate**（公开 CLI + wire 变更，非 light gate）。

## §0 活码重核（f4 一手核对，2026-12-17 @7e910743 + PR head e5f6e24a）

契约 5 点钉清状态（PR diff 一手全读）：
1. **入口** ✓：`atlas models resolve --json --schema-version 1 [--ref <model-ref>]`；
   stdout 恰一个 UTF-8 JSON + newline（零 banner/prompt/诊断行）；exit 0 = 产出 v1
   响应（含模型不可用形）、exit 2 = 参数无效或版本不支持、exit 1 = 查询自身失败、
   非零 exit 空 stdout；host 侧吃 stderr 不转发浏览器。
2. **授权** ✓：AtlasWeb host 鉴权 + 授权 workspace ID + 解析目录 → CLI 从 working
   directory 取 workspace；Web 授权不建立 AtlasCode trust；AtlasCode 按自身
   trust/policy（含忽略不可信 project config 与执行同判）；trust 无法非交互判定 →
   `workspace_untrusted`。
3. **枚举预注册** ✓：Source 6 值（builtin/user/project/local/environment/policy）、
   ReasonCode 5 值（model_not_configured/unknown_model/policy_denied/
   workspace_untrusted/configuration_invalid）、CredentialStatus 4 值
   (unverified/missing/invalid/verified) + null 语义 + 增值或改义 = 新协商版本。
4. **兼容** ✓：`--model-metadata-version 1` 显式 opt-in（未认版本 task 前失败、
   flag 要求 stream-json）；现有 terminal result **只加一个字段**
   `modelMetadata { schemaVersion, requestedRef, observedRefs, fallback }`（含失败
   result 路径）；**零新 event kind**；legacy 调用保留全部现有 kind/字段/类型/语义；
   无 flag 的严格消费者与 result fixtures 回归；opt-in result 形预注册。
5. **验收** ✓：全 release gate；resolution vs 真实执行一致性、user/project 优先、
   env 覆盖、别名、policy 拒绝、trust、无效配置、缺省、known/unverified 凭证、
   opt-in 成败 result、fallback、legacy 严格解码、脱敏；**探针证明查询不触推理与
   hooks**；CLI consumer fixture + 发布 npm 版本记录。

代码事实锚（一手）：
- **`atlas models` 非现役子命令**：parse.ts/main.tsx 零注册；`models --help` 落主
  help；headless 直调 `atlas models resolve --json` 现 = commander unknown option
  拦截（'--json' 未注册）——无 --json 时同 setup-token 反事实形（word-leading
  'models' 不在 cli.ts:63-77 五族清单 → prompt 消费）。**新子命令牵三处**：cli
  公共域 parse.ts 注册 + TUI main.tsx commander 注册 + **cli.ts word-leading 路由
  勘定**（parse.ts 注册后 main() 直调可分发，是否仍需入清单按实施勘定——S3 波
  教训：路由行为必须实跑判别，禁推断）。
- **resolver**：resolveModelRefStrict（roles.ts:223）/resolveModel（:247）在案；
  `getRoleConfig` 三源链（per-role env → per-role settings）+ providers 表；
  **roles.ts 无配置层 provenance 标记**（现仅 endpointConfigSource 注入机制）——
  Source 枚举需 resolver 扩展返回（契约 :「Build provenance into the shared
  resolver if necessary. Do not infer provenance from file existence」）。
- **credentialStatus**：AtlasCode 现无 credential 状态存储；verifyKey
  （modelprovider.ts:1245）为即时校验路径（结果不入缓存）。'verified'/'invalid'
  依契约需「同 credential+endpoint 的既有权威结果」。
- **result 面**：现 stream-json terminal result 无 observed/actual model 字段——
  observedRefs 埋点新建（契约 :「Never infer from configured default or argument
  alone」——须执行路径 runtime 确认点，如 response 的 model 回报）。
- **availableModels ≠ choices 集合**（v1.2 勘正，审计 A + f4 一手复验
  aliases.ts:14-25）：settings.availableModels 实况 = **模型 ID/家族别名
  allowlist**——'premium' 等三家族别名（MODEL_FAMILY_ALIASES）在列 = 该池整池
  放行 wildcard；具体 model ID 条目 = 精确放行；schema `z.any()` 未定型
  （kernel/settings/types.ts + engine/config/types.ts 双处）。排除它作 choices
  来源仍成立（allowlist 放行语义与「可选集」不同构 + 未定型 + 家族别名非
  canonical ref），但它**部分可用**（经 aliases 展开可得候选池）——实施面若以之
  为来源须先过 allowlist→池展开→canonical 三步，语义不合直接弃用为宜。
- **displayName**（v1.2 勘正，审计 B）：providers 表 `models[].name` 为**未类型化
  passthrough 字段**（providers = `z.record(z.string(), z.any())`，全仓无
  models[].name 类型化 schema）——`name ?? ref` = best-effort 读，M6 须如实标注
  取值面（或收进 M2/M6 定义读法），禁以「schema 已有」背书。
- **载体 Δ 预估**：新 subcommand（cli.js 增）+ result additive 字段（execution/
  runtime bundle Δ）→ 载体面 Δ 预注册 + SRI 对账。

## §1 波范围

| # | 项 | 落点（预估） |
|---|---|---|
| M1 | `atlas models resolve` 子命令（--json/--schema-version/--ref；stdout JSON；exit 0/1/2）。**设计注记（v1.2）**：查询路径须预声明 bootstrap scope 绕过/门控——正常 CLI 启动含 SessionStart hooks/ATLAS.md 发现/profile 写，resolve 只读路径不得触发（leg 5 判别 + 修形方向预注册） | src/cli/parse.ts + src/tui/main.tsx 双 parser + handler + cli.ts 路由勘定 |
| M2 | resolver provenance 扩展（Source 层标记随解析返回；禁文件存在性推断） | src/modelprovider/roles.ts + modelprovider.ts |
| M3 | credentialStatus（**v1.1 已裁最小形**：仅产 unverified/missing；missing 确定证据边界见 §5） | src/modelprovider/ |
| M4 | 执行元数据：--model-metadata-version 1 + result.modelMetadata + observedRefs 埋点 + fallback 三值 | src/cli/print.ts + engine 执行路径 |
| M5 | 脱敏层：查询输出仅契约声明字段（零凭证/配置文档/raw env/file path/raw 诊断） | M1 handler 内 |
| M6 | 公开 schema 预注册文档（QueryResponse/ModelMetadata 全形 + 枚举表冻结 + 版本协商条款）+ **v1.2 增补四显文**：① null decision table（每字段 null/缺省/空三元语义表——reasonCode null = 通过检查已钉；requestedRef null = 无显式参数已钉；observedRefs [] = 零确认已钉；其余字段逐一定形）② policy 过滤形 = **不列出**（非「列出+denied」）③ choices 与 resolve 路径一致性边界（env 覆盖 providers 表外 ref 形）④ displayName best-effort 读法。**契约锚 = 快照 `docs/contracts/atlasweb-model-config-contract-v1-snapshot.md`（@e5f6e24a 逐字）互引** | docs/model-config-schema-v1.md（新）+ PR #41 契约互引 |
| M7 | 文档面：README/AGENT 补 `atlas models resolve`（含对外呈现 @atlaswork 形） | README.md + AGENT.md |

## §2 判据面预注册

1. **枚举冻结**：Source/ReasonCode/CredentialStatus 值集 = 契约 v1 字面；实现内
   单一常量源（禁散落字符串字面）+ 单测锁枚举表（增值/改义即红）。
2. **兼容 additive 钉形**：无 `--model-metadata-version` 时 result **字节级不含**
   modelMetadata 键（严格消费者 fixtures 回归 + 现有 result 快照对拍）；有 flag 时
   仅增 modelMetadata 一键（其余字段零变）；零新 event kind（事件流 kind 集合
   前后对拍恒等）。
3. **exit 码判别**：0（含不可用形）/1（查询失败）/2（坏参数/坏版本）三分 + 非零
   exit stdout 空 + stdout 恰一 JSON + newline（无多余行）。
4. **脱敏判别**：响应 JSON 全字段白名单对拍（零计划外键）+ 凭证/config-doc/env
   值/file-path 子串零泄漏 grep 腿（seeded settings 含已知哨兵值）。
5. **零副作用探针**：查询过程 inference 调用计数 = 0 + hooks 触发计数 = 0 +
   配置零写入（HOME seeded 前后快照）+ 零网络（credential 探测禁网判别）。
5b. **credentialStatus 判别（v1.1 裁定形）**：missing 确定证据负控——seeded 配置
   含凭据但未验证 → 必产 `unverified` 非 `missing`；零凭据形 → `missing`；
   schema 冻结表四值齐备（运行时路径仅两值可达，冻结表单测锁全四值）。
6. **resolver 一致性**：查询解析 vs 真实执行解析同 ref 同判（含 env 覆盖/policy/
   别名归一/canonical ref）；alias → canonical 判别（别名入、canonical 出）。
7. **trust 判别**：不可信 workspace（untrusted project config 场景）→
   `workspace_untrusted`；与执行路径同判（同 fixture 两面对拍）。
8. **legacy 回归**：现有 stream-json 严格消费者 + result fixtures 无 flag 全绿。
9. **失败 result 路径（v1.2 补腿 a）**：task 失败/取消达 terminal result 的两形——
   无 flag 字节不含 modelMetadata、有 flag 含（契约「including execution failure
   results」直译）。
10. **flag 约束腿（v1.2 补腿 b）**：`--model-metadata-version 1` 缺 stream-json →
    task 前失败 + 未知版本号 task 前失败（exit 形两腿，契约两钉）。
11. **consumer fixture 腿（v1.2 补腿 c）**：npm 试装消费 fixture 对 M6 schema 校验
    （契约「CLI consumer fixture」直译）。
12. **scenario×leg 矩阵显式化（v1.2 补腿 d）**：契约验收场景清单（user/project
    优先、env 覆盖、别名、policy 拒绝、trust、无效配置、缺省、known/unverified
    凭证、opt-in 成败、fallback、legacy 严格解码、脱敏）逐格映射到腿号，零孤儿
    场景（legs 6/7 现覆盖部分，余格显式落位）。

## §3 确定账预注册

1. bun 全仓基线（开工时 master tip 先测后改）±0；有向 delta 通道照 §3-1 既例
   （列名报备）。
2. help 快照白名单：Commands 区 + `models` 行（新增）+ `models resolve --help`
   子 help 形；其余逐字节恒等（S1/S2/S3 波形）。
3. 载体面 Δ：cli.js/runtime/execution sha256 Δ 预注册（新 subcommand + 埋点）；
   SRI 对账四值。
4. 双 parser 一致性：`atlas models resolve --help` 与 headless 形同判（双 parser
   漂移防线——W-DOC-1 教训）。

## §4 gate 形（契约自钉全 gate）

bun 全仓 + tsc + lint 既有账 + help 快照白名单 + §2 判据全腿 + 载体 Δ 对账 +
判定单落盘 user-e2e/reports/（硬要求）+ 双 counter（gate runner + f4 实物核）+
round-trip 实拉核。发布面含公开 schema 文档随包外仓面（docs/ 不随 npm 包，
registry 可读性经仓库）。

## §5 审视记录

**credentialStatus 裁定（用户 2026-12-17 亲裁，v1.1 折入）——最小形**：
0.1.148 首版 AtlasCode 仅产 `unverified`/`missing` 两值；v1 schema 冻结四值
（AtlasWeb 首次接入即接受四值）；后续启用 `verified`/`invalid` 在语义与字段形状
保持一致前提下**无需升级协议版本**。两条边界钉进裁决：
- **边界 1（missing 确定证据）**：仅当 AtlasCode 能确定当前模型**没有任何适用
  凭据**时才返回 `missing`；配置了凭据但尚未验证、或查询无法确认凭据来源时 →
  `unverified`。AtlasWeb 可提示用户检查凭据；模型是否可选仍由配置与策略判定。
- **边界 2（验收覆盖四值）**：AtlasCode 侧测试确认查询只读且零联网、首版仅实测
  两值产出；schema 冻结表四值齐备（AtlasWeb 侧以契约样例覆盖四值解析，保障未来
  启用余两值时旧版 Web 正确解析展示——对端职责，§7-c）。
- verifyKey 缓存与 settings 状态持久化**后置**（候后续波，届时一并定状态有效期
  + 凭据轮换/端点变更失效规则）；0.1.148 先交付可信模型列表与选择能力。

自决点（f4 提案，实施面可复核后执行）：
- **choices 集合定义**：提案 = 三角色池 ref 并集（getRoleModels ×3 展开去重、
  aliases 归 canonical）+ policy 禁披露过滤；displayName = providers 表
  models[].name ?? ref。禁用 settings.availableModels（现为角色别名数组，语义
  不符）。实施面勘定后回票报备。
- **requested 语义**：--ref 提供时 requested 必在（含 unknown/denied 形）——
  契约已钉，实现直译。

## §6 段 L 形

0.1.148 ∈ pre-0150 带内 Main 直接执行：bump → 双 org publish（--registry 官方源
./ 前缀）→ tag v0.1.148 双远端 → SRI docs/sri/v0.1.148.md → round-trip 归 f4 →
跨仓通知 AtlasWeb（契约发布版本 + schema 文档落点 + **契约快照落点
docs/contracts/atlasweb-model-config-contract-v1-snapshot.md + M6 schema 文档路径**
——v1.2 增两项）。

## §7 备登记

- a. `atlas models` 后续子命令族（list/get/set 等管理面）——本波仅 resolve 只读。
- b. credential 状态持久化面（settings 或独立状态文件）——v1.1 已裁最小形后置；
  届时一并定状态有效期 + 凭据轮换/端点变更失效规则；**启用 verifyKey 全形时 §2
  leg 5 零网络腿须同步改形**（v1.2 注记）。
- c. AtlasWeb 侧 settings/composer 消费波——跨仓对端，归 AtlasWeb lane。
- d. `--model-metadata-version` 未来版本协商机制（v1 仅支持 1，未知版本 task 前
  失败已钉）。

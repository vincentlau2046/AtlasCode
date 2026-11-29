# W-ISS-C 工单——#8 模型 fail-open / #11 404 提示 / #12 defaultRole + #13 stdin / #14 fork-session / #15 agents / #16 MCP 显形（C1=0.1.135 候 + C2=0.1.136 候，带 2）

> 排程 `docs/2026-11-29-iss-wave-schedule.md` §1 W-ISS-C（七件，P2）；波前
> §0 逐件活码复核 @ master `18d22791`（W-ISS-B 收口后 tip；src 面与 0df47434
> 同源——收口后仅 docs 两 commit）。**波拆 C1/C2 据实记账**（§5-8）。
> 带账：**带 2 = 0.1.135–139 现役**——亲署转述已源头核真（f4 session
> transcript 直查，用户逐字「**另外未来5个版本也直接授权发布**」2026-11-29
> 同 session 直键入；issue 三波排程授权语境）。授权非跳门：gate/双门/段 L
> 照走；0.1.139 后需新鲜亲署。

## §0 活码重核（2026-11-30 @ `18d22791`，f4 逐件）

**域勘正三处**（W-FC-2/3 + #7 勘正第四波先例延续）：

1. **#8②「override silently dropped」误诊**：`--settings` JSON 经
   `loadSettingsFromFlag`（main.tsx:387-438）→ flag settings 合并 →
   modelRoles.small override **实际生效**于 small 池；但主循环 role 车道
   硬编码 premium（print.ts:1156-1158 `: 'premium'`），small 池从未被咨询
   → 观测同「丢弃」。根 = #12 同根（见 3）。
2. **#12「role iteration hardcoded to start at premium」措辞勘正**：
   非迭代序问题——主循环 role 选择单点硬编码：print.ts:1156
   `const role: ModelRole = options.model ? modelToRole(options.model) : 'premium'`
   → createAgentLoopDeps({role…})（:1195）→ loopDeps.ts:253
   `config.role ?? 'premium'`（全仓 config.role **零 setter**，loopDeps
   缺省面不可达）。`defaultRole` 设置全仓仅 bootstrapState.ts:122-131
   消费（TUI 显示面 getInitialMainLoopModel）。
3. **#14「fork is a no-op」精确化**：`--fork-session` flag 全局注册
   （main.tsx:912，help 明文 resume/continue 用）且 TUI 车道已消费
   （sessionRestore.ts:435 `opts.forkSession`）；headless 车道
   print.ts:2055-2068 **硬编码** `{ forkSession: false }`（注释宣称
   「headless 无 --fork-session 面」与 flag 注册矛盾）；engine 支在场
   （engine/session/restore.ts:131-170 forkSession:true = 保留 fresh
   session ID + 不挂原链）。**缺口 = headless 车道接线单点**。

**逐件根面**（活码直证）：

| issue | 根面（@18d22791） | 定形 |
|---|---|---|
| #8① | print.ts:1156 `modelToRole(unknown)` fallback 'small' + roles.ts:178-179 sessionModel arm `refs=[normalizeRef(ref),...rolePool]` → 首臂 unknown_reference 失败**静默落 settings 池**（fail-open；envModel 单臂 roles.ts:180-181 反而 fail-loud） | 修（fail-fast） |
| #8② | 同 #12 根（override 生效但 role 未咨询） | 修（同格 2） |
| #11 | modelprovider.ts:91-109 ModelPoolExhaustedError Fix 文案二态（quota/credentials）；classifyRefFailure :118-126 404→`api_error_404` 无定向提示 | 修（消息面） |
| #12 | print.ts:1156 `: 'premium'` 硬编码（见勘正 2） | 修（尊重显式 defaultRole） |
| #13 | dispatch.ts:195-229 getInputPrompt 超时支 off('data') 后 stdin 仍 flowing/referenced → 事件循环挂至 EOF（exit 门 = EOF 非 turn 终） | 修（headless 车道） |
| #14 | print.ts:2055-2068 硬编码 forkSession:false（见勘正 3） | 修（接线） |
| #15 | parse.ts:285 仅传 agent；print.ts **零消费** options.agent/agents；TUI 面 main.tsx:1648-1673 全套（parseAgentsFromJson + mainThreadAgentDefinition → systemPrompt.ts:14-57 agent prompt 合成）headless 缺 | 修（接线 + fail-loud） |
| #16 | print.ts:432-498 connectMcpStartup：阻塞支 rejected 仅 `logForDebugging(mcpConnectLine(…))`（debug-gated 不可见）；failed 连接 buildMcpEngineConnectionsLocal:324 静默跳过 | 修（stderr 显形） |

## §1 C1 格与范围（0.1.135 候 = 模型车道/错误面三件）

### 格 1（#8①）--model 未知 ref fail-fast（**审计必改 2 折入：别名合法集**）

- **触面**：`src/modelprovider/roles.ts`（新增导出 `resolveModelRefStrict(ref)`：
  normalizeRef 同形前缀查 + resolveModel，单源不复制）+ `src/cli/print.ts`
  （composition 处判别）。
- **修形**：`options.model` 存在且非法 → 进程退出非 0。**合法集（审计折入）**
  = provider ref ∪ role alias {premium, fast, small}：
  - provider ref：normalizeRef 后 `resolveModel` 命中 = 合法；
  - role alias（help 明文广告 `--model 'small'/'premium'`，parse.ts:776 +
    main.tsx:917 实勘）：`getRoleModel(alias)` 有配 = 合法；**角色未配 →
    定向报错** `role '<alias>' is not configured (modelRoles.<role>)`（非
    unknown ref 形）；
  - 其余 → stderr `Error: unknown model ref '<ref>' (no provider entry in
    settings.json providers table)` + 退出非 0。
  - **modelToRole 别名直映射建议**（Main 可裁）：'premium'→'premium' 等
    直映射，免 alias 放行后 role 仍判 'small' 而 sessionModel 指 premium
    模型的语义分叉；若不采，判据须显文钉现行为（role 判定 = 已配角色值
    匹配面）。
  - normalizeRef 命中 providers 表的裸 id = 合法路径（resolve 成功即过）。
- **判据（RED 先行）**：RED 0.1.134 制品 `--model 'ghost-provider-xyz/m1'`
  -p → exit 0 无警告、经 settings 池成功（fail-open 直证）；GREEN → 退出
  非 0 + 报错含 ref 字面。零回归腿（**审计折入扩**）：`--model <合法 ref>`
  行为逐字不变 + **三别名形各一**（'small'/'premium'/'fast' 已配形照常
  通过，helps-text 锚）；未设 --model 零变。判据环境：无模型/seeded 引擎
  二择显文（fail-fast 腿在组装前判，无模型形亦可判）。

### 格 2（#8② + #12）主循环 role 尊重显式 defaultRole

- **触面**：`src/cli/print.ts:1156-1158`（未设 --model 分支）。
- **修形**：`: 'premium'` → 读 settings `defaultRole`（∈ {premium,fast,small}
  校验；**未设或非法 = 'premium' 不变**——零回归锚，§5-2）。显式
  `defaultRole:'small'` + 仅 small 池配置 → 主循环走 small 池（#12 复现 2
  消解）；#8② override 同面生效。
- **判据**：RED 最小配置（defaultRole small + 仅 small 池）→
  `No models configured for role 'premium'` 致命；GREEN → 正常回复。
  生效直证腿（#8② 探针形）：--settings modelRoles.small 指坏 baseURL +
  defaultRole small → 主循环**必败显形**（证明 small 池被咨询）。
  零回归腿：未设 defaultRole 的既有配置 = premium 车道逐字不变。
- **README 面**：「defaultRole 缺省 small」与实现缺省 premium 的偏差 =
  文档面登记（doc-face 顺修候选归 Main 裁，不阻格）。

### 格 3（#11）404 → /v1 定向提示

- **触面**：`src/modelprovider/modelprovider.ts:94-104`（ModelPoolExhaustedError
  构造）。
- **修形**：`failures.some(f => f.code === 'api_error_404')` → Fix 文案追加
  定向句（消息面零线程变更，不扩 failures 结构）：`api_error_404 often
  means the URL path is wrong — if the gateway serves an OpenAI-compatible
  API under /v1, append /v1 to the provider baseURL (settings.json
  providers.<name>.baseURL)`。
- **判据**：本地 dummy OpenAI 兼容 server 404 形（无 /v1 后缀）：RED → 现
  credentials 文案；GREEN → 文案含 /v1 提示句。加 /v1 后成功 = 对照腿
  （issue 复现形）。403 quota 态文案二态不扰（quota_exhausted 分支零变）。

## §2 C2 格与范围（0.1.136 候 = headless 行为面四件）

### 格 4（#13）stdin 超时支停流（exit 门解挂）

- **触面**：`src/cli/dispatch.ts:218-225`（getInputPrompt 超时支）。
- **修形**：timedOut 支警告后 `process.stdin.pause()` + unref（或 destroy
  ——Main 按 Node stdin 语义择稳实现；判据 = 结果印后即刻 exit 不等 EOF）。
  stream-json 直透支（:204-206）与有数据支（timedOut=false）零变。
- **判据**：dummy 引擎 `sleep 25 | atlas -p '…'`：RED result ~turn 终印后
  exit 挂至 ~25s（EOF 门直证）；GREEN → result 印后 ~即刻 exit 0。
  `/dev/null` 形零回归；有数据管道形（真管道输入）零回归。
  **判据环境（审计建议①折入）**：**无模型形可直判**——无模型 `-p` ~3s
  出 error result 后挂至 EOF 即 RED 形（免真引擎 seeded 面）。
- **TUI 车道 main.tsx:805 同形 = 登记不修**（交互进程生命周期语义异，
  §5-4）。

### 格 5（#14）--fork-session headless 接线（**审计必改 1 折入：契约字段不在，三处触面**）

- **触面（审计勘正折入，原工单「单点接线」不成立）**：`HeadlessOptions`
  **无 forkSession 字段**（print.ts:222-269 契约头；parse.ts:177 恰为
  裁登记清单「字段不入契约」——原引用行恰证其不在）。修形触面**三处**：
  ① `src/cli/print.ts` HeadlessOptions 增 `forkSession?: boolean`；
  ② `src/cli/parse.ts` buildHeadlessOptions 映射回填（并同步裁登记注释
  移出 forkSession）；③ `src/cli/print.ts` ~:2060-2072
  processResumedConversation opts 接 `options.forkSession ?? false`。
  flag 注册面 parse.ts:718 + main.tsx:912 已在（无需动）。
- **修形**：engine/session/restore.ts:131-170 fork 支原样消费（保留
  fresh startup session ID + 不挂原链）。无 resume/continue 时
  --fork-session = no-op 合法（help 文案「use with --resume or
  --continue」）；`--continue` 路径同 seam 一并核（§5-5）。
- **判据**：RED（0.1.134）`-r <id> --fork-session` 改写实验 →
  result.session_id == 原 id + 原会话 resume 可见改写（issue 99 形）；
  GREEN → fork run session_id ≠ 原 id + 原会话 resume 内容不变（原链
  保真直证）。零回归腿：无 --fork-session resume = 行为逐字不变。
  **判据环境（审计建议①折入）**：**既有 session 无模型形可判**（error
  result 亦带 session_id——session_id 断言免真引擎）。

### 格 6（#15）headless --agent/--agents 接线 + fail-loud

- **触面**：`src/cli/parse.ts`（HeadlessOptions + agents 字段）+
  `src/cli/print.ts`（headless 启动解析 + system prompt 合成链
  resolveHeadlessSystemPrompt :1203）。
- **修形**：TUI 面 main.tsx:1648-1673 同语义 headless 复刻：
  parseAgentsFromJson（--agents JSON）+ options.agent 查找（含 settings
  agent setting 合并序同 TUI）；**未知 agent 名 → stderr 报错 + 退出非 0**
  （fail-loud，issue 建议形）；命中 → agent definition system prompt 并入
  headless system prompt（TUI systemPrompt.ts:14-57 同语义——agent prompt
  替换/合成序照搬）。--agents 坏 JSON → 报错（headless 显错，非 TUI 面
  静默 logError）。
- **判据**：RED TELLER-MARK 形（--agents + --agent teller）→ 主 agent
  身份回复 exit 0（静默忽略直证）；GREEN → 回复带 TELLER-MARK（agent
  prompt 生效直证）。未知 agent 名腿 → 退出非 0 + 报错含 agent 名。
  零回归腿：未设 --agent → 主 agent 行为逐字不变。
  **判据环境（审计建议①折入）**：TELLER-MARK 腿**须真引擎**（seeded
  HOME + 网关，W-FC-2 / W-ISS-B 建议 2 同形显文）；未知 agent 名腿在
  组装前判 = 无模型形可判。

### 格 7（#16）MCP spawn 失败 stderr 显形

- **触面**：`src/cli/print.ts:489-493`（connectMcpStartup 阻塞支）。
- **修形**：阻塞支 `await connectAll()` 后逐台失败（rejected results ∥
  manager.list() 非 connected 非 disabled 态）→ stderr
  `warning: MCP server '<name>' failed to start (<reason>) — its tools are
  unavailable`（逐台一行）。**警告谓词二态（审计建议②折入）**：
  manager.list() 非 connected 集含 **blocked（策略封禁）** ∥ failed/pending
  ——统一「failed to start」会误标策略面；预注册谓词 = 仅真 spawn/connect
  失败出 failed 句，blocked 出另句（`blocked by policy (<reason>)`）或
  过滤不告警（Main 择一，判据随定形钉）。**resilience 保真锚**：run 完成
  语义零变（不因 dead server 阻断）。non-blocking 支
  （MCP_CONNECTION_NONBLOCKING）= 登记不扩（失败异步晚到，§5-7）；
  stream-json init `mcp_servers` 状态字段 = 候选 B 不入本波（SDK 契约面
  独立议）。
- **判据**：broken-mcp.json 形（command=definitely-not-exist-cmd-xyz +
  --strict-mcp-config）：RED → 零警告 exit 0（静默直证）；GREEN → stderr
  含 warning 行（含 server 名）+ run 照常完成 exit 0（工具缺席语义不变）。
  零回归腿：健康 MCP server 形零警告。**判据环境（审计建议①折入）**：
  **无模型形可判**（警告面 stderr 直读，免真引擎）。

## §3 信号面

1. 本工单 → **双门**：Atlas-reveiw（审计）+ Atlasweb-F4（§8 审视）。
2. 双门齐 → 双信号 Main **C1 落码**（格 1-3）→ f4 全量 diff 核验 →
   gate（e2e lane）→ 0.1.135 段 L（**带 2 首版**，授权非跳门）→ lane
   自洽腿 + T6 → 收口。
3. C1 收口 → 双信号 Main **C2 落码**（格 4-7）→ 同链 → 0.1.136 段 L
   （带 2 第二版）→ 收口。W-ISS-C 全波终态 → issue #8/#11/#12/#13/#14/
   #15/#16 回帖候选（收口文书 §2 三门形）。

## §4 Δ 预注册（gate 对表用）

- **C1（0.1.135）**：源触 roles.ts + modelprovider.ts + print.ts（+tests
  候）。dist/cli.js **预期变**；web-contract/runtime/execution 三件
  **恒等预期**（模型车道不入 web bundles——e2e 双树实测定谳，若 modelprovider
  域被 runtime 引用则预期变，以双树 diff 为准登记）；fileCount 恒等预期；
  unpackedSize Δ 小幅（文案 + 判别码）。
- **C2（0.1.136）**：源触 dispatch.ts + parse.ts + print.ts（+tests 候）。
  dist/cli.js **预期变**；三件 bundles 恒等预期（cli 域）；fileCount 恒等
  预期（无新源件 .d.ts 面——C2 不加新文件）。
- 版本面：carrier json 恰 version 单行预期（bundles 恒等特例延续；若
  runtime/execution 预期破则以双树为准）。

## §5 审视记录（f4 逐点自决，2026-11-30）

1. **#8② 域勘正并格**：override 非丢弃 = role 未咨询，与 #12 同根同修面
   （print.ts:1156 单点）→ 并入格 2 一格双 issue。自决。
2. **#12 未设 defaultRole = premium 保持**：README 称缺省 small，但改未设
   缺省会翻转全部现存用户主车道（premium→small 池）= 高险回归面 → 采
   「显式才尊重、未设不变」；README 偏差登记 doc-face。自决（险面显文）。
3. **#8① fail-fast（非 warn）**：对齐 envModel 单臂 fail-loud 语义
   （roles.ts:180-181）+ README「解析失败」承诺 + automation 可预期；
   warn 形留静默歧义。自决。
4. **#13 修 headless 车道 only**：TUI 车道（main.tsx:805）同形但交互进程
   生命周期语义异（stdin 可能后续交互消费），destroy 面险 → 登记不修。
   自决。
5. **#14 no-op 合法域**：无 resume/continue 时 --fork-session 维持 no-op
   （help 文案限定域）；--continue 路径同 seam 并核（同 print.ts resume
   链）。自决。
6. **#15 未知 agent fail-loud**：接线后未知 agent 名报错退出（issue 两案
   的「fails loudly」支）；已注册 agent 正常跑（「runs」支）——两案兼得。
   坏 JSON 显错（headless 面）。自决。
7. **#16 范围收窄**：non-blocking 支不扩（失败晚到无同步点）；init
   mcp_servers 字段不入本波（SDK 契约面独立议，permission_denials 先例
   但非本波）。stderr 警告 = issue「at minimum」主诉。自决。
8. **波拆 C1/C2**：七件单版 gate 过重（面族二分自然：模型车道/错误面 vs
   headless 行为面）；C1 0.1.135 + C2 0.1.136 皆带 2 内，据实记账。自决。
9. **#11 消息面不线程 baseURL**：failures 结构不扩（聚合错误契约面零变），
   定向提示不含实值 baseURL（含则需线程 provider 配置 = 扩面）。自决。
10. **#8① TUI 面同判**：--model 在 TUI 交互面同病（modelToRole fallback
    同根）——组装前同判 fail-fast，/model 选择器显示面不受扰。自决。
    **〔落码偏差登记，2026-11-30 审计注记 B 折入〕C1 落码 2164342f 未
    同步 TUI 车道**（Main 显文②；tui/agentLoopDeps.ts:135 modelToRole
    同根维持旧行为）——C1 范围 = headless 车道 fail-fast；TUI 同判转
    残余面候后续波（收口文书 + #8 回帖同源）。

## §6 验收件

- gate 判定单（C1/C2 各一）+ 段 L 后 T6 载体对账（各一）+ 收口文书
  （W-ISS-C 终态一，含七件回帖候选）。
- f4 落码核验：Main patch 逐字对表 + 判别单测独立复跑 + tsc exit 0。
- 单测候选面：resolveModelRefStrict 判别 / defaultRole 校验与缺省 /
  ModelPoolExhaustedError 404 文案 / forkSession 透传 / agents 解析与
  未知报错 / stdin 超时支停流（可测面内）。

## §7 审计采记（Atlas-reveiw 回票折入，2026-11-30）

- **审计轮 1**（对出稿 @6af1d3ca）：判定 = **方向 PASS + 必改 2 + 建议 2 +
  注记 5**。三处域勘正主体逐行核真成立（含 0.1.134 发布制品三 web
  bundles grep modelprovider/roles **0 命中** = Δ 恒等预期独立支持）。
- **必改 1 → 格 5 折入**：HeadlessOptions 无 forkSession 字段（print.ts
  契约头 + parse.ts:177 裁登记清单实证，f4 复核确认）——修形触面改三处
  （契约字段 + parse 回填 + opts 接线）。
- **必改 2 → 格 1 折入**：--model help 明文广告 role alias（parse.ts:776/
  main.tsx:917 实勘，f4 复核确认）——合法集扩 = provider ref ∪ role
  alias；别名未配定向报错；零回归腿补三别名形；modelToRole 直映射 =
  Main 可裁（不采则判据钉现行为）。
- **建议 2① → 各格判据环境预注册折入**（#13/#16 无模型直判、#14 既有
  session 无模型形、#15 TELLER-MARK 真引擎显文、#11 dummy server）。
- **建议 2② → 格 7 折入**：警告谓词二态（blocked ∥ failed 分句或过滤，
  Main 择一）。
- **注记①（收口时点）**：#8② 回帖措辞须避免「override 自动生效」宣称
  （生效前提 = 角色被咨询）；README 缺省偏差 doc-face 同帖登记。
- **注记②**：行号微差（fork 调用 ~:2060-2072 / connectMcpStartup 阻塞支
  ~:485-489）不影响判据。
- **注记④⑤**：§5 十条自决采认 + 波拆 C1/C2 合理。
- **注记 B（C1 落码点核回票 2026-11-30）→ §5-10 折入**：TUI 面同判自决
  与 C1 落码范围偏差显文（post-双门折入；判词 §8 判据对象 @329add7a
  面不受扰，登记面纯增）。

## §8 判词侧审视（Atlasweb-F4 §8 落盘）

对象 = **@329add7a**（出稿 6af1d3ca → 审计轮 1 折入 329add7a——判词门对
折入后终版判；§0 活码复核 @18d22791，src 面与 0df47434 同源——判词实勘
即此树）。方法 = 七根面逐件源级实勘 + 域勘正三处独立复核 + 审计折入四项
独立复核（不背书门）+ 判据面/十自决/Δ 预注册/带账核 + 判词门独立枚扫描。

- **锚① C1 三根面全实证**：print.ts:1156–1158 `: 'premium'` 单点硬编码
  （:1193–1195 组合根 role 注入 + 注释「未设 = 'premium' 缺省不变」逐字）
  + src/engine/loopDeps.ts:253 `config.role ?? 'premium'`（随件② 前缀微
  差）+ **config.role 全仓零 setter**（grep 零命中——loopDeps 缺省面
  不可达坐实）；roles.ts:178–181 双臂不对称（sessionModel
  `refs=[normalizeRef(ref),...rolePool]` fail-open ∥ envModel 单臂
  fail-loud——同文件内 fail-fast 先例即自决 3 依据）；bootstrapState.ts
  :122–131 defaultRole 唯消费（TUI 显示面，`|| 'small'` 显示缺省与主循环
  premium 缺省并存的分裂面 = 格 2 根因旁证）；modelprovider.ts:91–109
  二态 Fix（quota/credentials）+ classifyRefFailure :118–126
  404→`api_error_404` 无定向提示。
- **锚② C2 四根面全实证**：dispatch.ts:218–225 超时支
  `off('data', onData)` 后 stdin flowing/referenced 仍在（exit 门 = EOF
  直证；warn 文案在场）；print.ts:2055–2068 `{ forkSession: false }`
  硬编码 + 注释「headless 无 --fork-session 面」与 main.tsx:912 flag
  注册（help 文案「use with --resume or --continue」逐字）**矛盾坐实**；
  TUI 面 sessionRestore.ts:435 `!opts.forkSession` 消费 + engine/
  session/restore.ts:131–170 fork 支全在（contentReplacements 播种 +
  worktree/goal 剥离 + 元数据恢复）= **缺口 = headless 接线单点**成立；
  parse.ts:285 `agent` 仅透传 + print.ts `options.agent/agents` 零消费
  （grep 无命中）+ main.tsx:1648–1673 TUI 全套（parseAgentsFromJson +
  合并序 + 未知 agent **debug-gated** 警告——TUI 本身即 fail-静默对照，
  格 6 fail-loud 为行为升格非照搬）；print.ts:489–493 阻塞支失败仅
  `logForDebugging(mcpConnectLine(…))`（debug-gated 不可见）+
  non-blocking 支 `void connectAll()` 登记面在场。
- **锚③ 域勘正三处独立复核成立**：#8② override 非丢弃 = role 未咨询
  （loadSettingsFromFlag→合并→small 池生效，主循环 role 单点未及——
  与 #12 同根同面）；#12 非迭代序 = 单点硬编码（迭代序措辞无对应代码
  形）；#14 = TUI 在场 headless 缺（接线单点，非 no-op 缺陷）。
- **锚④ 判据面采认**：七格 RED/GREEN + 零回归腿全在；格 2 生效直证腿
  （坏 baseURL 必败显形）= small 池被咨询的巧验形；格 4 exit 门直证
  （sleep 25 形）+/dev/null 与有数据管道双零回归腿；格 5 改写实验
  （fork id ≠ 原 id + 原链保真双断言）；格 6 TELLER-MARK + 未知名
  fail-loud 腿；格 7 broken-mcp.json 静默直证 + resilience 保真锚
  （run 照常完成 exit 0）。
- **锚④b 审计折入四项独立复核（判词门不背书门，四点全核真）**：①
  必改 1（格 5 三处触面）——HeadlessOptions 契约头（print.ts:222–269）
  **零 forkSession 字段**实读（D-5b 码注自供状：forkSession 列「其余 8
  …留登记不回填」清单）+ parse.ts 裁登记头注同列（「字段不入契约」清单
  含 forkSession）——出稿「单点接线」不成立、三处触面（契约字段 + parse
  回填 + opts 接线）勘正成立；② 必改 2（格 1 别名合法集）——
  parse.ts:775–778 + main.tsx:917 --model help **逐字**「Provide a role
  alias (e.g. 'small' or 'premium') or a provider/model reference」双面
  在场 = help 明文广告别名 → 合法集扩 role alias 有据（三别名零回归腿
  对齐）；③ 建议 2①（判据环境逐格预注册）——格 1 无模型/seeded 二择、
  格 4 无模型直判、格 5 既有 session 无模型形（error result 亦带
  session_id）、格 6 TELLER-MARK 真引擎 + 未知名腿无模型形、格 7 无模型
  形——五处预注册全在场；④ 建议 2②（格 7 警告谓词二态）——in-tree
  权威机制直证：markBlocked（mcpConnectionManager.ts:245–260）= type
  **'failed'** + `blockedByPolicy: true` 标记（types.ts:234）+ error 字段
  嵌 reason（「blocked by enterprise policy: <reason>」）——blocked 无
  独立态、甄别 = failed 记录上的标记位；谓词二态可实现性坐实（「另句」
  选项可由标记直接派生，reason 文案已在 error 字段——Main 择形时零新增
  探测面）。
- **锚⑤ §5 十自决复核成立**：并格（#8②+#12 同根一格双 issue）/未设
  缺省 premium 零回归锚（README 偏差 doc-face 登记）/fail-fast 对齐
  envModel 同文件先例/headless only（main.tsx:805 同形实读在案）/
  no-op 合法域（help 文案限定）/fail-loud 两案兼得/范围收窄
  （non-blocking + init 字段登记）/波拆 C1/C2 据实（面族二分自然）/
  消息面不线程 baseURL（failures 契约零变）/TUI 面同判——十条全
  自决闭环零报裁。
- **锚⑥ Δ 预注册复核**：C1 三件 bundles 恒等预期**条件化显文**（若
  modelprovider 域被 runtime 引用则预期变，以双树 diff 为准）= 条件
  预注册先例延续；C2 fileCount 恒等预期（无新源件 .d.ts 面）；
  carrier 恰 version 单行预期。
- **锚⑦ 带账核**：带 2 = 0.1.135–139 现役（C1 = 带 2 首版）；亲署
  转述源头核真 = f4 session transcript 直查在档（工单头注逐字引
  「另外未来5个版本也直接授权发布」2026-11-29 同 session 直键入）；
  判词侧三源记录链一致核（schedule §2 + l4 带账 memory + 工单头注
  引文逐字合）；判词侧不能直读 f4 transcript，源头核真归 f4 侧在档
  声明 + 判词侧记录链一致性核（此为双 session 体制下可达的最强核）；
  0.1.139 后新鲜亲署边界在案；授权非跳门重申。
- **锚⑧ 判词门独立枚（非工单面，落池候选 ⑬）**：bootstrapState.ts
  :133 `getInlinePlugins = (() => ({})) as any`——**契约 = 数组**而
  stub 返 `{}`：pluginLoader.ts:3191 `inlinePlugins.length > 0`
  （`{} > 0` = false 侥幸良性）∥ spawnUtils.ts:67 `for (const d of
  inlinePlugins)`（**可达即 TypeError: not iterable**）；同文件 :136–139
  getIsRemoteMode 码注即同族先例（truthy stub 危害显文 + 「Must
  default to boolean false」修形在场）；src/swarm/spawnUtils.ts:18
  「inlinePlugins 面未落」裁除登记 = stub 有意但类型违约。可达性 =
  buildInheritedCliFlags（spawnUtils.ts:33）→ swarm
  PaneBackendExecutor（实勘归 bug 波）。修形 = `(() => [])` 或类型化
  导出。**非阻 W-ISS-C**（七格面零触）——候 Main 折入挂账池 ⑬。
- **报裁项：无**。

**随件（三则，零阻塞）**：

1. **⑬ 落池候选**（锚⑧ 全文）：getInlinePlugins 数组契约 stub 违约，
   三证据（pluginLoader 侥幸良性腿 + spawnUtils TypeError 腿 + 同文件
   getIsRemoteMode 先例码注）——Main 折挂账池，bug 波候选（⑨ 家族
   同谱系第五枚：engine-gate classifier / #279 wave-C 两枚 /
   getApiKeyFromFd / getOauthTokenFromFd / getInlinePlugins）。
2. **路径前缀微差**：§0-2 引文「loopDeps.ts:253」实路径 =
   `src/engine/loopDeps.ts`（行号正确）——同 W-ISS-B engine/ 前缀
   微差形，收口文书引证补前缀。
3. **格 5 fork 支 headless 首次活体判读注记**：接线后 engine fork 支
   全链（contentReplacements 播种〔FROZEN/cache-miss 语义〕+
   worktree/goal 剥离）在 headless **首次活体**——判定单现有两断言
   （id ≠ 原 + 原链保真）不覆盖此面，e2e 可选加腿或以登记面处置
   （已知活体新面显文），防后续判读误判「未测 = 未变」。

**Verdict：PASS**（七格判据面完整 + 审计折入四项独立复核全核真 + 十自决
全成立 + 域勘正三处复核成立 + 带账带 2 现役核毕；随件三则零阻塞）。
双门齐后按 §3 信号面行——C1 双信号 → 0.1.135（带 2 首版，授权非跳门）
→ 收口 → C2 同链。

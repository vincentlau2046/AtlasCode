# AtlasCode Provider 设置与显式连接测试 · SDD v1.1

2026-12-18 · 交接对象 vince-pc · W-PROVIDERSETTINGS-1 · **D1–D5 已裁决，待 Atlas-reveiw 审计，审计通过后方可实施**

依据 [AtlasCode 草稿 PR #44](https://github.com/vincentlau2046/AtlasCode/pull/44) 的[固定原文](https://github.com/vincentlau2046/AtlasCode/blob/00bda71a0cf475a1a0e09b202b2ad7c88b80105e/docs/atlasweb-provider-settings-contract.md)，全文附后。核查基线为 master @14fdb40c、npm 0.1.151。目标协议 v1，首个支持版本待发布件核验。本版记录用户于 2026-12-18 对五项设计的裁决。附录保留草稿原文，尚未核验 AtlasWeb 端适配。

## 1. 结论与边界

建议承接。AtlasWeb 需要让用户看清自己保存了什么、当前工作区实际使用什么，并能安全修改、主动验证。由已安装的 AtlasCode 独占配置解析、写入、凭据使用和策略判断。AtlasWeb 不读配置文件，不持有旧 Provider 密钥，不把测试变成自动健康检查。

**权限边界**　工作区决定解析上下文，写入对象却是同一操作系统用户的全局设置，可能影响其他工作区。宿主须分别核准工作区访问、用户设置管理及发起付费推理的权限，绑定正确的用户身份与配置目录。共享宿主若无法隔离不同用户，禁止开放写入和测试。revision 只负责检测陈旧数据。保存后重新读取，只有用户单独点击测试才允许联网。

范围排除 Provider 删除、清空凭据、项目或策略层写入、修改白名单、默认角色、模型参数编辑、工具调用、隐式探测和自动回退。保留 TUI 原有交互和文件格式，仅收敛写入事务。设计分三条命令交付，同一版协议一起验收。

## 2. 已裁决的协议边界

下表为 AtlasCode 实施和验收依据。除明确列出的限制外，沿用 PR #44。所有写入拒绝均须保持整个设置文件不变，禁止部分提交。

| 编号 | 用户裁决 | 验收项 |
|---|---|---|
| D1 换址与旧密钥 | 已有密钥时，规范化端点变化（含同源换路径）必须显式 replace 并重新提供密钥。keep 或省略返回 denied。不得经角色覆盖、环境回退或其他途径将旧密钥带到新端点。地址不变时仍可保留原密钥。 | R02、U02–U04、T03 |
| D2 单引用与多模型池 | 非空 ref 成为用户首选，对齐直接 model 与 models 首位，去重并保留其余池成员、相对顺序及元数据。null 在无备用配置损失时清除用户映射的两种表示，保留非映射字段。多成员池或其他会丢失备用配置的清空请求返回 denied。 | R04、U05 |
| D3 模型列表 | 省略 models 保持不变，提供时按有序整表替换。允许移除未引用成员。按整单变更后的最终状态拒绝空表、重复 ID 或悬空引用。同 ID 保留原对象元数据，新 ID 按引擎默认构造。仍禁止删除 Provider。 | U01、U02、U05、U07 |
| D4 披露与坏配置 | 只列可编辑用户声明，不展开策略层清单。仅生效引用不可披露时，effectiveRef 与 source 同为 null。用户声明本身禁止披露或配置损坏到无法无损表达时，read 以 exit 1 失败且 stdout 为空，禁止伪造空表。可单独隐藏的 URL 按 §4.1 处理。 | R01、R02、R05、S01 |
| D5 协议与时限 | v1 仅支持 openai-completions，不将未知协议当作已支持。update/test 的 stdin 最多 256 KiB，输入总时限 5 s。显式推理测试总时限 10 s，零重试，所有 3xx 均停止且禁止跟随，包括同源跳转。保留无认证本地服务支持。 | C05、R05、T01、T03–T06 |

审计须对照草稿和宿主消费逻辑检查上述差异，特别是换址时省略凭据、清空多成员池、读取失败和同源跳转。将限制写入公开 schema 与宿主提示。若发现契约冲突，记录具体证据并回报，未经裁决不得放宽限制。

## 3. 协议与调用时序

宿主直接启动已安装的可执行文件，cwd 取授权工作区。只允许下列参数组合。省略 stdin 的 read 不等待交互。update 和 test 各接收一个严格 UTF-8 JSON 对象并等 EOF。宿主同时供应两条管道并及时关闭写端，禁止将凭据放入 argv、URL、日志或历史记录。

| 命令（均追加 `--json --schema-version 1`） | 输入 | exit 0 的 status |
|---|---|---|
| `atlas models settings-read` | fd 3 | ok，含 revision、providers、roles |
| `atlas models settings-update` | fd 3 + stdin | ok / conflict / invalid / denied |
| `atlas models settings-test` | fd 3 + stdin | connected / conflict / invalid / denied / auth_required / model_unavailable / timeout / failed |

每个正常响应只向 stdout 写一个 JSON 对象及换行，含 `schemaVersion: 1` 和 status。update/test 不回显输入、上游响应或凭据。exit 2 表示 CLI 参数或版本错误，exit 1 表示内部失败，两者 stdout 为零字节。建议 fd 3 异常、锁超时、文件读写失败归 exit 1，非法 stdin 归 exit 0/invalid。stderr 仅允许固定安全诊断。宿主遇 conflict 重新读取并让用户确认差异，禁止以新 revision 自动重放旧 patch。exit 1 后先重读再决定是否重试。

**主流程**　read → 用户编辑 → update(revision₀) → ok → read 得 revision₁ → 用户明确选择已保存项 → test(revision₁)。test 不接受 baseUrl、临时 key、prompt 或任何未保存配置。没有密钥的本地服务仍可发起无认证请求。

## 4. 源码锚点与设计

| 基线位置 | 发现及处置 |
|---|---|
| `src/atlascode/cli.ts:87–105`、`src/cli/handlers/{modelsResolve,mcpPanel}.ts` | 复用启动早分发，三个精确子命令先于 TUI 和全局装配。同步核查 CLI 双解析器及 help。坏参数也不得落入普通启动。 |
| `src/cli/mcpPanelKey.ts:71` | 复用或抽取中性读取器。fd 3 必须是管道或 socket，限时读取恰 32 个原始字节再见真实 EOF，使用后关闭，禁止子进程继承。保留 MCP 现有测试、超时与错误语义。 |
| `src/engine/config/settings.ts:405,520`、`src/tui/utils/settings/settings.ts:412` | 两套更新入口及缓存，现有读改写不能提供跨进程比较与交换。引入统一文件事务，详见 §5。禁止把合并后设置写回用户层。 |
| `src/modelprovider/roles.ts:89,147,247`、`modelConfigQuery.ts` | resolveModel 在 Provider 存在但模型项缺失时仍可能返回结果。须额外逐项检查成员。角色有直接 model 和 models 池两种表示，按实际入口对照。 |
| `src/modelprovider/modelPolicyGate.ts`、`src/atlascode/adapters/endpointConfigSourceAdapter.ts` | 复用有效策略和角色视图。engine 当前级联不直接加入 project/local 文件，不为本单另建优先级。确认 env、policy 及 restricted 下真实可用性。 |
| `src/tui/utils/modelSetup.ts:47`、`settings.template.json` | wire baseUrl/protocol/models[] 对应磁盘 baseURL/api/models[].id。模型对象还有容量、显示名等字段，禁止用字符串数组覆盖原对象。 |
| `src/modelprovider/clients.ts:27`、`modelprovider.ts:702,1300` | 现有 verifyKey 会列模型、选 fast、允许重试，不能用于本契约。复用真实协议的单次传输，显式隔离 SDK 的默认地址、环境密钥及自动重定向。 |

### 4.1 一次解析，两个视图

一次调用在同一输入快照上建立用户原始声明和引擎生效视图。read/test 各自读取一次，update 在锁内重新取最新值。保存时在内存中用候选用户层替换原层再计算生效视图。禁止临时改进程全局配置、先落盘再回滚或从不同版本拼接结果。

- providers 只列可编辑用户声明。hasKey 仅表示此用户 Provider 有非空自有密钥，不代表已验证。规范解析 URL，含 userinfo、query 或 fragment 时 baseUrl 返回 null。省略 baseUrl 保留原串，显式 null 不作为保留指令。不可安全使用的旧地址不得用于测试。保留 http/https 本地地址、端口与 API 路径。
- roles 固定覆盖 premium、fast、small。configuredRef 来自用户层直接值或池首，effectiveRef 按工作区引擎优先级解析并应用策略。source 沿用 [模型查询 v1](model-config-schema-v1.md) 六值或 null。无映射返回 null，不编造来源。对照 `models resolve --ref <role>` 和实际出站选择，发现既有差异先报审。
- revision 推荐基于宿主私钥、独立用途前缀和规范化数据计算 HMAC-SHA-256，传输不透明编码。绑定用户设置身份、完整可编辑声明、真实隐藏端点、凭据原值、角色映射与池顺序。区分缺失、空值及显式值，对象键排序，数组保序。禁用无密钥摘要、每次启动随机密钥或仅对脱敏结果签名。恒定时间比较合法等长值。宿主跨调用保持密钥一致，轮换后旧 revision 失效。无关 TUI 偏好变化可保持 revision，必须锁内保留。策略和环境变化即使未导致 conflict 也须重新判定。

### 4.2 写入校验

严格白名单 schema，含嵌套对象。拒绝未知字段、重复角色、重复 ID、歧义引用、危险对象键、越界输入及空变更。Provider ID 是 upsert 键，新建必须有完整端点、协议、模型表。credential 仅允许省略、keep 或 replace + 非空值，禁止 null、删除和任意凭据字段。按首个斜杠拆 provider/model，保留模型 ID 内部斜杠。相同模型 ID 可位于不同 Provider。

先组合 provider 与 roles 全部变更，再校验最终引用和所有受影响的既有映射，允许一次新增并绑定。针对用户可写层和有效策略分别校验，防止添加到通配角色池后自我授权。策略锁定字段、禁止的引用或被管理端点覆盖的目标不得借用户层绕过。允许存储与允许使用的区别须在审计时写入决策表。禁止借保存修改 policy、availableModels、项目设置或未提交的字段。

## 5. 跨进程事务与 TUI 互操作

1. 清点所有能写同一用户文件的入口，至少含 engine、TUI、初始化向导。共享同一规范目标路径的跨进程锁，不能锁被 rename 替换的旧 inode。评估仓内 proper-lockfile 与同步 TUI 接口。限定等待、异常释放、陈旧锁恢复，覆盖首次无文件及路径别名。读和测试不创建锁文件或目录。
2. 锁内绕过旧缓存重读原文件，解析失败不得以空对象覆盖。按最新声明比较 revision，不符返回 conflict，禁止创建配置临时件或改变设置内容、mtime。正确区分锁竞争和版本不符。
3. 在最新原始对象上应用最小补丁，保留未知属性、未提交角色、模型元数据和其他设置。TUI 所有写入也在同锁内基于新值合并。对来自长驻 TUI 的陈旧整表写入须检测被改字段、提示刷新或拒绝，单靠串行化不能避免旧值覆盖。不得要求 TUI 持有宿主 fd 3 密钥。
4. 同目录独占创建受限权限临时文件，完整写入、同步、关闭后原子替换，再按平台同步目录。验证文件归属及链接行为，不得放宽密钥文件权限。替换前失败必须保留旧文件，清理临时件并释放锁。替换后故障可能已提交，重读确认，禁止承诺回滚或自动重放。成功后刷新本进程缓存并验证其他 TUI 进程下一次读写能看到最新值。
5. 不在锁内等待 stdin 或网络。并发保证限参与同一锁协议的版本，旧版常驻 TUI 和外部编辑器不具备此保证，发布说明要求升级并重启旧会话。

## 6. 显式测试的唯一出站路径

严格解析 → 快照与 revision 比较 → 用户声明内 Provider 和模型成员校验 → 当前策略及实际绑定核对 → 校验端点和协议 → 单次传输 → 状态投影。任一前置拒绝均零请求。有效层覆盖导致实际端点或凭据归属不明确时拒绝，不替换用户选择。禁止继承全局、其他角色、其他 Provider 的密钥。用隔离客户端支持无认证本地服务。

仅对保存的目标调用真实协议，如 Chat Completions 发送固定短消息 `ping`、最小合法输出预算、非流式，无历史、系统上下文、工具、文件或用户输入。禁用自动跳转、重试、池轮询和模型列表探测。10 s 总时限覆盖连接和读响应，实际中止请求并限制响应大小。不得仅以 HTTP 200 判定成功。

| 观察 | 建议 status |
|---|---|
| 版本陈旧 / 非成员或非法配置 / 本地策略阻断 | conflict / invalid / denied |
| 有效协议成功响应 | connected |
| 上游认证失败 / 明确模型不存在或不可用 | auth_required / model_unavailable |
| 达到截止时间 | timeout |
| 无法分类的 403、普通路由 404、429、5xx、跳转、网络或响应格式异常 | failed |

禁止向宿主返回上游错误正文、响应头、请求体、令牌或回显 prompt。整个流程不写设置、不更新凭据验证状态。宿主应明确一次测试可能计费，禁止保存后自动调用。

## 7. vince-pc 实施顺序与放行条件

| 步骤 | 产物和检查点 |
|---|---|
| W0 复核与审计 | fetch 主线并核对 PR 最新 head，按 §2 已裁决项逐项复核。核对文件写者、真实传输、策略先后顺序、同用户授权边界。先冻结 schema 和 [验收记录表](2026-12-18-provider-settings-acceptance.csv)，由 Atlas-reveiw 记录审计结论，必改项修订并复核通过后交 Main 实施。 |
| W1 协议和读 | 窄入口、fd 3、严格输入、快照与脱敏、revision。先建立读及失败路径零副作用的可执行证据。 |
| W2 文件事务 | 统一 engine/TUI 写入基础设施，先过多进程、崩溃注入、缓存和原有 TUI 回归，再开放 Web 写。 |
| W3 更新 | 组合 patch、锁内比较、策略校验、凭据轮换、保存重读。拒绝路径验证文件不变。 |
| W4 测试 | 单目标传输、状态归类、无认证本地服务、重定向隔离、限时退出。 |
| W5 完整交付 | e2e 全 gate、跨端消费 fixture、公开 schema、迁移说明、判定单、发布件核验。段 L 另获用户授权。 |

**证据要求**　用隔离 HOME 和工作区，准备独立 A/B 模拟服务及钩子、扩展、工具哨兵。按端点、路径、模型和次数计数，使用合成凭据，只保留布尔匹配及脱敏记录。并发用真实独立进程加屏障，不用睡眠猜时序。设置文件比较在夹具内完成，不上传配置、含密钥的文件摘要或原始日志。所有拒绝用允许正对照排除网络未通、参数错误和宿主权限失败。每行记录实际状态、证据位置、结论。

**发布**　检查仓库当期 gate 脚本与环境，监控终态报告及停滞。跑全仓 Bun、tsc、lint、help、架构守卫、既有 models resolve/headless/TUI/MCP 回归。清洁构建 dist，核对源代码、打包件、临时安装三层命令可达性。获准发布后从官方 registry 实拉两个组织的指定版本，核 SRI，独立 HOME 下用真实 fd 3 和已安装 CLI 复跑 read→update→重读→test、旧版本冲突、拒绝、脱敏及超时。判定单落 user-e2e/reports/，SRI 落 docs/sri/。交接 AtlasWeb 时报告实际包名、精确版本、协议 v1、支持的传输、宿主密钥生命周期、授权边界和限制。旧版不支持时禁用设置功能，禁止降级为宿主直写。

## 附录 · PR #44 @00bda71a 原文

````markdown
# AtlasWeb provider settings v1

The host invokes the installed AtlasCode executable directly in the authorized workspace. All three commands require --json --schema-version 1. The protocol sends one JSON object on stdout. Exit 0 returns a protocol response, including expected conflicts and denials. Exit 2 signals invalid CLI arguments and exit 1 signals internal failure. Nonzero exits have empty stdout. Never emit raw provider errors, headers, or secrets.

## Read

Command atlas models settings-read returns:

```json
{"schemaVersion":1,"status":"ok","revision":"opaque","providers":[{"id":"example","baseUrl":"https://example.invalid/v1","protocol":"openai-completions","models":["example-model"],"hasKey":true}],"roles":[{"id":"fast","configuredRef":"example/example-model","effectiveRef":"example/example-model","source":"user"}]}
```

Return editable user declarations. Roles include each supported role and its actual effective ref in the invoking workspace. Absent references are null. Source uses the model query v1 source enum or null. Provider protocol is the configured engine protocol. Provider IDs and model IDs are stable and unique in their respective lists. Never return an existing key. Only return an editable base URL when it has no userinfo, query or fragment. If it cannot safely be returned, use null and preserve the original endpoint when its field is omitted in an update. Do not start network activity, load extensions, invoke hooks or mutate state. The revision is opaque, includes all editable fields and key rotations, and must not enable offline guessing of secrets. Reuse a private keyed revision shared by all invocations of the same host. Read exactly 32 raw bytes followed by EOF from fd 3 as in the MCP panel contract. Never expose this key or inherit the descriptor into any downstream process.

## Update

Command atlas models settings-update consumes one bounded JSON object on stdin and the same revision key on fd 3. Example:

```json
{"revision":"opaque","provider":{"id":"example","baseUrl":"https://example.invalid/v1","protocol":"openai-completions","models":["example-model"],"credential":{"operation":"replace","value":"example-new-secret"}},"roles":[{"id":"fast","ref":"example/example-model"}]}
```

Provider and roles are independently optional, with at least one change present. Provider ID is an upsert key. Omitted provider fields retain existing values. New providers require baseUrl, protocol and models. Credential is either {"operation":"keep"} or {"operation":"replace","value":"nonempty"}. Omission means keep. Null role ref clears that user-level mapping. Omitted roles stay unchanged. Validate target layer, URL, protocols, references and policy through existing engine logic before writing. Reject unknown or noneditable fields. No delete operations or project writes. Under a shared writer lock compare revision and persist the entire update atomically, preserving unrelated fields. Conflict performs zero writes. No network traffic on save. Return schemaVersion 1 and status ok, conflict, invalid, or denied. The host rereads after success. Plan interoperation with the existing TUI settings writer and test cross-process conflicts, failure consistency and concurrent writes.

## Explicit test

Command atlas models settings-test consumes {"revision":"opaque","providerId":"example","modelId":"example-model"} on stdin with the same fd 3 key. Use only the saved configured provider and selected model. Resolve configuration once and validate the revision, model membership and actual applicability of workspace policy before sending. Preserve local providers while rejecting unsupported URL schemes, embedded credentials, and redirects to a different origin. A test must use the provider's actual transport, only send a fixed minimal non-user prompt, and apply a bounded deadline. No fallback or automatic probe of other endpoints. Never run tools or write settings. Return schemaVersion 1 and status connected, conflict, invalid, denied, auth_required, model_unavailable, timeout, or failed.

Validate the published npm package and structured exit contract, redaction, unchanged request counters on read/save/reject, selected-provider-only inference, credential rotation, role precedence, and TUI interoperability. Report the supported protocol and package versions for AtlasWeb integration.
````

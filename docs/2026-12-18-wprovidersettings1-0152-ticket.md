# W-PROVIDERSETTINGS-1 工单 · Provider 设置与显式连接测试 @ 0.1.152 候

- 出单：atlas-mainline-f4 · 2026-12-18 · 状态：v1.1（Atlas-reveiw 审计**有条件通过**——4 必改冻结项折入 §2a，复核闭后按审计先行序放行 Main）
- 需求锚：PR #44 `docs/atlasweb-provider-settings-contract.md` @00bda71a（草稿）+ SDD v1.1 @070f560c（D1–D5 五裁决已落盘）+ 31 项验收矩阵 `docs/2026-12-18-provider-settings-acceptance.csv`（C5/R5/U7/L5/T6/S1/G2）
- 基线：SDD 自载核查基线 master @14fdb40c、npm 0.1.151；本单出单时 master = 070f560c

## §0 f4 活码重核（SDD §4 七行锚点对现树实证）

| SDD 锚点 | 现树实证 | 判 |
|---|---|---|
| `src/atlascode/cli.ts:87–105` + `handlers/{modelsResolve,mcpPanel}.ts` 早分发 | cli.ts:87-105 models resolve 窄分发块 + mcpPanel 同形早拦截（0.1.151 在役）；两 handler 文件在案 | ✅ |
| `src/cli/mcpPanelKey.ts:71` fd 3 中性读取器 | readMcpPanelKey 定义恰 :71（句柄类型确认 + 恰 32B + EOF 协议 + 调用方独占 Buffer） | ✅ |
| `src/engine/config/settings.ts:405,520` 两套更新入口及缓存 | :405 updateSettingsForSource（engine 侧）；:520 loadSettingsFromDisk/级联合并区 | ✅ |
| `src/tui/utils/settings/settings.ts:412` TUI 重复入口 | :412 同名 updateSettingsForSource（TUI 侧独立副本——「两套更新入口」claim 实证） | ✅ |
| `src/modelprovider/roles.ts:89,147,247` | :89 getRoleConfig；:147 roleKey 池首区；:247 resolveModel("provider/model-id") | ✅ |
| `src/tui/utils/modelSetup.ts:47` + `settings.template.json` wire 映射 | :47 provider 对象 `api: 'openai-completions'` + `baseURL`（wire↔磁盘映射实证；模型对象含容量等字段禁字符串数组覆盖成立） | ✅ |
| `src/modelprovider/clients.ts:27` + `modelprovider.ts:702,1300` | :27 OpenAI client 构造（baseURL/apiKey）；:702 chat.completions.create；:1300 verifyKey 选 fast 角色链（「不能用于本契约」claim 实证） | ✅ |
| `modelPolicyGate.ts` + `adapters/endpointConfigSourceAdapter.ts` | 两文件在案（0.1.150 波产物 + 既有 adapter） | ✅ |

结论：**SDD §4 现状表全部成立，无幽灵锚**。

## §1 五裁决要点（SDD §2 已裁决协议边界，全表为实施与验收依据）

1. **D1 换址与旧密钥**：已有密钥时规范化端点变化（含同源换路径）必须显式 replace 并重新提供密钥；keep/省略返回 denied；旧密钥不得经任何途径带到新端点；地址不变仍可保留原密钥。
2. **D2 单引用与多模型池**：非空 ref = 用户首选（直接 model + models 首位对齐去重保序保元数据）；null 在无备用配置损失时清除两种映射表示；有损清空 denied。
3. **D3 模型列表**：省略不变、提供即有序整表替换；允许移除未引用成员；按最终状态拒空表/重复 ID/悬空引用；同 ID 保原元数据；禁删 Provider。
4. **D4 披露与坏配置**：只列可编辑用户声明；仅生效引用受限 → effectiveRef 与 source 双 null；声明禁止披露或损坏不可无损表达 → read exit 1 stdout 空禁伪造空表。
5. **D5 协议与时限**：v1 仅 openai-completions；stdin ≤256 KiB 输入总时限 5s；显式测试总时限 10s 零重试；**所有 3xx 停止禁跟随（含同源跳转）**；保留无认证本地服务。

## §2 f4 采认裁定

1. **SDD v1.1 采认**：五裁决为协议边界单源；附录 PR #44 原文为契约依据；冲突时以 D1–D5 为准，未经裁决不得放宽限制（SDD 显文）。
2. **三命令同版协议一起验收**：`atlas models settings-read / settings-update / settings-test`，均 `--json --schema-version 1`；exit 0 协议响应（conflict/invalid/denied 属正常响应）/ 2 参数错 / 1 内部失败；非零 stdout 恒空。
3. **revision 形**：宿主私钥 + 独立用途前缀 HMAC-SHA-256（同 mcp 面板 fd 3 管道复用形）；禁无密钥摘要/启动随机密钥/仅脱敏签名；恒定时间比较。
4. **事务红线（§5）**：跨进程锁同规范目标路径（不锁被 rename 替换 inode）；锁内绕缓存重读；最小补丁保未知属性；原子替换前后故障语义显文（替换前保原件、替换后已提交禁承诺回滚）；TUI 全部写入同锁合并、陈旧整表写检测；不在锁内等 stdin/网络。
5. **测试红线（§6）**：显式测试唯一出站路径；前置拒绝零请求；固定短消息 `ping` 非流式最小预算；禁 200 即成功；禁回显上游正文/头/请求体/令牌/prompt；全程不写设置。
6. **波界**：范围排除 Provider 删除/清空凭据/项目策略层写入/白名单修改/默认角色/模型参数编辑/工具调用/隐式探测/自动回退；TUI 交互与文件格式保留仅收敛写入事务。

## §2a 审计必改四件（Atlas-reveiw 2026-12-18 有条件通过；冻结级，实施须逐条落入 W0/W1 schema 冻结件）

1. **baseUrl 显式 null 钉 invalid**：§4.1「显式 null 不作为保留指令」的落点 = update 返回 invalid（Provider 不可无端点，与新建完整性/禁删一致）。
2. **D2 清空判据落钉**：有效性以「清空后 configuredRef 实算 null（含池首回退路径）」复验；单成员池清空须连带移除池本身；多成员池 denied 不变；**U05 补负腿**「仅删直接 model 池首仍解析 = 清空虚化」。
3. **D1 规范化端点同一性落钉**：同一性 = scheme+host+port+**path** 规范形（path 在比较内）；userinfo/query/fragment URL 永不为比较基（read 已 null）；尾斜杠/默认端口等价形显文。
4. **§6 预注册补**：拒绝/conflict 腿 = content+mtime **双不变**（防同字节重写假绿）；**决策表冻结**（审计裁定，入 schema 附件）——存储面拒绝只打「锁结构」（policy/availableModels/受管端点覆盖目标 → denied），不打「用受限」；普通用户声明可存（形状+引用存在性校验），使用面由 D4 双 null + 推理门（W-ALLOWLIST-1）承担；策略禁止引用在锁定结构内 → U06 denied；仅生效引用受限 → 可存 + 双 null（R01/R04 正常读）；用户手工编辑文件在波界外不受本契约辖，协议面不提供等同通道即达标。

审计实证附账（采认依据）：附录 vs pr44-ac 逐字 diff MATCH；四处草稿差异全核实为**收紧**（草稿态四洞：旧密钥带新端点/烧备用池/伪造空表/同源跳转捕 Authorization 头）；越层封堵为真危险面（resolveModel provider 存在模型缺项仍返回完整对象、getRoleModels refs=rolePool 直喂出站链）→ D3 成员逐项检查 + §4.2 双层校验必要性定谳；proper-lockfile ^4.1.2 已是直依赖（package.json:89）；**updateSettingsForSource 引用面 37 文件**（见 §3 W2 增补）。

## §3 实施段位（SDD §7，审计复核闭后放行）

| 段 | 交付 | 矩阵 |
|---|---|---|
| W0 复核与审计 | 冻结 schema + CSV；**Atlas-reveiw 审计结论在先**（对照草稿 vs D1–D5 差异，重点：换址省略凭据/清空多成员池/读取失败/同源跳转） | — |
| W1 协议和读 | 窄入口/fd 3/严格输入/快照脱敏/revision；读及失败路径零副作用可执行证据 | C01–C05、R01–R05 |
| W2 文件事务 | 统一 engine/TUI 写入基础设施；多进程/崩溃注入/缓存/TUI 回归先行；**写者清点单 = 冻结交付件**（updateSettingsForSource 引用面 37 文件全清点，统一事务收口同目标路径全部写者，不止 engine/TUI/向导三面）；Windows rename 非原子 = G02 双平台已知面（实施注记） | L01–L05 |
| W3 更新 | 组合 patch/锁内比较/策略校验/凭据轮换/保存重读；拒绝路径文件不变 | U01–U07 |
| W4 测试 | 单目标传输/状态归类/无认证本地/重定向隔离/限时退出 | T01–T06 |
| W5 完整交付 | e2e 全 gate/公开 schema/迁移说明/判定单/发布件核验 | S01、G01–G02 |

## §4 版本与授权

- **版本指派**：0.1.152 候（f4 段 L 单点；SDD「首个支持版本待发布件核验」）。
- **段 L 本波无预授权**：SDD §7 W5 显文「段 L 另获用户授权」——发布前须用户新鲜亲署（0.1.151 波预授权系 PR #43 链波界，不延及本波）。

## §5 角色与信号面

- 审计先行（用户指定序）：本单 + SDD v1.1 + PR #44 契约 → Atlas-reveiw 审计 → 必改修订复核通过 → **才**发 Main 实施派发。
- 实施：AtlasCode 架构实施Main（TDD 按 §3 段位）；Mac 端同步；W5/G02 双平台。
- AtlasWeb 对端：SDD 显文「尚未核验 AtlasWeb 端适配」——宿主消费逻辑核验归 AtlasWeb 侧（atlasweb-main），跨仓双向通知照旧。

## §6 门禁面（不豁免）

- gate 判定单 + 双 counter + 发布件直验三层形 + SRI v0.1.152 + CHANGELOG 破坏面显文。
- 预注册形：① bun 确定账（开工 tip ±0 + TDD delta 列名）② help/canon/载体 Δ 预注册（三新命令走 bin 壳早分发缝位——预期 help Δ=0 双面同 0.1.151 形，实施面勘察后落 whitelist）③ 双 parser 一致性腿（main.tsx/parse.ts 预期零触碰）④ G01 既有协议回归（models resolve / headless / TUI / MCP）零回归为 P0 腿。
- §6a W-ALLOWLIST-1 波裁定沿用：settings 写入面涉 availableModels/policy 时禁借用户层绕过（D4/U06）。

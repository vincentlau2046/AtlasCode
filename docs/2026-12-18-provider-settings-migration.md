# Provider Settings 协议 v1 — 宿主迁移说明（W-PROVIDERSETTINGS-1，0.1.152 候）

- 契约：PR #44 @00bda71a + SDD v1.1（用户五裁决 D1–D5）
- 冻结 schema：docs/2026-12-18-provider-settings-schema-v1.md
- 验收矩阵：docs/2026-12-18-provider-settings-acceptance.csv（31 项）

## 1. 面向宿主（AtlasWeb / TUI 面板）的接入要点

三个 CLI 命令（均 `--json --schema-version 1`，退出码 0=协议响应 / 2=参数错 / 1=内部失败）：

| 命令 | stdin | stdout status 域 |
|---|---|---|
| `atlas models settings-read` | （不读） | ok |
| `atlas models settings-update` | `{revision, provider?, roles?}` | ok / conflict / invalid / denied |
| `atlas models settings-test` | `{revision, providerId, modelId}` | connected / conflict / invalid / denied / auth_required / model_unavailable / timeout / failed |

宿主密钥通道：fd 3 恰 32 字节 + EOF（500ms 限时）；宿主每次 spawn 生成一次性
随机密钥并从内存及时清零；revision 为 `ps1.` 前缀 HMAC（opaque），宿主原样
回传，禁解析禁缓存跨密钥复用。

## 2. 版本兼容与降级红线

- **旧版 CLI（<0.1.152）不支持三命令**（bin 壳落入普通启动路径）。宿主探测
  不支持时**禁用设置功能**，**禁止降级为宿主直写 settings.json**——直写绕过
  跨进程锁（proper-lockfile）与 revision 冲突面，会与长驻 TUI 的热缓存写竞争
  （SDD §5-3 陈旧整表覆盖风险）。
- 协议升级：schemaVersion 只增不改；宿主声明支持的版本集合须显式核对
  `--schema-version` 的报错回执（exit 2）。

## 3. 行为契约要点（宿主 UI 呈现）

- **conflict**：revision 陈旧——宿主须重跑 settings-read 刷新后重试，禁自动
  重放旧 revision。
- **denied**：本地策略阻断（managed 层锁 provider/role、restricted 模式、
  D1 换址未显式 replace、多成员池清空）。UI 应呈现「策略/安全阻止」而非
  「失败」。
- **invalid**：请求形/成员/端点协议不合法（零请求零写）。UI 应呈现表单错误。
- **settings-test 计费提示**：宿主须在触发前明确告知一次测试可能向上游计费；
  禁止保存后自动调用（SDD §6）。
- settings-test 不回显上游正文/响应头；宿主不得向用户展示原始网络错误。
- settings-test 10s 总时限、零重试零回退；timeout ≠ failed（前者呈现
  「网络/端点无响应」方向，不归为服务错误）。

## 4. 凭据安全边界

- update 的 credential `keep`/省略 = 保留旧值；`replace` = 显式换值；`null`
  = 删除。响应永不回显密钥（hasKey 布尔投影）。
- D1：已有密钥的 Provider 换端点（规范形 scheme+host+port+path 变化或前后
  目的地无法判定）必须同单显式 replace 凭据——防端点改道 + 旧密钥外泄。
- settings-test 仅使用该 Provider 自绑 apiKey；无密钥本地服务照发（无认证
  模式）；不继承 env / 其他角色 / 其他 Provider 凭据（哨兵测试腿锁定）。

## 5. 已知限制（v1）

- 协议单支：仅 `openai-completions`（unknown protocol → invalid 零请求）。
- stdin ≤256KiB / 5s；响应体读取 ≤64KiB（超出中止 → failed）。
- settings-test 不做模型列表探测、不做连通性缓存——每次真实单发。
- Linux managed 层路径硬编码 `/etc/atlas`（单测不可注入；策略腿为 core
  纯函数级验证）。

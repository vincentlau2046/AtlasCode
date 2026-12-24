# W44-CS settings-read `view` / capabilities `auto_diagnostic` / `auto_failure_kind` schema v1

> 契约锚 = SDD `docs/2026-12-23-web-01x-settings-workbench.md` §CS1–CS3
> (@96eb0cad，冻结面唯一事实源) + 工单 `docs/2026-12-23-w44-cs-ticket.md`
> v1.1 (@56309e06，治理包装 + §5 裁定点)。本文 = §5-① 裁定要求的「各集
> governing doc + 应用面显文」落档面 + CS2 wire 形登记 + §5-⑦ B 形裁定
> 登记（工单 v1.1 同文，schema 面单点维护处）。

## §1 封闭枚举四集分列（工单 §5-① 裁定，各集各有所据非合并）

| 集 | 值（冻结序） | governing doc | 应用面 |
|---|---|---|---|
| `origin` | user · project · local · policy | SDD §CS1 | `view.providers[].origin`（声明源投影；声明优先序 user→project→local→policy，同 id 胜出源定值） |
| `source`（view 面） | user · project · local · policy · environment | SDD §CS1 | `view.providers[].source` 与 `view.default_model_source`。v1：文件表供应与 origin 同源（environment 为模型解析臂保留位；经 default_model_source 可产 user/environment/policy） |
| `source`（errors 面） | user · project · local | SDD §CS1 | `view.settings_file_errors[].source`（policy 读失败 fail-closed 于主读面，不在此明文） |
| `code` | corrupt · invalid | SDD §CS1 | `view.settings_file_errors[].code`（corrupt = 不可读/JSON 解析失败；invalid = JSON 合法但 settings schema 校验拒） |
| `source`（wire 通用） | user · project · local · policy · plugin · builtin · unknown | web-01x-code-wire-v1 §5 | 辖其余 list 类命令（本卡范围外命令）；**不辖** settings-read 面内字段（工单 §5-②：settings_file_errors ≠ partial_errors 通用形，SDD 冻结字段名为准） |

## §2 settings-read additive `view`（CS1；0.1.171 候）

响应顶层面：`{schemaVersion:1, status:'ok', revision, providers, roles, view}`——
`view` 为 additive 可选（旧消费者零影响，CS-06 容忍未知字段）。既有五字段零动。

```json
"view": {
  "cwd_realpath": "<realpath(process.cwd())>",
  "default_model_ref": "<ref|null>",
  "default_model_source": "<五值|null>",
  "providers": [{"id","origin","source","writable_via_cli","policy_locked","baseUrl","protocol","models","hasKey"}],
  "settings_file_errors": [{"source","code"}]
}
```

- `writable_via_cli`：仅 `origin === 'user'` 为 true（settings-update 仅写 user 层）。
- `policy_locked`：provider id 在 policySettings.providers 表在场（U06 锁结构同判据）。
- `default_model_*`：模型解析单源 resolveModelConfigQuery({}).effectiveDefault——
  resolved → {ref, source}；unavailable → 双 null（fail-closed 不猜）；resolved
  source=builtin（理论位，可达性表 v1 不产）→ source 映射 null。
- **禁返面**：env 原文 / apiKey 值 / 全量配置路径。
- **读取零副作用（CS-03）**：纯读 + 内存投影，零写零目录创建零网络。

## §3 capabilities additive `auto_diagnostic`（CS2a；0.1.171 候）

snapshot 顶层面 additive——**已双签 v1 additive 恒在场键**（W44-CS gate 必改
族 1 裁定：P-T01/P-T04/B-T09 三锁升级七键 canonical；handler 恒产出，live
wire 恒在场；注入缝缺省面 = 函数级旧调用面六键守恒，非 wire 面）。登记面：

| 顶层键集 | 值 | 锁 |
|---|---|---|
| 旧 v1 六键 | v · workspace_id · session_id · model · modes · rules | 既有 P-T 族（注入缺省面守恒） |
| **v1.1 canonical（恒在场）** | 旧六键 + `auto_diagnostic` | P-T01/P-T04（live）+ B-T09 七键 canonical |

（session 键仍为 additive optional——仅 --session-id 在场出现。）

```json
"auto_diagnostic": {"configured": true, "model_ref": "glm/glm-5.3-flash", "credential_status": "unverified", "note": "static_config_only"}
```

- `configured`：'small' 角色池非空（isHeadlessClassifierAvailable 同一判据，零网络探针）。
- `model_ref`：池首经 resolveModelConfigQuery({ref}) 既有披露门——门拒/不可用 → null。
- `credential_status`：封闭枚举 v1 只产 `unverified|missing`（`verified|invalid`
  为冻结枚举保留位，状态面后续波启用，枚举零变更）。
- `note`：恒 `static_config_only`（v1 形显文）。

## §4 `auto_failure_kind`（CS2b；0.1.171 候）——**B 形裁定**（工单 v1.1 §5-⑦，F4 countersign）

- `AutoClassifierVerdict` deny 支 additive `failureKind ∈ {unparseable, timeout,
  service_error}`：unparseable = 缺 classify_result 块/schema 解析失败；timeout =
  AbortError/TimeoutError（落钉 B 超时族）；service_error = 其余异常。
  **正常 shouldBlock 拒绝与 allow 恒不附**。
- wire 投影面 = **permission_denials 记账面 additive `auto_failure_kind`**
  （stream-json result 事件既有 permission_denials 数组内条目）。approval_denied
  事件**零发射守恒**（mapDenyEvent classifier→null 设计性防线 + B 卡
  source={hard_rule,tool_self} 双值冻结零 delta——A 形否决理由：misattribute
  防线重开 + 契约 delta + 语义险三重代价不成比例）。
- **Web lane 双向知会义务**：CS2b 观测面 approval_denied→permission_denials 变更
  ——W44 pairing 锁行随记 + Web S4 交叉验收读数面按 permission_denials 对表。
- 正文不泄露（CS-04）：service_error reason 只含异常类名，零异常消息原文。

## §5 单组织首发发布形（工单 §5-④；2026-12-23 用户裁定）

- `@atlaswork/atlascode` = 0.1.171 起唯一发布通道（双面镜像纪律废止）；
  package.json name 与 `src/shared/identity.ts PACKAGE_NAME` **同一变更钉形**
  （守卫单测 tests/unit/w44cs-pin-shape.test.ts P2 锁）。
- 两代安装源 update 语义：≤0.1.170 的 @atlasharness 安装 = 终版（其 update 查
  @atlasharness latest 恒无更新，正确终态，零迁移动作）；0.1.171+ 查
  @atlaswork 自然续链。
- 字面清单 packageNameLiteral 重锚 @atlaswork（旧 org 字面 src 非注释行清零）。
- bin 双命令（atlas/atlascode）独立于包名；HTTP UA 品牌串
  （buildUserAgent = PRODUCT_NAME/VERSION/REPOSITORY_URL 三元）零 PACKAGE_NAME，不受影响。

## §6 兼容与验收对表

- CS-06：旧 Web+新 Code（旧端容忍未知字段零解析失败）/ 新 Web+旧 Code（新端
  关闭不可用动作）。
- 判据编号正典 = SDD §CS3 表（CS-01～07）；gate 活体腿与新增腿自 CS-08 起。

# CS / CB · W44 设置中心与 W45 工作台的 AtlasCode 配套 SDD

[总入口](2026-12-23-web-01x-index.md) · 对应计划 Web **0.1.44（CS1–CS3 / Code 0.1.171）** 与 **0.1.45（CB0–CB3 / Code 0.1.172）**。主责为 AtlasCode 实施组，Web 对应组协审。共同协议面（D6 退出码、stdin/fd 3、版本协商、脱敏、域规则）见 [线规格 v1](2026-12-23-web-01x-code-wire-v1.md)。前置为 W43 验收发布（Code 0.1.169 + Web 0.1.43 锁定配对）。

**开工前核对**：Code master SHA 与 `@atlaswork/atlascode` 正式包；若 0.1.171/0.1.172 槽位已被占用，先更新总入口映射再写代码。每步 RED 转 GREEN，测试文件放 `tests/unit/`。

## CS1 · settings-read 增加 view 投影（0.1.171）

现状（已实勘）：`settings-read` 经 `src/atlascode/cli.ts:115-131` 早期拦截分发，argv 严格 `--json --schema-version 1`，密钥经 fd 3（32 字节），stdout 已含 `{schemaVersion:1, status:'ok', revision, providers:[{id,baseUrl,protocol,models,hasKey}], roles:[{id,configuredRef,effectiveRef,source}]`（`src/cli/providerSettingsCore.ts:350`，基于 user 层表）。HTTP 级 `editable` 由 Web 自算，Code 不返回。

**新增 additive 可选字段 `view`**（旧消费者零影响）：

```json
{
  "v": 1,
  "status": "ok",
  "revision": 7,
  "providers": [{"id":"anthropic","baseUrl":"https://api.anthropic.com","protocol":"anthropic","models":["claude-sonnet-4"],"hasKey":true}],
  "roles": [{"id":"main","configuredRef":"anthropic/claude-sonnet-4","effectiveRef":"anthropic/claude-sonnet-4","source":"user"}],
  "view": {
    "cwd_realpath": "/tmp/demo-project",
    "default_model_ref": "anthropic/claude-sonnet-4",
    "default_model_source": "user",
    "providers": [{"id":"anthropic","origin":"user","source":"user","writable_via_cli":true,"policy_locked":false,"baseUrl":"https://api.anthropic.com","protocol":"anthropic","models":["claude-sonnet-4"],"hasKey":true}],
    "settings_file_errors": [{"source":"project","code":"corrupt"}]
  }
}
```

封闭枚举：`origin: user|project|local|policy`；`source: user|project|local|policy|environment`；`settings_file_errors[].source: user|project|local`；`code: corrupt|invalid`。禁止返回：env 原文、apiKey、全量配置路径。

实施步骤：

1. RED：`tests/unit/providerSettingsView.test.ts` 断言两个隔离配置根下 user/project 来源分列、`writable_via_cli` 仅 user 为 true、`policy_locked` 映射正确、损坏 project settings 文件产生 `settings_file_errors` 条目。
2. 实现：`src/cli/providerSettingsCore.ts` 新增纯函数 `buildSettingsView(userSettings)`，读 `getSettingsForSource('projectSettings'|'localSettings'|'policySettings')`（`src/engine/config`），realpath 归一 cwd。最小 diff，不动既有 providers/roles 字段。
3. GREEN：`bun test --isolate tests/unit/providerSettingsView.test.ts`。

## CS2 · permissions capabilities 增加 auto_diagnostic 与 approval_denied.auto_failure_kind（0.1.171）

现状（已实勘）：`permissions capabilities`（`src/cli/permissionsCapabilitiesCore.ts`）`modes` map 返回 `{available:boolean, reason?:'policy_denied'|'workspace_untrusted'|'model_unsupported'|'classifier_unavailable'|'scope_denied'}`；`print.ts:2111-2133` 启动期 Auto fail-closed 已发 `{type:'system', subtype:'permission_mode_failed', v:1, ...}` 并 exit 1。文件头 23-26 行注释「classifierAvailable 恒 false」已过时（`isHeadlessClassifierAvailable()` 实际检查 `getRoleModels('small')`）。

### CS2a · auto_diagnostic（capabilities stdout additive 对象）

```json
{"configured": true, "model_ref": "glm/glm-5.3-flash", "credential_status": "unverified", "note": "static_config_only"}
```

- `credential_status` 封闭枚举 `unverified|missing`（v1 只产这两值，`verified|invalid` 留冻结枚举位，状态面后续波启用，枚举零变更）。不做网络探测。`model_ref` 仅在现有模型查询披露规则允许时返回，否则 null。

### CS2b · auto_failure_kind（approval_denied additive 字段）

`src/permissions/autoMode/classifier.ts:66-156` `AutoClassifierVerdict` 增加可选 `failureKind?: 'service_error'|'timeout'|'unparseable'`：

- `unparseable`：缺 `classify_result` 块或 schema 解析失败。
- `timeout`：`AbortError` / `TimeoutError`。
- `service_error`：其他异常。
- 正常 `shouldBlock:true` 拒绝不带 `failureKind`。

`print.ts:1990-2013` autoDecide 分支在 `approval_denied` 事件上 additive 输出 `auto_failure_kind`（镜像 1820-1845 行既有字段透传形），fail-closed 拒绝行为不变。

实施步骤：

1. RED：`tests/unit/autoFailureKind.test.ts` 五腿——允许（无 failureKind）、正常拒绝（无 failureKind）、无法解析（unparseable）、超时（timeout）、服务异常（service_error）；外加 capabilities 输出含 auto_diagnostic 且 credential_status ∈ 枚举。
2. 实现：classifier 三处 catch 分类 + verdict 透传 + print 事件字段 + capabilities 对象；同步删除过时头注释。
3. GREEN：`bun test --isolate tests/unit/autoFailureKind.test.ts tests/unit/permissionsCapabilitiesCore.test.ts`。

## CS3 · 正式包与交叉验收（0.1.171）

1. 全门禁按 [release-governance](release-governance.md)，发布 Code 0.1.171，锁配对行（总入口 SOP 第 3 步）。
2. `@atlaswork` 清洁安装 0.1.171 + Web 0.1.44，跑 CS-01～07 与 Web S1–S6 全量场景，归档通过/跳过/失败计数。

| ID | 场景 | Code 侧通过证据 | 对应 Web |
|---|---|---|---|
| CS-01 | 两隔离配置根同名项目，user/project 值不同 | view.origin/source 分列正确，无串读串写 | S1 |
| CS-02 | 双窗口同 revision 更新 | 冲突不覆盖，revision 回读正确 | S2 |
| CS-03 | 读取零副作用 | 无推理、无网络、无文件写入、无目录创建 | S3 |
| CS-04 | 分类器允许/拒绝/无法解析/超时/缺认证 | failureKind 五腿如实分类，正文不泄露 | S4 |
| CS-05 | auto_diagnostic 脱敏 | 无凭证、无 env、credential_status 如实 | S5 |
| CS-06 | 旧 Web + 新 Code / 新 Web + 旧 Code | 旧端零新字段解析失败，新端关闭不可用动作 | S6 |
| CS-07 | 损坏 settings 文件 | settings_file_errors 明示，读取不崩溃 | S6 |

**停止条件**：密钥进入响应或日志、读取产生网络调用、策略锁定被绕过、view 与实际启动解析不一致。出现即停并回协调 session。

## CB0 · CE2 消费判据勘误与工作台事实核对（0.1.172）

CE2 已在 0.1.170 发布。五旗标（`--task-execution-version 1 --task-execution-id <uuid> --task-execution-task-id <id> --task-execution-expected-revision <n> --task-execution-turn-id <uuid>`）同现同缺，argv 冻结见 `src/cli/handlers/taskExecutionLaunch.ts`。

1. **D6 勘误**：`docs/2026-12-23-ce2-task-execution-schema-v1.md` §5 仍写 rc1 处理 not_found/corrupt/scope_denied，与 `tasksExecutionsCore.ts` 实际（业务失败 → rc0 + stdout `{v:1,error}`）不符。实施 PR 在该文档追加 `## 8. 勘误 v1.1（D6 查询退出码与消费判据）`，确认 D6 表并钉消费判据：rc0 只代表传输层成功，必须校验 `v===1` 且无 `error`。不改写冻结历史段落。
2. **CB 关联字段核对**：读 `src/engine/tasks/execution.ts:225-275`（task_execution / task_execution_result 事件）与 projectExecutionRecord。若两事件或查询记录缺 `session_id`/`turn_id` additive 字段，按最小 diff 补齐并加契约测试；字段已齐则只登记核对回执。
3. RED：`tests/unit/taskExecutionCorrelation.test.ts` 断言事件与查询记录均含权威关联字段且 additive。GREEN 后进入正式包。

## CB1 · 工作台事实核对与交接（0.1.172）

| ID | 探针 | 验收 |
|---|---|---|
| CB-01 | 普通问答、无工具、带任务、待答与待批并存 | 事件不重复、不串会话，无推断百分比 |
| CB-02 | 两独立工作区同名项目、断连重连 | 回执归属正确，重连不重复执行 |
| CB-03 | 一任务多工具、跨轮作业、子 Agent | 仅权威 ID 互链，unknown 与完成分开 |
| CB-04 | CLI 取消回合、任务完成、测试失败、文件已改 | 四态分别可证，不宣称回滚或验收 |
| CB-05 | 面板切换零副作用 | 无探测、无写入、无重复启动进程 |

## CB2 · 正式包与交叉验收（0.1.172）

发布 Code 0.1.172，锁配对行，`@atlaswork` 清洁安装 0.1.172 + Web 0.1.45，跑 CB-01～05、CE-01～07 样本移交与 Web B1–B7 / WE-01～08。

**停止条件**：重开 CE2 v1 冻结字段、以退出 0 当查询成功、用标题或时间关联执行、普通发送冒充指定任务执行。出现即停。

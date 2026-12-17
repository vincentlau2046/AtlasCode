# AtlasWeb effective model configuration — public schema v1

> **W-MODELCFG-1（0.1.148）**。契约锚 = `docs/contracts/atlasweb-model-config-contract-v1-snapshot.md`（逐字快照 @e5f6e24a；PR #41 合并后以 master 活锚为准）。本文件 = 契约要求的开头登记面（"Register the field shapes and closed enum values in the public schema before implementation"）：冻结枚举表 + wire 形 + 运行时可达性决策表。枚举单一常量源 = `src/modelprovider/modelConfigEnums.ts`（单测锁：`tests/unit/modelConfigEnums.test.ts`）。

## Closed enums（冻结表）

| Enum | Values（序即冻结序） |
|---|---|
| `Source` | `builtin` · `user` · `project` · `local` · `environment` · `policy` |
| `ReasonCode` | `model_not_configured` · `unknown_model` · `policy_denied` · `workspace_untrusted` · `configuration_invalid` |
| `CredentialStatus` | `unverified` · `missing` · `invalid` · `verified` |
| `ModelMetadata.fallback` | `used` · `not_used` · `unknown` |

新增枚举值或改变既有值语义 = 新协商版本（契约条款逐字）。

## Wire shapes（契约逐字）

```ts
type ModelChoice = {
  ref: string            // canonical reference（执行 CLI 接受形；别名已解析）
  displayName: string    // provider 元数据 name ?? ref
  source: Source         // 贡献该 choice 的层
  reasonCode: ReasonCode | null
  credentialStatus: CredentialStatus
}
type Resolution =
  | { status: 'resolved'; ref: string; source: Source }
  | { status: 'unavailable'; reasonCode: ReasonCode }
type QueryResponse = {
  schemaVersion: 1
  effectiveDefault: Resolution
  choices: ModelChoice[]
  requested?: Resolution   // 仅 --ref 提供时在场（unknown/denied 亦在）
}
type ModelMetadata = {       // --model-metadata-version 1 opt-in，仅 stream-json
  schemaVersion: 1
  requestedRef: string | null
  observedRefs: string[]     // distinct，first-observed 序
  fallback: 'used' | 'not_used' | 'unknown'
}
```

## 运行时可达性决策表（v1 实产子集显文）

| 枚举值 | v1 运行时 | 依据 |
|---|---|---|
| `Source=builtin` | 理论位 | 级联全未供应选定值时的归属缺省；现树角色缺省为硬默认 `premium`（无内置模型条目），实际产 `model_not_configured` 而非 builtin 选择 |
| `Source=user` | **产** | user settings `modelRoles`/`providers` 供应 |
| `Source=project` | 不产 | project/local 不入 modelprovider 级联（settings 裁定，安全收紧） |
| `Source=local` | 不产 | 同上 |
| `Source=environment` | **产** | `ATLAS_<ROLE>_MODEL` 覆盖胜出 |
| `Source=policy` | **产** | managed-settings（policySettings）供应 |
| `ReasonCode=model_not_configured` | **产** | 角色无直配且池空 |
| `ReasonCode=unknown_model` | **产** | 显式 ref / env 覆盖不可解析 |
| `ReasonCode=policy_denied` | **产** | `availableModels` 披露门拒绝（显式选择策略面裁定，工单 §5；W-ALLOWLIST-1 @0.1.150 起 headless 执行侧同门：主选拒绝 = `result.errors` 恰单元素 `["policy_denied"]` + 非零退出，见下 §边界 2） |
| `ReasonCode=workspace_untrusted` | 不产 | 现树无 workspace trust 机制（grep 零命中）；trust 落地后按契约接入 |
| `ReasonCode=configuration_invalid` | 不产 | settings 解析错误不阻断（passthrough 透传面）；strict 校验落地后接入 |
| `CredentialStatus=unverified` | **产** | 适用凭据存在且未验证（最小形裁定，2026-12-17） |
| `CredentialStatus=missing` | **产** | 适用凭据三源（provider 表 apiKey ∪ 角色 settings apiKey ∪ `ATLAS_<ROLE>_API_KEY`）全空 |
| `CredentialStatus=invalid` / `verified` | 不产 | 需权威验证结果在案（现树无验证存储）；零网络探针红线 |
| `fallback=used` / `not_used` | **产** | 主 loop fallback store（`loopFallbackStore.ts`） |
| `fallback=unknown` | **产** | loop 未武装（早夭于 loop 入口前） |

## null / 缺席语义

- `reasonCode: null` = choice 通过配置与策略检查（v1 过滤后 choices 恒 null）。
- `requested` 缺席 = 未提供 `--ref`；在场时 unknown/denied 也以 unavailable 形出现（不抛错）。
- `requestedRef: null` = 调用方走默认（无 `--model`）。
- `observedRefs: []` = 无运行时确认的模型（含失败 result 路径）。
- 非零 exit stdout 恒空；`--json`/`--schema-version 1` 缺失或版本不支持 = exit 2；查询失败 = exit 1。

## 边界显文（回票报备项）

1. **env 覆盖收窄池臂**：`ATLAS_<ROLE>_MODEL` 在场时该角色解析臂 = env ref 单臂（resolver 既有语义），choices 相应收窄。
2. **availableModels 门 vs headless（W-ALLOWLIST-1 @0.1.150 修订）**：查询面按门过滤披露/拒绝 requested（0.1.148 起）；0.1.150 起 headless 执行侧同门——生效主选（显式 provider ref / 角色别名池头含 env 臂 / 默认角色池头含 env 臂）被拒 = 首次推理前任务级终态：stream-json `result` `subtype=error_during_execution`、`errors` 恰单元素 `["policy_denied"]`、进程非零退出（rc 1）；请求内角色池与回合级 fallback 的被拒候选跳过（推进游标、零请求、不标 fallback used）。TUI 全链零变（§2-4 裁决）；未配 availableModels = 执行侧零门（0.1.149 行为逐字）。
3. **provider-only ref source**：不在任何角色池/直配位的 providers 表 ref，source 归 `user`（providers 表分层读端口缺席，保守归属；M6 登记）。
4. **choices 直配臂**：直配 model 与池条目并集去重（直配角色可选）。

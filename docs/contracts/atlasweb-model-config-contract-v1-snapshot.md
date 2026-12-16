# [快照] AtlasWeb effective model configuration contract v1

> **Provenance**：本文为 AtlasCode PR #41（head `codex/web-model-config-contract`
> @e5f6e24a，base master @7e910743，文件 `docs/atlasweb-model-config-contract.md`，
> 74 行）之**逐字快照**（2026-12-17 f4 落档；gh pr diff 一手提取）。快照目的 =
> 审计 lane 离线可达锚 + PR 生命周期独立保真。PR #41 合并后以 master 上
> `docs/atlasweb-model-config-contract.md` 为活锚，本快照转历史参照（M6 互引）。
> 快照与 PR 正文逐字一致；W-MODELCFG-1 工单 v1.2 §0/§2 引用皆以本文为锚。

---

# AtlasWeb effective model configuration contract v1

AtlasWeb needs the effective model configuration for an authorized workspace and the models actually used by a task. AtlasCode owns both answers. The initial release target is AtlasCode 0.1.148. The wire version is independent of the npm version.

## Read-only CLI query

`atlas models resolve --json --schema-version 1 [--ref <model-ref>]`

- AtlasWeb invokes the configured AtlasCode executable directly with an argument array, without a shell. It uses the same authorized working directory and execution environment as a task. The optional reference asks for a resolution result for that selection. It does not change the effective default or persist settings.
- Stdout contains exactly one UTF-8 JSON object followed by a newline. No banners, prompts, or diagnostic lines are allowed on stdout. Exit 0 means that a v1 response was produced, including when a model or default is unavailable. Exit 2 means invalid arguments or an unsupported requested version. Exit 1 means the query itself failed. Nonzero exits have empty stdout. The host maps errors, timeout and unsupported CLI versions to its own structured states and never forwards raw stderr to the browser.
- The query uses the task's settings precedence and resolver, including alias resolution, environment overrides and policy restrictions. Use the same code path where possible, including the existing role and provider resolution. It must not initiate inference, probe credentials over the network, start tools, run hooks, solicit trust or modify configuration. Internal shared functions are implementation details. The CLI is the public query entry point for v1.

## Authorization and redaction

The browser supplies a workspace ID. The AtlasWeb host authenticates the request, authorizes the ID and resolves its directory through the existing workspace authorizer before invoking the CLI. The CLI takes the workspace from its working directory. Web authorization does not establish AtlasCode workspace trust or grant tool privileges. AtlasCode applies its own trust and policy rules, including ignoring untrusted project configuration when normal execution would ignore it. When the relevant trust decision cannot be made without interaction, return an unavailable resolution with `workspace_untrusted`.

Responses contain only fields declared by this contract. Do not return credentials, configuration documents, raw environment values, file paths used for provenance, or raw diagnostics. Credentials and transport status are independent of model selection. A configured model can be selectable while its credentials remain unverified.

## Query response

The following types specify the v1 wire shape. All fields are required unless explicitly marked optional. A JSON null means there is no applicable value. Property order is immaterial.

```ts
type Source = 'builtin' | 'user' | 'project' | 'local' | 'environment' | 'policy'
type ReasonCode = 'model_not_configured' | 'unknown_model' | 'policy_denied'
  | 'workspace_untrusted' | 'configuration_invalid'
type CredentialStatus = 'unverified' | 'missing' | 'invalid' | 'verified'

type ModelChoice = {
  ref: string
  displayName: string
  source: Source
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
  requested?: Resolution
}
```

- `ref` is the canonical reference accepted by the execution CLI. Aliases resolve to their canonical reference. Each choice has a unique reference. Do not expose choices whose identifiers the active policy prohibits disclosing. `requested` is present exactly when `--ref` was supplied, even when the reference is unknown or denied.
- `source` is the layer that selected the default or contributed the eligible choice. For explicit requests, use the source of the resolved model choice, not the fact it was requested. Use `policy` when policy dictates the selection or contributes the choice. A policy rejection is a reason code. Build provenance into the shared resolver if necessary. Do not infer provenance from file existence.
- A null choice `reasonCode` means the choice passes configuration and policy checks. `model_not_configured` means the configuration does not supply a model for the requested default or role. `unknown_model` means an explicit reference cannot be resolved. `policy_denied` means a policy disallows selection. `workspace_untrusted` means a required trust decision is unresolved. `configuration_invalid` means the relevant configuration cannot be parsed or validated. Apply the execution resolver's first applicable failure when several conditions hold.
- `missing` requires evidence that no applicable credential is available. `verified` and `invalid` require an existing authoritative result for the same credential and endpoint. Otherwise use `unverified`. These values never trigger a connection attempt.
- Register the field shapes and closed enum values in the public schema before implementation. An additional enum value or a change to an existing value's meaning requires a new negotiated version.

## Execution metadata

A caller opts in on the existing stream-json execution path with `--model-metadata-version 1`. Unrecognized versions fail before the task starts. The flag requires stream-json output. Add only the following field to the existing terminal `result` object, including execution failure results that reach the terminal result path.

```ts
type ModelMetadata = {
  schemaVersion: 1
  requestedRef: string | null
  observedRefs: string[]
  fallback: 'used' | 'not_used' | 'unknown'
}
// Existing result gains modelMetadata: ModelMetadata only with opt-in.
```

`requestedRef` is the explicit model argument or null when the caller follows the default. `observedRefs` contains distinct runtime-confirmed model references in first-observed order. It is empty when no actual model was confirmed. Never infer an observed model from the configured default or the argument alone. A fallback is `used` only when the execution path confirms it, and `not_used` only when that path can rule it out. Otherwise return `unknown`. A model mismatch alone does not establish fallback.

Legacy invocations retain their existing event kinds, fields, types and semantics. Compatibility does not require identical runtime values or byte ordering. There are no new event kinds in v1. Pre-register the opted-in result shape under the public stream-json schema. Run existing strict consumers and result fixtures without the flag. Hosts facing an older CLI or unsupported metadata version omit the flag and preserve the engine default path. The UI reports effective selection or actual execution metadata as unavailable when the corresponding contract is unsupported.

## Acceptance and handoff

Use the full AtlasCode release gate for public CLI and wire changes. Cover shared resolution against real task execution, user and project precedence, environment overrides, aliases, policy denial, trust handling, invalid configuration, missing defaults, known and unverified credential states, opt-in success and failure results, fallback, legacy strict decoding and redaction. Include probes that verify the query reaches neither inference nor hooks. Include a CLI consumer fixture and document the released npm version for AtlasWeb's settings and task composer.

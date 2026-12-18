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

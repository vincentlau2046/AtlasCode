# AtlasWeb MCP inventory and probe v1

The public CLI has two independent commands. AtlasWeb invokes the configured executable with an argv array and uses the host-authorized working directory as cwd.

`atlas mcp inventory --json --schema-version 1` returns exactly one JSON object on stdout.

```json
{"schemaVersion":1,"servers":[{"id":"example","name":"Example","scope":"project","transport":"stdio","revision":"opaque-config-revision","enabled":true}]}
```

Inventory only resolves effective declarations and scopes. It does not connect, spawn servers, enumerate live tools, invoke hooks, prompt for trust, or change configuration. IDs are opaque and unique within the effective workspace inventory. Scope is one of user, project, local, policy, or plugin. Transport is one of stdio, http, sse, or other. IDs and revisions are 1–128 ASCII characters matching [A-Za-z0-9][A-Za-z0-9._:-]*. A revision changes when any effective connection or trust input changes and reveals no credential material. Server names are user-facing labels. Never include endpoints, commands, arguments, raw configuration, headers, or secrets.

`atlas mcp probe --json --schema-version 1 --server-id <id> --revision <revision>` checks exactly one enabled server, using the same effective configuration and engine trust rules. AtlasWeb invokes this only after explicit per-server confirmation and host authorization. Before starting or connecting, resolve the ID again and reject a stale revision, a disabled entry, an unknown ID, or denied trust. Do not start any other server. Apply a bounded timeout and clean up spawned processes and connections. Never invoke tools or persist configuration. Return exactly one JSON object, for example:

```json
{"schemaVersion":1,"status":"connected","tools":["search"]}
```

Status is one of connected, failed, timeout, auth_required, stale, or denied. Tools is an array of names on connected, and empty otherwise. A successful probe describes this connection only. It does not establish task availability. Redact raw errors. Both commands exit 0 for a valid protocol response, 2 for invalid arguments or protocol version, and 1 for internal failure. Nonzero exits have empty stdout.

Validate with startup and connection counters. Inventory must leave both unchanged. An authorized probe hits only the selected server, while stale, disabled, denied and unknown targets leave both counters unchanged. Cover stdio cleanup, remote timeout, duplicate names across scopes, and redaction. Verify the npm artifact before handing the version back to AtlasWeb. Do not change existing list/get semantics.

## v1 scope and enabled semantics

Inventory uses the effective headless discovery result. A project declaration that overrides a user declaration with the same name produces one row with scope project. The wire enum is closed.

| Internal discovery scope | Wire scope |
| --- | --- |
| user | user |
| project | project |
| local | local, reserved until that source participates in headless discovery |
| enterprise, managed | policy, reserved until those sources participate in headless discovery |
| dynamic, claudeai | Omit from this configuration inventory |

The wire value plugin is reserved for entries explicitly attributed to a plugin by a future discovery source. Do not infer plugin ownership from the dynamic scope. The current discovery implementation emits only user and project.

The v1 producer emits enabled=true for effective declarations. This means the declaration is present and has no explicit disabled state in headless discovery. It does not mean policy permits probing. Do not import the TUI-only disabledMcpServers state. The browser schema keeps enabled as a boolean. If headless discovery later gains a disabled state, the existing false value can represent it and probe must reject it before any side effect.

## Revision and probe decisions

Compute the revision from a deterministic, canonical representation of the effective entry and its applicable preflight inputs. Include workspace identity, effective source and server identity, transport configuration, effective connection inputs including credential changes, and the effective MCP policy inputs relevant to the selected server. Include any workspace trust decision only when a shared headless trust mechanism actually exists. Normalize object key order and equivalent defaults, and preserve semantic array order such as stdio arguments. Irrelevant configuration, JSON formatting, and object key reordering must leave the revision unchanged.

Use an opaque keyed digest so a public revision cannot be used to guess credential values offline. The implementation must use key material available to both CLI invocations without modifying state during inventory or probe. Never return the canonical inputs or key. Re-resolve the selected ID and compare the revision immediately before connecting. Use the same resolved snapshot for preflight and connection.

| Probe status | v1 decision |
| --- | --- |
| denied | Unknown ID, explicitly disabled entry if supported, denial from checkMcpServerPolicy, or rejection by an applicable shared AtlasCode trust check |
| stale | Existing, otherwise eligible entry whose effective revision differs |
| auth_required | Connection manager failed with its structured authFailure marker |
| timeout | Detection exhausted its deadline |
| failed | Other connection or tool-listing failure |
| connected | Initialization and tool listing both succeeded |

Apply identity, disabled and policy checks before stale comparison. All four preflight rejection cases return without starting a process or making a connection. AtlasWeb requires an authorized workspace and explicit per-server confirmation. AtlasCode v1 applies its existing MCP policy and does not invent a workspace trust prompt or treat a host grant as engine trust. If a shared trust check is later available, apply it before connecting and include its effective inputs in the revision.

Add regression cases for equivalent serialized configuration, changed credentials and policy, same-name project override, reserved scopes, authFailure mapping, and zero startup/connection counts for preflight rejection.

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

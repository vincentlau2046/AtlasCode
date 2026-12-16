# AtlasWeb effective model configuration contract

AtlasWeb currently projects declared provider/model identifiers and passes the selected reference through the AtlasCode CLI. The Web settings and task composer need the same model resolution that AtlasCode uses at execution time.

Provide a versioned, read-only entry point for a workspace that the host has already authorized. It should use the existing settings and model resolver, applying user and project settings, environment overrides and policy constraints in the same order as task execution. It should never initiate inference, start tools or run workspace hooks to calculate the response.

Return the effective default, selectable stable references, a display name, the configuration source category, and a stable reason code for unavailable choices. Distinguish missing model configuration, unknown reference, policy rejection and credential errors already known to the runtime. Report unverified credential state when no connection has been tested. Do not return configuration documents, credential material, raw diagnostics or environment contents.

Expose the actual model used in a structured execution event or result, including fallback when available. Keep old consumers compatible. Capture the schema and protocol version in the public Web contract.

Acceptance cases cover project overrides, inherited defaults, alias resolution, policy restrictions, missing configuration, invalid selection, a successful explicit choice, fallback, and credential redaction. Include a small consumer example and published version for AtlasWeb integration.

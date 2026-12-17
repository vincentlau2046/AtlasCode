# Align headless model selection with the model query

AtlasCode 0.1.149 accepts an explicit --model in headless mode even when the same workspace's models resolve --ref reports policy_denied. Reproduced using availableModels: [] and a configured model. The query returned an empty list and rejected the reference, while headless returned a successful terminal result.

Share the effective model allowlist decision across the query and headless execution. Apply it after canonical resolution and before initiating inference. Cover the effective default, explicit references, role aliases and every fallback attempt. An omitted allowlist preserves existing behavior. An empty allowlist denies every model. Reuse existing source precedence and trust semantics.

On denial, emit the existing structured failure shape with a safe reason. Never start an inference request for the denied candidate. Preserve legacy stream-json shape and the opted-in model metadata contract. Tests should include two allowed models, a denied fallback, no allowlist, an empty allowlist and an alias. Verify the query and the actual request counter agree. Run the full release gate and confirm the published CLI artifact before notifying AtlasWeb.

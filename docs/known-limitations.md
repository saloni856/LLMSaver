# Known limitations

- Prices are static snapshots and can become stale; region, deployment, context
  length, modality, batch, cache retention, and provider contract can change cost.
- Azure uses reference rates. AWS Bedrock entries are legacy Claude references,
  not Bedrock quotes; there are no current-priced Bedrock recommendations.
- Quality tiers and task floors are heuristics, not benchmark results. Validate
  each recommendation against task-specific evaluation data.
- Caching, batch, routing, and committed-capacity scenarios are estimates. The
  optimized scenario assumes 100% cache hits on eligible prefixes.
- One-hour cache storage is modeled only for the legacy Gemini 2.0 Flash row.
- A successful report email does not mean consultation notifications are routed
  unless `METERLINE_LEADS_EMAIL` is configured.
- Price-drop interest is collected, but automatic price tracking and alerts are
  not active.
- The app has not been verified against live external-service credentials or
  deployed to Vercel as part of this documentation.

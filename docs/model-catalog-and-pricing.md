# Model catalog and pricing

Rates are USD per million tokens unless specified. The catalog is a static estimate,
not a provider quote. Rates were reviewed against the linked official pricing pages
on 2026-12-16; providers can change prices, model availability, regions, and cache
terms at any time. Recheck the source before making a purchase or commitment.

## Current-priced models

| Provider | Model | Input | Output | Cached input | Notes |
| --- | --- | ---: | ---: | ---: | --- |
| OpenAI | GPT-4.1 mini | $0.40 | $1.60 | $0.10 | Writes at standard input price |
| OpenAI | GPT-4.1 | $2.00 | $8.00 | $0.50 | Writes at standard input price |
| OpenAI | GPT-5.4 mini | $0.75 | $4.50 | $0.075 | Writes at standard input price |
| OpenAI | GPT-5.4 nano | $0.20 | $1.25 | $0.02 | Writes at standard input price |
| Anthropic | Claude Haiku 5.5 | $0.10 | $0.50 | $0.01 | 5-minute write $0.125; prompt up to 100K |
| Anthropic | Claude Sonnet 5.5 | $2.00 | $10.00 | $0.10 | 5-minute write $2.50 |
| Google Gemini | Gemini 4 Hydrogen | $1.50 | $7.50 | $0.075 | Writes modeled at standard input price |
| Google Gemini | Gemini 4 Neon | $3.00 | $15.00 | $0.15 | Writes modeled at standard input price |
| Google Gemini | Gemini 4 Carbon | $4.00 | $20.00 | $0.20 | Writes modeled at standard input price |
| Azure AI | GPT-4.1 mini | $0.40 | $1.60 | $0.10 | OpenAI reference; Azure region/deployment varies |
| Azure AI | GPT-4.1 | $2.00 | $8.00 | $0.50 | OpenAI reference; Azure region/deployment varies |
| Mistral | Mistral Small 4 | $0.15 | $0.60 | $0.15 | No separate cached-input price published |
| Mistral | Mistral Large 4 | $0.70 | $2.10 | $0.07 | Regional inference adds 10% |
| Mistral | Ministral 3 14B | $0.20 | $0.20 | $0.20 | No separate cached-input price published |
| DeepSeek | DeepSeek Flash | $0.30 | $1.20 | $0.006 | Peak input; off-peak rates are 50% lower |
| DeepSeek | DeepSeek V4 Pro | $1.32 | $3.96 | $0.044 | Peak input; off-peak rates are 50% lower |
| Groq | openai/gpt-oss-20b | $0.17 | $0.36 | $0.17 | Hosted open-weight; no cache discount listed |
| Groq | openai/gpt-oss-120b | $0.33 | $0.71 | $0.33 | Hosted open-weight; no cache discount listed |

These are the 18 current-priced models eligible for recommendations. Catalog entries
marked `legacy` remain selectable to preserve existing workload/report data, but
are excluded from new recommendations.

## Provider-specific caveats

- AWS Bedrock has no universal model price in this catalog. Legacy Claude rows are
  first-party Claude rate references, not Bedrock quotes; Bedrock rates vary by
  model, region, and pricing mode. Confirm the AWS price independently.
- Azure rates are reference values, not deployment-specific quotes.
- DeepSeek uses peak-hour cache-hit/miss prices as a conservative reference.
- A provider with no published cache discount is modeled without a discount; a
  cache write uses standard input pricing unless a separate published rate is
  represented in the model data.
- Gemini's official pricing page lists a cache-pricing change effective
  2027-01-12. This snapshot does not forecast that future price; refresh the
  catalog for budgets extending beyond that date.

## Official sources

- [OpenAI pricing](https://developers.openai.com/api/docs/pricing)
- [Anthropic pricing and prompt caching](https://platform.claude.com/docs/en/about-claude/pricing)
- [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Azure OpenAI pricing](https://azure.microsoft.com/en-us/pricing/details/azure-openai/)
- [Azure prompt caching](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/prompt-caching)
- [Amazon Bedrock pricing](https://aws.amazon.com/bedrock/pricing/)
- [Amazon Bedrock prompt caching](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html)
- [Mistral pricing](https://docs.mistral.ai/inference/pricing)
- [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing)
- [Groq models and pricing](https://console.groq.com/docs/models)

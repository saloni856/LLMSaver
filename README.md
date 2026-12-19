# LLMSaver

LLMSaver compares estimated LLM costs across OpenAI, Anthropic, Google Gemini,
Mistral, DeepSeek, Groq, Azure AI, and AWS Bedrock. Groq provides hosted open-weight
GPT-OSS models. It supports multiple named workloads, editable model and quality
selections, savings estimates for prompt caching, batch processing, and routing, and
optional AI-assisted extraction.

**Live application:** [https://llm-saver.vercel.app](https://llm-saver.vercel.app)

## Screenshots

| Intake and AI extraction | Workload configuration | Results-ready workload |
| --- | --- | --- |
| ![Natural-language intake](./public/screenshots/01-natural-language-intake.png) | ![Support workload](./public/screenshots/02-support-workload.png) | ![Classification workload](./public/screenshots/03-classification-workload.png) |

## Demo

[Watch the LLMSaver demo](./public/demo/llmsaver-cost-review-final.webm)

## Run locally

```bash
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Manual workload entry works without server credentials.
Report storage requires the Supabase variables and schema below; Resend is needed
only for email delivery.

On `/calculator`, select **Load demo workloads (no AI)** to try the workflow using
built-in sample data. This does not call OpenAI or require API credits. **Extract
with AI** is a separate live OpenAI request and requires a configured API key with
available quota; when OpenAI returns HTTP 429, the app explains that the request was
rate-limited or quota was exhausted and points users to demo mode.

## Product flow

- `/` introduces the workflow and links into the estimate.
- `/calculator` handles AI-assisted intake, workload review, and manual editing.
- `/results` focuses on cost metrics, recommendations, savings breakdown, and
  optional report sharing.

Workload edits are saved in the current browser and are available across these
routes.

## Deploy

1. Import the repository into Vercel.
2. Use the Next.js framework preset and Node.js 20.
3. Add the server environment variables listed below.
4. Apply [`supabase/schema.sql`](./supabase/schema.sql) before enabling reports.
5. Redeploy after changing environment variables.
6. Verify `/`, `/api/extract`, `/api/reports`, and a generated public report URL.

The production deployment is currently at
[llm-saver.vercel.app](https://llm-saver.vercel.app).

Set the server-only keys in `.env.local`; never expose the Supabase service-role,
OpenAI, or Resend keys through `NEXT_PUBLIC_*` variables.

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Server-side GPT-4.1 mini workload extraction |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Server-side report storage, rate limits, and AI budget |
| `RESEND_API_KEY` | Transactional report email |
| `REPORTS_FROM_EMAIL` | Verified sender address for Resend |
| `METERLINE_LEADS_EMAIL` | Optional recipient for consultation requests |
| `NEXT_PUBLIC_SITE_URL` | Canonical public app URL used in report emails |

Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL editor before
using AI extraction, rate-limited APIs, or report capture. The SQL configures atomic
per-IP request windows, an atomic $5-per-UTC-day LLM reservation cap, private contact
storage, and the public-report data boundary. The Supabase secret key bypasses RLS and
must remain server-only.

AI extraction is limited to 4,000 description characters and eight workloads per
request. Extraction output is schema-validated and editable; if the API is
unconfigured or unavailable, users can continue with manual workload entry.
Requests reserve a conservative maximum GPT-4.1 mini cost before calling OpenAI.
The reserve covers up to 20,000 input and 1,400 output tokens per call using the
catalog's GPT-4.1 mini rates ($0.0103 per request). The atomic daily cap is tracked
in Supabase so it applies across server instances.

Public report pages expose workload and estimate data only; email, company, and role
remain in the private database fields and are not selected by the public read route.
Open Graph images are generated per report ID and do not contain personal data.
Consultation intent is stored with the private report and can be routed to
`METERLINE_LEADS_EMAIL`. Price-drop CTA submissions record interest; automatic price
monitoring and alert delivery are not enabled yet.

## Cache and capacity assumptions

Repeated-prefix percentage is the share of each request's input eligible for cache
reuse. Cache hit rate is the share of requests that actually read that prefix.
Estimated cached tokens are their product. Cache hits use the model's cached-input
price; misses use its cache-write price. Gemini 2.0 Flash additionally estimates one
hour of cache storage. The current estimate uses the entered hit rate; the optimized
scenario assumes 100% hits on eligible prefixes to show potential savings. If a
provider has no published cached-input price, no cache discount is assumed. Azure and
Bedrock pricing varies by region/deployment; the model catalog shows the applied
reference rates and notes where they vary. DeepSeek uses peak-hour token rates as a
conservative reference; its published off-peak rates are 50% lower. Groq's hosted
GPT-OSS models use published list token rates without a separate cache discount.
Gemini's source lists a cache-pricing change effective 2027-01-12; refresh prices
before estimating costs beyond that date.

The Meterline committed-capacity scenario applies an assumed 20% discount to
optimized list spend. This is an assignment assumption, not a published Meterline
offer. Its savings appear as a separate line in the dashboard.

The catalog contains 18 current-priced recommendation models across OpenAI,
Anthropic, Google Gemini, Azure AI, Mistral, DeepSeek, and Groq. Legacy rows remain
available for existing selections but are excluded from recommendations. AWS
Bedrock rows are reference-only legacy entries, not Bedrock quotes. Price sources
and per-model caveats are documented in
[Model catalog and pricing](./docs/model-catalog-and-pricing.md).

## Documentation

- [Architecture](./docs/architecture.md)
- [Feature overview](./docs/feature-overview.md)
- [Model catalog and pricing](./docs/model-catalog-and-pricing.md)
- [Cost engine](./docs/cost-engine.md)
- [Caching and savings](./docs/caching-and-savings.md)
- [AI extraction](./docs/ai-extraction.md)
- [Security and privacy](./docs/security-and-privacy.md)
- [Report sharing](./docs/report-sharing.md)
- [Deployment](./docs/deployment.md)
- [Operations](./docs/operations.md)
- [Testing and CI](./docs/testing-and-ci.md)
- [Known limitations](./docs/known-limitations.md)
- [Submission checklist](./docs/submission-checklist.md)

Official price and cache references:

- [OpenAI API pricing](https://developers.openai.com/api/docs/pricing)
- [Anthropic model and prompt-cache pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Azure OpenAI prompt caching](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/prompt-caching)
- [Amazon Bedrock prompt caching](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html)
- [Mistral API pricing](https://docs.mistral.ai/inference/pricing)
- [DeepSeek model pricing](https://api-docs.deepseek.com/quick_start/pricing)
- [Groq supported models and pricing](https://console.groq.com/docs/models)

## Validation

```bash
npm run lint
npm test
npm run build
```

## Engineering trade-offs

1. **Static catalog versus live provider APIs:** A reviewed snapshot is faster and
   deterministic, but provider prices can change; source dates and caveats are
   documented.
2. **Usable defaults versus measured quality:** Quality tiers reduce obvious
   mismatches but do not replace task-specific benchmarks.
3. **Central estimate versus provider quote:** The calculator is a planning tool,
   not a billing quote or commitment.
4. **Server privacy versus public sharing:** Reports expose only workload and
   estimate data; email, company, and role remain in private fields.
5. **Pre-call spending reserve versus exact billing:** Extraction reserves a
   conservative maximum cost rather than attempting exact metering before use.

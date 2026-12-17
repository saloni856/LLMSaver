export type Provider = {
  name: string;
  pricingSourceUrl?: string;
  models: Array<{
    name: string;
    inputPerMillion: number;
    outputPerMillion: number;
    cacheReadPerMillion: number;
    cacheWritePerMillion: number;
    cacheStoragePerMillionTokenHour?: number;
    cachePricingNote: string;
    qualityTier?: "Frontier" | "Balanced" | "Economy";
    status?: "active" | "legacy";
  }>;
};

export const providers: Provider[] = [
  {
    name: "OpenAI",
    pricingSourceUrl: "https://developers.openai.com/api/docs/pricing",
    models: [
      { name: "GPT-4.1 mini", inputPerMillion: 0.4, outputPerMillion: 1.6, cacheReadPerMillion: 0.1, cacheWritePerMillion: 0.4, cachePricingNote: "Cached reads $0.10/MTok; writes bill at standard input price." },
      { name: "GPT-4.1", inputPerMillion: 2, outputPerMillion: 8, cacheReadPerMillion: 0.5, cacheWritePerMillion: 2, cachePricingNote: "Cached reads $0.50/MTok; writes bill at standard input price." },
      { name: "GPT-5.4 mini", inputPerMillion: 0.75, outputPerMillion: 4.5, cacheReadPerMillion: 0.075, cacheWritePerMillion: 0.75, cachePricingNote: "Standard rates: input $0.75, output $4.50, cached input $0.075/MTok.", qualityTier: "Balanced" },
      { name: "GPT-5.4 nano", inputPerMillion: 0.2, outputPerMillion: 1.25, cacheReadPerMillion: 0.02, cacheWritePerMillion: 0.2, cachePricingNote: "Standard rates: input $0.20, output $1.25, cached input $0.02/MTok.", qualityTier: "Economy" },
    ],
  },
  {
    name: "Anthropic",
    pricingSourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    models: [
      { name: "Claude 3.5 Haiku", inputPerMillion: 0.8, outputPerMillion: 4, cacheReadPerMillion: 0.08, cacheWritePerMillion: 1, cachePricingNote: "Legacy price snapshot; verify availability and current account pricing before budgeting.", status: "legacy" },
      { name: "Claude 3.7 Sonnet", inputPerMillion: 3, outputPerMillion: 15, cacheReadPerMillion: 0.3, cacheWritePerMillion: 3.75, cachePricingNote: "Legacy price snapshot; verify availability and current account pricing before budgeting.", status: "legacy" },
      { name: "Claude Haiku 5.5", inputPerMillion: 0.1, outputPerMillion: 0.5, cacheReadPerMillion: 0.01, cacheWritePerMillion: 0.125, cachePricingNote: "5-minute writes $0.125/MTok and reads $0.01/MTok; rates shown for prompts up to 100K tokens.", qualityTier: "Economy" },
      { name: "Claude Sonnet 5.5", inputPerMillion: 2, outputPerMillion: 10, cacheReadPerMillion: 0.1, cacheWritePerMillion: 2.5, cachePricingNote: "5-minute writes $2.50/MTok and reads $0.10/MTok; 1-hour cache writes cost more.", qualityTier: "Frontier" },
    ],
  },
  {
    name: "Google Gemini",
    pricingSourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    models: [
      { name: "Gemini 2.0 Flash", inputPerMillion: 0.1, outputPerMillion: 0.4, cacheReadPerMillion: 0.025, cacheWritePerMillion: 0.1, cacheStoragePerMillionTokenHour: 1, cachePricingNote: "Legacy price snapshot; explicit cache storage modeled at $1.00/MTok-hour.", status: "legacy" },
      { name: "Gemini 2.5 Pro", inputPerMillion: 1.25, outputPerMillion: 10, cacheReadPerMillion: 0.125, cacheWritePerMillion: 1.25, cachePricingNote: "Legacy price snapshot; verify availability and current account pricing before budgeting.", status: "legacy" },
      { name: "Gemini 4 Hydrogen", inputPerMillion: 1.5, outputPerMillion: 7.5, cacheReadPerMillion: 0.075, cacheWritePerMillion: 1.5, cachePricingNote: "Standard rates: input $1.50, output $7.50, cached input $0.075/MTok.", qualityTier: "Balanced" },
      { name: "Gemini 4 Neon", inputPerMillion: 3, outputPerMillion: 15, cacheReadPerMillion: 0.15, cacheWritePerMillion: 3, cachePricingNote: "Standard rates: input $3.00, output $15.00, cached input $0.15/MTok.", qualityTier: "Frontier" },
      { name: "Gemini 4 Carbon", inputPerMillion: 4, outputPerMillion: 20, cacheReadPerMillion: 0.2, cacheWritePerMillion: 4, cachePricingNote: "Standard rates: input $4.00, output $20.00, cached input $0.20/MTok.", qualityTier: "Frontier" },
    ],
  },
  {
    name: "Azure AI",
    pricingSourceUrl: "https://azure.microsoft.com/en-us/pricing/details/azure-openai/",
    models: [
      { name: "GPT-4.1 mini", inputPerMillion: 0.4, outputPerMillion: 1.6, cacheReadPerMillion: 0.1, cacheWritePerMillion: 0.4, cachePricingNote: "Cached read reference $0.10/MTok; no extra write charge. Azure region/deployment pricing varies." },
      { name: "GPT-4.1", inputPerMillion: 2, outputPerMillion: 8, cacheReadPerMillion: 0.5, cacheWritePerMillion: 2, cachePricingNote: "Cached read reference $0.50/MTok; no extra write charge. Azure region/deployment pricing varies." },
    ],
  },
  {
    name: "AWS Bedrock",
    pricingSourceUrl: "https://aws.amazon.com/bedrock/pricing/",
    models: [
      { name: "Claude 3.5 Haiku", inputPerMillion: 0.8, outputPerMillion: 4, cacheReadPerMillion: 0.08, cacheWritePerMillion: 1, cachePricingNote: "Legacy first-party Claude rate reference only; Amazon Bedrock regional prices differ.", status: "legacy" },
      { name: "Claude 3.7 Sonnet", inputPerMillion: 3, outputPerMillion: 15, cacheReadPerMillion: 0.3, cacheWritePerMillion: 3.75, cachePricingNote: "Legacy first-party Claude rate reference only; Amazon Bedrock regional prices differ.", status: "legacy" },
    ],
  },
  {
    name: "Mistral",
    pricingSourceUrl: "https://docs.mistral.ai/inference/pricing",
    models: [
      { name: "Mistral Small", inputPerMillion: 0.1, outputPerMillion: 0.3, cacheReadPerMillion: 0.1, cacheWritePerMillion: 0.1, cachePricingNote: "Legacy price snapshot; verify availability and current account pricing before budgeting.", status: "legacy" },
      { name: "Mistral Medium", inputPerMillion: 0.4, outputPerMillion: 2, cacheReadPerMillion: 0.4, cacheWritePerMillion: 0.4, cachePricingNote: "Legacy price snapshot; verify availability and current account pricing before budgeting.", status: "legacy" },
      { name: "Mistral Small 4", inputPerMillion: 0.15, outputPerMillion: 0.6, cacheReadPerMillion: 0.15, cacheWritePerMillion: 0.15, cachePricingNote: "Global list rates: input $0.15 and output $0.60/MTok; no cached-input rate published.", qualityTier: "Balanced" },
      { name: "Mistral Large 4", inputPerMillion: 0.7, outputPerMillion: 2.1, cacheReadPerMillion: 0.07, cacheWritePerMillion: 0.7, cachePricingNote: "Global list rates: input $0.70, cached input $0.07, output $2.10/MTok; regional inference adds 10%." , qualityTier: "Frontier" },
      { name: "Ministral 3 14B", inputPerMillion: 0.2, outputPerMillion: 0.2, cacheReadPerMillion: 0.2, cacheWritePerMillion: 0.2, cachePricingNote: "Global list rates: input and output $0.20/MTok; no cached-input rate published.", qualityTier: "Economy" },
    ],
  },
  {
    name: "DeepSeek",
    pricingSourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    models: [
      { name: "DeepSeek V4.1 Flash", inputPerMillion: 0.3, outputPerMillion: 1.2, cacheReadPerMillion: 0.006, cacheWritePerMillion: 0.3, cachePricingNote: "Legacy catalog alias; verify model availability and current account pricing before budgeting.", status: "legacy" },
      { name: "DeepSeek Flash", inputPerMillion: 0.3, outputPerMillion: 1.2, cacheReadPerMillion: 0.006, cacheWritePerMillion: 0.3, cachePricingNote: "Peak rates: cache-hit input $0.006/MTok; cache-miss input $0.30/MTok. Off-peak rates are 50% lower.", qualityTier: "Economy" },
      { name: "DeepSeek V4 Pro", inputPerMillion: 1.32, outputPerMillion: 3.96, cacheReadPerMillion: 0.044, cacheWritePerMillion: 1.32, cachePricingNote: "Peak rates: cache-hit input $0.044/MTok; cache-miss input $1.32/MTok. Off-peak rates are 50% lower.", qualityTier: "Frontier" },
    ],
  },
  {
    name: "Groq",
    pricingSourceUrl: "https://console.groq.com/docs/models",
    models: [
      { name: "openai/gpt-oss-20b", inputPerMillion: 0.17, outputPerMillion: 0.36, cacheReadPerMillion: 0.17, cacheWritePerMillion: 0.17, cachePricingNote: "Groq list rates: $0.17 input and $0.36 output/MTok. No separate cache discount is listed; no cache savings are assumed.", qualityTier: "Economy" },
      { name: "openai/gpt-oss-120b", inputPerMillion: 0.33, outputPerMillion: 0.71, cacheReadPerMillion: 0.33, cacheWritePerMillion: 0.33, cachePricingNote: "Groq list rates: $0.33 input and $0.71 output/MTok. No separate cache discount is listed; no cache savings are assumed.", qualityTier: "Balanced" },
    ],
  },
];

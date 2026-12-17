import { describe, expect, it } from "vitest";
import { calculateWorkload, calculateWorkloads, taskTypes, type Workload } from "./calculate";
import { providers } from "./pricing";
import { extractedWorkloadSchema, workloadListSchema } from "./schemas";
import { reconcileDisplayedBreakdown, roundCurrency } from "./display-money";

const workload: Workload = {
  id: "test",
  name: "Support bot",
  provider: "OpenAI",
  model: "GPT-4.1",
  taskType: "Chat",
  qualityRequirement: "Good enough is fine",
  requestsPerDay: 100,
  inputTokens: 1000,
  outputTokens: 500,
  cacheHitRate: 0,
  repeatedPrefixPercent: 0,
  batchablePercent: 0,
};

describe("LLMSaver workload analysis", () => {
  it("calculates deterministic monthly costs and three recommendations", () => {
    const first = calculateWorkload(workload);
    expect(first).toEqual(calculateWorkload(workload));
    expect(first.recommendedModels).toHaveLength(3);
    expect(first.currentMonthlyCost).toBeGreaterThan(0);
  });

  it("returns separate analyses for multiple workloads", () => {
    expect(calculateWorkloads([workload, { ...workload, id: "second" }])).toHaveLength(2);
  });

  it("increases current spend when requests rise", () => {
    expect(calculateWorkload({ ...workload, requestsPerDay: 200 }).currentMonthlyCost)
      .toBeGreaterThan(calculateWorkload(workload).currentMonthlyCost);
  });

  it("increases current spend when output tokens rise", () => {
    expect(calculateWorkload({ ...workload, outputTokens: 1000 }).currentMonthlyCost)
      .toBeGreaterThan(calculateWorkload(workload).currentMonthlyCost);
  });

  it("uses repeated-prefix size and actual cache-hit rate independently", () => {
    const coldCache = calculateWorkload({
      ...workload,
      repeatedPrefixPercent: 50,
      cacheHitRate: 0,
    });
    const warmCache = calculateWorkload({
      ...workload,
      repeatedPrefixPercent: 50,
      cacheHitRate: 100,
    });
    expect(coldCache.currentMonthlyCost - warmCache.currentMonthlyCost).toBeCloseTo(2.25, 8);
  });

  it("uses model cache read, write, and storage rates in the current estimate", () => {
    const partiallyCachedOpenAI = calculateWorkload({
      ...workload,
      repeatedPrefixPercent: 50,
      cacheHitRate: 50,
    });
    expect(partiallyCachedOpenAI.currentMonthlyCost).toBeCloseTo(16.875, 8);

    const groqWithoutPublishedCacheDiscount = calculateWorkload({
      ...workload,
      provider: "Groq",
      model: "openai/gpt-oss-20b",
      repeatedPrefixPercent: 80,
      cacheHitRate: 100,
    });
    expect(groqWithoutPublishedCacheDiscount.currentMonthlyCost).toBeCloseTo(1.05, 8);

    const geminiWithCacheStorage = calculateWorkload({
      ...workload,
      provider: "Google Gemini",
      model: "Gemini 2.0 Flash",
      repeatedPrefixPercent: 50,
      cacheHitRate: 0,
    });
    expect(geminiWithCacheStorage.currentMonthlyCost).toBeCloseTo(2.4, 8);
  });

  it("reduces optimized cost when repeated input prefixes can be cached", () => {
    const frontierWorkload = { ...workload, qualityRequirement: "Must stay frontier" as const };
    const withoutPrefix = calculateWorkload(frontierWorkload).optimizedMonthlyCost;
    const withPrefix = calculateWorkload({ ...frontierWorkload, repeatedPrefixPercent: 60 }).optimizedMonthlyCost;
    expect(withPrefix).toBeLessThan(withoutPrefix);
  });

  it("reduces optimized cost when more requests are batchable", () => {
    const withoutBatch = calculateWorkload(workload).optimizedMonthlyCost;
    const withBatch = calculateWorkload({ ...workload, batchablePercent: 100 }).optimizedMonthlyCost;
    expect(withBatch).toBeLessThan(withoutBatch);
  });

  it("keeps the savings breakdown equal to the headline monthly savings", () => {
    const analysis = calculateWorkload({ ...workload, repeatedPrefixPercent: 30, batchablePercent: 60 });
    const breakdown = Object.values(analysis.savings).reduce((sum, saving) => sum + saving, 0);
    expect(breakdown).toBeCloseTo(analysis.currentMonthlyCost - analysis.optimizedMonthlyCost, 8);
  });

  it("limits frontier requirements to frontier-tier models", () => {
    const result = calculateWorkload({ ...workload, qualityRequirement: "Must stay frontier" });
    expect(result.recommendedModels.every((model) => model.quality === "Frontier")).toBe(true);
  });

  it("applies task-specific quality floors for good-enough recommendations", () => {
    const classification = calculateWorkload({
      ...workload,
      taskType: "Classification/extraction",
    });
    const codeGeneration = calculateWorkload({
      ...workload,
      taskType: "Code generation",
    });
    expect(classification.recommendedModels.some((model) => model.quality === "Economy")).toBe(true);
    expect(codeGeneration.recommendedModels.every((model) => model.quality !== "Economy")).toBe(true);
    expect(codeGeneration.recommendedModels[0].reason)
      .toContain("run generated code against your test suite");
  });

  it("reconciles all savings stages for zero-volume, legacy, and caching scenarios", () => {
    const scenarios = [
      { ...workload, requestsPerDay: 0 },
      { ...workload, provider: "Google Gemini", model: "Gemini 2.0 Flash", inputTokens: 0 },
      { ...workload, provider: "AWS Bedrock", model: "Claude 3.7 Sonnet", repeatedPrefixPercent: 85, cacheHitRate: 15 },
      { ...workload, repeatedPrefixPercent: 100, cacheHitRate: 100, batchablePercent: 100 },
    ];

    for (const scenario of scenarios) {
      const analysis = calculateWorkload(scenario);
      const totalSavings = Object.values(analysis.savings).reduce((sum, saving) => sum + saving, 0);
      expect(Object.values(analysis.savings).every((saving) => saving >= 0)).toBe(true);
      expect(totalSavings).toBeCloseTo(analysis.currentMonthlyCost - analysis.optimizedMonthlyCost, 8);
    }
  });

  it("rejects a model that does not belong to its selected provider", () => {
    expect(() => calculateWorkload({ ...workload, model: "Mistral Small" })).toThrow(/Unknown model/);
  });

  it("validates bounded fields and applies sensible extraction defaults", () => {
    const parsed = extractedWorkloadSchema.safeParse({ name: "Nightly summary" });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.requestsPerDay).toBe(10000);
    expect(extractedWorkloadSchema.safeParse({ requestsPerDay: -1 }).success).toBe(false);
  });

  it("uses standardized task categories and normalizes legacy task labels", () => {
    expect(taskTypes).toEqual([
      "Chat",
      "Classification/extraction",
      "Summarization",
      "Code generation",
      "RAG/Q&A",
      "Agentic/multi-step",
    ]);
    expect(extractedWorkloadSchema.parse({}).taskType).toBe("Chat");
    expect(extractedWorkloadSchema.parse({ taskType: "Customer support" }).taskType).toBe("Chat");
    expect(extractedWorkloadSchema.parse({ taskType: "Other" }).taskType).toBe("Chat");
    expect(extractedWorkloadSchema.parse({ provider: "Google", model: "Gemini 2.0 Flash" }).provider)
      .toBe("Google Gemini");
  });

  it("validates workload count limits", () => {
    expect(workloadListSchema.safeParse([workload]).success).toBe(true);
    expect(workloadListSchema.safeParse([]).success).toBe(false);
  });

  it("keeps required providers and at least 18 current-priced models in the catalog", () => {
    expect(providers).toHaveLength(8);
    expect(providers.map((provider) => provider.name)).toEqual(expect.arrayContaining([
      "OpenAI",
      "Anthropic",
      "Google Gemini",
      "Mistral",
      "DeepSeek",
      "Groq",
    ]));
    expect(providers.flatMap((provider) => provider.models)
      .filter((model) => model.status !== "legacy")).toHaveLength(18);
    expect(providers.every((provider) => provider.pricingSourceUrl)).toBe(true);
  });

  it("uses published cache read and write rates per provider model", () => {
    expect(providers.find((provider) => provider.name === "OpenAI")?.models[1])
      .toMatchObject({ cacheReadPerMillion: 0.5, cacheWritePerMillion: 2 });
    expect(providers.find((provider) => provider.name === "Anthropic")?.models[0])
      .toMatchObject({ cacheReadPerMillion: 0.08, cacheWritePerMillion: 1 });
    expect(providers.find((provider) => provider.name === "Google Gemini")?.models[0])
      .toMatchObject({ cacheReadPerMillion: 0.025, cacheStoragePerMillionTokenHour: 1 });
    expect(providers.find((provider) => provider.name === "DeepSeek")?.models[0])
      .toMatchObject({ cacheReadPerMillion: 0.006, cacheWritePerMillion: 0.3 });
    expect(providers.find((provider) => provider.name === "Groq")?.models[1])
      .toMatchObject({ inputPerMillion: 0.33, outputPerMillion: 0.71, qualityTier: "Balanced" });
    expect(providers.find((provider) => provider.name === "OpenAI")?.models[2])
      .toMatchObject({ name: "GPT-5.4 mini", inputPerMillion: 0.75, outputPerMillion: 4.5, cacheReadPerMillion: 0.075 });
    expect(providers.find((provider) => provider.name === "Anthropic")?.models[2])
      .toMatchObject({ name: "Claude Haiku 5.5", inputPerMillion: 0.1, outputPerMillion: 0.5, cacheReadPerMillion: 0.01 });
    expect(providers.find((provider) => provider.name === "Mistral")?.models[3])
      .toMatchObject({ name: "Mistral Large 4", inputPerMillion: 0.7, outputPerMillion: 2.1, cacheReadPerMillion: 0.07 });
    expect(providers.find((provider) => provider.name === "DeepSeek")?.models[1])
      .toMatchObject({ name: "DeepSeek Flash", inputPerMillion: 0.3, outputPerMillion: 1.2, cacheReadPerMillion: 0.006 });
  });

  it("reconciles rounded monthly, annual, and breakdown figures", () => {
    const displayedCurrent = roundCurrency(3045);
    const displayedOptimized = roundCurrency(413.52);
    const displayedMonthlySavings = roundCurrency(displayedCurrent - displayedOptimized);
    const displayedAnnualSavings = roundCurrency(displayedMonthlySavings * 12);
    const breakdown = reconcileDisplayedBreakdown(
      [876.126, 745.456, 432.789, 300.234, 276.876],
      displayedMonthlySavings,
    );

    expect(displayedMonthlySavings).toBe(2631.48);
    expect(displayedAnnualSavings).toBe(31577.76);
    expect(breakdown.reduce((sum, amount) => sum + amount, 0)).toBeCloseTo(displayedMonthlySavings, 8);

    const analysis = calculateWorkload({
      ...workload,
      repeatedPrefixPercent: 40,
      batchablePercent: 70,
    });
    const analysisDisplayedSavings = roundCurrency(
      roundCurrency(analysis.currentMonthlyCost) - roundCurrency(analysis.optimizedMonthlyCost),
    );
    const analysisBreakdown = reconcileDisplayedBreakdown(
      Object.values(analysis.savings),
      analysisDisplayedSavings,
    );
    expect(analysisBreakdown.reduce((sum, amount) => sum + amount, 0))
      .toBeCloseTo(analysisDisplayedSavings, 8);
  });
});

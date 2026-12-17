import { providers, type Provider } from "./pricing";

export const taskTypes = [
  "Chat",
  "Classification/extraction",
  "Summarization",
  "Code generation",
  "RAG/Q&A",
  "Agentic/multi-step",
] as const;
export const qualityRequirements = [
  "Must stay frontier",
  "Good enough is fine",
  "Cheapest that works",
] as const;

export type Workload = {
  id: string;
  name: string;
  provider: string;
  model: string;
  taskType: (typeof taskTypes)[number];
  qualityRequirement: (typeof qualityRequirements)[number];
  requestsPerDay: number;
  inputTokens: number;
  outputTokens: number;
  cacheHitRate: number;
  repeatedPrefixPercent: number;
  batchablePercent: number;
  inferredFields?: string[];
};

export type ModelCost = {
  provider: string;
  model: string;
  monthlyCost: number;
  inputCost: number;
  outputCost: number;
  cacheReadCost: number;
  cacheWriteCost: number;
  quality: "Frontier" | "Balanced" | "Economy";
};

export type WorkloadAnalysis = {
  workload: Workload;
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  recommendedModels: Array<ModelCost & { reason: string }>;
  savings: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
    committedCapacity: number;
  };
};

const DAYS_PER_MONTH = 30;
const BATCH_DISCOUNT = 0.5;
const ROUTING_SHARE = 0.2;
const ROUTING_DISCOUNT = 0.5;
const METERLINE_COMMITTED_CAPACITY_DISCOUNT = 0.2;
const CACHE_STORAGE_HOURS = 1;

function qualityFor(model: Provider["models"][number]): ModelCost["quality"] {
  if (model.qualityTier) return model.qualityTier;
  if (/mini|nano|haiku|flash|small/i.test(model.name)) return "Economy";
  if (/medium|sonnet/i.test(model.name)) return "Balanced";
  return "Frontier";
}

const qualityRank: Record<ModelCost["quality"], number> = {
  Economy: 0,
  Balanced: 1,
  Frontier: 2,
};

const goodEnoughFloorByTask: Record<Workload["taskType"], ModelCost["quality"]> = {
  Chat: "Balanced",
  "Classification/extraction": "Economy",
  Summarization: "Economy",
  "Code generation": "Balanced",
  "RAG/Q&A": "Balanced",
  "Agentic/multi-step": "Balanced",
};

function taskValidationTarget(taskType: Workload["taskType"]) {
  switch (taskType) {
    case "Chat":
      return "benchmark helpfulness and response latency";
    case "Classification/extraction":
      return "measure class-level precision/recall and extraction validity";
    case "Summarization":
      return "check factual coverage and omission rates";
    case "Code generation":
      return "run generated code against your test suite";
    case "RAG/Q&A":
      return "measure groundedness, citation accuracy, and abstention";
    case "Agentic/multi-step":
      return "measure tool-call success and end-to-end task completion";
  }
}

export function getProviderModel(providerName: string, modelName: string) {
  const provider = providers.find((item) => item.name === providerName);
  return provider?.models.find((item) => item.name === modelName);
}

function estimate(
  workload: Workload,
  model: Provider["models"][number],
  { optimizeCaching = false, batch = false }: { optimizeCaching?: boolean; batch?: boolean } = {},
): ModelCost {
  const requests = workload.requestsPerDay * DAYS_PER_MONTH;
  const totalInputTokens = workload.inputTokens * requests;
  const outputTokens = workload.outputTokens * requests;
  const prefixTokens = totalInputTokens * workload.repeatedPrefixPercent / 100;
  const hitRate = optimizeCaching ? 100 : workload.cacheHitRate;
  const cacheReadTokens = prefixTokens * hitRate / 100;
  const cacheWriteTokens = prefixTokens - cacheReadTokens;
  const standardInputTokens = totalInputTokens - prefixTokens;
  const cacheReadCost = cacheReadTokens / 1_000_000 * model.cacheReadPerMillion;
  const cacheWriteCost = cacheWriteTokens / 1_000_000 * model.cacheWritePerMillion;
  const cacheStorageCost = cacheWriteTokens / 1_000_000
    * (model.cacheStoragePerMillionTokenHour ?? 0)
    * CACHE_STORAGE_HOURS;
  const regularInputCost = standardInputTokens / 1_000_000 * model.inputPerMillion;
  const inputCost = regularInputCost + cacheReadCost + cacheWriteCost + cacheStorageCost;
  const outputCost = (outputTokens / 1_000_000) * model.outputPerMillion;
  const batchShare = batch ? Math.min(1, workload.batchablePercent / 100) : 0;
  const monthlyCost = (inputCost + outputCost) * (1 - batchShare * BATCH_DISCOUNT);

  return {
    provider: providers.find((item) => item.models.includes(model))?.name ?? "",
    model: model.name,
    monthlyCost,
    inputCost,
    outputCost,
    cacheReadCost,
    cacheWriteCost: cacheWriteCost + cacheStorageCost,
    quality: qualityFor(model),
  };
}

function modelsForRequirement(workload: Workload) {
  const allModels = providers.flatMap((provider) =>
    provider.models
      .filter((model) => model.status !== "legacy")
      .map((model) => ({ provider, model })),
  );
  if (workload.qualityRequirement === "Must stay frontier") {
    const frontier = allModels.filter((entry) => qualityFor(entry.model) === "Frontier");
    return frontier.length ? frontier : allModels;
  }
  if (workload.qualityRequirement === "Good enough is fine") {
    const minimumTier = goodEnoughFloorByTask[workload.taskType];
    const eligible = allModels.filter((entry) =>
      qualityRank[qualityFor(entry.model)] >= qualityRank[minimumTier],
    );
    return eligible.length ? eligible : allModels;
  }
  return allModels;
}

export function calculateWorkload(workload: Workload): WorkloadAnalysis {
  const currentModel = getProviderModel(workload.provider, workload.model);
  if (!currentModel) {
    throw new Error(`Unknown model selection: ${workload.provider} / ${workload.model}`);
  }
  const baseline = estimate(workload, currentModel);
  const candidates = modelsForRequirement(workload);
  const eligible = candidates
    .map(({ provider, model }) => ({
      ...estimate(workload, model, { optimizeCaching: true, batch: true }),
      provider: provider.name,
    }))
    .sort((left, right) => left.monthlyCost - right.monthlyCost);
  const recommendedModels = eligible.slice(0, 3).map((recommendation) => ({
    ...recommendation,
    reason: `${recommendation.quality === "Frontier"
      ? "Frontier tier"
      : recommendation.quality === "Balanced"
        ? "Balanced tier"
        : "Economy tier"} for ${workload.taskType.toLowerCase()}, estimated at $${recommendation.monthlyCost.toFixed(2)} per month after caching and batch assumptions; ${taskValidationTarget(workload.taskType)}.`,
  }));
  const best = eligible[0] ?? baseline;
  const bestUnoptimizedCost = Math.min(baseline.monthlyCost,
    ...candidates.map(({ model }) => estimate(workload, model).monthlyCost),
  );
  const bestCachedCost = Math.min(bestUnoptimizedCost,
    ...candidates.map(({ model }) => estimate(workload, model, { optimizeCaching: true }).monthlyCost),
  );
  const bestBatchedCost = Math.min(bestCachedCost, best.monthlyCost);
  const routedCost = bestBatchedCost * (1 - ROUTING_SHARE * ROUTING_DISCOUNT);
  const optimizedMonthlyCost = routedCost * (1 - METERLINE_COMMITTED_CAPACITY_DISCOUNT);

  return {
    workload,
    currentMonthlyCost: baseline.monthlyCost,
    optimizedMonthlyCost,
    recommendedModels,
    savings: {
      downgrade: Math.max(0, baseline.monthlyCost - bestUnoptimizedCost),
      caching: Math.max(0, bestUnoptimizedCost - bestCachedCost),
      batch: Math.max(0, bestCachedCost - bestBatchedCost),
      routing: bestBatchedCost - routedCost,
      committedCapacity: routedCost - optimizedMonthlyCost,
    },
  };
}

export function calculateWorkloads(workloads: Workload[]) {
  return workloads.map(calculateWorkload);
}

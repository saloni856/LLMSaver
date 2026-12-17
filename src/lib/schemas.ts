import { z } from "zod";
import { providers } from "./pricing";
import { qualityRequirements, taskTypes } from "./calculate";

const providerNames = providers.map((provider) => provider.name) as [
  string,
  ...string[],
];

const taskTypeSchema = z.preprocess((value) => {
  if (value === "Customer support") return "Chat";
  if (value === "Classification" || value === "Extraction") return "Classification/extraction";
  if (value === "Other") return "Chat";
  return value;
}, z.enum(taskTypes).default("Chat"));
const providerSchema = z.preprocess(
  (value) => value === "Google" ? "Google Gemini" : value,
  z.enum(providerNames).default("OpenAI"),
);

export const extractedWorkloadSchema = z.object({
  name: z.string().trim().min(1).max(100).default("Untitled workload"),
  provider: providerSchema,
  model: z.string().trim().min(1).max(100).default("GPT-4.1 mini"),
  taskType: taskTypeSchema,
  qualityRequirement: z.enum(qualityRequirements).default("Good enough is fine"),
  requestsPerDay: z.number().finite().min(0).max(100_000_000).default(10_000),
  inputTokens: z.number().finite().min(0).max(2_000_000).default(1_200),
  outputTokens: z.number().finite().min(0).max(2_000_000).default(500),
  cacheHitRate: z.number().finite().min(0).max(100).default(0),
  repeatedPrefixPercent: z.number().finite().min(0).max(100).default(0),
  batchablePercent: z.number().finite().min(0).max(100).default(0),
  inferredFields: z.array(z.string()).max(12).default([]),
}).superRefine((workload, context) => {
  const provider = providers.find((candidate) => candidate.name === workload.provider);
  if (!provider?.models.some((model) => model.name === workload.model)) {
    context.addIssue({
      code: "custom",
      path: ["model"],
      message: "Selected model is not available from the selected provider.",
    });
  }
});

export const extractionRequestSchema = z.object({
  description: z.string().trim().min(1).max(4000),
});

export const workloadListSchema = z.array(extractedWorkloadSchema).min(1).max(8);

export const reportRequestSchema = z.object({
  email: z.string().trim().email().max(254),
  companyName: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(120).optional().default(""),
  leadIntent: z.enum(["report", "meterline-consultation", "price-drop-alert"]).default("report"),
  workloads: workloadListSchema,
});

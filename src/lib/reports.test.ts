import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicReport } from "./reports";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getPublicReport", () => {
  it("returns only validated workload data and strips private report fields", async () => {
    vi.stubEnv("SUPABASE_URL", "https://supabase.example.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([{
      public_data: {
        workloads: [{
          id: "stored-id",
          name: "Support chatbot",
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
        }],
      },
      email: "private@example.test",
      company_name: "Private Company",
      role: "Private Role",
    }]))));

    const result = await getPublicReport("e2554eb9-2fd8-436d-9bc5-e15d1d74e1f3");
    expect(result).toHaveLength(1);
    expect(result?.[0].id).toBe("e2554eb9-2fd8-436d-9bc5-e15d1d74e1f3-0");
    expect(result?.[0]).not.toHaveProperty("email");
    expect(result?.[0]).not.toHaveProperty("company_name");
    expect(result?.[0]).not.toHaveProperty("role");
  });

  it("throws explicitly when the report store is unavailable", async () => {
    vi.stubEnv("SUPABASE_URL", "https://supabase.example.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));

    await expect(getPublicReport("e2554eb9-2fd8-436d-9bc5-e15d1d74e1f3"))
      .rejects.toThrow("Report could not be loaded from storage.");
  });
});

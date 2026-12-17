import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const extractedWorkload = {
  name: "Nightly summaries",
  provider: "Google Gemini",
  model: "Gemini 4 Hydrogen",
  taskType: "Summarization",
  qualityRequirement: "Good enough is fine",
  requestsPerDay: 500,
  inputTokens: 2000,
  outputTokens: 300,
  cacheHitRate: 25,
  repeatedPrefixPercent: 60,
  batchablePercent: 100,
  inferredFields: ["cacheHitRate"],
};

function extractionRequest(description = "Summarize nightly support tickets.") {
  return new Request("http://localhost/api/extract", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ description }),
  });
}

function setProtectionMocks(openAiResponse?: Response) {
  const mockedFetch = vi.fn(async (input: unknown, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    if (url.endsWith("/consume_api_rate_limit")) return new Response("true");
    if (url.endsWith("/reserve_llm_budget")) return new Response("true");
    if (url.includes("api.openai.com")) return openAiResponse ?? new Response("", { status: 502 });
    throw new Error(`Unexpected fetch URL: ${url}; request: ${String(init?.method)}`);
  });
  vi.stubGlobal("fetch", mockedFetch);
  return mockedFetch;
}

function completion(content: string) {
  return new Response(JSON.stringify({
    choices: [{ message: { content } }],
  }), { status: 200 });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/extract", () => {
  it("extracts schema-valid workloads using server-side credentials", async () => {
    vi.stubEnv("SUPABASE_URL", "https://supabase.example.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    const mockedFetch = setProtectionMocks(completion(JSON.stringify({ workloads: [extractedWorkload] })));

    const response = await POST(extractionRequest());
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.workloads[0]).toMatchObject(extractedWorkload);
    const aiCall = mockedFetch.mock.calls.find(([input]) => String(input).includes("api.openai.com"));
    expect(new Headers(aiCall?.[1]?.headers).get("authorization")).toBe("Bearer test-openai-key");
  });

  it("rejects malformed model output so the UI can fall back to manual entry", async () => {
    vi.stubEnv("SUPABASE_URL", "https://supabase.example.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    setProtectionMocks(completion(JSON.stringify({
      workloads: [{ ...extractedWorkload, provider: "Unknown provider" }],
    })));

    const response = await POST(extractionRequest());
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("schema") });
  });

  it("returns an explicit fallback for an unreadable upstream response", async () => {
    vi.stubEnv("SUPABASE_URL", "https://supabase.example.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    setProtectionMocks(new Response("not-json", { status: 200 }));

    const response = await POST(extractionRequest());
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("manual entry") });
  });

  it("returns an explicit manual-entry fallback when AI is not configured", async () => {
    vi.stubEnv("SUPABASE_URL", "https://supabase.example.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
    const mockedFetch = setProtectionMocks();

    const response = await POST(extractionRequest());
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("manual entry") });
    expect(mockedFetch).toHaveBeenCalledTimes(1);
  });
});

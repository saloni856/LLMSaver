import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const workloads = [{
  id: "support",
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
}];

function reportRequest(leadIntent = "report") {
  return new Request("http://localhost/api/reports", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: "private@example.test",
      companyName: "Private Company",
      role: "Private Role",
      leadIntent,
      workloads,
    }),
  });
}

function configureReportEnv() {
  vi.stubEnv("SUPABASE_URL", "https://supabase.example.test");
  vi.stubEnv("SUPABASE_SECRET_KEY", "test-secret-key");
  vi.stubEnv("RESEND_API_KEY", "test-resend-key");
  vi.stubEnv("REPORTS_FROM_EMAIL", "reports@example.test");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://llmsaver.example.test");
}

function setReportFetchMocks(options: { storageOk?: boolean; emailOk?: boolean } = {}) {
  const mockedFetch = vi.fn(async (input: unknown, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    if (url.endsWith("/consume_api_rate_limit")) return new Response("true");
    if (url.endsWith("/rest/v1/reports")) {
      return new Response(null, { status: options.storageOk === false ? 500 : 201 });
    }
    if (url === "https://api.resend.com/emails") {
      return new Response(null, { status: options.emailOk === false ? 500 : 200 });
    }
    throw new Error(`Unexpected fetch URL: ${url}; request: ${String(init?.method)}`);
  });
  vi.stubGlobal("fetch", mockedFetch);
  return mockedFetch;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/reports", () => {
  it("stores contact details privately, emails the report, and returns a unique public URL", async () => {
    configureReportEnv();
    const mockedFetch = setReportFetchMocks();

    const response = await POST(reportRequest());
    const result = await response.json();
    const storageCall = mockedFetch.mock.calls.find(([input]) => String(input).endsWith("/rest/v1/reports"));
    const stored = JSON.parse(String(storageCall?.[1]?.body));

    expect(response.status).toBe(200);
    expect(result.url).toMatch(/^https:\/\/llmsaver\.example\.test\/reports\/[\da-f-]{36}$/i);
    expect(stored.public_data.workloads).toHaveLength(1);
    expect(stored.public_data.workloads[0]).toMatchObject({
      name: "Support chatbot",
      provider: "OpenAI",
      model: "GPT-4.1",
      taskType: "Chat",
      inferredFields: [],
    });
    expect(stored.public_data.workloads[0]).not.toHaveProperty("id");
    expect(stored).toMatchObject({
      email: "private@example.test",
      company_name: "Private Company",
      role: "Private Role",
    });
    expect(stored.public_data).not.toHaveProperty("email");
    expect(stored.public_data).not.toHaveProperty("company_name");
    const storageHeaders = new Headers(storageCall?.[1]?.headers);
    expect(storageHeaders.get("apikey")).toBe("test-secret-key");
    expect(storageHeaders.has("authorization")).toBe(false);
    expect(mockedFetch.mock.calls.some(([input]) => String(input) === "https://api.resend.com/emails")).toBe(true);
  });

  it("keeps the share link available if transactional email fails", async () => {
    configureReportEnv();
    setReportFetchMocks({ emailOk: false });

    const response = await POST(reportRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      url: expect.stringContaining("/reports/"),
      emailSent: false,
      message: expect.stringContaining("Report saved"),
    });
  });

  it("saves a share link when email delivery is not configured", async () => {
    configureReportEnv();
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("REPORTS_FROM_EMAIL", "");
    const mockedFetch = setReportFetchMocks();

    const response = await POST(reportRequest());
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result).toMatchObject({
      url: expect.stringContaining("/reports/"),
      emailSent: false,
      message: expect.stringContaining("email delivery is not configured"),
    });
    expect(mockedFetch.mock.calls.some(([input]) => String(input).endsWith("/rest/v1/reports"))).toBe(true);
    expect(mockedFetch.mock.calls.some(([input]) => String(input) === "https://api.resend.com/emails")).toBe(false);
  });

  it("does not send email or return a public link if storage fails", async () => {
    configureReportEnv();
    const mockedFetch = setReportFetchMocks({ storageOk: false });

    const response = await POST(reportRequest());
    expect(response.status).toBe(502);
    expect(mockedFetch.mock.calls.some(([input]) => String(input) === "https://api.resend.com/emails")).toBe(false);
  });
});

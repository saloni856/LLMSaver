import { afterEach, describe, expect, it, vi } from "vitest";
import { checkRateLimit } from "./server-protection";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("checkRateLimit", () => {
  it("logs safe Supabase RPC error details without exposing the secret key", async () => {
    const secretKey = "test-secret-key";
    vi.stubEnv("SUPABASE_URL", "https://supabase.example.test");
    vi.stubEnv("SUPABASE_SECRET_KEY", secretKey);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      code: "PGRST202",
      message: "Could not find the function",
    }), { status: 404 })));
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await checkRateLimit(new Request("http://localhost/api/reports"), 5);

    expect(result).toEqual({ available: false });
    expect(logError).toHaveBeenCalledWith("Supabase rate-limit RPC failed", {
      status: 404,
      code: "PGRST202",
      message: "Could not find the function",
    });
    expect(JSON.stringify(logError.mock.calls)).not.toContain(secretKey);
  });
});

import { createHmac } from "node:crypto";

const DAILY_SPENDING_LIMIT_USD = 5;
const RESERVED_CALL_COST_USD = 0.0103;
const MAX_BODY_BYTES = 24_000;

function supabaseCredentials() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  return url && key ? { url, key } : null;
}

function getErrorDetails(value: unknown) {
  if (typeof value !== "object" || value === null) return {};
  const details = value as Record<string, unknown>;
  return {
    code: typeof details.code === "string" ? details.code : undefined,
    message: typeof details.message === "string" ? details.message.slice(0, 300) : undefined,
  };
}

export function getClientId(request: Request) {
  return request.headers.get("x-real-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";
}

export async function checkRateLimit(request: Request, limit: number) {
  const credentials = supabaseCredentials();
  if (!credentials) {
    console.error("Supabase rate-limit protection is not configured", {
      hasUrl: Boolean(process.env.SUPABASE_URL),
      hasSecretKey: Boolean(process.env.SUPABASE_SECRET_KEY),
    });
    return { available: false as const };
  }

  const clientHash = createHmac("sha256", credentials.key)
    .update(getClientId(request))
    .digest("hex");
  try {
    const response = await fetch(`${credentials.url}/rest/v1/rpc/consume_api_rate_limit`, {
      method: "POST",
      headers: {
        apikey: credentials.key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_client_key: clientHash,
        p_limit: limit,
        p_window_seconds: 60,
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      const errorBody: unknown = await response.json().catch(() => null);
      console.error("Supabase rate-limit RPC failed", {
        status: response.status,
        ...getErrorDetails(errorBody),
      });
      return { available: false as const };
    }
    const result: unknown = await response.json();
    if (typeof result !== "boolean") {
      console.error("Supabase rate-limit RPC returned an invalid response", {
        status: response.status,
      });
      return { available: false as const };
    }
    return { available: true as const, allowed: result };
  } catch (error) {
    console.error("Supabase rate-limit RPC request failed", {
      reason: error instanceof Error ? error.name : "UnknownError",
    });
    return { available: false as const };
  }
}

export async function reserveAiBudget(amount = RESERVED_CALL_COST_USD) {
  const credentials = supabaseCredentials();
  if (!credentials) return { available: false as const };
  try {
    const response = await fetch(`${credentials.url}/rest/v1/rpc/reserve_llm_budget`, {
      method: "POST",
      headers: {
        apikey: credentials.key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_amount: amount,
        p_daily_limit: DAILY_SPENDING_LIMIT_USD,
        p_spend_date: new Date().toISOString().slice(0, 10),
      }),
      cache: "no-store",
    });
    if (!response.ok) return { available: false as const };
    return { available: true as const, allowed: await response.json() === true };
  } catch {
    return { available: false as const };
  }
}

export async function readJsonBody(request: Request) {
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) return { ok: false as const };
  if (!request.body) return { ok: false as const };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_BODY_BYTES) {
      await reader.cancel();
      return { ok: false as const };
    }
    chunks.push(value);
  }
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true as const, data: JSON.parse(new TextDecoder().decode(body)) as unknown };
  } catch {
    return { ok: false as const };
  }
}

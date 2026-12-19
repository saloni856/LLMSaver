import { extractionRequestSchema, workloadListSchema } from "@/lib/schemas";
import { checkRateLimit, readJsonBody, reserveAiBudget } from "@/lib/server-protection";

export async function POST(request: Request) {
  const rateLimit = await checkRateLimit(request, 10);
  if (!rateLimit.available) {
    return Response.json({ error: "AI extraction protection is unavailable. Use manual entry instead." }, { status: 503 });
  }
  if (!rateLimit.allowed) {
    return Response.json({ error: "Too many extraction requests. Please wait a minute and try again." }, { status: 429 });
  }
  const body = await readJsonBody(request);
  if (!body.ok) return Response.json({ error: "Request body must be valid JSON and no larger than 24 KB." }, { status: 400 });
  const requestResult = extractionRequestSchema.safeParse(body.data);
  if (!requestResult.success) {
    return Response.json({ error: "Description is required and must be 4,000 characters or fewer." }, { status: 400 });
  }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "AI extraction is not configured. Continue with manual entry." }, { status: 503 });
  }
  const budget = await reserveAiBudget();
  if (!budget.available) {
    return Response.json({ error: "AI spending protection is unavailable. Use manual entry instead." }, { status: 503 });
  }
  if (!budget.allowed) {
    return Response.json({ error: "The AI extraction budget for today has been reached. Use manual entry instead." }, { status: 429 });
  }

  let upstream: Response;
  try {
    upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        temperature: 0,
        max_tokens: 1400,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "Extract 1-8 distinct AI workloads from the user description. Return only JSON as {\"workloads\":[...]}. Each item must have name, provider, model, taskType, qualityRequirement, requestsPerDay, inputTokens, outputTokens, cacheHitRate, repeatedPrefixPercent, batchablePercent, inferredFields. Use provider names exactly: OpenAI, Anthropic, Google Gemini, Azure AI, AWS Bedrock, Mistral, DeepSeek, Groq. Current model pairs: OpenAI GPT-4.1 mini, GPT-4.1, GPT-5.4 mini, GPT-5.4 nano; Anthropic Claude Haiku 5.5 or Claude Sonnet 5.5; Google Gemini Gemini 4 Hydrogen, Gemini 4 Neon, or Gemini 4 Carbon; Azure AI GPT-4.1 mini or GPT-4.1; Mistral Mistral Small 4, Mistral Large 4, or Ministral 3 14B; DeepSeek DeepSeek Flash or DeepSeek V4 Pro; Groq openai/gpt-oss-20b or openai/gpt-oss-120b. AWS Bedrock Claude 3.5 Haiku and Claude 3.7 Sonnet are legacy reference entries only; only select them if explicitly named and add model to inferredFields. Never treat Anthropic direct prices as AWS Bedrock quotes. The workload taskType must be exactly one of Chat, Classification/extraction, Summarization, Code generation, RAG/Q&A, Agentic/multi-step. Names such as Customer support belong in name, not taskType. Use qualityRequirement one of Must stay frontier, Good enough is fine, Cheapest that works. cacheHitRate is the percentage of requests where the repeated prefix actually hits; repeatedPrefixPercent is the percentage of input tokens that repeat. For fields not stated, use defaults requestsPerDay=10000, inputTokens=1200, outputTokens=500, other percentages=0, OpenAI/GPT-4.1 mini, Chat, Good enough is fine. Add all unstated or interpreted field names to inferredFields. Never invent precise business data beyond these defaults.",
          },
          { role: "user", content: requestResult.data.description },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch {
    return Response.json({ error: "AI extraction is unavailable. Your description is still available for manual entry." }, { status: 502 });
  }

  if (!upstream.ok) {
    const errorData = await upstream.json().catch(() => ({}));

    console.error("OpenAI API Error:", {
      status: upstream.status,
      message: errorData?.error?.message,
      type: errorData?.error?.type,
      code: errorData?.error?.code,
    });

    if (upstream.status === 429) {
      return Response.json({
        error: "OpenAI rejected the extraction request (429). API credits may be exhausted or the request rate-limited. Try demo mode or enter workloads manually.",
      }, { status: 429 });
    }

    return Response.json({
      error: "AI extraction failed. Check the server terminal for details.",
    }, { status: 502 });
  }
  let completion: {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  try {
    completion = await upstream.json();
  } catch {
    return Response.json({ error: "AI returned an unreadable response. Continue with manual entry." }, { status: 502 });
  }
  const content = completion.choices?.[0]?.message?.content;
  if (!content) {
    return Response.json({ error: "AI returned no structured workloads. Continue with manual entry." }, { status: 502 });
  }

  let extracted: unknown;
  try {
    extracted = JSON.parse(content);
  } catch {
    return Response.json({ error: "AI returned invalid JSON. Continue with manual entry." }, { status: 502 });
  }
  const workloadsResult = workloadListSchema.safeParse(
    typeof extracted === "object" && extracted !== null && "workloads" in extracted
      ? extracted.workloads
      : undefined,
  );
  if (!workloadsResult.success) {
    return Response.json({ error: "AI results did not match the workload schema. Continue with manual entry." }, { status: 502 });
  }
  return Response.json({ workloads: workloadsResult.data });
}

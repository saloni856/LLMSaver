import { extractionRequestSchema, workloadListSchema } from "@/lib/schemas";
import { checkRateLimit, readJsonBody, reserveAiBudget } from "@/lib/server-protection";

const GEMINI_MODEL = "gemini-3.8-flash";
const MAX_OUTPUT_TOKENS = 1400;
const OPENAI_CALL_RESERVATION_USD = 0.0103;
const GEMINI_CALL_RESERVATION_USD = 0.041;
const EXTRACTION_SYSTEM_PROMPT = `Extract one to eight distinct AI workloads from the user description. Return only JSON as {"workloads":[...]}. Each workload must include name, provider, model, taskType, qualityRequirement, requestsPerDay, inputTokens, outputTokens, cacheHitRate, repeatedPrefixPercent, batchablePercent, inferredFields.
Use providers exactly: OpenAI, Anthropic, Google Gemini, Azure AI, AWS Bedrock, Mistral, DeepSeek, Groq. Use models from this catalog: OpenAI GPT-4.1 mini, GPT-4.1, GPT-5.4 mini, GPT-5.4 nano; Anthropic Claude Haiku 5.5 or Claude Sonnet 5.5; Google Gemini Gemini 4 Hydrogen, Gemini 4 Neon, or Gemini 4 Carbon; Azure AI GPT-4.1 mini or GPT-4.1; Mistral Mistral Small 4, Mistral Large 4, or Ministral 3 14B; DeepSeek DeepSeek Flash or DeepSeek V4 Pro; Groq openai/gpt-oss-20b or openai/gpt-oss-120b. AWS Bedrock Claude 3.5 Haiku and Claude 3.7 Sonnet are legacy reference entries; only use them if explicitly named and include model in inferredFields. Never use Anthropic direct prices as AWS Bedrock quotes.
taskType must be exactly one of Chat, Classification/extraction, Summarization, Code generation, RAG/Q&A, Agentic/multi-step. Put labels like Customer support in name, not taskType. qualityRequirement must be Must stay frontier, Good enough is fine, or Cheapest that works.
cacheHitRate is the percentage of requests that actually hit the repeated prefix; repeatedPrefixPercent is the percentage of input tokens that repeat. For unstated fields use requestsPerDay=10000, inputTokens=1200, outputTokens=500, other percentages=0, OpenAI/GPT-4.1 mini, Chat, and Good enough is fine. Add all unstated or interpreted field names to inferredFields. Never invent precise business data beyond these defaults.`;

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
  const geminiApiKey = process.env.GEMINI_API_KEY;
  const openAiApiKey = process.env.OPENAI_API_KEY;
  const provider = geminiApiKey ? "Gemini" : openAiApiKey ? "OpenAI" : null;
  const apiKey = geminiApiKey ?? openAiApiKey;
  if (!provider || !apiKey) {
    return Response.json({
      error: "AI extraction is not configured. Set GEMINI_API_KEY or OPENAI_API_KEY, or use demo mode/manual entry.",
    }, { status: 503 });
  }
  const budget = await reserveAiBudget(
    provider === "Gemini" ? GEMINI_CALL_RESERVATION_USD : OPENAI_CALL_RESERVATION_USD,
  );
  if (!budget.available) {
    return Response.json({ error: "AI spending protection is unavailable. Use manual entry instead." }, { status: 503 });
  }
  if (!budget.allowed) {
    return Response.json({ error: "The AI extraction budget for today has been reached. Use manual entry instead." }, { status: 429 });
  }

  let upstream: Response;
  try {
    const isGemini = provider === "Gemini";
    upstream = await fetch(isGemini
      ? `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`
      : "https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: isGemini
        ? { "x-goog-api-key": apiKey, "Content-Type": "application/json" }
        : { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(isGemini
        ? {
          systemInstruction: { parts: [{ text: EXTRACTION_SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: requestResult.data.description }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            responseMimeType: "application/json",
          },
        }
        : {
          model: "gpt-4.1-mini",
          temperature: 0,
          max_tokens: MAX_OUTPUT_TOKENS,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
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
    const errorData: { error?: { message?: string; type?: string; code?: string } } =
      await upstream.json().catch(() => ({}));

    console.error(`${provider} API Error:`, {
      status: upstream.status,
      message: errorData?.error?.message,
      type: errorData?.error?.type,
      code: errorData?.error?.code,
    });

    if (upstream.status === 429) {
      return Response.json({
        error: `${provider} rejected the extraction request (429). "OpenAI credits may be exhausted or the request was rate-limited. Try demo mode or enter workloads manually.". Check its API quota or rate limit. Try demo mode or enter workloads manually.". Try demo mode or enter workloads manually.`,
      }, { status: 429 });
    }

    return Response.json({
      error: `${provider} extraction failed. Check server logs for details, or use demo mode/manual entry.`,
    }, { status: 502 });
  }
  let completion: {
    choices?: Array<{ message?: { content?: string | null } }>;
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  try {
    completion = await upstream.json();
  } catch {
    return Response.json({ error: "AI returned an unreadable response. Continue with manual entry." }, { status: 502 });
  }
  const content = provider === "Gemini"
    ? completion.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("")
    : completion.choices?.[0]?.message?.content;
  if (!content) {
    return Response.json({ error: "AI returned no structured workloads. Continue with manual entry." }, { status: 502 });
  }

  let extracted: unknown;

try {
  // Remove Markdown code fences if Gemini adds them.
  let cleanedContent = content.trim();

  cleanedContent = cleanedContent
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  // Extract the JSON object if Gemini adds explanatory text.
  const firstBrace = cleanedContent.indexOf("{");
  const lastBrace = cleanedContent.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleanedContent = cleanedContent.slice(firstBrace, lastBrace + 1);
  }

  extracted = JSON.parse(cleanedContent);

} catch (error) {
  console.error("Gemini JSON parsing failed:", {
    error: error instanceof Error ? error.message : "Unknown error",
    responsePreview: content.slice(0, 500),
  });

  return Response.json({
    error: "AI returned invalid JSON. Please retry or use manual entry.",
  }, { status: 502 });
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

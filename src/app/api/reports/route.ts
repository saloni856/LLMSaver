import { randomUUID } from "node:crypto";
import { reportRequestSchema } from "@/lib/schemas";
import { checkRateLimit, readJsonBody } from "@/lib/server-protection";

function escapeHtml(value: string) {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => entities[character] ?? character);
}

export async function POST(request: Request) {
  const rateLimit = await checkRateLimit(request, 5);
  if (!rateLimit.available) {
    return Response.json({ error: "Report sharing protection is unavailable. Please try again later." }, { status: 503 });
  }
  if (!rateLimit.allowed) {
    return Response.json({ error: "Too many report requests. Please wait a minute and try again." }, { status: 429 });
  }
  const body = await readJsonBody(request);
  if (!body.ok) return Response.json({ error: "Request body must be valid JSON and no larger than 24 KB." }, { status: 400 });
  const result = reportRequestSchema.safeParse(body.data);
  if (!result.success) {
    return Response.json({ error: "Provide a valid email address and one to eight workloads." }, { status: 400 });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.REPORTS_FROM_EMAIL;
  if (!supabaseUrl || !serviceKey || !resendKey || !fromEmail) {
    return Response.json({ error: "Report sharing is not configured on this deployment." }, { status: 503 });
  }

  const id = randomUUID();
  const publicData = { workloads: result.data.workloads };
  let insertResponse: Response;
  try {
    insertResponse = await fetch(`${supabaseUrl}/rest/v1/reports`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        id,
        public_data: publicData,
        email: result.data.email,
        company_name: result.data.companyName,
        role: result.data.role,
        lead_intent: result.data.leadIntent,
      }),
      cache: "no-store",
    });
  } catch {
    return Response.json({ error: "Report storage is temporarily unavailable." }, { status: 502 });
  }
  if (!insertResponse.ok) {
    return Response.json({ error: "Could not save your report. Please try again later." }, { status: 502 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;
  const reportUrl = `${baseUrl}/reports/${id}`;
  let emailResponse: Response;
  try {
    emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: fromEmail,
        to: [result.data.email],
        subject: "Your LLMSaver report",
        html: `<p>Your LLMSaver report is ready.</p><p><a href="${reportUrl}">View your shareable report</a></p><p>This public report does not include your email, company, or role.</p>`,
      }),
      cache: "no-store",
    });
  } catch {
    return Response.json({
      url: reportUrl,
      emailSent: false,
      message: "Report saved, but the email service is temporarily unavailable. You can still use the shareable link.",
    });
  }
  if (!emailResponse.ok) {
    return Response.json({
      url: reportUrl,
      emailSent: false,
      message: "Report saved, but the email could not be sent. You can still use the shareable link.",
    });
  }
  if (result.data.leadIntent === "meterline-consultation") {
    const consultationEmail = process.env.METERLINE_LEADS_EMAIL;
    if (consultationEmail) {
      try {
        const consultationResponse = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: fromEmail,
            to: [consultationEmail],
            subject: "New Meterline consultation request",
            html: `<p>Consultation request from ${escapeHtml(result.data.email)}.</p><p>Company: ${escapeHtml(result.data.companyName || "Not provided")}</p><p>Role: ${escapeHtml(result.data.role || "Not provided")}</p><p><a href="${reportUrl}">View public cost report</a></p>`,
          }),
          cache: "no-store",
        });
        if (!consultationResponse.ok) {
          return Response.json({
            url: reportUrl,
            emailSent: true,
            message: "Report emailed; the consultation request is saved but its notification could not be delivered.",
          });
        }
      } catch {
        return Response.json({
          url: reportUrl,
          emailSent: true,
          message: "Report emailed; the consultation request is saved but its notification could not be delivered.",
        });
      }
    }
  }
  if (result.data.leadIntent === "price-drop-alert") {
    return Response.json({
      url: reportUrl,
      emailSent: true,
      message: "Report emailed. Your price-drop alert interest has been recorded; automatic alerts are not enabled yet.",
    });
  }
  if (result.data.leadIntent === "meterline-consultation" && !process.env.METERLINE_LEADS_EMAIL) {
    return Response.json({
      url: reportUrl,
      emailSent: true,
      message: "Report emailed. Your consultation request was saved; consultation email routing is not configured.",
    });
  }
  return Response.json({ url: reportUrl, emailSent: true });
}

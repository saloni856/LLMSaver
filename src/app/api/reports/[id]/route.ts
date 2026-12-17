import { getPublicReport } from "@/lib/reports";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/reports/[id]">,
) {
  const { id } = await context.params;
  if (!/^[\da-f-]{36}$/i.test(id)) {
    return Response.json({ error: "Report not found." }, { status: 404 });
  }
  const workloads = await getPublicReport(id);
  if (!workloads) return Response.json({ error: "Report not found." }, { status: 404 });
  return Response.json({ workloads }, {
    headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" },
  });
}

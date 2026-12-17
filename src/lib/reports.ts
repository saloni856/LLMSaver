import { workloadListSchema } from "./schemas";
import type { Workload } from "./calculate";

export async function getPublicReport(id: string): Promise<Workload[] | null> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;

  const response = await fetch(
    `${supabaseUrl}/rest/v1/reports?id=eq.${encodeURIComponent(id)}&select=public_data`,
    {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      cache: "no-store",
    },
  );
  if (!response.ok) throw new Error("Report could not be loaded from storage.");
  const rows = await response.json() as Array<{ public_data: { workloads?: unknown } }>;
  const workloads = workloadListSchema.safeParse(rows[0]?.public_data?.workloads);
  return workloads.success
    ? workloads.data.map((workload, index) => ({ ...workload, id: `${id}-${index}` }))
    : null;
}

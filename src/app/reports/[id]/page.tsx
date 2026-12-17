import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { calculateWorkloads } from "@/lib/calculate";
import { getPublicReport } from "@/lib/reports";
import { roundCurrency } from "@/lib/display-money";

type Props = PageProps<"/reports/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return {
    title: "Shared LLMSaver report",
    description: "AI workload cost estimates and model recommendations.",
    openGraph: {
      title: "Shared LLMSaver report",
      description: "AI workload cost estimates and model recommendations.",
      images: [`/reports/${id}/opengraph-image`],
    },
  };
}

export default function SharedReport({ params }: Props) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#fbfbf9] p-10 text-center">Loading shared report…</main>}>
      <ReportContent params={params} />
    </Suspense>
  );
}

async function ReportContent({ params }: Pick<Props, "params">) {
  const { id } = await params;
  if (!/^[\da-f-]{36}$/i.test(id)) notFound();
  const workloads = await getPublicReport(id);
  if (!workloads) notFound();
  const analyses = calculateWorkloads(workloads);
  const totals = analyses.reduce((total, analysis) => ({
    current: total.current + analysis.currentMonthlyCost,
    optimized: total.optimized + analysis.optimizedMonthlyCost,
  }), { current: 0, optimized: 0 });
  const displayedCurrent = roundCurrency(totals.current);
  const displayedOptimized = roundCurrency(totals.optimized);
  const displayedMonthlySavings = Math.max(0, roundCurrency(displayedCurrent - displayedOptimized));
  const displayedAnnualSavings = roundCurrency(displayedMonthlySavings * 12);

  return (
    <main className="min-h-screen bg-[#fbfbf9] px-6 py-12">
      <div className="mx-auto max-w-4xl">
        <Link href="/" className="flex w-fit items-center gap-2 text-xl font-black">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#ff5a1f] text-white">L</span>
          LLMSaver
        </Link>
        <p className="mt-12 text-xs font-bold uppercase tracking-[0.14em] text-[#ff5a1f]">Shared report</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight">AI workload cost estimate</h1>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Current monthly spend", displayedCurrent],
            ["Optimized monthly spend", displayedOptimized],
            ["Monthly savings", displayedMonthlySavings],
            ["Estimated annual savings", displayedAnnualSavings],
          ].map(([label, amount]) => (
            <div key={label} className="rounded-2xl border border-[#e2e2da] bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-[#898980]">{label}</p>
              <p className="mt-2 text-2xl font-black">{(amount as number).toLocaleString("en-US", { style: "currency", currency: "USD" })}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 space-y-4">
          {analyses.map((analysis) => (
            <article key={analysis.workload.id} className="rounded-2xl border border-[#e2e2da] bg-white p-5">
              <h2 className="text-lg font-black">{analysis.workload.name}</h2>
              <p className="mt-1 text-sm text-[#68685f]">
                Current: {analysis.workload.provider} · {analysis.workload.model}
                {" · "}{analysis.workload.qualityRequirement}
              </p>
              <div className="mt-4 border-t border-[#eee] pt-4">
                <h3 className="text-sm font-bold">Recommended models</h3>
                <ol className="mt-2 space-y-2">
                  {analysis.recommendedModels.map((model) => (
                    <li key={`${model.provider}-${model.model}`} className="flex justify-between gap-4 text-sm">
                      <span>{model.provider} · {model.model} <span className="text-[#898980]">({model.quality})</span></span>
                      <span className="shrink-0 font-bold">{model.monthlyCost.toLocaleString("en-US", { style: "currency", currency: "USD" })}/mo</span>
                    </li>
                  ))}
                </ol>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-6 text-xs text-[#898980]">This public report contains workload and cost estimates only. Contact details and company information are not shown.</p>
      </div>
    </main>
  );
}

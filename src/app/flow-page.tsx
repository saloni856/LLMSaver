"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  calculateWorkloads,
  getProviderModel,
  qualityRequirements,
  taskTypes,
  type Workload,
} from "@/lib/calculate";
import { providers } from "@/lib/pricing";
import { workloadListSchema } from "@/lib/schemas";
import { reconcileDisplayedBreakdown, roundCurrency } from "@/lib/display-money";

const STORAGE_KEY = "llmsaver-workloads";
const DEFAULT_WORKLOADS: Workload[] = [
  {
    id: "support", name: "Customer support chatbot", provider: "OpenAI", model: "GPT-4.1",
    taskType: "Chat", qualityRequirement: "Good enough is fine",
    requestsPerDay: 10000, inputTokens: 1200, outputTokens: 500, cacheHitRate: 25,
    repeatedPrefixPercent: 40, batchablePercent: 10,
  },
  {
    id: "classification", name: "Ticket classification", provider: "Anthropic", model: "Claude 3.7 Sonnet",
    taskType: "Classification/extraction", qualityRequirement: "Cheapest that works",
    requestsPerDay: 5000, inputTokens: 700, outputTokens: 120, cacheHitRate: 0,
    repeatedPrefixPercent: 10, batchablePercent: 80,
  },
  {
    id: "summarization", name: "Nightly summarization", provider: "Google Gemini", model: "Gemini 2.5 Pro",
    taskType: "Summarization", qualityRequirement: "Good enough is fine",
    requestsPerDay: 1500, inputTokens: 4000, outputTokens: 900, cacheHitRate: 0,
    repeatedPrefixPercent: 20, batchablePercent: 100,
  },
];

let cachedWorkloads: Workload[] | undefined;

function getWorkloadsSnapshot() {
  if (cachedWorkloads) return cachedWorkloads;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    cachedWorkloads = DEFAULT_WORKLOADS;
    return cachedWorkloads;
  }
  try {
    const parsed: unknown = JSON.parse(stored);
    const result = workloadListSchema.safeParse(parsed);
    cachedWorkloads = result.success
      ? result.data.map((workload, index) => ({ ...workload, id: `saved-${index}` }))
      : DEFAULT_WORKLOADS;
    return cachedWorkloads;
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    cachedWorkloads = DEFAULT_WORKLOADS;
    return cachedWorkloads;
  }
}

function subscribeToWorkloads(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("llmsaver-workloads", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("llmsaver-workloads", callback);
  };
}

function saveWorkloads(workloads: Workload[]) {
  cachedWorkloads = workloads;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workloads));
  window.dispatchEvent(new Event("llmsaver-workloads"));
}

function NumberField({
  label, value, onChange, suffix, inferred, max,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix: string;
  inferred?: boolean;
  max: number;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex min-h-5 items-center gap-2 text-sm font-semibold">
        {label}
        {inferred && <span title="Estimated from your description" className="rounded-full bg-[#fff2ed] px-2 py-0.5 text-[10px] font-bold text-[#d94813]">AI inferred</span>}
      </span>
      <div className="flex h-12 items-center rounded-xl border border-[#d9d9d1] bg-white px-4 focus-within:border-[#ff5a1f]">
        <input type="number" min="0" max={max} value={value}
          onChange={(event) => onChange(Math.min(max, Math.max(0, Number(event.target.value))))}
          className="min-w-0 flex-1 bg-transparent outline-none" />
        <span className="ml-2 text-xs font-medium text-[#77776e]">{suffix}</span>
      </div>
    </label>
  );
}

function SelectField({
  label, value, options, onChange, inferred,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  inferred?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex min-h-5 items-center gap-2 text-sm font-semibold">
        {label}
        {inferred && <span className="rounded-full bg-[#fff2ed] px-2 py-0.5 text-[10px] font-bold text-[#d94813]">AI inferred</span>}
      </span>
      <select value={value} onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full rounded-xl border border-[#d9d9d1] bg-white px-3 text-sm outline-none focus:border-[#ff5a1f]">
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

function Money({ amount }: { amount: number }) {
  return <>{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount)}</>;
}

type PageView = "home" | "calculator" | "results";

export default function LLMSaverFlow({ view }: { view: PageView }) {
  const savedWorkloads = useSyncExternalStore(subscribeToWorkloads, getWorkloadsSnapshot, () => DEFAULT_WORKLOADS);
  const [draftWorkloads, setDraftWorkloads] = useState<Workload[] | null>(null);
  const [reviewedWorkloadIds, setReviewedWorkloadIds] = useState<string[]>([]);
  const workloads = draftWorkloads ?? savedWorkloads;
  const [description, setDescription] = useState(
    "Customer support chatbot: 10,000 requests/day, about 1,200 input and 500 output tokens; 40% repeated system prompt.\nTicket classification: 5,000/day, 700 input and 120 output tokens, can wait for batch processing.\nNightly summarization: 1,500/day, 4,000 input and 900 output tokens, all can wait up to 24 hours.",
  );
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [reportMessage, setReportMessage] = useState("");
  const [reportUrl, setReportUrl] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [leadIntent, setLeadIntent] = useState<"report" | "meterline-consultation" | "price-drop-alert">("report");
  const [savingReport, setSavingReport] = useState(false);

  const analyses = useMemo(
    () => draftWorkloads ? [] : calculateWorkloads(savedWorkloads),
    [draftWorkloads, savedWorkloads],
  );
  const totals = useMemo(() => analyses.reduce((sum, item) => ({
    current: sum.current + item.currentMonthlyCost,
    optimized: sum.optimized + item.optimizedMonthlyCost,
    downgrade: sum.downgrade + item.savings.downgrade,
    caching: sum.caching + item.savings.caching,
    batch: sum.batch + item.savings.batch,
    routing: sum.routing + item.savings.routing,
    committedCapacity: sum.committedCapacity + item.savings.committedCapacity,
  }), { current: 0, optimized: 0, downgrade: 0, caching: 0, batch: 0, routing: 0, committedCapacity: 0 }), [analyses]);
  const monthlySavings = Math.max(0, totals.current - totals.optimized);
  const displayedCurrent = roundCurrency(totals.current);
  const displayedOptimized = roundCurrency(totals.optimized);
  const displayedMonthlySavings = Math.max(0, roundCurrency(displayedCurrent - displayedOptimized));
  const displayedAnnualSavings = roundCurrency(displayedMonthlySavings * 12);
  const savingsBreakdown = [
    { label: "Downgrade", amount: totals.downgrade, color: "#ff5a1f" },
    { label: "Caching", amount: totals.caching, color: "#f7a044" },
    { label: "Batch", amount: totals.batch, color: "#57977a" },
    { label: "Routing", amount: totals.routing, color: "#7773b8" },
    { label: "Committed capacity · Meterline", amount: totals.committedCapacity, color: "#4a77b8" },
  ];
  const displayedBreakdown = reconcileDisplayedBreakdown(
    savingsBreakdown.map((item) => item.amount),
    displayedMonthlySavings,
  );
  const monthlyRequests = workloads.reduce((sum, item) => sum + item.requestsPerDay * 30, 0);

  function persist(next: Workload[]) {
    saveWorkloads(next);
  }

  function updateWorkload(index: number, patch: Partial<Workload>) {
    const updated = workloads.map((workload, workloadIndex) =>
      workloadIndex === index ? { ...workload, ...patch } : workload,
    );
    if (draftWorkloads) {
      setDraftWorkloads(updated);
      setReviewedWorkloadIds((reviewed) => reviewed.filter((id) => id !== workloads[index].id));
    } else {
      persist(updated);
    }
  }

  function confirmWorkload(id: string) {
    if (!draftWorkloads) return;
    const reviewed = new Set([...reviewedWorkloadIds, id]);
    setReviewedWorkloadIds(Array.from(reviewed));
    if (draftWorkloads.every((workload) => reviewed.has(workload.id))) {
      persist(draftWorkloads);
      setDraftWorkloads(null);
      setReviewedWorkloadIds([]);
    }
  }

  function removeWorkload(index: number) {
    const removedId = workloads[index].id;
    const updated = workloads.filter((_, itemIndex) => itemIndex !== index);
    if (draftWorkloads) {
      setDraftWorkloads(updated);
      setReviewedWorkloadIds((reviewed) => reviewed.filter((id) => id !== removedId));
    } else {
      persist(updated);
    }
  }

  function resetWorkloads() {
    if (!window.confirm("Replace your saved workloads with the three built-in demo samples?")) return;
    setDraftWorkloads(null);
    setReviewedWorkloadIds([]);
    persist(DEFAULT_WORKLOADS.map((workload) => ({ ...workload })));
  }

  async function extractWorkloads() {
    setExtractError("");
    setExtracting(true);
    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
      const result = await response.json() as { workloads?: Workload[]; error?: string };
      if (!response.ok || !result.workloads) throw new Error(result.error ?? "Could not extract workloads.");
      setDraftWorkloads(result.workloads.map((workload, index) => ({ ...workload, id: `extracted-${index}` })));
      setReviewedWorkloadIds([]);
    } catch (error) {
      setExtractError(error instanceof Error ? error.message : "Extraction failed. Continue with manual entry.");
    } finally {
      setExtracting(false);
    }
  }

  function addWorkload() {
    const firstProvider = providers[0];
    const updated = [...workloads, {
      ...DEFAULT_WORKLOADS[0],
      id: `workload-${crypto.randomUUID()}`,
      name: `Workload ${workloads.length + 1}`,
      provider: firstProvider.name,
      model: firstProvider.models[0].name,
      inferredFields: [],
    }];
    if (draftWorkloads) setDraftWorkloads(updated);
    else persist(updated);
  }

  async function saveReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReportMessage("");
    setReportUrl("");
    setSavingReport(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, companyName, role, leadIntent, workloads: savedWorkloads }),
      });
      const result = await response.json() as { url?: string; error?: string; emailSent?: boolean; message?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "Could not save your report.");
      setReportUrl(result.url);
      setReportMessage(result.message ?? (result.emailSent
        ? "Your report link is ready and has been emailed to you."
        : "Your report link is ready."));
      setCopyMessage("");
    } catch (error) {
      setReportMessage(error instanceof Error ? error.message : "Report saving failed.");
    } finally {
      setSavingReport(false);
    }
  }

  async function copyReportLink() {
    if (!reportUrl) return;
    try {
      await navigator.clipboard.writeText(reportUrl);
      setCopyMessage("Report link copied.");
    } catch {
      setCopyMessage("Could not copy automatically. Select and copy the report URL above.");
    }
  }

  function selectLeadIntent(intent: typeof leadIntent) {
    setLeadIntent(intent);
    document.getElementById("share-report")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <main className="min-h-screen overflow-hidden">
      <nav className="mx-auto flex min-h-20 max-w-[1180px] flex-wrap items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="flex items-center gap-2 text-xl font-black tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#ff5a1f] text-white">L</span>
          LLMSaver
        </Link>
        <div aria-label="Main navigation" className="flex items-center gap-1 rounded-full bg-[#f1f1ec] p-1 text-sm font-semibold">
          {[
            { label: "Overview", href: "/", key: "home" },
            { label: "Calculator", href: "/calculator", key: "calculator" },
            { label: "Results", href: "/results", key: "results" },
          ].map((item) => {
            const className = `rounded-full px-3 py-2 transition ${view === item.key ? "bg-white text-[#171713] shadow-sm" : "text-[#68685f] hover:text-[#171713]"}`;
            if (view === "calculator" && draftWorkloads && item.key !== "calculator") {
              return <span key={item.key} aria-disabled="true" className={`${className} cursor-not-allowed opacity-50`}>{item.label}</span>;
            }
            return (
              <Link key={item.key} href={item.href} aria-current={view === item.key ? "page" : undefined} className={className}>
                {item.label}
              </Link>
            );
          })}
        </div>
        {view === "calculator" && draftWorkloads ? (
          <button disabled className="rounded-full border border-[#d9d9d1] bg-[#f1f1ec] px-5 py-2.5 text-sm font-bold text-[#898980]">Review workloads first</button>
        ) : (
          <Link href={view === "results" ? "/calculator" : view === "calculator" ? "/results" : "/calculator"} className="rounded-full border border-[#d9d9d1] bg-white px-5 py-2.5 text-sm font-bold shadow-sm hover:border-[#ff5a1f]">
            {view === "calculator" ? "View results" : view === "results" ? "Edit workloads" : "Estimate costs"}
          </Link>
        )}
      </nav>

      {view === "home" && (
        <>
          <section className="mx-auto grid max-w-[1180px] items-center gap-12 px-6 pb-16 pt-12 lg:grid-cols-[1fr_0.85fr] lg:pb-24 lg:pt-20">
            <div>
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#ffbda6] bg-[#fff2ed] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#d94813]">
                <span className="h-2 w-2 rounded-full bg-[#ff5a1f]" /> AI cost intelligence
              </div>
              <h1 className="max-w-[650px] text-5xl font-black leading-[0.98] tracking-[-0.055em] sm:text-7xl">
                Stop guessing your <span className="block text-[#ff5a1f]">LLM spend.</span>
              </h1>
              <p className="mt-7 max-w-xl text-lg leading-8 text-[#68685f]">
                Get a clear cost baseline, compare model options, and understand where optimization could help—one workload at a time.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/calculator" className="rounded-xl bg-[#ff5a1f] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#df4713]">
                  Build my estimate
                </Link>
                <Link href="/results" className="rounded-xl border border-[#d9d9d1] bg-white px-6 py-3.5 text-sm font-bold hover:border-[#ff5a1f]">
                  View current results
                </Link>
              </div>
              <p className="mt-4 text-xs text-[#898980]">Your workload edits stay saved in this browser.</p>
            </div>
            <div className="rounded-[28px] border border-[#e2e2da] bg-white p-6 shadow-[0_24px_70px_rgba(36,36,29,0.08)] sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#ff5a1f]">A simpler way to plan</p>
              <h2 className="mt-2 text-2xl font-black">From workload to cost clarity</h2>
              <div className="mt-7 space-y-5">
                {[
                  ["01", "Describe your workloads", "Enter details manually or start from a plain-English description."],
                  ["02", "Compare what fits", "Review estimated costs and task-specific model trade-offs."],
                  ["03", "Share a clear report", "See a savings breakdown and optionally create a report link."],
                ].map(([number, title, copy]) => (
                  <div key={number} className="flex gap-4 border-t border-[#eee] pt-5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#fff2ed] text-xs font-black text-[#d94813]">{number}</span>
                    <div>
                      <h3 className="font-bold">{title}</h3>
                      <p className="mt-1 text-sm leading-6 text-[#68685f]">{copy}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-7 flex flex-wrap gap-2 text-xs font-semibold text-[#68685f]">
                <span className="rounded-full bg-[#f3f3ee] px-3 py-2">8 providers</span>
                <span className="rounded-full bg-[#f3f3ee] px-3 py-2">Per-workload estimates</span>
                <span className="rounded-full bg-[#f3f3ee] px-3 py-2">Private by default</span>
              </div>
            </div>
          </section>
          <section className="border-y border-[#e7e7df] bg-white">
            <div className="mx-auto grid max-w-[1180px] gap-4 px-6 py-8 sm:grid-cols-3">
              {[
                ["Model costs", "Compare current selections with eligible alternatives."],
                ["Optimization levers", "Understand caching, batch, routing, and capacity assumptions."],
                ["Evidence, not promises", "Benchmark recommendations before switching production traffic."],
              ].map(([title, copy]) => (
                <article key={title} className="rounded-2xl bg-[#fbfbf8] p-5">
                  <h3 className="font-black">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#68685f]">{copy}</p>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      {view === "calculator" && (
        <>
          <section className="mx-auto max-w-[1180px] px-6 pb-8 pt-10">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#ff5a1f]">Step 1 of 2 · Workload setup</p>
            <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Build your cost baseline</h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#68685f]">Start with a description, then review and edit each workload before opening your results.</p>
          </section>
          <section className="mx-auto max-w-[1180px] px-6 pb-10">
            <div id="calculator" className="rounded-[28px] border border-[#deded6] bg-[#f4f4ef] p-3 shadow-[0_18px_55px_rgba(36,36,29,0.08)]">
              <div className="rounded-[20px] border border-white bg-white p-5 sm:p-7">
                <div className="mb-5">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#ff5a1f]">Plain-English workload intake</p>
                  <h2 className="mt-1 text-2xl font-black tracking-tight">What are you running?</h2>
                </div>
                <label className="block">
                  <span className="sr-only">Describe your AI workloads</span>
                  <textarea value={description} maxLength={4000} onChange={(event) => setDescription(event.target.value)} rows={5}
                    placeholder="Describe tasks, current models, volume and token use..."
                    className="w-full resize-y rounded-xl border border-[#d9d9d1] bg-[#fbfbf8] p-4 text-sm leading-6 outline-none focus:border-[#ff5a1f]" />
                </label>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-xs text-[#898980]">AI suggests editable fields. Manual entry always works.</p>
                  <span className="shrink-0 text-xs text-[#898980]">{description.length}/4000</span>
                </div>
                <p className="mt-3 text-xs leading-5 text-[#77776e]">
                  AI extraction makes a live OpenAI request and may be unavailable if API credits or rate limits are exhausted. Demo mode uses built-in sample data and does not call AI.
                </p>
                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <button disabled={extracting || description.trim().length === 0} onClick={extractWorkloads}
                    className="h-12 w-full rounded-xl bg-[#ff5a1f] text-sm font-bold text-white transition hover:bg-[#df4713] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:px-8">
                    {extracting ? "Extracting workloads…" : "Extract with AI"}
                  </button>
                  <button onClick={resetWorkloads}
                    className="h-12 w-full rounded-xl border border-[#d9d9d1] bg-white px-5 text-sm font-bold transition hover:border-[#ff5a1f] sm:w-auto">
                    Load demo workloads (no AI)
                  </button>
                </div>
                {extractError && <p role="alert" className="mt-3 rounded-lg bg-[#fff2ed] p-3 text-sm text-[#aa3510]">{extractError} You can still add and edit workloads below.</p>}
              </div>
            </div>
          </section>
        </>
      )}

      {view === "calculator" && <section className="mx-auto max-w-[1180px] px-6 pb-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#ff5a1f]">Current setup</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight">Workloads</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={addWorkload} className="rounded-xl border border-[#d9d9d1] bg-white px-4 py-3 text-sm font-bold hover:border-[#ff5a1f]">＋ Add workload</button>
          </div>
        </div>
        {draftWorkloads && (
          <div role="status" className="mb-4 rounded-2xl border border-[#f2c99e] bg-[#fff8ee] p-4 text-sm leading-6 text-[#72451b]">
            Review and edit every extracted workload, then confirm each one. Cost estimates are paused until all workloads are confirmed.
          </div>
        )}
        <div className="space-y-4">
          {workloads.map((workload, index) => {
            const currentProvider = providers.find((provider) => provider.name === workload.provider);
            const availableModels = currentProvider?.models ?? [];
            const currentModelPrice = getProviderModel(workload.provider, workload.model);
            const inferred = new Set(workload.inferredFields ?? []);
            const isInferred = (...fields: string[]) => fields.some((field) => inferred.has(field));
            return (
              <article key={workload.id} className="rounded-2xl border border-[#e2e2da] bg-white p-5 sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <input aria-label="Workload name" maxLength={100} value={workload.name}
                    onChange={(event) => updateWorkload(index, { name: event.target.value })}
                    className="min-w-0 flex-1 border-b border-transparent bg-transparent text-lg font-black outline-none focus:border-[#ff5a1f]" />
                    {isInferred("name") && <span className="rounded-full bg-[#fff2ed] px-2 py-0.5 text-[10px] font-bold text-[#d94813]">AI inferred</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-[#77776e]">{analyses[index] ? <><Money amount={analyses[index].currentMonthlyCost} />/mo current</> : "Awaiting review"}</span>
                    {workloads.length > 1 && <button aria-label={`Remove ${workload.name}`} onClick={() => removeWorkload(index)}
                      className="grid h-9 w-9 place-items-center rounded-lg border border-[#e2e2da] text-sm text-[#77776e] hover:text-[#b42318]">×</button>}
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <SelectField label="Current provider" value={workload.provider} options={providers.map((provider) => provider.name)} inferred={isInferred("provider")} onChange={(provider) => {
                    const model = providers.find((entry) => entry.name === provider)?.models[0].name ?? "";
                    updateWorkload(index, { provider, model });
                  }} />
                  <SelectField label="Current model" value={workload.model} options={availableModels.map((model) => model.name)} inferred={isInferred("model")} onChange={(model) => updateWorkload(index, { model })} />
                  <SelectField label="Task type" value={workload.taskType} options={[...taskTypes]} inferred={isInferred("taskType")} onChange={(taskType) => updateWorkload(index, { taskType: taskType as Workload["taskType"] })} />
                  <SelectField label="Quality requirement" value={workload.qualityRequirement} options={[...qualityRequirements]} inferred={isInferred("qualityRequirement")} onChange={(qualityRequirement) => updateWorkload(index, { qualityRequirement: qualityRequirement as Workload["qualityRequirement"] })} />
                  <NumberField label="Requests per day" value={workload.requestsPerDay} onChange={(requestsPerDay) => updateWorkload(index, { requestsPerDay })} suffix="req/day" inferred={isInferred("requestsPerDay")} max={100_000_000} />
                  <NumberField label="Input tokens" value={workload.inputTokens} onChange={(inputTokens) => updateWorkload(index, { inputTokens })} suffix="per request" inferred={isInferred("inputTokens")} max={2_000_000} />
                  <NumberField label="Output tokens" value={workload.outputTokens} onChange={(outputTokens) => updateWorkload(index, { outputTokens })} suffix="per request" inferred={isInferred("outputTokens")} max={2_000_000} />
                  <label className="block">
                    <span className="mb-2 flex min-h-5 items-center gap-2 text-sm font-semibold">Cache hit rate{isInferred("cacheHitRate") && <span className="rounded-full bg-[#fff2ed] px-2 py-0.5 text-[10px] text-[#d94813]">AI inferred</span>}</span>
                    <div className="flex h-12 items-center gap-3 rounded-xl border border-[#d9d9d1] px-3">
                      <input aria-label="Cache hit rate" type="range" min="0" max="100" value={workload.cacheHitRate} onChange={(event) => updateWorkload(index, { cacheHitRate: Number(event.target.value) })} className="min-w-0 flex-1" />
                      <span className="w-10 text-right text-sm font-bold">{workload.cacheHitRate}%</span>
                    </div>
                    <span className="mt-1 block text-[11px] leading-4 text-[#898980]">Requests that actually read the repeated prefix from cache.</span>
                  </label>
                  <NumberField label="Repeated input prefix" value={workload.repeatedPrefixPercent} onChange={(repeatedPrefixPercent) => updateWorkload(index, { repeatedPrefixPercent })} suffix="%" inferred={isInferred("repeatedPrefixPercent")} max={100} />
                  <NumberField label="Can wait up to 24 hours" value={workload.batchablePercent} onChange={(batchablePercent) => updateWorkload(index, { batchablePercent })} suffix="%" inferred={isInferred("batchablePercent")} max={100} />
                </div>
                <p className="mt-2 text-[11px] leading-4 text-[#898980]">
                  Enter requests per day; the cost engine converts it to a 30-day month ({(workload.requestsPerDay * 30).toLocaleString("en-US")} requests/month for this workload).
                  Repeated input prefix is the share of input tokens eligible for caching. Estimated read and write rates: {currentModelPrice?.cachePricingNote ?? "Select a model to see cache pricing."} Cache storage uses a one-hour estimate where separately billed.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-full bg-[#f3f3ee] px-3 py-1.5 text-xs font-semibold text-[#68685f]">Quality: {workload.qualityRequirement}</span>
                  {inferred.size > 0 && <span className="rounded-full bg-[#fff2ed] px-3 py-1.5 text-xs font-semibold text-[#d94813]">AI inferred values are labeled</span>}
                </div>
                {draftWorkloads && (
                  <button
                    onClick={() => confirmWorkload(workload.id)}
                    disabled={reviewedWorkloadIds.includes(workload.id)}
                    className="mt-5 h-11 rounded-xl bg-[#171713] px-5 text-sm font-bold text-white hover:bg-[#ff5a1f] disabled:cursor-default disabled:bg-[#edf7e8] disabled:text-[#4d7b38]"
                  >
                    {reviewedWorkloadIds.includes(workload.id) ? "Workload confirmed" : "Confirm workload"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
        <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-[#e2e2da] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold">{workloads.length} workload{workloads.length === 1 ? "" : "s"} ready</p>
            <p className="mt-1 text-sm text-[#68685f]">{draftWorkloads ? "Confirm every extracted workload to continue." : "Workload changes save automatically in this browser."}</p>
          </div>
          {draftWorkloads ? (
            <button disabled className="rounded-xl bg-[#d9d9d1] px-5 py-3 text-sm font-bold text-[#77776e]">Confirm workloads to continue</button>
          ) : (
            <Link href="/results" className="rounded-xl bg-[#171713] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#ff5a1f]">Continue to results</Link>
          )}
        </div>
      </section>}

      {view === "results" && <>
      <section className="mx-auto max-w-[1180px] px-6 pb-5 pt-10">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#ff5a1f]">Step 2 of 2 · Results</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Your optimization report</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[#68685f]">Review the estimate, compare recommendations, and share a report when you’re ready.</p>
      </section>
      <section id="results" className="border-y border-[#e7e7df] bg-white">
        <div className="mx-auto max-w-[1180px] px-6 py-10">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#ff5a1f]">Your estimate</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight">Optimization results</h2>
          </div>
          {draftWorkloads ? (
            <p className="rounded-2xl border border-[#f2c99e] bg-[#fff8ee] p-5 text-sm font-semibold text-[#72451b]">
              Confirm every extracted workload above to calculate spend and recommendations.
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["Current monthly spend", displayedCurrent, "Current model selections"],
                  ["Optimized monthly spend", displayedOptimized, "Includes selected strategies"],
                  ["Monthly savings", displayedMonthlySavings, "Current spend minus optimized spend"],
                  ["Annual savings", displayedAnnualSavings, "Displayed monthly savings × 12"],
                ].map(([label, amount, hint]) => (
                  <div key={label} className="rounded-2xl border border-[#e2e2da] bg-[#fbfbf8] p-5">
                    <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#898980]">{label}</p>
                    <p className="mt-2 text-3xl font-black tracking-tight"><Money amount={amount as number} /></p>
                    <p className="mt-1 text-xs text-[#898980]">{hint}</p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-sm text-[#68685f]">{workloads.length} workloads · {monthlyRequests.toLocaleString("en-US")} requests/month · Estimates use listed model pricing; validate with your provider before budgeting.</p>
              {monthlySavings > 1000 && (
                <aside className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ffbda6] bg-[#fff2ed] p-5">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wide text-[#d94813]">High-savings Meterline offer</p>
                    <p className="mt-1 text-lg font-black">Potential savings exceed $1,000/month</p>
                    <p className="mt-1 text-sm text-[#72451b]">Request a Meterline consultation to review committed capacity.</p>
                  </div>
                  <button onClick={() => selectLeadIntent("meterline-consultation")} className="rounded-xl bg-[#ff5a1f] px-5 py-3 text-sm font-bold text-white hover:bg-[#df4713]">Request consultation</button>
                </aside>
              )}
              {monthlySavings < 50 && (
                <aside className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e2e2da] bg-[#f7f7f2] p-5">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wide text-[#68685f]">Keep an eye on model pricing</p>
                    <p className="mt-1 text-lg font-black">Want alerts when prices drop?</p>
                    <p className="mt-1 text-sm text-[#77776e]">Opt in to price-drop alerts when you save this report.</p>
                  </div>
                  <button onClick={() => selectLeadIntent("price-drop-alert")} className="rounded-xl border border-[#d9d9d1] bg-white px-5 py-3 text-sm font-bold hover:border-[#ff5a1f]">Get price-drop alerts</button>
                </aside>
              )}
            </>
          )}
        </div>
      </section>

      {!draftWorkloads && <section className="mx-auto grid max-w-[1180px] gap-10 px-6 py-14 lg:grid-cols-[1fr_0.85fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#ff5a1f]">Recommendations</p>
          <h2 className="mt-2 text-3xl font-black tracking-tight">Top models by workload</h2>
          <div className="mt-6 space-y-4">
            {analyses.map((analysis) => (
              <article key={analysis.workload.id} className="rounded-2xl border border-[#e2e2da] bg-white p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-black">{analysis.workload.name}</h3>
                  <span className="rounded-full bg-[#f3f3ee] px-3 py-1 text-xs font-bold">{analysis.workload.qualityRequirement}</span>
                </div>
                <div className="space-y-3">
                  {analysis.recommendedModels.map((model, index) => (
                    <div key={`${model.provider}-${model.model}`} className="flex items-start gap-3 border-t border-[#eee] pt-3">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#fff2ed] text-xs font-black text-[#d94813]">{index + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-sm font-bold">{model.provider} · {model.model}</span>
                          <span className="rounded-full bg-[#f3f3ee] px-2 py-0.5 text-[10px] font-bold">{model.quality}</span>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-[#77776e]">{model.reason}</p>
                        <p className="mt-1 text-[11px] text-[#898980]">Trade-off: {model.quality === "Economy" ? "test output quality against your current model." : model.quality === "Frontier" ? "higher-quality models may cost more than an economy option." : "balanced tier; benchmark response quality before switching."}</p>
                      </div>
                      <span className="shrink-0 text-sm font-black"><Money amount={model.monthlyCost} /></span>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#ff5a1f]">Savings breakdown</p>
          <h2 className="mt-2 text-3xl font-black tracking-tight">Where savings come from</h2>
          <div className="mt-6 rounded-2xl border border-[#e2e2da] bg-white p-5">
            {savingsBreakdown.map(({ label, color }, index) => {
              const amount = displayedBreakdown[index];
              const width = displayedMonthlySavings > 0 ? Math.max(0, (amount / displayedMonthlySavings) * 100) : 0;
              return (
                <div key={label} className="mb-5 last:mb-0">
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="font-semibold">{label}</span><span className="font-bold"><Money amount={amount} /></span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-[#f0f0eb]">
                    <div style={{ width: `${width}%`, backgroundColor: color }} className="h-full rounded-full transition-all" />
                  </div>
                </div>
              );
            })}
            <p className="mt-5 border-t border-[#eee] pt-4 text-xs leading-5 text-[#898980]">Cache estimates use each model’s published cache read and write rates; cache hit rate is multiplied by the repeated-prefix share. The optimized scenario assumes 100% hits on eligible prefixes. Google explicit cache storage uses a one-hour estimate. Batch assumes a 50% discount on eligible requests; routing assumes 20% of traffic at half cost. Meterline committed capacity applies an additional assumed 20% discount to optimized list spend. This is an assignment assumption, not an actual published Meterline offer. Provider terms and regional prices vary.</p>
          </div>
          <form id="share-report" onSubmit={saveReport} className="mt-6 rounded-2xl border border-[#e2e2da] bg-[#fbfbf8] p-5">
            <h3 className="text-lg font-black">Save and share this report</h3>
            <p className="mt-1 text-sm text-[#77776e]">{leadIntent === "meterline-consultation" ? "Save this estimate with your Meterline consultation request." : leadIntent === "price-drop-alert" ? "Save this estimate and register interest in upcoming price-drop alerts." : "Get a private-email delivery and a shareable report link."}</p>
            <label className="mt-4 block text-sm font-semibold">Email
              <input required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-[#d9d9d1] bg-white px-3 outline-none focus:border-[#ff5a1f]" />
            </label>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold">Company (optional)
                <input maxLength={120} value={companyName} onChange={(event) => setCompanyName(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-[#d9d9d1] bg-white px-3 outline-none focus:border-[#ff5a1f]" />
              </label>
              <label className="block text-sm font-semibold">Role (optional)
                <input maxLength={120} value={role} onChange={(event) => setRole(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-[#d9d9d1] bg-white px-3 outline-none focus:border-[#ff5a1f]" />
              </label>
            </div>
            <button disabled={savingReport} className="mt-4 h-11 w-full rounded-xl bg-[#171713] text-sm font-bold text-white hover:bg-[#ff5a1f] disabled:opacity-60">{savingReport ? "Saving report…" : "Email my shareable report"}</button>
            {reportMessage && <p role="status" className="mt-3 text-sm text-[#55554d]">{reportMessage}</p>}
            {reportUrl && <a className="mt-2 block break-all text-sm font-bold text-[#d94813] underline" href={reportUrl}>{reportUrl}</a>}
            {reportUrl && <button type="button" onClick={copyReportLink} className="mt-3 rounded-lg border border-[#d9d9d1] bg-white px-4 py-2 text-sm font-bold hover:border-[#ff5a1f]">Copy report link</button>}
            {copyMessage && <p role="status" className="mt-2 text-xs text-[#55554d]">{copyMessage}</p>}
            {leadIntent === "price-drop-alert" && <p className="mt-2 text-xs leading-5 text-[#898980]">Alert interest is recorded with your report; automatic price monitoring is not enabled yet.</p>}
            <p className="mt-3 text-xs leading-5 text-[#898980]">Email, company, and role are stored for delivery and are never included in the public report. Report setup requires server configuration.</p>
          </form>
        </div>
      </section>}
      </>}
    </main>
  );
}

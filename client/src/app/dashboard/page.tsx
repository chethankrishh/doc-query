"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, apiRequest, type DocumentSummary, type SessionUser } from "@/lib/api";

interface DashboardData {
  user: SessionUser;
  documents: DocumentSummary[];
}

type DocumentStatus = DocumentSummary["status"];

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ user: SessionUser }>("/auth/me"),
      apiRequest<{ documents: DocumentSummary[] }>("/documents"),
    ]).then(([session, documentResult]) => {
      if (active) setData({ user: session.user, documents: documentResult.documents });
    }).catch((cause: unknown) => {
      if (!active) return;
      if (cause instanceof ApiError && cause.status === 401) {
        router.replace("/login");
        return;
      }
      setError(cause instanceof Error ? cause.message : "Unable to load your workspace.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [router]);

  async function signOut() {
    try {
      await apiRequest("/auth/logout", { method: "POST", body: "{}" });
      router.replace("/login");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign out. Please try again.");
    }
  }

  const documents = data?.documents ?? [];
  const processedCount = documents.filter((document) => document.status === "ready").length;
  const processingCount = documents.filter((document) => document.status === "processing").length;
  const failedCount = documents.filter((document) => document.status === "failed").length;
  const stats = [
    { label: "Total documents", value: documents.length, kind: "files", tone: "bg-indigo-50 text-indigo-600", note: "In your workspace" },
    { label: "Ready to chat", value: processedCount, kind: "ready", tone: "bg-emerald-50 text-emerald-600", note: "Indexed and searchable" },
    { label: "Processing", value: processingCount, kind: "processing", tone: "bg-amber-50 text-amber-600", note: "Being prepared" },
    { label: "Needs attention", value: failedCount, kind: "failed", tone: "bg-rose-50 text-rose-600", note: "Failed processing" },
  ];

  return (
    <main className="min-h-dvh px-4 py-5 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link href="/dashboard" className="group inline-flex items-center gap-3 rounded-lg" aria-label="Docquery dashboard">
            <span className="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 transition group-hover:bg-indigo-700">
              <BrandIcon />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">docquery</span>
          </Link>

          <nav aria-label="Workspace navigation" className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {data && <span className="mr-2 hidden max-w-56 truncate text-sm text-slate-500 md:block">{data.user.email}</span>}
            <Link href="/documents" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
              <span aria-hidden="true" className="text-base leading-none">+</span> Add documents
            </Link>
            <Link href="/chat" className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-700">Open chat</Link>
            <button onClick={signOut} className="min-h-11 rounded-xl px-3 text-sm font-medium text-slate-500 transition hover:bg-white hover:text-slate-800">Sign out</button>
          </nav>
        </header>

        <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 px-6 py-8 text-white shadow-xl shadow-indigo-950/10 sm:px-10 sm:py-10 lg:flex lg:min-h-64 lg:items-center lg:justify-between lg:px-12">
          <div aria-hidden="true" className="absolute -right-16 -top-24 -z-10 size-72 rounded-full bg-fuchsia-400/20 blur-3xl" />
          <div aria-hidden="true" className="absolute -bottom-28 right-1/4 -z-10 size-72 rounded-full bg-cyan-400/15 blur-3xl" />
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-100">
              <span className="size-1.5 rounded-full bg-emerald-300" /> Your private workspace
            </p>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl lg:text-[2.75rem]">Good to see you.</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-indigo-100 sm:text-base">Bring your PDFs together and get clear answers grounded in their source pages.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/documents" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-indigo-950 shadow-sm transition hover:bg-indigo-50">Manage documents <span aria-hidden="true" className="ml-2">→</span></Link>
              <Link href="/chat" className="inline-flex min-h-11 items-center rounded-xl border border-white/20 bg-white/5 px-4 text-sm font-semibold text-white transition hover:bg-white/10">Ask a question</Link>
            </div>
          </div>

          <div className="mt-8 hidden w-64 shrink-0 rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm lg:block">
            <div className="flex items-center justify-between text-xs text-indigo-100">
              <span>Library health</span><span className="font-semibold text-white">{loading ? "Loading" : "Live"}</span>
            </div>
            <p className="mt-5 text-3xl font-semibold tracking-tight">{loading ? "—" : processedCount}<span className="ml-2 text-sm font-normal text-indigo-200">ready to search</span></p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-emerald-300 transition-[width] duration-500" style={{ width: `${documents.length ? Math.round((processedCount / documents.length) * 100) : 0}%` }} />
            </div>
            <p className="mt-3 text-xs leading-5 text-indigo-200">Processed PDFs are available in document chat.</p>
          </div>
        </section>

        {error && <div role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        <section className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-label="Workspace overview">
          {stats.map((stat) => (
            <article key={stat.label} className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-200/40 transition hover:-translate-y-0.5 hover:shadow-md sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium leading-5 text-slate-500 sm:text-sm">{stat.label}</p>
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${stat.tone}`}><MetricIcon kind={stat.kind} /></span>
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{loading ? <span className="inline-block h-8 w-10 animate-pulse rounded-md bg-slate-100" /> : stat.value}</p>
              <p className="mt-1 text-xs text-slate-400">{stat.note}</p>
            </article>
          ))}
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">Your library</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">Recent documents</h2>
            </div>
            <Link href="/documents" className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50">View all <span aria-hidden="true" className="ml-1">→</span></Link>
          </div>
          {loading ? (
            <div className="space-y-3 p-5 sm:p-6" aria-label="Loading documents">
              {[0, 1, 2].map((item) => <div key={item} className="h-14 animate-pulse rounded-xl bg-slate-50" />)}
            </div>
          ) : documents.length === 0 ? (
            <div className="px-6 py-14 text-center sm:py-16">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><MetricIcon kind="files" /></span>
              <h3 className="mt-4 font-semibold text-slate-900">Your library starts here</h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">Upload a text-based PDF to build a private, searchable library with page-level sources.</p>
              <Link href="/documents" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">Upload your first PDF</Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {documents.slice(0, 5).map((document) => (
                <li key={document.id} className="grid gap-3 px-5 py-4 transition hover:bg-slate-50/70 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-5 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500"><PdfIcon /></span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{document.name}</p>
                      <p className="mt-1 text-xs text-slate-400">{document.pageCount ?? "—"} pages <span className="px-1">·</span> Updated {formatDate(document.createdAt)}</p>
                    </div>
                  </div>
                  <StatusBadge status={document.status} />
                  <Link href={document.status === "ready" ? "/chat" : "/documents"} className="inline-flex min-h-10 items-center justify-start rounded-lg px-3 text-sm font-medium text-slate-500 transition hover:bg-white hover:text-indigo-700 sm:justify-center">
                    {document.status === "ready" ? "Open chat" : "View details"}<span aria-hidden="true" className="ml-1">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

function MetricIcon({ kind }: { kind: string }) {
  const paths: Record<string, React.ReactNode> = {
    files: <><path d="M7 3.75h7l4.25 4.25v12.25H7a1.5 1.5 0 0 1-1.5-1.5V5.25A1.5 1.5 0 0 1 7 3.75Z" /><path d="M14 3.75V8h4.25M8.5 12h7M8.5 15.5h5" /></>,
    ready: <><path d="m5 12.5 4.25 4.25L19 7" /><circle cx="12" cy="12" r="9" /></>,
    processing: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.25 2" /></>,
    failed: <><path d="M12 8v5m0 3.25h.01" /><path d="m10.2 4.5-7 12.15a2 2 0 0 0 1.73 3h14.14a2 2 0 0 0 1.73-3L13.8 4.5a2.08 2.08 0 0 0-3.6 0Z" /></>,
  };

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-[18px]">{paths[kind] ?? paths.files}</svg>;
}

function BrandIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><path d="M6.75 3.75h7.5l4.5 4.5v12H6.75a1.5 1.5 0 0 1-1.5-1.5v-13.5a1.5 1.5 0 0 1 1.5-1.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M14.25 3.75v4.5h4.5M8.5 13h7M8.5 16h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function PdfIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-5"><path d="M6.75 3.75h7.5l4.5 4.5v12H6.75a1.5 1.5 0 0 1-1.5-1.5v-13.5a1.5 1.5 0 0 1 1.5-1.5Z" /><path d="M14.25 3.75v4.5h4.5M8.5 13h7M8.5 16h5" /></svg>;
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  const styles: Record<DocumentStatus, string> = {
    ready: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
    processing: "bg-amber-50 text-amber-700 ring-amber-600/10",
    failed: "bg-rose-50 text-rose-700 ring-rose-600/10",
  };
  const dotStyles: Record<DocumentStatus, string> = {
    ready: "bg-emerald-500",
    processing: "bg-amber-500",
    failed: "bg-rose-500",
  };

  return <span className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold capitalize ring-1 ring-inset ${styles[status]}`}><span className={`size-1.5 rounded-full ${dotStyles[status]}`} />{status}</span>;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "date unavailable" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

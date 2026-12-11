"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, apiRequest, type DocumentSummary, type SessionUser } from "@/lib/api";

interface DashboardData {
  user: SessionUser;
  documents: DocumentSummary[];
}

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

  return (
    <main className="min-h-dvh px-4 py-5 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-y-4 border-b border-slate-200 pb-5 sm:pb-6">
          <Link href="/" className="text-sm font-bold tracking-wide text-indigo-600">DOCQUERY</Link>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
            {data && <span className="hidden text-sm text-slate-600 sm:block">{data.user.email}</span>}
            <Link href="/documents" className="inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-3.5 text-sm font-semibold text-white hover:bg-indigo-700">Documents</Link>
            <Link href="/chat" className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3.5 text-sm font-semibold text-slate-700 hover:bg-white">Chat</Link>
            <button onClick={signOut} className="min-h-11 rounded-lg border border-slate-300 px-3.5 text-sm font-medium text-slate-700 hover:bg-white">
              Sign out
            </button>
          </div>
        </header>

        <section className="py-10">
          <p className="text-sm font-medium text-indigo-600">YOUR WORKSPACE</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Good to see you.</h1>
          <p className="mt-2 text-slate-600">Manage PDFs and check their processing status in your private workspace.</p>
        </section>

        {error && <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        <section className="grid gap-4 sm:grid-cols-3" aria-label="Workspace overview">
          {[
            { label: "Total documents", value: loading ? "—" : documents.length },
            { label: "Processed", value: loading ? "—" : processedCount },
            { label: "In progress", value: loading ? "—" : processingCount },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">{stat.label}</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{stat.value}</p>
            </div>
          ))}
        </section>

        <section className="mt-8 rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Recent documents</h2></div>
          {loading ? <p className="p-6 text-sm text-slate-500">Loading your workspace…</p> : documents.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="font-medium text-slate-800">Your workspace is ready</p>
              <p className="mt-2 text-sm text-slate-500">Upload a PDF to begin building your searchable library.</p>
              <Link href="/documents" className="mt-5 inline-flex rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">Upload a document</Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {documents.slice(0, 5).map((document) => (
                <li key={document.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <span className="truncate text-sm font-medium text-slate-800">{document.name}</span>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-600">{document.status}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        {documents.length > 0 && <div className="mt-4 flex justify-end gap-4"><Link href="/documents" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">Manage documents</Link><Link href="/chat" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">Ask your documents</Link></div>}
      </div>
    </main>
  );
}

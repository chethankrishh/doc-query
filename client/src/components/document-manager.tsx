"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, apiRequest, uploadApiFile, type DocumentSummary, type SessionUser } from "@/lib/api";
import { WorkspaceHeader } from "./workspace-header";

interface DocumentListResponse {
  documents: DocumentSummary[];
}

type DocumentSortOrder = "newest" | "oldest" | "name-asc" | "name-desc";

export function DocumentManager() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState<DocumentSortOrder>("newest");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const visibleDocuments = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    const matchingDocuments = documents.filter((document) => document.name.toLocaleLowerCase().includes(query));

    return matchingDocuments.sort((first, second) => {
      if (sortOrder === "name-asc") return first.name.localeCompare(second.name);
      if (sortOrder === "name-desc") return second.name.localeCompare(first.name);
      const dateOrder = new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime();
      return sortOrder === "newest" ? -dateOrder : dateOrder;
    });
  }, [documents, searchTerm, sortOrder]);

  const refreshDocuments = useCallback(async () => {
    const result = await apiRequest<DocumentListResponse>("/documents");
    setDocuments(result.documents);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ user: SessionUser }>("/auth/me"),
      apiRequest<DocumentListResponse>("/documents"),
    ]).then(([session, result]) => {
      if (!active) return;
      setUser(session.user);
      setDocuments(result.documents);
    }).catch((cause: unknown) => {
      if (!active) return;
      if (cause instanceof ApiError && cause.status === 401) {
        router.replace("/login");
        return;
      }
      setError(cause instanceof Error ? cause.message : "Unable to load your documents.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [router]);

  async function upload(file: File) {
    setBusy("upload");
    setError("");
    setNotice("");
    try {
      await uploadApiFile<{ document: DocumentSummary }>("/documents", file);
      await refreshDocuments();
      setNotice(`${file.name} was processed and added to your workspace.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to upload this PDF.");
      await refreshDocuments().catch(() => undefined);
    } finally {
      setBusy("");
    }
  }

  async function replace(document: DocumentSummary, file: File) {
    setBusy(`replace:${document.id}`);
    setError("");
    setNotice("");
    try {
      await uploadApiFile(`/documents/${document.id}/file`, file, "PUT");
      await refreshDocuments();
      setNotice(`${document.name} was replaced with ${file.name}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to replace this PDF.");
      await refreshDocuments().catch(() => undefined);
    } finally {
      setBusy("");
    }
  }

  async function remove(document: DocumentSummary) {
    if (!window.confirm(`Permanently delete “${document.name}” and its extracted content?`)) return;
    setBusy(`delete:${document.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/documents/${document.id}`, { method: "DELETE" });
      setDocuments((current) => current.filter((item) => item.id !== document.id));
      setNotice(`${document.name} and its stored content were deleted.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete this document.");
    } finally {
      setBusy("");
    }
  }

  async function signOut() {
    try {
      await apiRequest("/auth/logout", { method: "POST", body: "{}" });
      router.replace("/login");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign out.");
    }
  }

  return (
    <main className="min-h-dvh px-4 py-5 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-7xl">
        <WorkspaceHeader active="documents" email={user?.email} onSignOut={() => void signOut()} />

        <section className="page-content-enter flex flex-col justify-between gap-5 py-10 sm:flex-row sm:items-end">
          <div>
            <Link href="/dashboard" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">← Dashboard</Link>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">Your documents</h1>
            <p className="mt-2 text-slate-600">Upload PDFs to extract and index their text for document chat.</p>
          </div>
          <label className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 sm:w-auto ${busy ? "pointer-events-none opacity-60" : ""}`}>
            {busy === "upload" ? "Processing PDF…" : "Upload PDF"}
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              disabled={Boolean(busy)}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file) void upload(file);
                event.currentTarget.value = "";
              }}
            />
          </label>
        </section>

        <p className="-mt-5 mb-6 text-xs text-slate-500">PDF only · up to 20 MB · text-based PDFs (scanned PDFs need OCR, not included yet)</p>
        {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {notice && <div role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}

        {!loading && documents.length > 0 && (
          <section className="mb-3 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4" aria-label="Search and sort documents">
            <label className="relative block min-w-0 flex-1 sm:max-w-md">
              <span className="sr-only">Search documents by name</span>
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"><circle cx="8.75" cy="8.75" r="5.75" stroke="currentColor" strokeWidth="1.6" /><path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search documents..."
                className="min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-50"
              />
            </label>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <p className="text-xs text-slate-500" aria-live="polite">Showing {visibleDocuments.length} of {documents.length}</p>
              <label className="flex shrink-0 items-center gap-2 text-xs font-medium text-slate-600">
                <span>Sort</span>
                <select
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value as DocumentSortOrder)}
                  className="min-h-10 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-50"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="name-asc">Name A–Z</option>
                  <option value="name-desc">Name Z–A</option>
                </select>
              </label>
            </div>
          </section>
        )}

        <section className="page-content-enter overflow-hidden rounded-xl border border-slate-200 bg-white" aria-label="Document list" style={{ animationDelay: "80ms" }}>
          {loading ? <p className="p-8 text-sm text-slate-500">Loading documents…</p> : documents.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-medium text-slate-800">No documents uploaded yet</p>
              <p className="mt-2 text-sm text-slate-500">Choose a PDF to begin. Its text will be split into page-referenced chunks and embedded.</p>
            </div>
          ) : (
            visibleDocuments.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="font-medium text-slate-800">No documents match “{searchTerm.trim()}”</p>
                <p className="mt-2 text-sm text-slate-500">Try another name or clear the search.</p>
                <button type="button" onClick={() => setSearchTerm("")} className="mt-4 min-h-10 rounded-lg px-3 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50">Clear search</button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
              {visibleDocuments.map((document) => (
                <li key={document.id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{document.name}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatBytes(document.fileSizeBytes)} · {document.pageCount ?? "—"} pages · version {document.version} · {new Date(document.createdAt).toLocaleDateString()}
                    </p>
                    {document.status === "failed" && document.errorMessage && <p className="mt-2 text-xs text-red-700">{document.errorMessage}</p>}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-xs capitalize ${statusStyle(document.status)}`}>{document.status}</span>
                    <label className={`inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 ${busy ? "pointer-events-none opacity-60" : ""}`}>
                      {busy === `replace:${document.id}` ? "Replacing…" : "Replace"}
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        className="sr-only"
                        disabled={Boolean(busy)}
                        onChange={(event) => {
                          const file = event.currentTarget.files?.[0];
                          if (file) void replace(document, file);
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => void remove(document)}
                      className="min-h-11 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      {busy === `delete:${document.id}` ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </li>
              ))}
              </ul>
            )
          )}
        </section>
      </div>
    </main>
  );
}

function statusStyle(status: DocumentSummary["status"]): string {
  if (status === "ready") return "bg-emerald-50 text-emerald-700";
  if (status === "failed") return "bg-red-50 text-red-700";
  return "bg-amber-50 text-amber-700";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { WorkspaceHeader } from "./workspace-header";
import {
  ApiError,
  apiRequest,
  type ChatMessage,
  type ConversationSummary,
  type DocumentSummary,
  type SessionUser,
} from "@/lib/api";

interface ConversationHistory {
  conversation: Omit<ConversationSummary, "preview">;
  messages: ChatMessage[];
}

interface ChatResponse {
  conversation: Omit<ConversationSummary, "preview">;
  messages: ChatMessage[];
}

export function DocumentChat() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [conversation, setConversation] = useState<Omit<ConversationSummary, "preview"> | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [openingConversationId, setOpeningConversationId] = useState("");
  const [deletingConversationId, setDeletingConversationId] = useState("");
  const [error, setError] = useState("");

  const refreshConversations = useCallback(async () => {
    const result = await apiRequest<{ conversations: ConversationSummary[] }>("/chat/conversations");
    setConversations(result.conversations);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ user: SessionUser }>("/auth/me"),
      apiRequest<{ documents: DocumentSummary[] }>("/documents"),
      apiRequest<{ conversations: ConversationSummary[] }>("/chat/conversations"),
    ]).then(([session, documentResult, conversationResult]) => {
      if (!active) return;
      setUser(session.user);
      setDocuments(documentResult.documents);
      setConversations(conversationResult.conversations);
      setSelectedIds(documentResult.documents.filter((document) => document.status === "ready").map((document) => document.id));
    }).catch((cause: unknown) => {
      if (!active) return;
      if (cause instanceof ApiError && cause.status === 401) {
        router.replace("/login");
        return;
      }
      setError(cause instanceof Error ? cause.message : "Unable to load document chat.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);

  function startNewChat() {
    setConversation(null);
    setMessages([]);
    setError("");
    setOpeningConversationId("");
    setSelectedIds(documents.filter((document) => document.status === "ready").map((document) => document.id));
  }

  async function openConversation(item: ConversationSummary) {
    setError("");
    setOpeningConversationId(item.id);
    try {
      const result = await apiRequest<ConversationHistory>(`/chat/conversations/${item.id}`);
      setConversation(result.conversation);
      setMessages(result.messages);
      setSelectedIds(result.conversation.documentIds);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) router.replace("/login");
      else setError(cause instanceof Error ? cause.message : "Unable to load this conversation.");
    } finally {
      setOpeningConversationId("");
    }
  }

  async function deleteConversation(item: ConversationSummary) {
    if (!window.confirm(`Permanently delete “${item.title}” and its messages?`)) return;

    setDeletingConversationId(item.id);
    setError("");
    try {
      await apiRequest(`/chat/conversations/${item.id}`, { method: "DELETE" });
      setConversations((current) => current.filter((conversationItem) => conversationItem.id !== item.id));
      if (conversation?.id === item.id) {
        setConversation(null);
        setMessages([]);
        setQuestion("");
        setSelectedIds(readyDocuments.map((document) => document.id));
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) router.replace("/login");
      else setError(cause instanceof Error ? cause.message : "Unable to delete this conversation.");
    } finally {
      setDeletingConversationId("");
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || sending) return;
    if (!conversation && selectedIds.length === 0) {
      setError("Choose at least one processed document first.");
      return;
    }

    setSending(true);
    setError("");
    try {
      const result = await apiRequest<ChatResponse>("/chat", {
        method: "POST",
        body: JSON.stringify(conversation
          ? { question: trimmed, conversationId: conversation.id }
          : { question: trimmed, documentIds: selectedIds }),
      });
      setConversation(result.conversation);
      setMessages((current) => [...current, ...result.messages]);
      setQuestion("");
      await refreshConversations();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) router.replace("/login");
      else setError(cause instanceof Error ? cause.message : "Unable to get an answer.");
      await refreshConversations().catch(() => undefined);
    } finally {
      setSending(false);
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

  const readyDocuments = documents.filter((document) => document.status === "ready");

  return (
    <main className="min-h-dvh px-4 py-5 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-7xl">
        <WorkspaceHeader active="chat" email={user?.email} onSignOut={() => void signOut()} />

        <section className="page-content-enter mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Document assistant</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Chat with your documents</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Ask a question and get an answer grounded in relevant passages with page citations.</p>
          </div>
          <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 shadow-sm">
            <span className="size-1.5 rounded-full bg-emerald-500" /> {readyDocuments.length} ready {readyDocuments.length === 1 ? "document" : "documents"}
          </span>
        </section>

        {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-5 text-red-700">{error}</div>}

        <div className="page-content-enter grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-5" style={{ animationDelay: "80ms" }}>
          <aside className="max-h-64 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm shadow-slate-200/40 sm:p-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)]">
            <div className="flex items-center justify-between gap-2 px-1 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Conversations</h2>
                <p className="mt-1 text-xs text-slate-400">Your recent questions</p>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-500">{conversations.length}</span>
            </div>
            <button type="button" disabled={Boolean(openingConversationId) || Boolean(deletingConversationId) || sending} onClick={startNewChat} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
              <span aria-hidden="true" className="text-lg leading-none">+</span> New conversation
            </button>

            <div className="mt-4 border-t border-slate-100 pt-3">
              {loading ? (
                <div className="space-y-2" aria-label="Loading conversations">
                  {[0, 1, 2].map((item) => <div key={item} className="h-14 animate-pulse rounded-xl bg-slate-50" />)}
                </div>
              ) : conversations.length === 0 ? (
                <div className="rounded-xl bg-slate-50 px-3 py-4 text-center">
                  <p className="text-sm font-medium text-slate-700">No conversations yet</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">Your document questions will appear here.</p>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {conversations.map((item) => {
                    const selected = conversation?.id === item.id;
                    const opening = openingConversationId === item.id;
                    const deleting = deletingConversationId === item.id;
                    return (
                      <li key={item.id} className="group flex items-stretch gap-1">
                        <button
                          type="button"
                          disabled={Boolean(openingConversationId) || Boolean(deletingConversationId) || sending}
                          aria-current={selected ? "page" : undefined}
                          onClick={() => void openConversation(item)}
                          className={`min-w-0 flex-1 rounded-xl border px-3 py-2.5 text-left transition disabled:cursor-wait disabled:opacity-70 ${selected ? "border-indigo-100 bg-indigo-50/80" : "border-transparent hover:border-slate-100 hover:bg-slate-50"}`}
                        >
                          <span className="flex items-center gap-2">
                            <span className={`size-1.5 shrink-0 rounded-full ${selected ? "bg-indigo-500" : "bg-slate-300"}`} />
                            <span className="block min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{item.title}</span>
                            {opening && <span className="size-3 shrink-0 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600 motion-reduce:animate-none" />}
                          </span>
                          <span className="mt-1.5 block truncate pl-3.5 text-xs text-slate-500">{item.preview || "No messages yet"}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete conversation: ${item.title}`}
                          title="Delete conversation"
                          disabled={Boolean(openingConversationId) || Boolean(deletingConversationId) || sending}
                          onClick={() => void deleteConversation(item)}
                          className="my-auto grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 opacity-100 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 disabled:cursor-wait disabled:opacity-40 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                        >
                          {deleting ? <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-rose-200 border-t-rose-600 motion-reduce:animate-none" /> : <TrashIcon />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          <section className="flex min-h-[68dvh] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 lg:min-h-[calc(100dvh-13rem)]" aria-busy={sending}>
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><AssistantIcon /></span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold text-slate-900">{conversation?.title ?? "New conversation"}</h2>
                <p className="mt-1 text-xs text-slate-500">{conversation ? "Using your selected documents" : "Choose documents, then ask a question"}</p>
              </div>
              {conversation && <span className="hidden rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:inline-flex">Saved</span>}
            </div>

            {!conversation && (
              <div className="border-b border-slate-100 bg-slate-50/50 px-4 py-4 sm:px-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Choose your sources</p>
                    <p className="mt-1 text-xs text-slate-500">Select one or more processed PDFs.</p>
                  </div>
                  {readyDocuments.length > 0 && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-500 ring-1 ring-slate-200">{selectedIds.length} selected</span>}
                </div>
                {readyDocuments.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-white p-4">
                    <p className="text-sm leading-5 text-slate-600">No processed PDFs yet. Upload a PDF and wait for processing to finish.</p>
                    <Link className="inline-flex min-h-10 shrink-0 items-center rounded-lg px-3 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50" href="/documents">Go to documents →</Link>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {readyDocuments.map((document) => {
                      const selected = selectedIds.includes(document.id);
                      return (
                        <label key={document.id} className={`inline-flex min-h-10 max-w-full cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm transition ${selected ? "border-indigo-200 bg-indigo-50 text-indigo-800 shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(event) => setSelectedIds((current) => event.target.checked
                              ? [...current, document.id]
                              : current.filter((id) => id !== document.id))}
                            className="size-4 accent-indigo-600"
                          />
                          <span className="max-w-52 truncate">{document.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {conversation && (
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3 sm:px-6">
                <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Sources</span>
                {documents.filter((document) => conversation.documentIds.includes(document.id)).map((document) => (
                  <span key={document.id} className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 ring-1 ring-inset ring-slate-200">
                    <span className="size-1.5 shrink-0 rounded-full bg-indigo-400" /><span className="truncate">{document.name}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="flex-1 space-y-6 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6" aria-live="polite">
              {loading ? (
                <div className="mx-auto mt-8 max-w-sm animate-pulse space-y-3" aria-label="Loading chat">
                  <div className="h-12 rounded-2xl bg-slate-50" /><div className="ml-auto h-16 w-3/4 rounded-2xl bg-indigo-50" />
                </div>
              ) : messages.length === 0 ? (
                <div className="mx-auto flex max-w-md flex-col items-center px-3 py-8 text-center sm:py-12">
                  <span className="grid size-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><AssistantIcon /></span>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">Ask your documents a question</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">Docquery searches relevant passages and shows which document pages support each answer.</p>
                  {selectedIds.length === 0 && readyDocuments.length > 0 && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Select at least one source above to begin.</p>}
                </div>
              ) : messages.map((message) => (
                <article key={message.id} className={`flex w-full gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  {message.role === "assistant" && <span className="mt-5 grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><AssistantIcon small /></span>}
                  <div className={`min-w-0 max-w-[88%] sm:max-w-[78%] ${message.role === "user" ? "text-right" : "text-left"}`}>
                    <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{message.role === "user" ? "You" : "Docquery"}</p>
                    <div className={`break-words whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 [overflow-wrap:anywhere] ${message.role === "user" ? "rounded-tr-md bg-indigo-600 text-white shadow-sm shadow-indigo-600/10" : "rounded-tl-md bg-slate-50 text-slate-800 ring-1 ring-inset ring-slate-100"}`}>{message.content}</div>
                    {message.sources.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {message.sources.map((source) => (
                          <span key={`${message.id}-${source.sourceId}`} className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-indigo-100 bg-indigo-50/70 px-2.5 py-1.5 text-left text-xs text-indigo-800">
                            <span className="size-1.5 shrink-0 rounded-full bg-indigo-500" /><span className="truncate">{source.documentName}</span><span className="shrink-0 text-indigo-500">p. {source.pageNumber}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}
              {sending && (
                <div role="status" className="flex items-center gap-3 text-sm text-slate-500">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><AssistantIcon small /></span>
                  <span className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3">Searching relevant passages<span className="flex gap-1"><span className="size-1 animate-pulse rounded-full bg-indigo-400" /><span className="size-1 animate-pulse rounded-full bg-indigo-400 [animation-delay:150ms]" /><span className="size-1 animate-pulse rounded-full bg-indigo-400 [animation-delay:300ms]" /></span></span>
                </div>
              )}
            </div>

            <form onSubmit={sendMessage} className="border-t border-slate-100 bg-white p-3 sm:p-5">
              <label htmlFor="question" className="sr-only">Ask a question about selected documents</label>
              <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 transition focus-within:border-indigo-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-indigo-50 sm:gap-3 sm:p-2.5">
                <textarea
                  id="question"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); }
                  }}
                  maxLength={2_000}
                  rows={2}
                  placeholder="Ask a question about your PDFs..."
                  className="min-h-12 min-w-0 flex-1 resize-y bg-transparent px-2 py-2 text-sm leading-5 text-slate-900 outline-none placeholder:text-slate-400"
                  disabled={sending || loading}
                />
                <button type="submit" disabled={sending || loading || !question.trim()} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45 sm:px-4">
                  Send <span aria-hidden="true" className="hidden sm:inline">↑</span>
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
                <span>Enter to send · Shift+Enter for a new line</span><span>{question.length}/2,000</span>
              </div>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}

function AssistantIcon({ small = false }: { small?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={small ? "size-4" : "size-5"}><path d="M6.75 3.75h7.5l4.5 4.5v12H6.75a1.5 1.5 0 0 1-1.5-1.5v-13.5a1.5 1.5 0 0 1 1.5-1.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M14.25 3.75v4.5h4.5M8.5 13h7M8.5 16h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function TrashIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4"><path d="M4.5 7h15M9 7V4.5h6V7m3.5 0-.8 12.1a1.5 1.5 0 0 1-1.5 1.4H7.8a1.5 1.5 0 0 1-1.5-1.4L5.5 7m4 3.5v6m5-6v6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

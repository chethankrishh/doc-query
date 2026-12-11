"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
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
    setSelectedIds(documents.filter((document) => document.status === "ready").map((document) => document.id));
  }

  async function openConversation(item: ConversationSummary) {
    setError("");
    try {
      const result = await apiRequest<ConversationHistory>(`/chat/conversations/${item.id}`);
      setConversation(result.conversation);
      setMessages(result.messages);
      setSelectedIds(result.conversation.documentIds);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) router.replace("/login");
      else setError(cause instanceof Error ? cause.message : "Unable to load this conversation.");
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
    <main className="min-h-dvh px-3 py-4 sm:px-7 sm:py-5">
      <div className="mx-auto max-w-7xl">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-y-3 border-b border-slate-200 pb-4 sm:mb-5">
          <Link href="/dashboard" className="text-sm font-bold tracking-wide text-indigo-600">DOCQUERY</Link>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
            {user && <span className="hidden text-sm text-slate-600 sm:block">{user.email}</span>}
            <Link href="/documents" className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700">Documents</Link>
            <button onClick={signOut} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700">Sign out</button>
          </div>
        </header>

        <div className="grid min-h-[calc(100dvh-7rem)] gap-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-5">
          <aside className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 sm:p-4 lg:sticky lg:top-5 lg:max-h-[calc(100dvh-2.5rem)]">
            <button type="button" onClick={startNewChat} className="w-full rounded-lg bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">New conversation</button>
            <h2 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wide text-slate-500">Recent conversations</h2>
            {loading ? <p className="py-3 text-sm text-slate-500">Loading...</p> : conversations.length === 0 ? (
              <p className="py-3 text-sm text-slate-500">Your questions will appear here.</p>
            ) : (
              <ul className="space-y-1">
                {conversations.map((item) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => void openConversation(item)} className={`w-full rounded-lg px-3 py-2 text-left ${conversation?.id === item.id ? "bg-indigo-50 text-indigo-800" : "text-slate-700 hover:bg-slate-50"}`}>
                      <span className="block truncate text-sm font-medium">{item.title}</span>
                      <span className="mt-1 block truncate text-xs text-slate-500">{item.preview || "No messages yet"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>

          <section className="flex min-h-[65dvh] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:min-h-[calc(100dvh-8rem)]">
            <div className="border-b border-slate-100 px-5 py-4">
              <h1 className="text-lg font-semibold text-slate-900">Chat with your documents</h1>
              <p className="mt-1 text-sm text-slate-500">Answers use retrieved passages and cite their source pages.</p>
            </div>

            {!conversation && (
              <div className="border-b border-slate-100 px-5 py-4">
                <p className="mb-3 text-sm font-medium text-slate-700">Select processed documents</p>
                {readyDocuments.length === 0 ? (
                  <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No processed documents yet. <Link className="font-medium text-indigo-600" href="/documents">Upload a PDF</Link> and configure Gemini embeddings to start chatting.</div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {readyDocuments.map((document) => (
                      <label key={document.id} className={`flex max-w-full cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${selectedIds.includes(document.id) ? "border-indigo-300 bg-indigo-50 text-indigo-800" : "border-slate-200 text-slate-700"}`}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(document.id)}
                          onChange={(event) => setSelectedIds((current) => event.target.checked
                            ? [...current, document.id]
                            : current.filter((id) => id !== document.id))}
                        />
                        <span className="max-w-56 truncate">{document.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            {conversation && (
              <div className="border-b border-slate-100 px-5 py-3 text-xs text-slate-500">
                Sources: {documents.filter((document) => conversation.documentIds.includes(document.id)).map((document) => document.name).join(", ") || "selected documents"}
              </div>
            )}

            {error && <div role="alert" className="mx-5 mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5" aria-live="polite">
              {loading ? <p className="text-sm text-slate-500">Loading your documents and chat history...</p> : messages.length === 0 ? (
                <div className="mx-auto mt-12 max-w-md text-center">
                  <p className="font-medium text-slate-800">Ask a question grounded in your PDFs</p>
                  <p className="mt-2 text-sm text-slate-500">The assistant searches relevant passages instead of sending entire documents to the model.</p>
                </div>
              ) : messages.map((message) => (
                <article key={message.id} className={`max-w-3xl ${message.role === "user" ? "ml-auto" : "mr-auto"}`}>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{message.role === "user" ? "You" : "Docquery"}</p>
                  <div className={`break-words whitespace-pre-wrap rounded-xl px-4 py-3 text-sm leading-6 [overflow-wrap:anywhere] ${message.role === "user" ? "bg-indigo-600 text-white" : "bg-slate-50 text-slate-800"}`}>{message.content}</div>
                  {message.sources.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {message.sources.map((source) => (
                        <span key={`${message.id}-${source.sourceId}`} className="max-w-full break-words whitespace-normal rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-xs text-indigo-800">
                          {source.documentName} - page {source.pageNumber}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              ))}
              {sending && <div className="mr-auto rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">Searching your documents and preparing an answer...</div>}
            </div>

            <form onSubmit={sendMessage} className="border-t border-slate-100 p-4 sm:p-5">
              <label htmlFor="question" className="sr-only">Ask a question about selected documents</label>
              <div className="flex items-end gap-2 sm:gap-3">
                <textarea
                  id="question"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); }
                  }}
                  maxLength={2_000}
                  rows={2}
                  placeholder="Ask a question about your documents..."
                  className="min-h-12 min-w-0 flex-1 resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  disabled={sending || loading}
                />
                <button type="submit" disabled={sending || loading || !question.trim()} className="min-h-12 shrink-0 rounded-lg bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4">Send</button>
              </div>
              <p className="mt-2 text-xs text-slate-400">Enter to send, Shift+Enter for a new line</p>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}

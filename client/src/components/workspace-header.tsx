"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type WorkspaceSection = "dashboard" | "documents" | "chat";

interface WorkspaceHeaderProps {
  active: WorkspaceSection;
  email?: string;
  onSignOut: () => void;
}

const navigation: Array<{ label: string; href: string; section: WorkspaceSection }> = [
  { label: "Overview", href: "/dashboard", section: "dashboard" },
  { label: "Documents", href: "/documents", section: "documents" },
  { label: "Chat", href: "/chat", section: "chat" },
];

export function WorkspaceHeader({ active, email, onSignOut }: WorkspaceHeaderProps) {
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!accountOpen) return;

    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !accountRef.current?.contains(event.target)) setAccountOpen(false);
    }
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAccountOpen(false);
        accountButtonRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [accountOpen]);

  function signOut() {
    setAccountOpen(false);
    onSignOut();
  }

  return (
    <header className={`relative mb-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-3 shadow-sm shadow-slate-200/40 backdrop-blur sm:px-5 ${accountOpen ? "z-50" : "z-auto"}`}>
      <Link href="/dashboard" className="inline-flex shrink-0 items-center gap-2.5 rounded-lg" aria-label="Docquery dashboard">
        <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-[18px]">
            <path d="M6.75 3.75h7.5l4.5 4.5v12H6.75a1.5 1.5 0 0 1-1.5-1.5v-13.5a1.5 1.5 0 0 1 1.5-1.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            <path d="M14.25 3.75v4.5h4.5M8.5 13h7M8.5 16h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="text-sm font-bold tracking-tight text-slate-900">docquery</span>
      </Link>

      <nav aria-label="Workspace navigation" className="order-3 flex w-full items-center gap-1 border-t border-slate-100 pt-2 sm:order-2 sm:ml-auto sm:w-auto sm:border-0 sm:pt-0">
        {navigation.map((item) => {
          const selected = item.section === active;
          return (
            <Link
              key={item.section}
              href={item.href}
              aria-current={selected ? "page" : undefined}
              className={`inline-flex min-h-10 flex-1 items-center justify-center rounded-xl px-3 text-xs font-semibold transition duration-150 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-none sm:flex-none sm:px-3.5 sm:text-sm ${selected ? "bg-indigo-50 text-indigo-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div ref={accountRef} className={`relative order-2 ml-auto sm:order-3 sm:ml-0 sm:border-l sm:border-slate-100 sm:pl-4 ${accountOpen ? "z-50" : "z-auto"}`}>
        <button
          ref={accountButtonRef}
          type="button"
          aria-label={accountOpen ? "Close account menu" : "Open account menu"}
          aria-expanded={accountOpen}
          aria-controls="workspace-account-menu"
          onClick={() => setAccountOpen((open) => !open)}
          className={`group inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition duration-150 active:scale-[0.98] ${accountOpen ? "border-indigo-200 bg-indigo-50 text-indigo-700 shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:shadow-sm"}`}
        >
          <UserIcon active={accountOpen} />
          <span className="hidden sm:inline">Account</span>
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={`size-4 transition-transform ${accountOpen ? "rotate-180" : ""}`}><path d="m5.5 7.5 4.5 4.5 4.5-4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>

        {accountOpen && (
          <div
            id="workspace-account-menu"
            aria-label="Account options"
            aria-hidden={!accountOpen}
            inert={!accountOpen}
            className={`absolute right-0 top-full z-50 mt-2 w-[min(18rem,calc(100vw-2rem))] origin-top-right rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/10 transition duration-150 ease-out motion-reduce:transition-none ${accountOpen ? "visible translate-y-0 scale-100 opacity-100" : "invisible -translate-y-1 scale-[0.98] opacity-0"}`}
          >
            <div className="rounded-xl bg-slate-50 px-3.5 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Signed in as</p>
              <p className="mt-1 break-all text-sm font-medium text-slate-800">{email ?? "Loading account..."}</p>
            </div>
            <div className="my-2 border-t border-slate-100" />
            <button type="button" onClick={signOut} className="group flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-left text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4 transition-transform group-hover:translate-x-0.5"><path d="M10 17l5-5-5-5m5 5H3m9-9h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

function UserIcon({ active }: { active: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={`size-[18px] transition-transform duration-150 ${active ? "scale-105" : "group-hover:scale-105"}`}><circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.7" /><path d="M5.5 19a6.5 6.5 0 0 1 13 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>;
}

import Link from "next/link";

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
  return (
    <header className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-3 shadow-sm shadow-slate-200/40 backdrop-blur sm:px-5">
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
              className={`inline-flex min-h-10 flex-1 items-center justify-center rounded-xl px-3 text-xs font-semibold transition sm:flex-none sm:px-3.5 sm:text-sm ${selected ? "bg-indigo-50 text-indigo-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="order-2 ml-auto flex min-w-0 items-center gap-2 sm:order-3 sm:ml-0 sm:border-l sm:border-slate-100 sm:pl-4">
        {email && <span className="hidden max-w-40 truncate text-xs text-slate-500 lg:block">{email}</span>}
        <button type="button" onClick={onSignOut} className="inline-flex min-h-10 shrink-0 items-center rounded-xl px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 sm:text-sm">
          Sign out
        </button>
      </div>
    </header>
  );
}

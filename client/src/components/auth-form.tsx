"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";

type AuthMode = "login" | "register";

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === "register";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiRequest(`/auth/${mode}`, { method: "POST", body: JSON.stringify({ email, password }) });
      router.replace("/dashboard");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 -top-40 size-96 rounded-full bg-indigo-200/40 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 -right-20 size-[30rem] rounded-full bg-cyan-100/60 blur-3xl" />

      <div className="page-content-enter relative grid w-full max-w-5xl overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/10 lg:min-h-[660px] lg:grid-cols-[1fr_0.95fr]">
        <aside className="relative hidden overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-12">
          <div aria-hidden="true" className="absolute -right-24 top-16 size-80 rounded-full bg-fuchsia-400/20 blur-3xl" />
          <div aria-hidden="true" className="absolute -bottom-32 -left-24 size-80 rounded-full bg-cyan-400/15 blur-3xl" />

          <Link href="/" className="relative inline-flex w-fit items-center gap-3 rounded-lg" aria-label="Docquery home">
            <BrandMark inverted />
            <span className="text-base font-bold tracking-tight">docquery</span>
          </Link>

          <div className="relative max-w-md py-12">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">Your documents, in focus</p>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.12] tracking-tight xl:text-5xl">
              {isRegister ? "Build a library that answers back." : "Find the answers inside your documents."}
            </h1>
            <p className="mt-5 text-base leading-7 text-indigo-100/85">
              Upload your PDFs, ask questions in plain language, and follow every answer back to its source page.
            </p>
            <ul className="mt-8 space-y-4 text-sm text-indigo-50">
              <FeatureItem>Private document workspace</FeatureItem>
              <FeatureItem>Answers with page citations</FeatureItem>
              <FeatureItem>Search across your processed PDFs</FeatureItem>
            </ul>
          </div>

          <p className="relative text-xs text-indigo-200/80">Your library is private to your account.</p>
        </aside>

        <section className="flex items-center justify-center px-5 py-8 sm:px-10 sm:py-12 lg:px-12">
          <div className="w-full max-w-sm">
            <Link href="/" className="inline-flex items-center gap-3 rounded-lg lg:hidden" aria-label="Docquery home">
              <BrandMark />
              <span className="text-base font-bold tracking-tight text-slate-900">docquery</span>
            </Link>

            <div className="mt-8 lg:mt-0">
              <p className="text-sm font-semibold text-indigo-600">{isRegister ? "GET STARTED" : "WELCOME BACK"}</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                {isRegister ? "Create your account" : "Sign in to Docquery"}
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                {isRegister ? "Set up your private space for document questions." : "Continue to your private document workspace."}
              </p>
            </div>

            <form onSubmit={submit} className="mt-8 space-y-5">
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">Email address</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100"
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor="password" className="block text-sm font-semibold text-slate-700">Password</label>
                  {isRegister && <span className="text-xs text-slate-400">12 characters minimum</span>}
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    required
                    minLength={isRegister ? 12 : 1}
                    maxLength={72}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 pr-20 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100"
                    placeholder={isRegister ? "Create a strong password" : "Enter your password"}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute inset-y-1 right-1 min-w-16 rounded-lg px-2 text-xs font-semibold text-slate-500 transition hover:bg-white hover:text-indigo-700"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {isRegister && <p className="mt-2 text-xs leading-5 text-slate-400">Use at least 12 characters. Passwords are limited to 72 bytes.</p>}
              </div>

              {error && <p role="alert" aria-live="polite" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-5 text-red-700">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-60"
              >
                {submitting && <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />}
                {submitting ? "Please wait..." : isRegister ? "Create account" : "Sign in"}
              </button>
            </form>

            <p className="mt-7 text-center text-sm text-slate-500">
              {isRegister ? "Already have an account? " : "New to Docquery? "}
              <Link href={isRegister ? "/login" : "/register"} className="font-semibold text-indigo-600 underline-offset-4 hover:text-indigo-700 hover:underline">
                {isRegister ? "Sign in" : "Create an account"}
              </Link>
            </p>
            <p className="mt-8 text-center text-xs text-slate-400">By continuing, you agree to keep your account credentials private.</p>
          </div>
        </section>
      </div>
    </main>
  );
}

function BrandMark({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className={`grid size-10 place-items-center rounded-xl ${inverted ? "bg-white text-indigo-900" : "bg-indigo-600 text-white shadow-lg shadow-indigo-200"}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
        <path d="M6.75 3.75h7.5l4.5 4.5v12H6.75a1.5 1.5 0 0 1-1.5-1.5v-13.5a1.5 1.5 0 0 1 1.5-1.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M14.25 3.75v4.5h4.5M8.5 13h7M8.5 16h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function FeatureItem({ children }: { children: string }) {
  return (
    <li className="flex items-center gap-3">
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-300/15 text-emerald-200">
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="size-3.5"><path d="m3.5 8.25 2.75 2.75 6.25-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      {children}
    </li>
  );
}

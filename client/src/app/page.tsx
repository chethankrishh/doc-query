export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <section className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
        <p className="text-sm font-semibold tracking-wide text-indigo-600">DOCQUERY</p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Chat with your documents.
        </h1>
        <p className="mt-4 max-w-xl leading-7 text-slate-600">
          A private workspace for asking questions and finding answers grounded in your PDFs.
          Sign in, upload your PDFs, and ask questions backed by cited source pages.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="/register" className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Create account
          </a>
          <a href="/login" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Sign in
          </a>
        </div>
      </section>
    </main>
  );
}

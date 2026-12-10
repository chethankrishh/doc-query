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
          Authentication and document workflows are coming in the next phases.
        </p>
        <div className="mt-8 flex flex-wrap gap-3 text-sm text-slate-600">
          <span className="rounded-full bg-slate-100 px-3 py-1.5">Next.js interface</span>
          <span className="rounded-full bg-slate-100 px-3 py-1.5">Express API</span>
          <span className="rounded-full bg-slate-100 px-3 py-1.5">PostgreSQL + pgvector</span>
        </div>
      </section>
    </main>
  );
}

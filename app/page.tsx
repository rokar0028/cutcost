import { Suspense } from "react";
import WorkloadForm from "./workload-form";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-5 py-12 sm:px-8 sm:py-20">
      <header className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-saved">CutCost</p>
        <h1 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-6xl">
          Cut your LLM bill. Keep your quality.
        </h1>
        <p className="mt-5 text-lg text-body sm:text-xl">
          Describe your workload and see which cheaper models, caching and batch pricing you&rsquo;re missing, with every
          price traced to the provider&rsquo;s own page.
        </p>
        <p className="mt-3 text-sm text-body">Free. No login. 16 models from 6 providers, prices checked 17 Dec 2026.</p>
      </header>

      <section aria-labelledby="form-heading">
        <h2 id="form-heading" className="mb-5 font-display text-2xl font-semibold">Describe it, or fill in the form</h2>
        <Suspense fallback={<p className="rounded-2xl border border-ink/10 bg-white p-6 text-body">Loading your saved workload…</p>}>
          <WorkloadForm />
        </Suspense>
      </section>
    </main>
  );
}

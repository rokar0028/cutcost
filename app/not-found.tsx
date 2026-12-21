import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-20 sm:px-8">
      <p className="text-sm font-semibold uppercase tracking-widest text-saved">CutCost</p>
      <h1 className="mt-4 font-display text-4xl font-semibold sm:text-5xl">We can&rsquo;t find that page</h1>
      <p className="mt-4 text-lg text-body">If you followed a report link, check that you copied all of it.</p>
      <Link href="/" className="mt-8 inline-block rounded-full bg-ink px-5 py-2.5 font-semibold text-paper">
        Check your own savings
      </Link>
    </main>
  );
}

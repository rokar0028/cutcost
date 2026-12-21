import { cache, Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getReport } from '../../../lib/db';
import ReportView, { headline, usd } from './report-view';

const loadReport = cache(getReport); // one query for the metadata and the page

export async function generateMetadata({ params }: PageProps<'/r/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const stored = await loadReport(id);
  if (!stored) return { title: 'Report not found | CutCost' };
  const r = stored.result;
  const title = `${headline(r)} | CutCost LLM savings report`;
  const description = `LLM spend today: ${usd(r.currentMonthly)} a month. Optimised: ${usd(r.optimisedMonthly)} a month. See where each saving comes from, then check your own.`;
  return {
    title,
    description,
    robots: { index: false, follow: false }, // a report is for whoever has the link, not for search results
    openGraph: { title, description, url: `/r/${id}`, siteName: 'CutCost', type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default function ReportPage({ params }: PageProps<'/r/[id]'>) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 py-10 sm:px-8 sm:py-16">
      <Suspense fallback={<p className="text-body">Loading report…</p>}>
        <StoredReport params={params} />
      </Suspense>
    </main>
  );
}

async function StoredReport({ params }: { params: PageProps<'/r/[id]'>['params'] }) {
  const { id } = await params;
  const stored = await loadReport(id);
  if (!stored) notFound(); // proxy.ts answers 404 before streaming for a missing id; this is the fallback if that check was skipped
  return <ReportView id={id} report={stored.result} pricesCheckedAt={stored.pricesCheckedAt} lines={stored.input} />;
}

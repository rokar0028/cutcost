import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { getReport } from '../../../lib/db';
import ReportView from './report-view';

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
  const stored = await getReport(id);
  if (!stored) notFound();
  return <ReportView id={id} report={stored.result} pricesCheckedAt={stored.pricesCheckedAt} />;
}

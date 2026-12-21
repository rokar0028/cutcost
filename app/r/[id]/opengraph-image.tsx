import { ImageResponse } from 'next/og';
import { getReport } from '../../../lib/db';
import { headline, usd } from './report-view';

export const alt = 'CutCost report: LLM spend today, optimised spend and annual savings';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const stored = await getReport((await params).id);
  const r = stored?.result;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: '#12161F', color: '#F6F4EE' }}>
        <div style={{ display: 'flex', fontSize: 36, color: '#3DDC97' }}>CutCost</div>
        <div style={{ display: 'flex', fontSize: 92, lineHeight: 1.1 }}>{r ? headline(r) : 'Cut your LLM bill. Keep your quality.'}</div>
        {r && (
          <div style={{ display: 'flex', fontSize: 40 }}>
            <span style={{ color: '#FF9A6B' }}>{`Today ${usd(r.currentMonthly)}/mo`}</span>
            <span style={{ margin: '0 24px' }}>→</span>
            <span style={{ color: '#3DDC97' }}>{`Optimised ${usd(r.optimisedMonthly)}/mo`}</span>
          </div>
        )}
        <div style={{ display: 'flex', fontSize: 32, color: '#C9CBD1' }}>Check your own LLM bill, free, no login</div>
      </div>
    ),
    size,
  );
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendReportEmail } from '../lib/email';

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  process.env.RESEND_API_KEY = 'test-key';
});
afterEach(() => vi.unstubAllGlobals());

const sent = () => {
  const [url, init] = fetchMock.mock.calls[0];
  return { url, init, body: JSON.parse(init.body) };
};

describe('sendReportEmail', () => {
  it('posts to Resend with the key, an idempotency key from the lead, and the report link', async () => {
    await sendReportEmail('ana@example.com', 'https://site.test/r/abcdefghijkl', false, 'lead1');
    const { url, init, body } = sent();
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(init.headers['Idempotency-Key']).toBe('lead-lead1');
    expect(body.to).toBe('ana@example.com');
    expect(body.subject).toBe('Your CutCost report');
    expect(body.text).toContain('https://site.test/r/abcdefghijkl');
  });

  it('mentions the call only when the visitor asked for one', async () => {
    await sendReportEmail('a@b.co', 'https://site.test/r/x', true, 'l');
    expect(sent().body.text).toContain('You asked for a call with Meterline');
    fetchMock.mockClear();
    await sendReportEmail('a@b.co', 'https://site.test/r/x', false, 'l');
    expect(sent().body.text).not.toContain('call');
  });

  it('fails with the status only, never the response body that can repeat the address', async () => {
    fetchMock.mockResolvedValue(new Response('{"message":"invalid to: ana@example.com"}', { status: 422 }));
    await expect(sendReportEmail('ana@example.com', 'https://site.test/r/x', false, 'l')).rejects.toThrow(/^Resend HTTP 422$/);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/db', () => ({
  getReport: vi.fn(async () => ({})), saveLead: vi.fn(async () => 'lead12345678'), markEmailed: vi.fn(async () => {}),
  purgeExpired: vi.fn(async () => {}),
}));
vi.mock('../lib/limits', async (orig) => ({ ...(await orig<typeof import('../lib/limits')>()), hit: vi.fn(), release: vi.fn(async () => {}) }));

import { POST } from '../app/api/lead/route';
import { getReport, markEmailed, purgeExpired, saveLead } from '../lib/db';
import { hit, release } from '../lib/limits';

const lead = { reportId: 'abcdefghijkl', kind: 'report', email: ' Ana@Example.com ', ownEmail: true };
const post = (body: unknown) =>
  POST(new Request('http://localhost/api/lead', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
const resend = vi.fn();
const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

describe('POST /api/lead', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(hit).mockReset().mockResolvedValue(true);
    resend.mockReset().mockImplementation(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', resend);
    process.env.IP_HASH_SECRET = 'test-secret';
    process.env.RESEND_API_KEY = 'test-key';
  });

  it('saves the lead, emails the report link and marks it emailed', async () => {
    const res = await post({ ...lead, company: 'Acme', wantsCall: true });
    expect(await res.json()).toEqual({ ok: true, emailed: true, url: 'http://localhost:3000/r/abcdefghijkl' });
    expect(vi.mocked(saveLead).mock.calls[0][0]).toMatchObject({ email: 'ana@example.com', company: 'Acme', wantsCall: true });
    const sent = resend.mock.calls[0][1].body as string;
    expect(sent).toContain('/r/abcdefghijkl');
    expect(sent).not.toContain('Acme'); // visitor text is never echoed
    expect(markEmailed).toHaveBeenCalledWith('lead12345678');
  });

  it('rejects bad input before counting or saving', async () => {
    expect((await post('nope')).status).toBe(400);
    expect((await post({ ...lead, email: 'nope' })).status).toBe(400);
    expect((await post({ ...lead, pad: 'x'.repeat(3000) })).status).toBe(413);
    expect(hit).not.toHaveBeenCalled();
    expect(saveLead).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown report', async () => {
    vi.mocked(getReport).mockResolvedValueOnce(null);
    expect((await post(lead)).status).toBe(404);
    expect(saveLead).not.toHaveBeenCalled();
  });

  it('returns 429 over the limit and fails closed if the limiter is down', async () => {
    vi.mocked(hit).mockResolvedValueOnce(false);
    expect((await post(lead)).status).toBe(429);
    vi.mocked(hit).mockRejectedValueOnce(new Error('neon down'));
    expect((await post(lead)).status).toBe(503);
    expect(saveLead).not.toHaveBeenCalled();
  });

  it('keeps the lead when the email fails or the daily cap is hit', async () => {
    resend.mockResolvedValueOnce(new Response('{}', { status: 403 }));
    expect(await (await post(lead)).json()).toMatchObject({ ok: true, emailed: false });
    vi.mocked(hit).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect(await (await post(lead)).json()).toMatchObject({ ok: true, emailed: false });
    expect(saveLead).toHaveBeenCalledTimes(2);
    expect(resend).toHaveBeenCalledTimes(1);
    expect(markEmailed).not.toHaveBeenCalled();
  });

  it('gives the daily email slot back when the send fails, and purges expired data on save', async () => {
    resend.mockResolvedValueOnce(new Response('{}', { status: 403 }));
    await post(lead);
    expect(release).toHaveBeenCalledWith('email:day', 'day');
    expect(purgeExpired).toHaveBeenCalled();
  });

  it('rejects a lead that did not confirm the address is their own', async () => {
    const res = await post({ ...lead, ownEmail: false });
    expect(res.status).toBe(400);
    expect(saveLead).not.toHaveBeenCalled();
  });

  it('sends no email for a price-drop signup', async () => {
    expect(await (await post({ ...lead, kind: 'price_alert' })).json()).toMatchObject({ ok: true, emailed: false });
    expect(resend).not.toHaveBeenCalled();
  });

  it('never logs the email address, even when the database error contains it', async () => {
    vi.mocked(saveLead).mockRejectedValueOnce(new Error('row (ana@example.com) failed'));
    expect((await post(lead)).status).toBe(500);
    expect(JSON.stringify(errors.mock.calls)).not.toContain('ana@');
  });
});

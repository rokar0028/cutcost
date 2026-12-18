import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: { text: string; values: unknown[] }[] = [];
let count = 1;
vi.mock('@neondatabase/serverless', () => ({
  neon: () => (strings: TemplateStringsArray, ...values: unknown[]) => {
    calls.push({ text: strings.join('$'), values });
    return Promise.resolve([{ count }]);
  },
}));

import { hit, ipKey, windowStart } from '../lib/limits';

const req = (ip: string) => new Request('http://x', { headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` } });

describe('lib/limits', () => {
  beforeEach(() => {
    calls.length = 0;
    process.env.DATABASE_URL = 'postgres://test';
    process.env.IP_HASH_SECRET = 'secret-a';
  });

  it('hashes the client IP with the secret and never stores it raw', () => {
    const a = ipKey(req('203.0.113.7'));
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(a).not.toContain('203');
    expect(ipKey(req('203.0.113.7'))).toBe(a);
    expect(ipKey(req('203.0.113.8'))).not.toBe(a);
    process.env.IP_HASH_SECRET = 'secret-b';
    expect(ipKey(req('203.0.113.7'))).not.toBe(a);
  });

  it('uses UTC hour and day windows', () => {
    const now = new Date('2026-12-19T13:45:12Z');
    expect(windowStart('hour', now).toISOString()).toBe('2026-12-19T13:00:00.000Z');
    expect(windowStart('day', now).toISOString()).toBe('2026-12-19T00:00:00.000Z');
  });

  it('allows up to the limit, then refuses, with key and window as parameters', async () => {
    count = 10;
    expect(await hit('intake:abc', 'hour', 10)).toBe(true);
    count = 11;
    expect(await hit('intake:abc', 'hour', 10)).toBe(false);
    expect(calls[0].values[0]).toBe('intake:abc');
    expect(calls[0].text).toContain('on conflict');
  });
});

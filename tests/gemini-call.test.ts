import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { callGemini, GEMINI_MODEL, GeminiHttpError, INTAKE_JSON_SCHEMA, SYSTEM_PROMPT } from '../lib/intake';

const fetchMock = vi.fn();
const reply = (parts: unknown[], status = 200) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status });
beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(reply([{ text: '{"lines":[]}' }]));
  vi.stubGlobal('fetch', fetchMock);
  process.env.GEMINI_API_KEY = 'gem-key';
});
afterEach(() => vi.unstubAllGlobals());

describe('callGemini', () => {
  it('sends the description as data with the fixed system prompt, JSON output and the schema', async () => {
    const signal = new AbortController().signal;
    await callGemini('a support bot', signal);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`);
    expect(init.headers['x-goog-api-key']).toBe('gem-key');
    expect(init.signal).toBe(signal);
    const body = JSON.parse(init.body);
    expect(body.systemInstruction.parts[0].text).toBe(SYSTEM_PROMPT);
    expect(body.contents).toEqual([{ role: 'user', parts: [{ text: 'a support bot' }] }]);
    expect(body.generationConfig).toMatchObject({ temperature: 0, responseMimeType: 'application/json', maxOutputTokens: 2048 });
    expect(body.generationConfig.responseJsonSchema).toEqual(INTAKE_JSON_SCHEMA);
  });

  it('joins the answer parts and drops "thought" parts', async () => {
    fetchMock.mockResolvedValue(reply([{ text: '{"lines":' }, { text: 'thinking...', thought: true }, { text: '[]}' }]));
    expect(await callGemini('x', new AbortController().signal)).toBe('{"lines":[]}');
  });

  it('returns an empty string when Gemini sends no candidates', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
    expect(await callGemini('x', new AbortController().signal)).toBe('');
  });

  it('throws an error carrying the HTTP status, with nothing from the body', async () => {
    fetchMock.mockResolvedValue(new Response('{"error":"secret detail"}', { status: 503 }));
    const err = await callGemini('x', new AbortController().signal).catch((e) => e);
    expect(err).toBeInstanceOf(GeminiHttpError);
    expect(err.status).toBe(503);
    expect(err.message).toBe('Gemini HTTP 503');
  });
});

describe('the schema sent to Gemini', () => {
  it('has none of the keywords that made Gemini answer 400 "too many states", but keeps the structure', () => {
    const text = JSON.stringify(INTAKE_JSON_SCHEMA);
    for (const k of ['$schema', 'minimum', 'maximum', 'maxItems', 'maxLength']) expect(text).not.toContain(`"${k}"`);
    expect(text).toContain('"required"');
    expect(text).toContain('"inferred"');
  });
});

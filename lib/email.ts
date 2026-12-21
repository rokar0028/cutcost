/** Sends the report link through Resend. The body is fixed text: nothing the visitor typed is echoed, so the form can't send spam content. */
export async function sendReportEmail(to: string, url: string, wantsCall: boolean, leadId: string): Promise<void> {
  const text = [
    `Here is your CutCost report: ${url}`,
    'It shows what you pay for LLM APIs today, what you could pay, and where each saving comes from.',
    ...(wantsCall ? ['You asked for a call with Meterline about these savings. We have noted your request.'] : []),
    'You got this email because someone entered this address on CutCost. If that wasn’t you, you can ignore it.',
  ].join('\n\n');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `lead-${leadId}`,
    },
    body: JSON.stringify({ from: 'CutCost <onboarding@resend.dev>', to, subject: 'Your CutCost report', text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend HTTP ${res.status}`); // status only: the body can repeat the address
}

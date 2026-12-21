import { NextResponse, type NextRequest } from 'next/server';
import { reportExists } from './lib/db';

// A page that streams always starts with 200, so a missing report is answered here, before streaming starts.
export async function proxy(request: NextRequest) {
  const id = request.nextUrl.pathname.split('/')[2] ?? '';
  try {
    if (!(await reportExists(id))) return NextResponse.rewrite(new URL('/report-not-found', request.url));
  } catch (err) {
    console.error('report existence check failed', err instanceof Error ? err.name : 'unknown error'); // fail open: the page still checks
  }
  return NextResponse.next();
}

export const config = { matcher: '/r/:id' }; // one segment only: /r/:id/opengraph-image is not matched

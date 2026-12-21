/** Absolute base URL. Taken from Vercel, never from the Host header, so emailed links can't be spoofed. */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'http://localhost:3000';

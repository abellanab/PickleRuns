// Vercel sets VERCEL_PROJECT_PRODUCTION_URL to the project's own domain. VERCEL_URL is the address of
// one deployment, which must not end up in share previews or search results.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;

export const SITE_URL = host ? `https://${host}` : "http://localhost:3000";

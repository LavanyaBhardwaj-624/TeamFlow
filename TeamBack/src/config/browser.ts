import './env.ts';

const configuredOrigins = process.env.FRONTEND_ORIGINS?.trim() || process.env.Frontend_URL || '';
const localOrigins = process.env.NODE_ENV === 'production'
  ? []
  : ['http://localhost:5173', 'http://localhost:3000'];

function parseOrigin(value: string): string {
  const url = URL.parse(value);
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')
    || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Frontend origins must be HTTP(S) URLs without credentials, a path, a query, or a fragment');
  }
  return url.origin;
}

const frontendOrigins = new Set([
  ...localOrigins,
  ...configuredOrigins.split(',').map((value) => value.trim()).filter(Boolean).map(parseOrigin),
]);

export const isAllowedFrontendOrigin = (origin: string | undefined): boolean =>
  origin === undefined || frontendOrigins.has(origin);

export const browserCors = { origin: [...frontendOrigins], credentials: true };

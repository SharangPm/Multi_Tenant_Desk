export const productionClientOrigin = 'https://multi-tenant-desk.vercel.app';

export function getClientOrigins() {
  const configured = process.env.CLIENT_URL;
  const origins = configured
    ? configured.split(',')
    : process.env.NODE_ENV === 'production'
      ? []
      : ['http://localhost:5173'];

  return origins
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

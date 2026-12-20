// Static Asset URLs hosted on Cloudflare R2

export const R2_PUBLIC_URL = (
  import.meta.env.VITE_R2_PUBLIC_URL ||
  'https://pub-0d44d2d15a5645c597dadf9650ed7c9a.r2.dev'
).replace(/\/+$/, '');

export const MOBIFYS_LOGO_URL = '/mobifys-logo.svg';

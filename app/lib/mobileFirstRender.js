import { headers } from 'next/headers';

/* A request's device hint lets the first server-rendered page match a phone.
   After hydration, viewport matchMedia remains authoritative. */
export async function mobileFirstRender() {
  const request = await headers();
  // Prefer the actual viewport when supplied; most first visits only send a UA.
  const width = Number(request.get('sec-ch-viewport-width'));
  if (Number.isSafeInteger(width) && width > 0) return width < 1100;
  const userAgent = request.get('user-agent') || '';
  return /iPhone|iPad|iPod|Android|Mobile|Tablet|Silk|Kindle/i.test(userAgent);
}

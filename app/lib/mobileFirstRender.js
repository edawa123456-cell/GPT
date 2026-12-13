import { headers } from 'next/headers';

/* A request's device hint lets the first server-rendered page match a phone.
   After hydration, viewport matchMedia remains authoritative. */
export async function mobileFirstRender() {
  const userAgent = (await headers()).get('user-agent') || '';
  return /iPhone|iPad|iPod|Android|Mobile|Tablet|Silk|Kindle/i.test(userAgent);
}

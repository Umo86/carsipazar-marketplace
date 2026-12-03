import 'server-only';

import { cookies as nextCookies } from 'next/headers';

/**
 * The owner's private checkout pass (see proxy.ts). Server only: the value is read from an httpOnly cookie and
 * goes nowhere except into the `x-checkout-pass` header of two API calls. It is never rendered or logged.
 */
export const CHECKOUT_PASS_COOKIE = '_cp_checkout_pass';

export async function getCheckoutPass(): Promise<string | null> {
  try {
    const value = (await nextCookies()).get(CHECKOUT_PASS_COOKIE)?.value;
    return value ? value : null;
  } catch {
    return null;
  }
}

/** True when this browser holds the pass. Whether it is the right one is for the API to say. */
export async function hasCheckoutPass(): Promise<boolean> {
  return (await getCheckoutPass()) !== null;
}

/** Headers for POST /store/carts/:id/complete and POST /store/payment-collections/:id/payment-sessions. */
export async function checkoutPassHeaders(): Promise<Record<string, string>> {
  const pass = await getCheckoutPass();
  return pass ? { 'x-checkout-pass': pass } : {};
}

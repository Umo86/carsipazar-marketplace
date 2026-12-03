'use server';

// Asks the API to email a password reset link. The API answers 201 with a plain-text body,
// which the typed client cannot parse, so this uses fetch and treats any 2xx as success.
// The API answers the same whether or not an account exists for the email.
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';

export async function requestPasswordReset(email: string): Promise<{ success: boolean }> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/auth/customer/emailpass/reset-password`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-publishable-api-key': process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string
      },
      body: JSON.stringify({ identifier: email }),
      cache: 'no-store'
    });
    return { success: res.ok };
  } catch {
    return { success: false };
  }
}

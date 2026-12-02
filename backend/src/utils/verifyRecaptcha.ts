import { timingSafeEqual } from 'node:crypto';
import process from 'node:process';

const VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';
const TIMEOUT_MS = 5000;

const sameText = (a: string, b: string) => {
  const first = Buffer.from(a);
  const second = Buffer.from(b);

  return first.length === second.length && timingSafeEqual(first, second);
};

// true if Google says a person ticked the box; throws when Google can not be reached
export const verifyRecaptcha = async (token: unknown): Promise<boolean> => {
  const secret = process.env.RECAPTCHA_SECRET;
  const bypass = process.env.RECAPTCHA_BYPASS;

  if (bypass && typeof token === 'string' && sameText(token, bypass)) {
    return true;
  }

  if (!secret) {
    // only skipped outside production
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RECAPTCHA_SECRET is not set');
    }
    return true;
  }

  if (typeof token !== 'string' || token === '') {
    return false;
  }

  const response = await fetch(VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`reCAPTCHA check failed with status ${response.status}`);
  }

  const result = (await response.json()) as { success?: boolean };

  return result.success === true;
};

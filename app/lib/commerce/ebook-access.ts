import 'server-only';

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getDownloadSecret(): string {
  const secret = process.env.EBOOK_DOWNLOAD_SECRET?.trim();

  if (!secret || secret.length < 32) {
    throw new Error(
      'EBOOK_DOWNLOAD_SECRET must be configured with at least 32 characters.'
    );
  }

  return secret;
}

export function createEbookAccessToken(orderId: string): string {
  if (!uuidPattern.test(orderId)) {
    throw new Error('Cannot create an access token for an invalid order.');
  }

  const signature = createHmac('sha256', getDownloadSecret())
    .update(orderId)
    .digest('base64url');

  return `${orderId}.${signature}`;
}

export function hashEbookAccessToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function verifyEbookAccessToken(token: string): string | null {
  const separator = token.indexOf('.');
  if (separator < 1) return null;

  const orderId = token.slice(0, separator);
  const suppliedSignature = token.slice(separator + 1);
  if (!uuidPattern.test(orderId) || !suppliedSignature) return null;

  const expectedSignature = createHmac('sha256', getDownloadSecret())
    .update(orderId)
    .digest('base64url');
  const expected = Buffer.from(expectedSignature);
  const supplied = Buffer.from(suppliedSignature);

  if (expected.length !== supplied.length) return null;
  return timingSafeEqual(expected, supplied) ? orderId : null;
}

export function getEbookDownloadUrl(orderId: string): string {
  const siteUrl =
    process.env.SITE_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (!siteUrl) {
    throw new Error('Missing required environment variable: SITE_URL');
  }

  const url = new URL('/api/ebook-download', new URL(siteUrl).origin);
  url.searchParams.set('token', createEbookAccessToken(orderId));
  return url.toString();
}

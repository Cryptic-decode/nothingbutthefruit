import 'server-only';

import Stripe from 'stripe';

let stripeClient: Stripe | undefined;

export type StripeCheckoutMode = 'test' | 'live';

function getStripeSecretKey(): string {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  if (!secretKey) {
    throw new Error('Missing required environment variable: STRIPE_SECRET_KEY');
  }

  if (
    secretKey.startsWith('sk_live_') &&
    process.env.STRIPE_LIVE_MODE_ENABLED !== 'true'
  ) {
    throw new Error(
      'Live Stripe payments are disabled. Use a test key until live mode is explicitly approved.'
    );
  }

  return secretKey;
}

export function getStripeCheckoutMode(): StripeCheckoutMode {
  return getStripeSecretKey().startsWith('sk_live_') ? 'live' : 'test';
}

export function isStripeCheckoutEnabled(): boolean {
  const mode = getStripeCheckoutMode();

  return (
    mode === 'live' ||
    process.env.NODE_ENV !== 'production' ||
    process.env.STRIPE_TEST_CHECKOUT_ENABLED === 'true'
  );
}

export function getStripeClient(): Stripe {
  if (stripeClient) return stripeClient;

  stripeClient = new Stripe(getStripeSecretKey(), {
    apiVersion: '2026-11-18.endive',
    appInfo: {
      name: 'Nothing But The Fruit',
      version: '0.1.0',
      url: 'https://www.nothingbutthefruit.com',
    },
    maxNetworkRetries: 2,
    typescript: true,
  });

  return stripeClient;
}

export function getStripeWebhookSecret(): string {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!webhookSecret) {
    throw new Error(
      'Missing required environment variable: STRIPE_WEBHOOK_SECRET'
    );
  }

  return webhookSecret;
}

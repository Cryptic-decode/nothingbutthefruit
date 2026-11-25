import 'server-only';

import Stripe from 'stripe';

let stripeClient: Stripe | undefined;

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

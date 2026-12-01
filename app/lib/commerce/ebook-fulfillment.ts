import 'server-only';

import type Stripe from 'stripe';
import { sendEbookDownloadEmail } from '@/app/lib/emailService';
import { createAdminClient } from '@/app/lib/supabase/admin';
import {
  createEbookAccessToken,
  getEbookDownloadUrl,
  hashEbookAccessToken,
} from './ebook-access';
import { getStripeClient } from '@/app/lib/stripe/server';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getStripeId(value: string | { id: string } | null): string | null {
  return typeof value === 'string' ? value : value?.id ?? null;
}

export async function fulfillEbookCheckout(
  session: Stripe.Checkout.Session
): Promise<void> {
  if (session.mode !== 'payment' || session.payment_status !== 'paid') {
    throw new Error('Checkout Session is not ready for fulfillment.');
  }

  const orderId = session.client_reference_id;
  if (!orderId || session.metadata?.order_id !== orderId) {
    throw new Error('Checkout Session does not contain a valid order reference.');
  }

  const supabase = createAdminClient();
  const { data: order, error: orderError } = await supabase
    .from('ebook_orders')
    .select(
      'id, book_id, status, stripe_checkout_session_id, expected_stripe_price_id, currency'
    )
    .eq('id', orderId)
    .maybeSingle();

  if (orderError || !order) {
    throw new Error('The order linked to this payment could not be found.');
  }

  if (['refunded', 'disputed'].includes(order.status)) return;
  if (order.stripe_checkout_session_id !== session.id) {
    throw new Error('Checkout Session does not match the stored order.');
  }

  const { data: book, error: bookError } = await supabase
    .from('books')
    .select('id, title, product_type, ebook_path')
    .eq('id', order.book_id)
    .maybeSingle();

  if (
    bookError ||
    !book ||
    book.product_type !== 'ebook' ||
    !book.ebook_path
  ) {
    throw new Error('The purchased eBook is not available for delivery.');
  }

  const stripe = getStripeClient();
  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, {
    limit: 10,
  });
  const purchasedItem = lineItems.data[0];
  const purchasedPriceId = getStripeId(purchasedItem?.price ?? null);

  if (
    lineItems.data.length !== 1 ||
    purchasedItem?.quantity !== 1 ||
    purchasedPriceId !== order.expected_stripe_price_id
  ) {
    throw new Error('The paid item does not match the stored order.');
  }

  const currency = session.currency?.toLowerCase();
  const amountTotal = session.amount_total;
  if (
    !currency ||
    currency !== order.currency ||
    amountTotal === null ||
    amountTotal < 0
  ) {
    throw new Error('The paid amount or currency does not match the stored order.');
  }

  const buyerEmail = (
    session.customer_details?.email ||
    session.customer_email ||
    ''
  )
    .trim()
    .toLowerCase();
  const paymentIntentId = getStripeId(session.payment_intent);

  if (!emailPattern.test(buyerEmail) || !paymentIntentId) {
    throw new Error('Stripe did not return complete buyer or payment details.');
  }

  if (order.status !== 'fulfilled') {
    const { error: paidError } = await supabase
      .from('ebook_orders')
      .update({
        buyer_email: buyerEmail,
        stripe_payment_intent_id: paymentIntentId,
        amount_total: amountTotal,
        currency,
        status: 'paid',
        paid_at: new Date().toISOString(),
      })
      .eq('id', order.id);

    if (paidError) throw new Error('The paid order could not be recorded.');
  }

  const accessToken = createEbookAccessToken(order.id);
  const accessTokenHash = hashEbookAccessToken(accessToken);
  const { data: entitlement, error: entitlementError } = await supabase
    .from('ebook_entitlements')
    .select('id, access_token_hash, revoked_at')
    .eq('order_id', order.id)
    .maybeSingle();

  if (entitlementError) {
    throw new Error('The download access record could not be checked.');
  }
  if (entitlement?.revoked_at) {
    throw new Error('Download access for this order has been revoked.');
  }
  if (entitlement && entitlement.access_token_hash !== accessTokenHash) {
    throw new Error('The existing download access record is invalid.');
  }
  if (!entitlement) {
    const { error: insertError } = await supabase
      .from('ebook_entitlements')
      .insert({ order_id: order.id, access_token_hash: accessTokenHash });
    if (insertError && insertError.code !== '23505') {
      throw new Error('Download access could not be granted.');
    }
  }

  await sendEbookDownloadEmail({
    email: buyerEmail,
    bookTitle: book.title,
    downloadUrl: getEbookDownloadUrl(order.id),
    orderId: order.id,
  });

  const { error: fulfilledError } = await supabase
    .from('ebook_orders')
    .update({ status: 'fulfilled', fulfilled_at: new Date().toISOString() })
    .eq('id', order.id);

  if (fulfilledError) {
    throw new Error('The order could not be marked as fulfilled.');
  }
}

export async function updateOrderForCheckoutEvent(
  session: Stripe.Checkout.Session,
  status: 'processing' | 'payment_failed' | 'expired'
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from('ebook_orders')
    .update({ status })
    .eq('stripe_checkout_session_id', session.id)
    .in('status', ['pending_checkout', 'processing']);

  if (error) throw new Error('The checkout state could not be updated.');
}

async function revokeOrderByPaymentIntent(
  paymentIntentId: string | null,
  status: 'refunded' | 'disputed'
): Promise<void> {
  if (!paymentIntentId) return;

  const supabase = createAdminClient();
  const { data: order, error: orderError } = await supabase
    .from('ebook_orders')
    .select('id')
    .eq('stripe_payment_intent_id', paymentIntentId)
    .maybeSingle();

  if (orderError) throw new Error('The affected order could not be checked.');
  if (!order) return;

  const now = new Date().toISOString();
  const [{ error: orderUpdateError }, { error: entitlementUpdateError }] =
    await Promise.all([
      supabase.from('ebook_orders').update({ status }).eq('id', order.id),
      supabase
        .from('ebook_entitlements')
        .update({ revoked_at: now })
        .eq('order_id', order.id),
    ]);

  if (orderUpdateError || entitlementUpdateError) {
    throw new Error('The affected download access could not be revoked.');
  }
}

export async function revokeRefundedOrder(charge: Stripe.Charge): Promise<void> {
  await revokeOrderByPaymentIntent(getStripeId(charge.payment_intent), 'refunded');
}

export async function revokeDisputedOrder(
  dispute: Stripe.Dispute
): Promise<void> {
  const stripe = getStripeClient();
  const charge =
    typeof dispute.charge === 'string'
      ? await stripe.charges.retrieve(dispute.charge)
      : dispute.charge;

  if ('deleted' in charge && charge.deleted) return;
  await revokeOrderByPaymentIntent(getStripeId(charge.payment_intent), 'disputed');
}

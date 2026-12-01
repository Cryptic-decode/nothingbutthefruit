import { NextRequest, NextResponse } from 'next/server';
import type Stripe from 'stripe';
import {
  fulfillEbookCheckout,
  revokeDisputedOrder,
  revokeRefundedOrder,
  updateOrderForCheckoutEvent,
} from '@/app/lib/commerce/ebook-fulfillment';
import { createAdminClient } from '@/app/lib/supabase/admin';
import {
  getStripeClient,
  getStripeWebhookSecret,
} from '@/app/lib/stripe/server';

export const runtime = 'nodejs';

async function processEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      if (session.payment_status === 'paid') {
        await fulfillEbookCheckout(session);
      } else {
        await updateOrderForCheckoutEvent(session, 'processing');
      }
      return;
    }
    case 'checkout.session.async_payment_succeeded':
      await fulfillEbookCheckout(event.data.object);
      return;
    case 'checkout.session.async_payment_failed':
      await updateOrderForCheckoutEvent(event.data.object, 'payment_failed');
      return;
    case 'checkout.session.expired':
      await updateOrderForCheckoutEvent(event.data.object, 'expired');
      return;
    case 'charge.refunded':
      await revokeRefundedOrder(event.data.object);
      return;
    case 'charge.dispute.created':
      await revokeDisputedOrder(event.data.object);
      return;
    default:
      return;
  }
}

export async function POST(request: NextRequest) {
  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing Stripe signature.' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    const payload = await request.text();
    event = getStripeClient().webhooks.constructEvent(
      payload,
      signature,
      getStripeWebhookSecret()
    );
  } catch {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
  }

  const supabase = createAdminClient();
  const inserted = await supabase
    .from('stripe_webhook_events')
    .insert({
      event_id: event.id,
      event_type: event.type,
      processing_status: 'processing',
      attempts: 1,
    });

  if (inserted.error?.code === '23505') {
    const { data: existing, error } = await supabase
      .from('stripe_webhook_events')
      .select('processing_status, attempts')
      .eq('event_id', event.id)
      .single();

    if (error) {
      return NextResponse.json({ error: 'Webhook could not be recorded.' }, { status: 500 });
    }
    if (existing.processing_status === 'completed') {
      return NextResponse.json({ received: true });
    }

    const { error: retryError } = await supabase
      .from('stripe_webhook_events')
      .update({
        processing_status: 'processing',
        attempts: existing.attempts + 1,
        last_error: null,
      })
      .eq('event_id', event.id);

    if (retryError) {
      return NextResponse.json({ error: 'Webhook could not be retried.' }, { status: 500 });
    }
  } else if (inserted.error) {
    return NextResponse.json({ error: 'Webhook could not be recorded.' }, { status: 500 });
  }

  try {
    await processEvent(event);
    const { error } = await supabase
      .from('stripe_webhook_events')
      .update({
        processing_status: 'completed',
        processed_at: new Date().toISOString(),
        last_error: null,
      })
      .eq('event_id', event.id);

    if (error) throw new Error('Webhook completion could not be recorded.');
    return NextResponse.json({ received: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message.slice(0, 1000) : 'Webhook processing failed.';
    await supabase
      .from('stripe_webhook_events')
      .update({ processing_status: 'failed', last_error: message })
      .eq('event_id', event.id);
    console.error(`[stripe-webhook:${event.id}] ${message}`);
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}

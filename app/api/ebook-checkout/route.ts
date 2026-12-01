import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/app/lib/supabase/admin';
import { getClientIp, isRateLimited } from '@/app/lib/rateLimit';
import {
  getStripeClient,
  isStripeCheckoutEnabled,
} from '@/app/lib/stripe/server';

export const runtime = 'nodejs';

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface CheckoutRequestBody {
  bookId?: string;
  purchaseAttemptId?: string;
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  requestId: string
) {
  return NextResponse.json(body, {
    status,
    headers: {
      'cache-control': 'no-store',
      'x-request-id': requestId,
    },
  });
}

function getApplicationOrigin(): string {
  const configuredUrl =
    process.env.SITE_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (!configuredUrl) {
    throw new Error('Missing required environment variable: SITE_URL');
  }

  const url = new URL(configuredUrl);
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('SITE_URL must use HTTP or HTTPS.');
  }

  return url.origin;
}

function isSameOrigin(request: NextRequest, applicationOrigin: string): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;

  try {
    return new URL(origin).origin === applicationOrigin;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();

  try {
    const applicationOrigin = getApplicationOrigin();

    if (!isStripeCheckoutEnabled()) {
      return jsonResponse(
        {
          error: 'Checkout is not enabled in this environment.',
          code: 'checkout_unavailable',
        },
        503,
        requestId
      );
    }

    if (!isSameOrigin(request, applicationOrigin)) {
      return jsonResponse({ error: 'Request origin is not allowed.' }, 403, requestId);
    }

    if (!request.headers.get('content-type')?.includes('application/json')) {
      return jsonResponse({ error: 'Use a JSON request body.' }, 415, requestId);
    }

    if (
      isRateLimited({
        key: getClientIp(request),
        scope: 'ebook-checkout',
        maxRequests: 8,
      })
    ) {
      return jsonResponse(
        { error: 'Too many checkout attempts. Please try again shortly.' },
        429,
        requestId
      );
    }

    const body = (await request.json()) as CheckoutRequestBody;
    const bookId = body.bookId?.trim() ?? '';
    const purchaseAttemptId = body.purchaseAttemptId?.trim() ?? '';

    if (!uuidPattern.test(bookId) || !uuidPattern.test(purchaseAttemptId)) {
      return jsonResponse({ error: 'Invalid checkout request.' }, 400, requestId);
    }

    const supabase = createAdminClient();
    const [{ data: book, error: bookError }, { data: commerce, error: commerceError }] =
      await Promise.all([
        supabase
          .from('books')
          .select('id, slug, product_type, status, ebook_path')
          .eq('id', bookId)
          .maybeSingle(),
        supabase
          .from('ebook_commerce')
          .select('stripe_price_id, currency, status')
          .eq('book_id', bookId)
          .maybeSingle(),
      ]);

    if (bookError || commerceError) {
      console.error(`[ebook-checkout:${requestId}] Catalog lookup failed`, {
        bookCode: bookError?.code,
        commerceCode: commerceError?.code,
      });
      return jsonResponse(
        { error: 'Checkout is temporarily unavailable.' },
        503,
        requestId
      );
    }

    const isPurchasable =
      book?.product_type === 'ebook' &&
      book.status === 'published' &&
      Boolean(book.ebook_path) &&
      commerce?.status === 'active';

    if (!book || !commerce || !isPurchasable) {
      return jsonResponse(
        { error: 'This eBook is not currently available for checkout.' },
        409,
        requestId
      );
    }

    let { data: order, error: orderError } = await supabase
      .from('ebook_orders')
      .select(
        'id, book_id, status, stripe_checkout_session_id, expected_stripe_price_id, currency'
      )
      .eq('purchase_attempt_id', purchaseAttemptId)
      .maybeSingle();

    if (orderError) {
      return jsonResponse(
        { error: 'Checkout could not be prepared.' },
        503,
        requestId
      );
    }

    if (order && order.book_id !== book.id) {
      return jsonResponse({ error: 'Invalid checkout request.' }, 409, requestId);
    }

    const stripe = getStripeClient();

    if (order?.stripe_checkout_session_id) {
      const existingSession = await stripe.checkout.sessions.retrieve(
        order.stripe_checkout_session_id
      );

      if (existingSession.status === 'open' && existingSession.url) {
        return jsonResponse({ url: existingSession.url }, 200, requestId);
      }

      return jsonResponse(
        {
          error: 'This checkout attempt has ended. Please start again.',
          code: 'checkout_ended',
        },
        409,
        requestId
      );
    }

    if (!order) {
      const inserted = await supabase
        .from('ebook_orders')
        .insert({
          book_id: book.id,
          purchase_attempt_id: purchaseAttemptId,
          expected_stripe_price_id: commerce.stripe_price_id,
          currency: commerce.currency,
        })
        .select(
          'id, book_id, status, stripe_checkout_session_id, expected_stripe_price_id, currency'
        )
        .single();

      if (inserted.error?.code === '23505') {
        const retryLookup = await supabase
          .from('ebook_orders')
          .select(
            'id, book_id, status, stripe_checkout_session_id, expected_stripe_price_id, currency'
          )
          .eq('purchase_attempt_id', purchaseAttemptId)
          .single();
        order = retryLookup.data;
        orderError = retryLookup.error;
      } else {
        order = inserted.data;
        orderError = inserted.error;
      }

      if (orderError || !order || order.book_id !== book.id) {
        return jsonResponse(
          { error: 'Checkout could not be prepared.' },
          503,
          requestId
        );
      }
    }

    if (order.status !== 'pending_checkout') {
      return jsonResponse(
        {
          error: 'This checkout attempt has ended. Please start again.',
          code: 'checkout_ended',
        },
        409,
        requestId
      );
    }

    const session = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        line_items: [{ price: order.expected_stripe_price_id, quantity: 1 }],
        client_reference_id: order.id,
        metadata: {
          order_id: order.id,
          book_id: book.id,
          purchase_attempt_id: purchaseAttemptId,
        },
        payment_intent_data: {
          metadata: { order_id: order.id, book_id: book.id },
        },
        success_url: `${applicationOrigin}/books/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${applicationOrigin}/books/${book.slug}?checkout=cancelled`,
      },
      { idempotencyKey: `nbtf-ebook-checkout-${purchaseAttemptId}` }
    );

    if (!session.url) {
      return jsonResponse(
        { error: 'Stripe did not return a checkout address.' },
        503,
        requestId
      );
    }

    const { error: updateError } = await supabase
      .from('ebook_orders')
      .update({
        stripe_checkout_session_id: session.id,
        checkout_expires_at: session.expires_at
          ? new Date(session.expires_at * 1000).toISOString()
          : null,
      })
      .eq('id', order.id)
      .is('stripe_checkout_session_id', null);

    if (updateError) {
      console.error(`[ebook-checkout:${requestId}] Session could not be recorded`, {
        code: updateError.code,
        orderId: order.id,
      });
      return jsonResponse(
        { error: 'Checkout could not be confirmed. Please try again.' },
        503,
        requestId
      );
    }

    return jsonResponse({ url: session.url }, 200, requestId);
  } catch (error) {
    console.error(`[ebook-checkout:${requestId}] Checkout error`, {
      message: error instanceof Error ? error.message : String(error),
    });
    return jsonResponse(
      { error: 'Checkout is temporarily unavailable.' },
      500,
      requestId
    );
  }
}

export async function GET() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}

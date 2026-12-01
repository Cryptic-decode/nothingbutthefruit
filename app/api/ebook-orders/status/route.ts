import { NextRequest, NextResponse } from 'next/server';
import { createEbookAccessToken } from '@/app/lib/commerce/ebook-access';
import { getClientIp, isRateLimited } from '@/app/lib/rateLimit';
import { createAdminClient } from '@/app/lib/supabase/admin';

export const runtime = 'nodejs';

const sessionIdPattern = /^cs_(test_|live_)?[A-Za-z0-9]+$/;

function response(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'cache-control': 'no-store, max-age=0' },
  });
}

export async function GET(request: NextRequest) {
  if (
    isRateLimited({
      key: getClientIp(request),
      scope: 'ebook-order-status',
      maxRequests: 80,
      windowMs: 10 * 60 * 1000,
    })
  ) {
    return response({ error: 'Too many requests. Please try again shortly.' }, 429);
  }

  const sessionId = request.nextUrl.searchParams.get('session_id')?.trim() ?? '';
  if (!sessionIdPattern.test(sessionId)) {
    return response({ error: 'Invalid checkout confirmation.' }, 400);
  }

  const supabase = createAdminClient();
  const { data: order, error } = await supabase
    .from('ebook_orders')
    .select('id, book_id, status')
    .eq('stripe_checkout_session_id', sessionId)
    .maybeSingle();

  if (error) return response({ error: 'Payment status is temporarily unavailable.' }, 503);
  if (!order) return response({ status: 'pending_checkout' });

  const { data: book } = await supabase
    .from('books')
    .select('title')
    .eq('id', order.book_id)
    .maybeSingle();

  if (order.status === 'fulfilled') {
    const token = createEbookAccessToken(order.id);
    return response({
      status: order.status,
      bookTitle: book?.title ?? 'Your eBook',
      downloadUrl: `/api/ebook-download?token=${encodeURIComponent(token)}`,
    });
  }

  return response({ status: order.status, bookTitle: book?.title ?? 'Your eBook' });
}

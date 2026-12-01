import { NextRequest, NextResponse } from 'next/server';
import {
  hashEbookAccessToken,
  verifyEbookAccessToken,
} from '@/app/lib/commerce/ebook-access';
import { getClientIp, isRateLimited } from '@/app/lib/rateLimit';
import { createAdminClient } from '@/app/lib/supabase/admin';

export const runtime = 'nodejs';

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: { 'cache-control': 'no-store, max-age=0' } }
  );
}

export async function GET(request: NextRequest) {
  if (
    isRateLimited({
      key: getClientIp(request),
      scope: 'ebook-download',
      maxRequests: 20,
      windowMs: 15 * 60 * 1000,
    })
  ) {
    return errorResponse('Too many download attempts. Please try again shortly.', 429);
  }

  const token = request.nextUrl.searchParams.get('token')?.trim() ?? '';
  const orderId = token.length <= 200 ? verifyEbookAccessToken(token) : null;
  if (!orderId) return errorResponse('This download link is invalid.', 403);

  const supabase = createAdminClient();
  const { data: entitlement, error: entitlementError } = await supabase
    .from('ebook_entitlements')
    .select('revoked_at, expires_at')
    .eq('order_id', orderId)
    .eq('access_token_hash', hashEbookAccessToken(token))
    .maybeSingle();

  const isExpired =
    entitlement?.expires_at && new Date(entitlement.expires_at).getTime() <= Date.now();
  if (entitlementError || !entitlement || entitlement.revoked_at || isExpired) {
    return errorResponse('This download link is no longer available.', 403);
  }

  const { data: order, error: orderError } = await supabase
    .from('ebook_orders')
    .select('book_id, status')
    .eq('id', orderId)
    .maybeSingle();
  if (orderError || !order || order.status !== 'fulfilled') {
    return errorResponse('This purchase is not ready for download.', 409);
  }

  const { data: book, error: bookError } = await supabase
    .from('books')
    .select('slug, product_type, ebook_path')
    .eq('id', order.book_id)
    .maybeSingle();
  if (bookError || !book || book.product_type !== 'ebook' || !book.ebook_path) {
    return errorResponse('The eBook file is temporarily unavailable.', 404);
  }

  const extension = book.ebook_path.split('.').pop()?.toLowerCase();
  const fileName = `${book.slug}.${extension === 'pdf' ? 'pdf' : 'file'}`;
  const { data, error: signedUrlError } = await supabase.storage
    .from('ebooks')
    .createSignedUrl(book.ebook_path, 60, { download: fileName });

  if (signedUrlError || !data?.signedUrl) {
    return errorResponse('The download could not be prepared. Please try again.', 503);
  }

  const redirect = NextResponse.redirect(data.signedUrl, 303);
  redirect.headers.set('cache-control', 'no-store, max-age=0');
  redirect.headers.set('referrer-policy', 'no-referrer');
  return redirect;
}

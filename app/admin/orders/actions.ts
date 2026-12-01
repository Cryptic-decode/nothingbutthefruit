'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getEbookDownloadUrl } from '@/app/lib/commerce/ebook-access';
import { sendEbookDownloadEmail } from '@/app/lib/emailService';
import { createAdminClient } from '@/app/lib/supabase/admin';
import { requireAdmin } from '@/app/lib/supabase/auth';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function resendEbookDelivery(orderId: string, deliveryAttemptId: string): Promise<void> {
  await requireAdmin();
  if (!uuidPattern.test(orderId) || !uuidPattern.test(deliveryAttemptId)) {
    redirect('/admin/orders?error=invalid');
  }

  const supabase = createAdminClient();
  const { data: order, error: orderError } = await supabase
    .from('ebook_orders')
    .select('id, book_id, buyer_email, status')
    .eq('id', orderId)
    .maybeSingle();

  if (orderError || !order || order.status !== 'fulfilled' || !order.buyer_email) {
    redirect(`/admin/orders/${orderId}?error=resend`);
  }

  const [{ data: book, error: bookError }, { data: entitlement, error: entitlementError }] = await Promise.all([
    supabase.from('books').select('title').eq('id', order.book_id).maybeSingle(),
    supabase.from('ebook_entitlements').select('revoked_at, expires_at').eq('order_id', order.id).maybeSingle(),
  ]);
  const isExpired = entitlement?.expires_at && new Date(entitlement.expires_at).getTime() <= Date.now();

  if (bookError || !book || entitlementError || !entitlement || entitlement.revoked_at || isExpired) {
    redirect(`/admin/orders/${orderId}?error=resend`);
  }

  try {
    await sendEbookDownloadEmail({
      email: order.buyer_email,
      bookTitle: book.title,
      downloadUrl: getEbookDownloadUrl(order.id),
      orderId: order.id,
      deliveryAttemptId,
    });
  } catch (error) {
    console.error('[admin-order-resend] Delivery email failed', {
      orderId,
      message: error instanceof Error ? error.message : String(error),
    });
    redirect(`/admin/orders/${orderId}?error=resend`);
  }

  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`/admin/orders/${orderId}?resent=1`);
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ConfirmActionButton from '@/app/admin/components/ConfirmActionButton';
import {
  formatOrderAmount,
  formatOrderDateTime,
  orderStatusPresentation,
} from '@/app/lib/commerce/order-display';
import { createAdminClient } from '@/app/lib/supabase/admin';
import { requireAdmin } from '@/app/lib/supabase/auth';
import { resendEbookDelivery } from '../actions';

export const metadata: Metadata = { title: 'Order details' };

interface OrderDetailsPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; resent?: string }>;
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-stone-200 py-4 last:border-b-0 sm:grid sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-5">
      <dt className="text-sm font-semibold text-gray-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-gray-900 sm:mt-0">{value}</dd>
    </div>
  );
}

export default async function OrderDetailsPage({ params, searchParams }: OrderDetailsPageProps) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!uuidPattern.test(id)) notFound();

  const supabase = createAdminClient();
  const { data: order, error } = await supabase.from('ebook_orders').select('*').eq('id', id).maybeSingle();
  if (error || !order) notFound();

  const [{ data: book }, { data: entitlement }] = await Promise.all([
    supabase.from('books').select('title, slug, status').eq('id', order.book_id).maybeSingle(),
    supabase.from('ebook_entitlements').select('granted_at, revoked_at, expires_at').eq('order_id', order.id).maybeSingle(),
  ]);

  const statusDisplay = orderStatusPresentation[order.status];
  const entitlementExpired = Boolean(
    entitlement?.expires_at && new Date(entitlement.expires_at).getTime() <= Date.now()
  );
  const hasActiveAccess = Boolean(entitlement && !entitlement.revoked_at && !entitlementExpired);
  const canResend = order.status === 'fulfilled' && Boolean(order.buyer_email) && hasActiveAccess;
  const resendAction = resendEbookDelivery.bind(null, order.id, crypto.randomUUID());

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
      <Link href="/admin/orders" className="text-sm font-bold text-purple-700 hover:text-purple-900">← Back to orders</Link>

      <div className="mt-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-purple-700">Order #{order.id.slice(0, 8)}</p>
          <h1 className="mt-3 break-words font-playfair text-4xl font-semibold tracking-tight text-gray-950 sm:text-5xl">{book?.title ?? 'eBook order'}</h1>
        </div>
        <span className={`inline-flex w-fit rounded-full px-3 py-1.5 text-sm font-bold ${statusDisplay.className}`}>{statusDisplay.label}</span>
      </div>

      {query.resent === '1' && (
        <p role="status" className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          The secure download email was sent again to {order.buyer_email}.
        </p>
      )}
      {query.error && (
        <p role="alert" className="mt-8 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          We could not resend this download. Confirm that access is active and try again.
        </p>
      )}

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,0.7fr)]">
        <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="font-playfair text-3xl font-semibold text-gray-950">Order information</h2>
          <dl className="mt-5">
            <DetailRow label="Customer email" value={order.buyer_email ?? 'Not collected yet'} />
            <DetailRow label="Amount" value={formatOrderAmount(order.amount_total, order.currency)} />
            <DetailRow label="Created" value={formatOrderDateTime(order.created_at)} />
            <DetailRow label="Paid" value={order.paid_at ? formatOrderDateTime(order.paid_at) : 'Not confirmed'} />
            <DetailRow label="Delivered" value={order.fulfilled_at ? formatOrderDateTime(order.fulfilled_at) : 'Not delivered'} />
            <DetailRow label="Order ID" value={order.id} />
            <DetailRow label="Stripe payment" value={order.stripe_payment_intent_id ?? 'Not available'} />
            <DetailRow label="Checkout session" value={order.stripe_checkout_session_id ?? 'Not available'} />
          </dl>
        </section>

        <div className="space-y-6">
          <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-purple-700">Download access</p>
            <h2 className="mt-3 font-playfair text-2xl font-semibold text-gray-950">
              {hasActiveAccess
                ? 'Access is active'
                : entitlement?.revoked_at
                  ? 'Access was revoked'
                  : entitlementExpired
                    ? 'Access expired'
                    : 'Access not granted'}
            </h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">
              {hasActiveAccess
                ? 'The customer can use the private email link to request a fresh, short-lived download.'
                : 'No active download can be issued for this order.'}
            </p>

            {canResend && (
              <div className="mt-6">
                <ConfirmActionButton
                  action={resendAction}
                  title="Resend the download email?"
                  description={`A new delivery email will be sent to ${order.buyer_email}. The existing private download access will remain unchanged.`}
                  triggerLabel="Resend download email"
                  confirmLabel="Yes, resend email"
                  pendingLabel="Sending…"
                  triggerClassName="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-deep-purple px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-purple-900"
                />
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-purple-200 bg-purple-50 p-6">
            <h2 className="font-bold text-purple-950">Financial actions</h2>
            <p className="mt-2 text-sm leading-6 text-purple-900">
              Refunds and disputes are handled in Stripe. This dashboard will update automatically when Stripe sends the corresponding event.
            </p>
          </section>

          {book && (
            <Link href={`/admin/books/${order.book_id}`} className="inline-flex min-h-11 items-center justify-center rounded-full border-2 border-stone-300 px-5 py-2.5 text-sm font-bold text-gray-800 transition-colors hover:border-purple-700 hover:text-purple-700">View book record</Link>
          )}
        </div>
      </div>
    </div>
  );
}

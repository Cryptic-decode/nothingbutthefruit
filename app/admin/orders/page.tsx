import type { Metadata } from 'next';
import Link from 'next/link';
import {
  formatOrderAmount,
  formatOrderDate,
  orderStatusPresentation,
} from '@/app/lib/commerce/order-display';
import { createAdminClient } from '@/app/lib/supabase/admin';
import { requireAdmin } from '@/app/lib/supabase/auth';
import type { EbookOrderStatus } from '@/app/lib/supabase/database.types';
import OrderToolbar from './OrderToolbar';

export const metadata: Metadata = { title: 'Orders' };

interface OrdersPageProps {
  searchParams: Promise<{ error?: string; q?: string; status?: string }>;
}

const validStatuses = new Set<EbookOrderStatus>([
  'pending_checkout',
  'processing',
  'paid',
  'fulfilled',
  'cancelled',
  'expired',
  'payment_failed',
  'refunded',
  'disputed',
  'fulfillment_error',
]);

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  await requireAdmin();
  const { error: queryError, q: requestedQuery, status: requestedStatus } = await searchParams;
  const status = validStatuses.has(requestedStatus as EbookOrderStatus)
    ? (requestedStatus as EbookOrderStatus)
    : 'all';
  const searchQuery = (requestedQuery ?? '').trim().slice(0, 100);
  const supabase = createAdminClient();
  const { data: orders, error } = await supabase
    .from('ebook_orders')
    .select('id, book_id, buyer_email, amount_total, currency, status, created_at, paid_at')
    .order('created_at', { ascending: false })
    .limit(250);

  const bookIds = [...new Set((orders ?? []).map((order) => order.book_id))];
  const { data: books, error: booksError } = bookIds.length
    ? await supabase.from('books').select('id, title').in('id', bookIds)
    : { data: [], error: null };
  const bookTitles = new Map((books ?? []).map((book) => [book.id, book.title]));
  const normalizedQuery = searchQuery.toLocaleLowerCase();
  const visibleOrders = (orders ?? []).filter((order) => {
    const matchesStatus = status === 'all' || order.status === status;
    const matchesSearch =
      !normalizedQuery ||
      order.id.toLocaleLowerCase().includes(normalizedQuery) ||
      order.buyer_email?.toLocaleLowerCase().includes(normalizedQuery) ||
      bookTitles.get(order.book_id)?.toLocaleLowerCase().includes(normalizedQuery);

    return matchesStatus && matchesSearch;
  });
  const loadError = error || booksError;

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-purple-700">eBook sales</p>
        <h1 className="mt-3 font-playfair text-4xl font-semibold tracking-tight text-gray-950 sm:text-5xl">Orders</h1>
        <p className="mt-3 text-lg leading-8 text-gray-600">
          Review eBook payments and delivery status. Refunds and disputes remain managed securely in Stripe.
        </p>
      </div>

      {queryError && (
        <p role="alert" className="mt-8 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          We could not complete that order action. Please try again.
        </p>
      )}

      {!loadError && (orders?.length ?? 0) > 0 && (
        <OrderToolbar
          initialQuery={searchQuery}
          initialStatus={status}
          resultCount={visibleOrders.length}
          totalCount={orders?.length ?? 0}
        />
      )}

      {loadError ? (
        <div role="alert" className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
          <p className="font-bold">We couldn&apos;t load the eBook orders.</p>
          <p className="mt-1 text-sm">Refresh the page to try again.</p>
        </div>
      ) : visibleOrders.length ? (
        <div className="mt-8 overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
          <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.4fr)_1fr_0.8fr_0.8fr_auto] gap-4 border-b border-stone-200 bg-stone-50 px-6 py-3 text-xs font-bold uppercase tracking-wider text-gray-500 lg:grid">
            <span>Customer</span>
            <span>eBook</span>
            <span>Status</span>
            <span>Amount</span>
            <span>Date</span>
            <span className="sr-only">Actions</span>
          </div>
          <ul className="divide-y divide-stone-200">
            {visibleOrders.map((order) => {
              const statusDisplay = orderStatusPresentation[order.status];
              const orderDate = order.paid_at ?? order.created_at;

              return (
                <li key={order.id} className="grid gap-4 px-5 py-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.4fr)_1fr_0.8fr_0.8fr_auto] lg:items-center lg:px-6">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-gray-950">{order.buyer_email ?? 'Email not collected'}</p>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-gray-400">Order #{order.id.slice(0, 8)}</p>
                  </div>
                  <p className="min-w-0 truncate text-sm font-semibold text-gray-700">
                    <span className="mr-1 text-gray-500 lg:hidden">eBook:</span>
                    {bookTitles.get(order.book_id) ?? 'Book unavailable'}
                  </p>
                  <div>
                    <span className="mr-2 text-sm font-semibold text-gray-500 lg:hidden">Status:</span>
                    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${statusDisplay.className}`}>{statusDisplay.label}</span>
                  </div>
                  <p className="text-sm font-semibold text-gray-700">
                    <span className="mr-1 text-gray-500 lg:hidden">Amount:</span>
                    {formatOrderAmount(order.amount_total, order.currency)}
                  </p>
                  <time dateTime={orderDate} className="text-sm text-gray-600">
                    <span className="mr-1 font-semibold text-gray-500 lg:hidden">Date:</span>
                    {formatOrderDate(orderDate)}
                  </time>
                  <Link href={`/admin/orders/${order.id}`} className="inline-flex min-h-10 items-center justify-center rounded-full border-2 border-stone-300 px-4 py-2 text-sm font-bold text-gray-800 transition-colors hover:border-purple-700 hover:text-purple-700">View</Link>
                </li>
              );
            })}
          </ul>
          {(orders?.length ?? 0) === 250 && (
            <p className="border-t border-stone-200 bg-stone-50 px-6 py-3 text-xs text-gray-500">Showing the 250 most recent orders.</p>
          )}
        </div>
      ) : orders?.length ? (
        <div className="mt-8 rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center">
          <h2 className="font-playfair text-3xl font-semibold text-gray-950">No matching orders</h2>
          <p className="mx-auto mt-3 max-w-md leading-7 text-gray-600">Try another search or clear the filters to see all recent orders.</p>
          <Link href="/admin/orders" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full border-2 border-purple-700 px-5 py-2.5 text-sm font-bold text-purple-700 hover:bg-purple-50">Clear filters</Link>
        </div>
      ) : (
        <div className="mt-8 rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
          <h2 className="font-playfair text-3xl font-semibold text-gray-950">No eBook orders yet</h2>
          <p className="mx-auto mt-3 max-w-md leading-7 text-gray-600">Completed and attempted eBook checkouts will appear here automatically.</p>
          <Link href="/books?format=ebooks" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full border-2 border-purple-700 px-5 py-2.5 text-sm font-bold text-purple-700 hover:bg-purple-50">View eBook store</Link>
        </div>
      )}
    </div>
  );
}

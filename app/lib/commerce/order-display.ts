import type { EbookOrderStatus } from '@/app/lib/supabase/database.types';

export const orderStatusPresentation: Record<
  EbookOrderStatus,
  { label: string; className: string }
> = {
  pending_checkout: { label: 'Checkout started', className: 'bg-stone-200 text-stone-800' },
  processing: { label: 'Processing', className: 'bg-blue-100 text-blue-900' },
  paid: { label: 'Paid, delivery pending', className: 'bg-amber-100 text-amber-900' },
  fulfilled: { label: 'Delivered', className: 'bg-emerald-100 text-emerald-900' },
  cancelled: { label: 'Cancelled', className: 'bg-stone-200 text-stone-700' },
  expired: { label: 'Expired', className: 'bg-stone-200 text-stone-700' },
  payment_failed: { label: 'Payment failed', className: 'bg-red-100 text-red-900' },
  refunded: { label: 'Refunded', className: 'bg-purple-100 text-purple-900' },
  disputed: { label: 'Disputed', className: 'bg-red-100 text-red-900' },
  fulfillment_error: { label: 'Delivery failed', className: 'bg-red-100 text-red-900' },
};

export function formatOrderAmount(amount: number | null, currency: string): string {
  if (amount === null) return 'Not charged';

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}

export function formatOrderDate(value: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value));
}

export function formatOrderDateTime(value: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

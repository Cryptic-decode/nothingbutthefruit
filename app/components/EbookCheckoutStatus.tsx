'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type CheckoutState =
  | 'checking'
  | 'fulfilled'
  | 'failed'
  | 'delayed';

interface StatusResponse {
  status?: string;
  bookTitle?: string;
  downloadUrl?: string;
  error?: string;
}

const failedStatuses = new Set([
  'cancelled',
  'expired',
  'payment_failed',
  'refunded',
  'disputed',
  'fulfillment_error',
]);

export default function EbookCheckoutStatus({ sessionId }: { sessionId: string }) {
  const [state, setState] = useState<CheckoutState>('checking');
  const [bookTitle, setBookTitle] = useState('your eBook');
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;

    async function checkStatus() {
      attempts += 1;
      try {
        const response = await fetch(
          `/api/ebook-orders/status?session_id=${encodeURIComponent(sessionId)}`,
          { cache: 'no-store' }
        );
        const result = (await response.json()) as StatusResponse;
        if (!active) return;

        if (response.ok && result.bookTitle) setBookTitle(result.bookTitle);
        if (response.ok && result.status === 'fulfilled' && result.downloadUrl) {
          setDownloadUrl(result.downloadUrl);
          setState('fulfilled');
          return;
        }
        if (!response.ok || (result.status && failedStatuses.has(result.status))) {
          setState('failed');
          return;
        }
        if (attempts >= 40) {
          setState('delayed');
          return;
        }
        timer = setTimeout(checkStatus, 2500);
      } catch {
        if (!active) return;
        if (attempts >= 40) {
          setState('delayed');
          return;
        }
        timer = setTimeout(checkStatus, 2500);
      }
    }

    void checkStatus();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [sessionId]);

  if (state === 'fulfilled') {
    return (
      <div aria-live="polite">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-purple-700">
          Payment confirmed
        </p>
        <h1 className="mt-4 font-playfair text-4xl font-semibold text-gray-950 sm:text-5xl">
          Your eBook is ready
        </h1>
        <p className="mt-5 text-base leading-8 text-gray-600">
          Download <strong>{bookTitle}</strong> below. We also sent this secure
          download link to the email address used at checkout.
        </p>
        <a
          href={downloadUrl ?? '#'}
          className="mt-8 inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-orange-400 px-8 py-3 font-bold text-gray-950 shadow-sm transition-colors hover:bg-orange-500"
        >
          Download eBook
        </a>
      </div>
    );
  }

  const isDelayed = state === 'delayed';
  const isFailed = state === 'failed';

  return (
    <div aria-live="polite">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-purple-700">
        {isFailed ? 'Payment update' : 'Payment confirmation'}
      </p>
      <h1 className="mt-4 font-playfair text-4xl font-semibold text-gray-950 sm:text-5xl">
        {isFailed
          ? 'We could not complete delivery'
          : isDelayed
            ? 'Confirmation is taking longer than expected'
            : 'We’re confirming your payment'}
      </h1>
      <p className="mt-5 text-base leading-8 text-gray-600">
        {isFailed
          ? 'Your eBook was not released. Please check your Stripe payment result or contact us for help.'
          : isDelayed
            ? 'If your payment completed, keep this page and check your email. Your download will be sent as soon as Stripe confirms it.'
            : 'Please keep this page open. Your secure download will appear here automatically after Stripe confirms the payment.'}
      </p>
      {!isFailed && !isDelayed && (
        <div className="mx-auto mt-8 h-8 w-8 animate-spin rounded-full border-4 border-purple-100 border-t-purple-700" />
      )}
      <Link
        href="/books?format=ebooks"
        className="mt-8 inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full border-2 border-gray-300 px-7 py-3 font-bold text-gray-800 transition-colors hover:border-purple-700 hover:text-purple-700"
      >
        Back to eBooks
      </Link>
    </div>
  );
}

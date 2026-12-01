'use client';

import { useState } from 'react';

interface EbookCheckoutButtonProps {
  bookId: string;
  bookTitle: string;
  price: number;
  testMode?: boolean;
}

interface CheckoutResponse {
  code?: string;
  error?: string;
  url?: string;
}

function createPurchaseAttempt(): string {
  return crypto.randomUUID();
}

export default function EbookCheckoutButton({
  bookId,
  bookTitle,
  price,
  testMode = false,
}: EbookCheckoutButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  async function requestCheckout(purchaseAttemptId: string) {
    const response = await fetch('/api/ebook-checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ bookId, purchaseAttemptId }),
    });
    const result = (await response.json()) as CheckoutResponse;
    return { response, result };
  }

  async function startCheckout() {
    if (isLoading) return;

    setError('');
    setIsLoading(true);
    const storageKey = `nbtf:ebook-checkout:${bookId}`;

    try {
      let purchaseAttemptId =
        window.sessionStorage.getItem(storageKey) ?? createPurchaseAttempt();
      window.sessionStorage.setItem(storageKey, purchaseAttemptId);

      let checkout = await requestCheckout(purchaseAttemptId);

      if (checkout.result.code === 'checkout_ended') {
        purchaseAttemptId = createPurchaseAttempt();
        window.sessionStorage.setItem(storageKey, purchaseAttemptId);
        checkout = await requestCheckout(purchaseAttemptId);
      }

      if (!checkout.response.ok || !checkout.result.url) {
        throw new Error(
          checkout.result.error || 'We could not start checkout. Please try again.'
        );
      }

      window.location.assign(checkout.result.url);
    } catch (checkoutError) {
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : 'We could not start checkout. Please try again.'
      );
      setIsLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={startCheckout}
        disabled={isLoading}
        aria-describedby={error ? `checkout-error-${bookId}` : undefined}
        className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-full bg-brand-gold px-6 py-3 text-center font-bold text-brand-black shadow-md transition-[background-color,box-shadow,transform] hover:-translate-y-0.5 hover:bg-amber-500 hover:shadow-lg active:translate-y-0 disabled:cursor-wait disabled:opacity-70 disabled:transform-none"
      >
        {isLoading
          ? 'Opening secure checkout…'
          : `${testMode ? 'Test checkout' : 'Buy eBook'} — $${price.toFixed(2)}`}
      </button>

      <p className="mt-3 text-center text-xs leading-5 text-gray-500">
        {testMode
          ? 'Stripe test mode. No real payment will be taken.'
          : 'Secure payment is handled by Stripe.'}
      </p>

      {error && (
        <p
          id={`checkout-error-${bookId}`}
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
        >
          {error}
        </p>
      )}

      <span className="sr-only">Checkout for {bookTitle}</span>
    </div>
  );
}

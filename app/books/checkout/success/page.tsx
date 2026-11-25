import type { Metadata } from 'next';
import Link from 'next/link';
import Container from '@/app/components/ui/Container';

export const metadata: Metadata = {
  title: 'Checkout confirmation',
  robots: { index: false, follow: false },
};

export default function CheckoutSuccessPage() {
  return (
    <main className="min-h-[70vh] bg-[#faf7f2] py-20 sm:py-28">
      <Container>
        <div className="mx-auto max-w-2xl rounded-3xl border border-stone-200 bg-white p-7 text-center shadow-sm sm:p-12">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-purple-700">
            Payment confirmation
          </p>
          <h1 className="mt-4 font-playfair text-4xl font-semibold text-gray-950 sm:text-5xl">
            We&apos;re confirming your payment
          </h1>
          <p className="mt-5 text-base leading-8 text-gray-600">
            Secure delivery is not active yet. During this test phase, no eBook
            download will be released from this page.
          </p>
          <Link
            href="/books?format=ebooks"
            className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full bg-deep-purple px-7 py-3 font-bold text-white transition-colors hover:bg-purple-900"
          >
            Back to eBooks
          </Link>
        </div>
      </Container>
    </main>
  );
}

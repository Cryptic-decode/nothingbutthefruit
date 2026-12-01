import type { Metadata } from 'next';
import Link from 'next/link';
import Container from '@/app/components/ui/Container';
import EbookCheckoutStatus from '@/app/components/EbookCheckoutStatus';

export const metadata: Metadata = {
  title: 'Checkout confirmation',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

interface CheckoutSuccessPageProps {
  searchParams: Promise<{ session_id?: string }>;
}

const sessionIdPattern = /^cs_(test_|live_)?[A-Za-z0-9]+$/;

export default async function CheckoutSuccessPage({
  searchParams,
}: CheckoutSuccessPageProps) {
  const { session_id: sessionId = '' } = await searchParams;
  const isValidSession = sessionIdPattern.test(sessionId);

  return (
    <main className="min-h-[70vh] bg-[#faf7f2] py-20 sm:py-28">
      <Container>
        <div className="mx-auto max-w-2xl rounded-3xl border border-stone-200 bg-white p-7 text-center shadow-sm sm:p-12">
          {isValidSession ? (
            <EbookCheckoutStatus sessionId={sessionId} />
          ) : (
            <>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-purple-700">
                Checkout confirmation
              </p>
              <h1 className="mt-4 font-playfair text-4xl font-semibold text-gray-950 sm:text-5xl">
                This confirmation link is incomplete
              </h1>
              <p className="mt-5 text-base leading-8 text-gray-600">
                Return to the eBook collection and start checkout again. No download
                can be released without a valid Stripe confirmation.
              </p>
              <Link
                href="/books?format=ebooks"
                className="mt-8 inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-deep-purple px-7 py-3 font-bold text-white transition-colors hover:bg-purple-900"
              >
                Back to eBooks
              </Link>
            </>
          )}
        </div>
      </Container>
    </main>
  );
}

import Link from 'next/link';
import type { PublishedEbook } from '../lib/catalog';
import { entityIds, siteConfig } from '../lib/site';
import BookMockup from './BookMockup';
import EbookCheckoutButton from './EbookCheckoutButton';
import JsonLd from './JsonLd';
import ButtonLink from './ui/ButtonLink';
import Container from './ui/Container';

interface EbookDetailProps {
  book: PublishedEbook;
  checkoutMode: 'test' | 'live' | null;
}

export default function EbookDetail({ book, checkoutMode }: EbookDetailProps) {
  return (
    <div className="min-h-screen bg-white">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Book',
          '@id': `${siteConfig.url}/books/${book.slug}#book`,
          name: book.title,
          description: book.description,
          bookFormat: 'https://schema.org/EBook',
          author: { '@id': entityIds.author },
          publisher: { '@id': entityIds.organization },
          image: book.coverUrl,
          url: `${siteConfig.url}/books/${book.slug}`,
          offers: {
            '@type': 'Offer',
            price: book.price,
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
            url: `${siteConfig.url}/books/${book.slug}`,
          },
        }}
      />

      <section className="border-b border-stone-200 bg-[#faf7f2] py-6">
        <Container>
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-gray-600">
            <Link href="/books?format=ebooks" className="font-semibold text-purple-700 hover:text-purple-900">
              eBooks
            </Link>
            <span aria-hidden="true">/</span>
            <span className="truncate" aria-current="page">{book.title}</span>
          </nav>
        </Container>
      </section>

      <section className="relative overflow-hidden bg-[#faf7f2] pb-20 pt-10 lg:pb-24 lg:pt-14">
        <div className="absolute -left-36 top-28 h-80 w-80 rounded-full bg-brand-gold/10 blur-3xl" />
        <div className="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-purple-800/10 blur-3xl" />

        <Container className="relative">
          <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5 xl:col-span-4">
              <div className="relative mx-auto aspect-[3/4] w-full max-w-md rounded-[2rem] border border-stone-200 bg-white p-8 shadow-[0_24px_70px_rgba(54,35,18,0.10)] sm:p-10">
                <BookMockup
                  src={book.coverUrl}
                  alt={book.coverAlt}
                  priority
                  sizes="(max-width: 1024px) 80vw, 32vw"
                  className="h-full w-full"
                />
              </div>
            </div>

            <div className="lg:col-span-7 xl:col-span-5 xl:pt-4">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-purple-700">
                {book.category?.name ?? 'Digital edition'}
              </p>
              <h1 className="mt-4 font-playfair text-4xl font-semibold leading-[1.08] tracking-tight text-gray-950 sm:text-5xl">
                {book.title}
              </h1>
              <p className="mt-4 text-sm font-semibold text-gray-500">By Pastor Demetria Bass</p>
              <p className="mt-7 text-3xl font-bold text-gray-950">${book.price.toFixed(2)}</p>
              <p className="mt-6 text-base leading-8 text-gray-700">{book.description}</p>

              <div className="mt-8 border-t border-stone-200 pt-6">
                <p className="text-sm font-bold text-gray-950">Digital edition</p>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-gray-600">
                  <li>Read on any device that supports the supplied eBook format.</li>
                  <li>Payment is completed on Stripe&apos;s secure checkout page.</li>
                  <li>The downloadable file remains private and is never publicly exposed.</li>
                </ul>
              </div>
            </div>

            <aside className="lg:col-span-12 xl:col-span-3">
              <div className="rounded-[1.5rem] border border-stone-200 bg-white p-6 shadow-[0_18px_50px_rgba(54,35,18,0.09)] sm:p-8 xl:sticky xl:top-28">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-purple-700">
                  {checkoutMode === 'test' ? 'Sandbox checkout' : 'Secure checkout'}
                </p>
                <h2 className="mt-2 font-playfair text-3xl font-semibold text-gray-950">
                  Get the eBook
                </h2>
                <p className="mt-3 text-sm leading-6 text-gray-600">
                  Continue to Stripe to complete your order.
                </p>
                <p className="mt-6 text-3xl font-bold text-gray-950">
                  ${book.price.toFixed(2)}
                </p>

                {checkoutMode ? (
                  <div className="mt-6">
                    <EbookCheckoutButton
                      bookId={book.id}
                      bookTitle={book.title}
                      price={book.price}
                      testMode={checkoutMode === 'test'}
                    />
                  </div>
                ) : (
                  <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-bold text-amber-950">
                      Checkout is temporarily unavailable
                    </p>
                    <p className="mt-1 text-sm leading-6 text-amber-900">
                      Please contact us and we&apos;ll help with your order.
                    </p>
                    <ButtonLink href="/contact" variant="outline-dark" className="mt-4">
                      Contact us
                    </ButtonLink>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </Container>
      </section>
    </div>
  );
}

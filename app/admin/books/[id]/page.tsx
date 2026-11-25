import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/app/lib/supabase/auth';
import { createClient } from '@/app/lib/supabase/server';
import { getEbookCommerceSetup } from '@/app/lib/commerce/stripe-catalog';
import ConfirmActionButton from '../../components/ConfirmActionButton';
import BookForm from '../BookForm';
import BookSaveSuccessDialog from '../BookSaveSuccessDialog';
import {
  archiveBook,
  deleteBook,
  prepareEbookCheckout,
  restoreBook,
} from '../actions';
import { getBookCategories } from '../category-data';

export const metadata: Metadata = {
  title: 'Edit book',
};

interface EditBookPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    created?: string;
    checkout?: string;
    error?: string;
    restored?: string;
    saved?: string;
  }>;
}

export default async function EditBookPage({ params, searchParams }: EditBookPageProps) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;
  const supabase = await createClient();
  const [{ data: book, error }, categoryCatalog] = await Promise.all([
    supabase.from('books').select('*').eq('id', id).single(),
    getBookCategories(),
  ]);

  if (error || !book) notFound();

  const coverPreviewUrl = book.cover_path
    ? supabase.storage.from('book-covers').getPublicUrl(book.cover_path).data.publicUrl
    : null;
  const commerceSetup =
    book.product_type === 'ebook'
      ? await getEbookCommerceSetup(book.id)
      : null;

  const archiveAction = archiveBook.bind(null, book.id);
  const deleteAction = deleteBook.bind(null, book.id);
  const prepareCheckoutAction = prepareEbookCheckout.bind(null, book.id);
  const restoreAction = restoreBook.bind(null, book.id);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/admin/books" className="text-sm font-bold text-purple-700 hover:text-purple-900">
            ← Back to books
          </Link>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.24em] text-purple-700">Catalog</p>
          <h1 className="mt-3 font-playfair text-4xl font-semibold tracking-tight text-gray-950 sm:text-5xl">
            Edit book
          </h1>
        </div>
        <div className="flex flex-wrap gap-3 sm:justify-end sm:pt-8">
          {book.status === 'archived' ? (
            <ConfirmActionButton
              action={restoreAction}
              title="Restore this book as a draft?"
              description="It will return to the active catalog as a private draft. You can continue editing it before publishing it again."
              triggerLabel="Restore as draft"
              confirmLabel="Yes, restore it"
              pendingLabel="Restoring…"
              triggerClassName="inline-flex min-h-11 items-center justify-center rounded-full border-2 border-purple-700 px-5 py-2.5 text-sm font-bold text-purple-700 transition-colors hover:bg-purple-50 hover:text-purple-900"
            />
          ) : (
            <ConfirmActionButton
              action={archiveAction}
              title="Archive this book?"
              description="It will be removed from the published catalog, but its details and files will be kept so you can restore it later."
              triggerLabel="Archive book"
              confirmLabel="Yes, archive it"
              pendingLabel="Archiving…"
              triggerClassName="inline-flex min-h-11 items-center justify-center rounded-full border-2 border-stone-300 bg-white px-5 py-2.5 text-sm font-bold text-gray-800 transition-colors hover:border-purple-700 hover:bg-purple-50 hover:text-purple-800"
            />
          )}
          <ConfirmActionButton
            action={deleteAction}
            title="Permanently delete this book?"
            description="This will permanently remove the book, its cover, and its eBook file. This action cannot be undone. Archiving is the safer option if you may need it later."
            triggerLabel="Delete permanently"
            confirmLabel="Yes, delete it"
            pendingLabel="Deleting…"
            tone="danger"
            triggerClassName="inline-flex min-h-11 items-center justify-center rounded-full border-2 border-red-700 bg-red-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:border-red-800 hover:bg-red-800"
          />
        </div>
      </div>

      {query.created === '1' && (
        <BookSaveSuccessDialog
          slug={book.slug}
          status={book.status}
          title={book.title}
        />
      )}

      {query.saved === '1' && (
        <p role="status" className="mt-7 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          The book was saved successfully.
        </p>
      )}
      {query.restored === '1' && (
        <p role="status" className="mt-7 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          The book was restored as a draft.
        </p>
      )}
      {query.error && (
        <p role="alert" className="mt-7 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          We could not complete that action. Please try again.
        </p>
      )}
      {query.checkout === 'ready' && (
        <p role="status" className="mt-7 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Stripe test checkout is prepared for this eBook.
        </p>
      )}
      {query.checkout === 'error' && (
        <p role="alert" className="mt-7 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          We could not prepare Stripe test checkout. Check the server configuration and try again.
        </p>
      )}

      {commerceSetup && (
        <section className="mt-9 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-purple-700">
                Test payment setup
              </p>
              <h2 className="mt-2 font-playfair text-2xl font-semibold text-gray-950">
                Stripe Checkout
              </h2>
              {commerceSetup.status === 'unavailable' ? (
                <p className="mt-2 text-sm leading-6 text-red-700">
                  Add the server-only Supabase service-role key before preparing checkout.
                </p>
              ) : book.status !== 'published' ? (
                <p className="mt-2 text-sm leading-6 text-gray-600">
                  Publish this eBook before preparing its Stripe product and price.
                </p>
              ) : commerceSetup.status === 'active' ? (
                <p className="mt-2 text-sm leading-6 text-emerald-800">
                  The Stripe test product and current price are ready. Refresh the setup after changing the title, description, or price.
                </p>
              ) : (
                <p className="mt-2 text-sm leading-6 text-gray-600">
                  Create the Stripe test product and price for this published eBook.
                </p>
              )}
            </div>

            {commerceSetup.status !== 'unavailable' && book.status === 'published' && (
              <ConfirmActionButton
                action={prepareCheckoutAction}
                title={
                  commerceSetup.status === 'active'
                    ? 'Refresh this test checkout setup?'
                    : 'Prepare test checkout for this eBook?'
                }
                description="This updates the eBook’s product and current price in the connected Stripe test account. It does not enable customer purchasing yet."
                triggerLabel={
                  commerceSetup.status === 'active'
                    ? 'Refresh Stripe setup'
                    : 'Prepare Stripe checkout'
                }
                confirmLabel="Yes, prepare it"
                pendingLabel="Preparing…"
                triggerClassName="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border-2 border-purple-700 px-5 py-2.5 text-sm font-bold text-purple-700 transition-colors hover:bg-purple-50 hover:text-purple-900"
              />
            )}
          </div>
        </section>
      )}

      <div className="mt-9">
        {categoryCatalog.error ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
            <p className="font-bold">We couldn&apos;t load the book categories.</p>
            <p className="mt-1 text-sm">Refresh the page before editing this book.</p>
          </div>
        ) : (
          <BookForm
            book={book}
            categories={categoryCatalog.categories}
            coverPreviewUrl={coverPreviewUrl}
          />
        )}
      </div>
    </div>
  );
}

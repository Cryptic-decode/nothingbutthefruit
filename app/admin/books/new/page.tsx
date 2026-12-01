import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/app/lib/supabase/auth';
import BookForm from '../BookForm';
import EbookCheckoutPanel from '../EbookCheckoutPanel';
import { getBookCategories } from '../category-data';

export const metadata: Metadata = {
  title: 'Add a book',
};

export default async function NewBookPage() {
  await requireAdmin();
  const categoryCatalog = await getBookCategories();

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
      <Link href="/admin/books" className="text-sm font-bold text-purple-700 hover:text-purple-900">
        ← Back to books
      </Link>
      <div className="mt-6 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-purple-700">Catalog</p>
        <h1 className="mt-3 font-playfair text-4xl font-semibold tracking-tight text-gray-950 sm:text-5xl">
          Add a book
        </h1>
        <p className="mt-3 text-lg leading-8 text-gray-600">
          Save a draft now, then publish it when its details and files are complete.
        </p>
      </div>
      <div className="mt-9">
        {categoryCatalog.error ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
            <p className="font-bold">We couldn&apos;t load the book categories.</p>
            <p className="mt-1 text-sm">Refresh the page before creating this book.</p>
          </div>
        ) : (
          <BookForm
            categories={categoryCatalog.categories}
            paymentSetup={<EbookCheckoutPanel />}
          />
        )}
      </div>
    </div>
  );
}

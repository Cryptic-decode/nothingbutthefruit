import type { Metadata } from 'next';
import Link from 'next/link';
import ConfirmActionButton from '@/app/admin/components/ConfirmActionButton';
import { getBuiltInBookCategorySlugs } from '@/app/lib/books';
import { requireAdmin } from '@/app/lib/supabase/auth';
import { createClient } from '@/app/lib/supabase/server';
import { deleteBookCategory } from '../actions';

export const metadata: Metadata = {
  title: 'Book categories',
};

interface CategoriesPageProps {
  searchParams: Promise<{
    deleted?: string;
    error?: string;
  }>;
}

const errorMessages: Record<string, string> = {
  delete: 'We could not delete that category. Please try again.',
  'in-use': 'That category is still assigned to a book. Reassign those books before deleting it.',
  invalid: 'That category is invalid.',
  'not-found': 'That category could not be found. It may already have been deleted.',
  protected: 'That category belongs to the existing bookstore catalog and cannot be deleted here.',
};

export default async function CategoriesPage({ searchParams }: CategoriesPageProps) {
  await requireAdmin();
  const { deleted, error: queryError } = await searchParams;
  const supabase = await createClient();
  const [{ data: categories, error: categoriesError }, { data: books, error: booksError }] =
    await Promise.all([
      supabase.from('book_categories').select('id, name, slug').order('name'),
      supabase.from('books').select('category_id'),
    ]);

  const usageCounts = new Map<string, number>();
  for (const book of books ?? []) {
    if (!book.category_id) continue;
    usageCounts.set(book.category_id, (usageCounts.get(book.category_id) ?? 0) + 1);
  }

  const protectedSlugs = new Set(getBuiltInBookCategorySlugs());
  const loadError = categoriesError || booksError;

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
      <Link href="/admin/books" className="text-sm font-bold text-purple-700 hover:text-purple-900">
        ← Back to books
      </Link>

      <div className="mt-7">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-purple-700">Catalog</p>
        <h1 className="mt-3 font-playfair text-4xl font-semibold tracking-tight text-gray-950 sm:text-5xl">
          Book categories
        </h1>
        <p className="mt-3 max-w-2xl text-lg leading-8 text-gray-600">
          Categories are created from the book form. Unused custom categories can be deleted here.
        </p>
      </div>

      {deleted === '1' && (
        <p role="status" className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          The category was deleted.
        </p>
      )}
      {queryError && (
        <p role="alert" className="mt-8 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMessages[queryError] ?? errorMessages.delete}
        </p>
      )}

      {loadError ? (
        <div role="alert" className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
          <p className="font-bold">We couldn&apos;t load the categories.</p>
          <p className="mt-1 text-sm">Refresh the page to try again.</p>
        </div>
      ) : (categories?.length ?? 0) > 0 ? (
        <ul className="mt-8 divide-y divide-stone-200 overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
          {categories?.map((category) => {
            const usageCount = usageCounts.get(category.id) ?? 0;
            const isProtected = protectedSlugs.has(category.slug);

            return (
              <li key={category.id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold text-gray-950">{category.name}</h2>
                    {isProtected && (
                      <span className="rounded-full bg-purple-100 px-2.5 py-1 text-xs font-bold text-purple-800">
                        Built-in
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-gray-500">
                    {usageCount === 1 ? 'Used by 1 book' : `Used by ${usageCount} books`}
                  </p>
                </div>

                {isProtected ? (
                  <p className="text-sm font-semibold text-gray-500">Protected catalog category</p>
                ) : usageCount > 0 ? (
                  <p className="max-w-xs text-sm font-semibold text-gray-500 sm:text-right">
                    Reassign the {usageCount === 1 ? 'book' : 'books'} before deleting
                  </p>
                ) : (
                  <ConfirmActionButton
                    action={deleteBookCategory.bind(null, category.id)}
                    title={`Delete “${category.name}”?`}
                    description="This permanently removes the category from the dashboard. You can create it again later from a book form."
                    triggerLabel="Delete category"
                    confirmLabel="Yes, delete category"
                    pendingLabel="Deleting…"
                    tone="danger"
                    triggerClassName="inline-flex min-h-11 items-center justify-center rounded-full border-2 border-red-300 px-5 py-2.5 text-sm font-bold text-red-700 transition-colors hover:border-red-700 hover:bg-red-50"
                  />
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-8 rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center">
          <h2 className="font-playfair text-3xl font-semibold text-gray-950">No categories yet</h2>
          <p className="mx-auto mt-3 max-w-md leading-7 text-gray-600">
            Add a category while creating or editing a book.
          </p>
          <Link
            href="/admin/books/new"
            className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full bg-brand-gold px-6 py-3 font-bold text-brand-black shadow-md hover:bg-amber-500"
          >
            Add a book
          </Link>
        </div>
      )}
    </div>
  );
}

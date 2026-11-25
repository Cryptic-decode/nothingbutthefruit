'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/app/lib/supabase/auth';
import { createClient } from '@/app/lib/supabase/server';
import { getAllBooks, getBuiltInBookCategorySlugs } from '@/app/lib/books';
import { prepareEbookCommerce } from '@/app/lib/commerce/stripe-catalog';
import type {
  BookProductType,
  BookPublicationStatus,
  Database,
} from '@/app/lib/supabase/database.types';

type BookUpdate = Database['public']['Tables']['books']['Update'];

export interface SaveBookResult {
  id?: string;
  message: string;
  status: 'error' | 'success';
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === 'string' ? value.trim() : '';
}

function readStoragePath(formData: FormData, field: string): string | null {
  const value = readText(formData, field);
  if (!value) return null;
  if (value.length > 500 || value.startsWith('/') || value.includes('..')) return null;
  return value;
}

function parsePriceInCents(value: string): number | null {
  if (!value) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return Number.NaN;
  const cents = Math.round(Number(value) * 100);
  return Number.isSafeInteger(cents) ? cents : Number.NaN;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 160)
      .replace(/-+$/g, '') || 'book'
  );
}

async function resolveCategoryId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  categoryId: string,
  newCategoryName: string
): Promise<{ categoryId: string | null; error?: string }> {
  if (newCategoryName) {
    if (newCategoryName.length > 80) {
      return { categoryId: null, error: 'Enter a category name of 80 characters or fewer.' };
    }

    const categorySlug = slugify(newCategoryName);
    if (categorySlug === 'book' && !/[a-z0-9]/i.test(newCategoryName)) {
      return { categoryId: null, error: 'Enter a category name using letters or numbers.' };
    }

    const { data: existing } = await supabase
      .from('book_categories')
      .select('id')
      .eq('slug', categorySlug)
      .maybeSingle();

    if (existing) return { categoryId: existing.id };

    const { data: created, error } = await supabase
      .from('book_categories')
      .insert({ name: newCategoryName, slug: categorySlug })
      .select('id')
      .single();

    if (!error && created) return { categoryId: created.id };

    if (error?.code === '23505') {
      const { data: concurrentCategory } = await supabase
        .from('book_categories')
        .select('id')
        .eq('slug', categorySlug)
        .maybeSingle();

      if (concurrentCategory) return { categoryId: concurrentCategory.id };
    }

    return { categoryId: null, error: 'We could not create that category. Please try again.' };
  }

  if (!categoryId) return { categoryId: null };
  if (!uuidPattern.test(categoryId)) {
    return { categoryId: null, error: 'Select a valid book category.' };
  }

  const { data: category, error } = await supabase
    .from('book_categories')
    .select('id')
    .eq('id', categoryId)
    .maybeSingle();

  return error || !category
    ? { categoryId: null, error: 'Select a valid book category.' }
    : { categoryId: category.id };
}

async function createAvailableSlug(
  supabase: Awaited<ReturnType<typeof createClient>>,
  title: string,
  productType: BookProductType
): Promise<string> {
  const requestedBase = slugify(title);
  const reservedSlugs = new Set(getAllBooks().map((book) => book.slug));
  const baseSlug = reservedSlugs.has(requestedBase)
    ? `${requestedBase.slice(0, 153)}-${productType}`
    : requestedBase;
  const { data } = await supabase
    .from('books')
    .select('slug')
    .like('slug', `${baseSlug}%`)
    .limit(100);
  const usedSlugs = new Set((data ?? []).map((book) => book.slug));

  if (!usedSlugs.has(baseSlug)) return baseSlug;

  for (let suffix = 2; suffix <= 101; suffix += 1) {
    const candidate = `${baseSlug.slice(0, 156)}-${suffix}`;
    if (!usedSlugs.has(candidate)) return candidate;
  }

  return `${baseSlug.slice(0, 151)}-${crypto.randomUUID().slice(0, 8)}`;
}

function revalidateBookRoutes(id?: string) {
  revalidatePath('/admin');
  revalidatePath('/admin/books');
  if (id) revalidatePath(`/admin/books/${id}`);
  revalidatePath('/books');
  revalidatePath('/books/[slug]', 'page');
  revalidatePath('/books/bulk-order');
  revalidatePath('/sitemap.xml');
}

export async function deleteBookCategory(id: string): Promise<void> {
  await requireAdmin();
  if (!uuidPattern.test(id)) redirect('/admin/books/categories?error=invalid');

  const supabase = await createClient();
  const { data: category, error: categoryError } = await supabase
    .from('book_categories')
    .select('id, slug')
    .eq('id', id)
    .maybeSingle();

  if (categoryError || !category) {
    redirect('/admin/books/categories?error=not-found');
  }

  if (getBuiltInBookCategorySlugs().includes(category.slug)) {
    redirect('/admin/books/categories?error=protected');
  }

  const { count, error: usageError } = await supabase
    .from('books')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', category.id);

  if (usageError) redirect('/admin/books/categories?error=delete');
  if ((count ?? 0) > 0) redirect('/admin/books/categories?error=in-use');

  const { error: deleteError } = await supabase
    .from('book_categories')
    .delete()
    .eq('id', category.id);

  if (deleteError) {
    const reason = deleteError.code === '23503' ? 'in-use' : 'delete';
    redirect(`/admin/books/categories?error=${reason}`);
  }

  revalidatePath('/admin/books/categories');
  revalidatePath('/admin/books/new');
  revalidatePath('/admin/books/[id]', 'page');
  revalidatePath('/books');
  revalidatePath('/books/[slug]', 'page');
  redirect('/admin/books/categories?deleted=1');
}

export async function prepareEbookCheckout(id: string): Promise<void> {
  await requireAdmin();
  if (!uuidPattern.test(id)) redirect('/admin/books?error=invalid');

  try {
    await prepareEbookCommerce(id);
  } catch (error) {
    console.error('[admin-ebook-checkout] Setup failed', {
      bookId: id,
      message: error instanceof Error ? error.message : String(error),
    });
    redirect(`/admin/books/${id}?checkout=error`);
  }

  revalidatePath(`/admin/books/${id}`);
  redirect(`/admin/books/${id}?checkout=ready`);
}

export async function saveBook(formData: FormData): Promise<SaveBookResult> {
  const admin = await requireAdmin();
  const supabase = await createClient();
  const id = readText(formData, 'id');
  const title = readText(formData, 'title');
  const description = readText(formData, 'description');
  const coverAlt = readText(formData, 'cover_alt');
  const coverPath = readStoragePath(formData, 'cover_path');
  const requestedEbookPath = readStoragePath(formData, 'ebook_path');
  const priceCents = parsePriceInCents(readText(formData, 'price'));
  const productType = readText(formData, 'product_type') as BookProductType;
  const status = readText(formData, 'status') as BookPublicationStatus;
  const requestedCategoryId = readText(formData, 'category_id');
  const newCategoryName = readText(formData, 'new_category_name').replace(/\s+/g, ' ');

  if (id && !uuidPattern.test(id)) {
    return { status: 'error', message: 'This book record is invalid.' };
  }

  if (!title || title.length > 180) {
    return { status: 'error', message: 'Enter a title of 180 characters or fewer.' };
  }

  if (!['physical', 'ebook'].includes(productType)) {
    return { status: 'error', message: 'Select a valid book format.' };
  }

  if (!['draft', 'published'].includes(status)) {
    return { status: 'error', message: 'Select draft or published status.' };
  }

  if (Number.isNaN(priceCents) || (priceCents !== null && priceCents < 0)) {
    return { status: 'error', message: 'Enter a valid price with no more than two decimal places.' };
  }

  if (description.length > 5000 || coverAlt.length > 180) {
    return { status: 'error', message: 'The description or cover description is too long.' };
  }

  const ebookPath = productType === 'ebook' ? requestedEbookPath : null;

  if (status === 'published') {
    const missing = [
      !description && 'description',
      !requestedCategoryId && !newCategoryName && 'category',
      (!priceCents || priceCents <= 0) && 'price',
      !coverPath && 'cover image',
      productType === 'ebook' && !ebookPath && 'eBook file',
    ].filter(Boolean);

    if (missing.length > 0) {
      return {
        status: 'error',
        message: `Add the ${missing.join(', ')} before publishing.`,
      };
    }
  }

  const resolvedCategory = await resolveCategoryId(
    supabase,
    requestedCategoryId,
    newCategoryName
  );
  if (resolvedCategory.error) {
    return { status: 'error', message: resolvedCategory.error };
  }

  let existingPublishedAt: string | null = null;
  let slug: string;
  if (id) {
    const { data: existing, error: existingError } = await supabase
      .from('books')
      .select('published_at, slug')
      .eq('id', id)
      .single();

    if (existingError || !existing) {
      return { status: 'error', message: 'We could not find this book.' };
    }
    existingPublishedAt = existing.published_at;
    slug = existing.slug;
  } else {
    slug = await createAvailableSlug(supabase, title, productType);
  }

  if (!slugPattern.test(slug)) {
    return { status: 'error', message: 'We could not create a valid store URL.' };
  }

  const values: BookUpdate = {
    product_type: productType,
    status,
    title,
    slug,
    description,
    price_cents: priceCents,
    cover_path: coverPath,
    cover_alt: coverAlt,
    ebook_path: ebookPath,
    category_id: resolvedCategory.categoryId,
    published_at:
      status === 'published' ? existingPublishedAt ?? new Date().toISOString() : null,
  };

  let result = id
    ? await supabase.from('books').update(values).eq('id', id).select('id').single()
    : await supabase
        .from('books')
        .insert({ ...values, title, slug, created_by: admin.userId })
        .select('id')
        .single();

  if (!id && result.error?.code === '23505') {
    slug = await createAvailableSlug(supabase, title, productType);
    result = await supabase
      .from('books')
      .insert({ ...values, title, slug, created_by: admin.userId })
      .select('id')
      .single();
  }

  if (result.error) {
    return {
      status: 'error',
      message:
        result.error.code === '23505'
          ? 'We could not reserve a store URL. Please try saving again.'
          : 'We could not save the book. Please review the details and try again.',
    };
  }

  revalidateBookRoutes(result.data.id);
  return {
    status: 'success',
    id: result.data.id,
    message: status === 'published' ? 'Book published.' : 'Draft saved.',
  };
}

export async function archiveBook(id: string): Promise<void> {
  await requireAdmin();
  if (!uuidPattern.test(id)) redirect('/admin/books?error=invalid');

  const supabase = await createClient();
  const { error } = await supabase
    .from('books')
    .update({ status: 'archived', published_at: null })
    .eq('id', id);

  if (error) redirect(`/admin/books/${id}?error=archive`);
  revalidateBookRoutes(id);
  redirect('/admin/books?archived=1');
}

export async function restoreBook(id: string): Promise<void> {
  await requireAdmin();
  if (!uuidPattern.test(id)) redirect('/admin/books?error=invalid');

  const supabase = await createClient();
  const { error } = await supabase
    .from('books')
    .update({ status: 'draft', published_at: null })
    .eq('id', id);

  if (error) redirect(`/admin/books/${id}?error=restore`);
  revalidateBookRoutes(id);
  redirect(`/admin/books/${id}?restored=1`);
}

export async function deleteBook(id: string): Promise<void> {
  await requireAdmin();
  if (!uuidPattern.test(id)) redirect('/admin/books?error=invalid');

  const supabase = await createClient();
  const { data: book, error: bookError } = await supabase
    .from('books')
    .select('cover_path, ebook_path')
    .eq('id', id)
    .single();

  if (bookError || !book) redirect(`/admin/books/${id}?error=delete`);

  const { error: deleteError } = await supabase.from('books').delete().eq('id', id);
  if (deleteError) redirect(`/admin/books/${id}?error=delete`);

  const fileRemovals = [
    book.cover_path
      ? supabase.storage.from('book-covers').remove([book.cover_path])
      : Promise.resolve(null),
    book.ebook_path
      ? supabase.storage.from('ebooks').remove([book.ebook_path])
      : Promise.resolve(null),
  ];

  // The catalog record is authoritative. A storage cleanup failure should not
  // make a successfully deleted book appear to still exist in the dashboard.
  await Promise.allSettled(fileRemovals);

  revalidateBookRoutes(id);
  redirect('/admin/books?deleted=1');
}

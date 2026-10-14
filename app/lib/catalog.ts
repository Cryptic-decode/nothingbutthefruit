import { createClient } from '@supabase/supabase-js';
import { cache } from 'react';
import type { Book } from './books';
import type { BookProductType, Database } from './supabase/database.types';
import { getSupabaseEnvironment } from './supabase/env';

export interface PublishedBook {
  id: string;
  productType: BookProductType;
  slug: string;
  title: string;
  description: string;
  price: number;
  coverUrl: string;
  coverAlt: string;
  publishedAt: string | null;
  category: PublishedBookCategory | null;
}

export interface PublishedBookCategory {
  id: string;
  name: string;
  slug: string;
}

export type PublishedEbook = PublishedBook;

export interface PublishedCatalogResult {
  books: PublishedBook[];
  error: boolean;
}

const catalogColumns =
  'id, product_type, slug, title, description, price_cents, cover_path, cover_alt, published_at, category_id';
const catalogTimeoutMs = 8000;

function createPublicClient() {
  const { supabaseUrl, supabasePublishableKey } = getSupabaseEnvironment();

  return createClient<Database>(supabaseUrl, supabasePublishableKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function toPublishedBook(
  supabase: ReturnType<typeof createPublicClient>,
  book: {
    id: string;
    product_type: BookProductType;
    slug: string;
    title: string;
    description: string;
    price_cents: number | null;
    cover_path: string | null;
    cover_alt: string;
    published_at: string | null;
    category_id: string | null;
  },
  categories: Map<string, PublishedBookCategory>
): PublishedBook | null {
  if (book.price_cents === null || !book.cover_path) return null;

  const { data } = supabase.storage.from('book-covers').getPublicUrl(book.cover_path);

  return {
    id: book.id,
    productType: book.product_type,
    slug: book.slug,
    title: book.title,
    description: book.description,
    price: book.price_cents / 100,
    coverUrl: data.publicUrl,
    coverAlt: book.cover_alt || `Cover of ${book.title}`,
    publishedAt: book.published_at,
    category: book.category_id ? categories.get(book.category_id) ?? null : null,
  };
}

async function getCategoryMap(
  supabase: ReturnType<typeof createPublicClient>,
  categoryIds: Array<string | null>
): Promise<Map<string, PublishedBookCategory>> {
  const ids = [...new Set(categoryIds.filter((id): id is string => Boolean(id)))];
  if (ids.length === 0) return new Map();

  const { data, error } = await supabase
    .from('book_categories')
    .select('id, name, slug')
    .in('id', ids)
    .abortSignal(AbortSignal.timeout(catalogTimeoutMs));

  if (error) return new Map();
  return new Map((data ?? []).map((category) => [category.id, category]));
}

async function getPublishedBooksByType(
  productType: BookProductType
): Promise<PublishedCatalogResult> {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from('books')
      .select(catalogColumns)
      .eq('product_type', productType)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .abortSignal(AbortSignal.timeout(catalogTimeoutMs));

    if (error) return { books: [], error: true };

    const categories = await getCategoryMap(
      supabase,
      (data ?? []).map((book) => book.category_id)
    );

    return {
      books: (data ?? [])
        .map((book) => toPublishedBook(supabase, book, categories))
        .filter((book): book is PublishedBook => book !== null),
      error: false,
    };
  } catch {
    return { books: [], error: true };
  }
}

async function getPublishedBookBySlugAndType(
  slug: string,
  productType?: BookProductType
): Promise<PublishedBook | null> {
  const supabase = createPublicClient();
  let query = supabase
    .from('books')
    .select(catalogColumns)
    .eq('status', 'published')
    .eq('slug', slug);

  if (productType) query = query.eq('product_type', productType);

  const { data, error } = await query
    .abortSignal(AbortSignal.timeout(catalogTimeoutMs))
    .maybeSingle();

  if (error) throw new Error('Unable to load the published book catalog.');
  if (!data) return null;

  const categories = await getCategoryMap(supabase, [data.category_id]);
  return toPublishedBook(supabase, data, categories);
}

export const getPublishedEbooks = cache(() => getPublishedBooksByType('ebook'));

export const getPublishedPhysicalBooks = cache(() =>
  getPublishedBooksByType('physical')
);

export const getPublishedBookBySlug = cache((slug: string) =>
  getPublishedBookBySlugAndType(slug)
);

export const getPublishedPhysicalBookBySlug = cache((slug: string) =>
  getPublishedBookBySlugAndType(slug, 'physical')
);

export function toStorefrontPhysicalBook(book: PublishedBook): Book {
  return {
    slug: book.slug,
    title: book.title,
    price: book.price,
    description: book.description,
    highlights: [],
    coverImage: book.coverUrl,
    coverAlt: book.coverAlt,
    coverAspect: 'portrait',
    relatedSlugs: [],
    isBundle: false,
    category: book.category
      ? { slug: book.category.slug, name: book.category.name }
      : undefined,
  };
}

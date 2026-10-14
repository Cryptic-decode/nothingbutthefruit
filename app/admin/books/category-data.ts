import 'server-only';
import { createClient } from '@/app/lib/supabase/server';
import type { BookCategoryOption } from './BookCategoryField';

interface BookCategoriesResult {
  categories: BookCategoryOption[];
  error: boolean;
}

export async function getBookCategories(): Promise<BookCategoriesResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('book_categories')
    .select('id, name, slug')
    .order('name');

  return {
    categories: data ?? [],
    error: Boolean(error),
  };
}

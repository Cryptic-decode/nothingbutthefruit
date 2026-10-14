'use client';

import { useMemo, useState } from 'react';
import type { PublishedEbook } from '../lib/catalog';
import BookCategoryTabs from './BookCategoryTabs';
import EbookCard from './EbookCard';

interface EbookStorefrontProps {
  books: PublishedEbook[];
}

export default function EbookStorefront({ books }: EbookStorefrontProps) {
  const [activeCategory, setActiveCategory] = useState('all');
  const categories = useMemo(() => {
    const uniqueCategories = new Map<string, string>();
    books.forEach((book) => {
      if (book.category && !uniqueCategories.has(book.category.slug)) {
        uniqueCategories.set(book.category.slug, book.category.name);
      }
    });
    return [...uniqueCategories].map(([slug, name]) => ({ slug, name }));
  }, [books]);
  const visibleBooks = useMemo(
    () =>
      activeCategory === 'all'
        ? books
        : books.filter((book) => book.category?.slug === activeCategory),
    [activeCategory, books]
  );

  return (
    <div>
      {categories.length > 0 && (
        <BookCategoryTabs
          activeCategory={activeCategory}
          categories={categories}
          onChange={setActiveCategory}
        />
      )}
      <div className={categories.length > 0 ? 'mt-8' : ''}>
        <p className="text-sm font-semibold text-gray-600" aria-live="polite">
          {visibleBooks.length} {visibleBooks.length === 1 ? 'eBook' : 'eBooks'}
        </p>
        <div className="mt-6 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {visibleBooks.map((book) => (
            <EbookCard key={book.id} book={book} />
          ))}
        </div>
      </div>
    </div>
  );
}

'use client';

import { useMemo, useState } from 'react';
import BookCard from './BookCard';
import BookCategoryTabs from './BookCategoryTabs';
import { getBookCategory, type Book } from '../lib/books';

interface BookStorefrontProps {
  books: Book[];
}

export default function BookStorefront({ books }: BookStorefrontProps) {
  const [activeCategory, setActiveCategory] = useState('all');

  const categories = useMemo(() => {
    const uniqueCategories = new Map<string, string>();
    books.forEach((book) => {
      const category = getBookCategory(book);
      if (category && !uniqueCategories.has(category.slug)) {
        uniqueCategories.set(category.slug, category.name);
      }
    });
    return [...uniqueCategories].map(([slug, name]) => ({ slug, name }));
  }, [books]);

  const visibleBooks = useMemo(
    () =>
      activeCategory === 'all'
        ? books
        : books.filter((book) => getBookCategory(book)?.slug === activeCategory),
    [activeCategory, books]
  );

  return (
    <div>
      <BookCategoryTabs
        activeCategory={activeCategory}
        categories={categories}
        onChange={setActiveCategory}
      />

      <div className="mt-8 flex items-baseline justify-between gap-4">
        <p className="text-sm font-semibold text-gray-600" aria-live="polite">
          {visibleBooks.length} {visibleBooks.length === 1 ? 'book' : 'books'}
        </p>
        <p className="hidden text-sm text-gray-500 sm:block">
          Select a book to view details and place an order.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
        {visibleBooks.map((book) => (
          <BookCard key={book.slug} book={book} />
        ))}
      </div>
    </div>
  );
}

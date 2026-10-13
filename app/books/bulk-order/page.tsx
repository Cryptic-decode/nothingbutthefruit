import BulkOrderForm from './BulkOrderForm';
import { getAllBooks } from '../../lib/books';
import {
  getPublishedPhysicalBooks,
  toStorefrontPhysicalBook,
} from '../../lib/catalog';

export const revalidate = 3600;

export default async function BulkOrderPage() {
  const managedCatalog = await getPublishedPhysicalBooks();
  const catalogBooks = [
    ...getAllBooks(),
    ...managedCatalog.books.map(toStorefrontPhysicalBook),
  ];

  return <BulkOrderForm catalogBooks={catalogBooks} />;
}

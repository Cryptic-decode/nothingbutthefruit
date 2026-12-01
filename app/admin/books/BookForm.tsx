'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, type ReactNode, useId, useRef, useState } from 'react';
import SelectField, { type SelectValue } from '@/app/components/ui/SelectField';
import { createClient } from '@/app/lib/supabase/client';
import type {
  BookProductType,
  BookPublicationStatus,
  Database,
} from '@/app/lib/supabase/database.types';
import BookCategoryField, { type BookCategoryOption } from './BookCategoryField';
import BookFileField from './BookFileField';
import { saveBook } from './actions';

type BookRow = Database['public']['Tables']['books']['Row'];

interface BookFormProps {
  book?: BookRow;
  categories: BookCategoryOption[];
  coverPreviewUrl?: string | null;
  paymentSetup?: ReactNode;
}

const productOptions = [
  { value: 'ebook', label: 'eBook' },
  { value: 'physical', label: 'Physical book' },
] as const;

const statusOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
] as const;

const fieldClassName =
  'min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-gray-950 shadow-sm transition-colors placeholder:text-gray-400 hover:border-stone-400 focus:border-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-200';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function safeFileName(value: string): string {
  const extensionIndex = value.lastIndexOf('.');
  const extension = extensionIndex >= 0 ? value.slice(extensionIndex).toLowerCase() : '';
  const base = extensionIndex >= 0 ? value.slice(0, extensionIndex) : value;
  const safeBase = slugify(base).slice(0, 80) || 'file';
  return `${safeBase}${extension}`;
}

function fileNameFromPath(path: string | null): string | null {
  return path?.split('/').pop() ?? null;
}

interface StatusConfirmation {
  confirmLabel: string;
  description: string;
  title: string;
}

function getStatusConfirmation(
  currentStatus: BookPublicationStatus | undefined,
  nextStatus: Exclude<BookPublicationStatus, 'archived'>
): StatusConfirmation | null {
  if (nextStatus === 'published' && currentStatus !== 'published') {
    return {
      title: 'Publish this book?',
      description:
        'It will become visible in the customer bookstore as soon as the save is complete.',
      confirmLabel: 'Yes, publish it',
    };
  }

  if (currentStatus === 'archived') {
    return {
      title: 'Restore this book as a draft?',
      description:
        'Saving will return it to the active catalog as a private draft. It will not appear in the customer bookstore until you publish it again.',
      confirmLabel: 'Yes, restore and save',
    };
  }

  if (currentStatus === 'published' && nextStatus === 'draft') {
    return {
      title: 'Move this book back to draft?',
      description:
        'It will be removed from the customer bookstore and remain available privately in the dashboard.',
      confirmLabel: 'Yes, move to draft',
    };
  }

  return null;
}

export default function BookForm({
  book,
  categories,
  coverPreviewUrl,
  paymentSetup,
}: BookFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const statusDialogRef = useRef<HTMLDialogElement>(null);
  const statusConfirmedRef = useRef(false);
  const statusDialogTitleId = useId();
  const statusDialogDescriptionId = useId();
  const [title, setTitle] = useState(book?.title ?? '');
  const [productType, setProductType] = useState<BookProductType>(
    book?.product_type ?? 'ebook'
  );
  const [status, setStatus] = useState<Exclude<BookPublicationStatus, 'archived'>>(
    book?.status === 'published' ? 'published' : 'draft'
  );
  const [categoryId, setCategoryId] = useState<string | null>(book?.category_id ?? null);
  const [newCategoryName, setNewCategoryName] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const storeSlug = book?.slug ?? slugify(title);
  const statusConfirmation = getStatusConfirmation(book?.status, status);

  async function uploadFile(
    bucket: 'book-covers' | 'ebooks',
    file: File,
    folder: string
  ): Promise<string> {
    const supabase = createClient();
    const path = `${folder}/${Date.now()}-${safeFileName(file.name)}`;
    const { data, error } = await supabase.storage.from(bucket).upload(path, file, {
      cacheControl: '3600',
      contentType: file.type || undefined,
      upsert: false,
    });

    if (error) throw new Error(error.message);
    return data.path;
  }

  async function removeFile(bucket: 'book-covers' | 'ebooks', path: string | null) {
    if (!path) return;
    const supabase = createClient();
    await supabase.storage.from(bucket).remove([path]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (statusConfirmation && !statusConfirmedRef.current) {
      statusDialogRef.current?.showModal();
      return;
    }

    statusConfirmedRef.current = false;
    setMessage('');
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const coverFile = formData.get('cover_file');
    const ebookFile = formData.get('ebook_file');
    const uploaded: Array<{ bucket: 'book-covers' | 'ebooks'; path: string }> = [];
    const folder = book?.id ?? crypto.randomUUID();

    try {
      if (coverFile instanceof File && coverFile.size > 0) {
        if (coverFile.size > 10 * 1024 * 1024) {
          throw new Error('The cover image must be 10 MB or smaller.');
        }
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(coverFile.type)) {
          throw new Error('Use a JPG, PNG, or WebP cover image.');
        }
        const path = await uploadFile('book-covers', coverFile, folder);
        uploaded.push({ bucket: 'book-covers', path });
        formData.set('cover_path', path);
      }

      if (productType === 'ebook' && ebookFile instanceof File && ebookFile.size > 0) {
        if (ebookFile.size > 100 * 1024 * 1024) {
          throw new Error('The eBook file must be 100 MB or smaller.');
        }
        const allowedEbookTypes = ['application/pdf', 'application/epub+zip'];
        const hasAllowedExtension = /\.(pdf|epub)$/i.test(ebookFile.name);
        if (!allowedEbookTypes.includes(ebookFile.type) && !hasAllowedExtension) {
          throw new Error('Use a PDF or EPUB eBook file.');
        }
        const path = await uploadFile('ebooks', ebookFile, folder);
        uploaded.push({ bucket: 'ebooks', path });
        formData.set('ebook_path', path);
      }

      formData.set('product_type', productType);
      formData.set('status', status);
      formData.set('category_id', newCategoryName ? '' : categoryId ?? '');
      formData.set('new_category_name', newCategoryName ?? '');
      if (productType === 'physical') formData.set('ebook_path', '');

      // Files are uploaded directly to Supabase. Send only their storage paths
      // and the remaining book metadata through the Server Action.
      formData.delete('cover_file');
      formData.delete('ebook_file');

      const result = await saveBook(formData);

      if (result.status === 'error' || !result.id) {
        await Promise.all(uploaded.map((file) => removeFile(file.bucket, file.path)));
        setMessage(result.message);
        return;
      }

      const newCoverPath = formData.get('cover_path');
      const newEbookPath = formData.get('ebook_path');
      const cleanup: Array<Promise<void>> = [];

      if (
        book?.cover_path &&
        typeof newCoverPath === 'string' &&
        newCoverPath !== book.cover_path
      ) {
        cleanup.push(removeFile('book-covers', book.cover_path));
      }

      if (
        book?.ebook_path &&
        (productType === 'physical' ||
          (typeof newEbookPath === 'string' && newEbookPath !== book.ebook_path))
      ) {
        cleanup.push(removeFile('ebooks', book.ebook_path));
      }

      await Promise.all(cleanup);
      const successState = book ? 'saved=1' : 'created=1';
      router.push(`/admin/books/${result.id}?${successState}`);
      router.refresh();
    } catch (error) {
      await Promise.all(uploaded.map((file) => removeFile(file.bucket, file.path)));
      setMessage(error instanceof Error ? error.message : 'We could not save the book.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleProductChange(value: SelectValue | null) {
    if (value === 'ebook' || value === 'physical') setProductType(value);
  }

  function handleStatusChange(value: SelectValue | null) {
    if (value === 'draft' || value === 'published') setStatus(value);
  }

  function handleCategoryChange(value: string | null) {
    setCategoryId(value);
    setNewCategoryName(null);
  }

  function handleCategoryCreate(name: string) {
    setCategoryId(null);
    setNewCategoryName(name);
  }

  return (
    <>
      <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="space-y-6 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8"
        >
        {message && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800">
            {message}
          </p>
        )}

        {book?.status === 'archived' && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
            This book is archived. Saving it will restore it as a draft.
          </p>
        )}

        <input type="hidden" name="id" value={book?.id ?? ''} />
        <input type="hidden" name="cover_path" value={book?.cover_path ?? ''} />
        <input type="hidden" name="ebook_path" value={book?.ebook_path ?? ''} />

        <div>
          <label htmlFor="title" className="mb-2 block text-sm font-bold text-gray-900">
            Book title
          </label>
          <input
            id="title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={180}
            required
            className={fieldClassName}
          />
        </div>

        <div>
          <p className="mb-2 text-sm font-bold text-gray-900">
            Store URL
          </p>
          <div
            aria-live="polite"
            className="flex min-h-12 items-center overflow-hidden rounded-xl border border-stone-200 bg-stone-50 text-sm"
          >
            <span className="flex items-center border-r border-stone-200 px-3 text-sm text-gray-500">
              /books/
            </span>
            <span className="min-w-0 flex-1 truncate px-3 font-semibold text-gray-700">
              {storeSlug || 'your-book-title'}
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-gray-500">
            {book
              ? 'The URL stays fixed so existing links continue to work.'
              : 'Created automatically from the book title when you save.'}
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="product-type" className="mb-2 block text-sm font-bold text-gray-900">
              Format
            </label>
            <SelectField
              inputId="product-type"
              value={productType}
              options={productOptions}
              onChange={handleProductChange}
              required
            />
          </div>
          <div>
            <label htmlFor="price" className="mb-2 block text-sm font-bold text-gray-900">
              Price (USD)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-semibold text-gray-500">$</span>
              <input
                id="price"
                name="price"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                defaultValue={book?.price_cents != null ? (book.price_cents / 100).toFixed(2) : ''}
                className={`${fieldClassName} pl-8`}
              />
            </div>
          </div>
        </div>

        <BookCategoryField
          categories={categories}
          value={categoryId}
          newCategoryName={newCategoryName}
          onChange={handleCategoryChange}
          onCreate={handleCategoryCreate}
        />

        <div>
          <label htmlFor="description" className="mb-2 block text-sm font-bold text-gray-900">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={7}
            maxLength={5000}
            defaultValue={book?.description ?? ''}
            className={`${fieldClassName} resize-y`}
          />
        </div>

        <div className="border-t border-stone-200 pt-6">
          <h2 className="font-playfair text-2xl font-semibold text-gray-950">Book files</h2>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            {productType === 'ebook'
              ? 'Drafts can be saved without files. A cover and downloadable file are required before publishing.'
              : 'Drafts can be saved without a cover. PDF and EPUB uploads are only available when the format is eBook.'}
          </p>
        </div>

        <BookFileField
          inputId="cover-file"
          name="cover_file"
          label="Cover image"
          kind="cover"
          accept="image/jpeg,image/png,image/webp"
          helpText="JPG, PNG, or WebP. Maximum 10 MB."
          currentFileName={fileNameFromPath(book?.cover_path ?? null)}
          currentPreviewUrl={coverPreviewUrl}
        />

        <div>
          <label htmlFor="cover-alt" className="mb-2 block text-sm font-bold text-gray-900">
            Cover image description
          </label>
          <input
            id="cover-alt"
            name="cover_alt"
            maxLength={180}
            defaultValue={book?.cover_alt ?? ''}
            placeholder="Example: Cover of What’s Your Fruit Language?"
            className={fieldClassName}
          />
          <p className="mt-2 text-sm text-gray-500">Helps visitors who use screen readers.</p>
        </div>

        {productType === 'ebook' && (
          <BookFileField
            inputId="ebook-file"
            name="ebook_file"
            label="eBook file"
            kind="ebook"
            accept="application/pdf,application/epub+zip,.pdf,.epub"
            helpText="PDF or EPUB. Maximum 100 MB."
            currentFileName={fileNameFromPath(book?.ebook_path ?? null)}
          />
        )}
        </form>

        <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
          <label htmlFor="book-status" className="mb-2 block text-sm font-bold text-gray-900">
            Status
          </label>
          <SelectField
            inputId="book-status"
            value={status}
            options={statusOptions}
            onChange={handleStatusChange}
            required
          />
          <p className="mt-3 text-sm leading-6 text-gray-600">
            Drafts stay private. Published books appear in the customer bookstore.
          </p>
          <button
            ref={submitButtonRef}
            type="button"
            onClick={() => formRef.current?.requestSubmit()}
            disabled={isSubmitting}
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand-gold px-6 py-3 font-bold text-brand-black shadow-md transition-[background-color,box-shadow,transform] hover:-translate-y-0.5 hover:bg-amber-500 hover:shadow-lg active:translate-y-0 disabled:cursor-wait disabled:opacity-70 disabled:transform-none"
          >
            {isSubmitting ? 'Saving…' : book ? 'Update book' : 'Create book'}
          </button>
          <Link
            href="/admin/books"
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full px-5 py-2.5 text-sm font-bold text-gray-600 hover:bg-stone-100 hover:text-gray-950"
          >
            Cancel
          </Link>
          </div>

          <div className="rounded-2xl border border-purple-200 bg-purple-50 p-5">
            <p className="font-bold text-purple-950">Before publishing</p>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-purple-900">
              <li>Complete the description and price.</li>
              <li>Select a category.</li>
              <li>Add a cover image.</li>
              {productType === 'ebook' && <li>Add the downloadable eBook file.</li>}
            </ul>
          </div>

          {productType === 'ebook' && paymentSetup}
        </aside>
      </div>

      {statusConfirmation && (
        <dialog
          ref={statusDialogRef}
          aria-labelledby={statusDialogTitleId}
          aria-describedby={statusDialogDescriptionId}
          onClose={() => submitButtonRef.current?.focus()}
          onClick={(event) => {
            if (event.target === event.currentTarget) statusDialogRef.current?.close();
          }}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-stone-200 bg-white p-0 text-gray-950 shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm"
        >
          <div className="p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-purple-700">
              Please confirm
            </p>
            <h2 id={statusDialogTitleId} className="mt-3 font-playfair text-3xl font-semibold">
              {statusConfirmation.title}
            </h2>
            <p id={statusDialogDescriptionId} className="mt-3 leading-7 text-gray-600">
              {statusConfirmation.description}
            </p>
            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => statusDialogRef.current?.close()}
                className="inline-flex min-h-11 items-center justify-center rounded-full border-2 border-gray-300 px-5 py-2.5 text-sm font-bold text-gray-800 transition-colors hover:border-gray-500"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  statusConfirmedRef.current = true;
                  statusDialogRef.current?.close();
                  formRef.current?.requestSubmit();
                }}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-deep-purple px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-purple-900"
              >
                {statusConfirmation.confirmLabel}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}

'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useRef } from 'react';
import type {
  BookProductType,
  BookPublicationStatus,
} from '@/app/lib/supabase/database.types';

interface BookSaveSuccessDialogProps {
  productType: BookProductType;
  slug: string;
  status: BookPublicationStatus;
  title: string;
}

export default function BookSaveSuccessDialog({
  productType,
  slug,
  status,
  title,
}: BookSaveSuccessDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const titleId = useId();
  const descriptionId = useId();
  const isPublishedEbook = status === 'published' && productType === 'ebook';

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  function clearCreatedState() {
    router.replace(pathname, { scroll: false });
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={clearCreatedState}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-stone-200 bg-white p-0 text-gray-950 shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm"
    >
      <div className="p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">
          Saved successfully
        </p>
        <h2 id={titleId} className="mt-3 font-playfair text-3xl font-semibold">
          {status === 'published' ? 'Book published' : 'Draft created'}
        </h2>
        <p id={descriptionId} className="mt-3 leading-7 text-gray-600">
          {status === 'published'
            ? `${title} is now published.`
            : `${title} is saved as a draft. You can continue editing it and publish when it is ready.`}
        </p>
        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={closeDialog}
            className="inline-flex min-h-11 items-center justify-center rounded-full border-2 border-gray-300 px-5 py-2.5 text-sm font-bold text-gray-800 transition-colors hover:border-gray-500"
          >
            Continue editing
          </button>
          <Link
            href={isPublishedEbook ? `/books/${slug}` : '/admin/books'}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-deep-purple px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-purple-900"
          >
            {isPublishedEbook ? 'View in bookstore' : 'Back to books'}
          </Link>
        </div>
      </div>
    </dialog>
  );
}

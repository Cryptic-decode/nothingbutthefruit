import type {
  BookPublicationStatus,
  EbookCommerceStatus,
} from '@/app/lib/supabase/database.types';
import ConfirmActionButton from '../components/ConfirmActionButton';
import { prepareEbookCheckout } from './actions';

interface EbookCheckoutPanelProps {
  bookId?: string;
  bookStatus?: BookPublicationStatus;
  commerceStatus?: EbookCommerceStatus | 'missing' | 'unavailable';
  isSavedEbook?: boolean;
}

export default function EbookCheckoutPanel({
  bookId,
  bookStatus,
  commerceStatus = 'missing',
  isSavedEbook = false,
}: EbookCheckoutPanelProps) {
  const canPrepare =
    Boolean(bookId) &&
    isSavedEbook &&
    bookStatus === 'published' &&
    commerceStatus !== 'unavailable';
  const prepareCheckoutAction = bookId
    ? prepareEbookCheckout.bind(null, bookId)
    : undefined;

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-purple-700">
        Test payment setup
      </p>
      <h2 className="mt-2 font-playfair text-2xl font-semibold text-gray-950">
        Stripe Checkout
      </h2>

      {commerceStatus === 'unavailable' ? (
        <p className="mt-3 text-sm leading-6 text-red-700">
          Add the server-only Supabase Secret key, then restart the website.
        </p>
      ) : !bookId ? (
        <p className="mt-3 text-sm leading-6 text-gray-600">
          Create the eBook first. You can prepare its Stripe test checkout from
          the edit page after it is published.
        </p>
      ) : !isSavedEbook ? (
        <p className="mt-3 text-sm leading-6 text-gray-600">
          Save this book as an eBook before preparing its Stripe checkout.
        </p>
      ) : bookStatus !== 'published' ? (
        <p className="mt-3 text-sm leading-6 text-gray-600">
          Publish this eBook before preparing its Stripe product and price.
        </p>
      ) : commerceStatus === 'active' ? (
        <p className="mt-3 text-sm leading-6 text-emerald-800">
          The Stripe test product and current price are ready. Refresh the setup
          after changing the title, description, or price.
        </p>
      ) : (
        <p className="mt-3 text-sm leading-6 text-gray-600">
          Create the Stripe test product and price for this published eBook.
        </p>
      )}

      {canPrepare && prepareCheckoutAction && (
        <div className="mt-5">
          <ConfirmActionButton
            action={prepareCheckoutAction}
            title={
              commerceStatus === 'active'
                ? 'Refresh this test checkout setup?'
                : 'Prepare test checkout for this eBook?'
            }
            description="This updates the eBook’s product and current price in the connected Stripe test account. It does not enable customer purchasing yet."
            triggerLabel={
              commerceStatus === 'active'
                ? 'Refresh Stripe setup'
                : 'Prepare Stripe checkout'
            }
            confirmLabel="Yes, prepare it"
            pendingLabel="Preparing…"
            triggerClassName="inline-flex min-h-11 w-full items-center justify-center rounded-full border-2 border-purple-700 px-5 py-2.5 text-sm font-bold text-purple-700 transition-colors hover:bg-purple-50 hover:text-purple-900"
          />
        </div>
      )}
    </section>
  );
}

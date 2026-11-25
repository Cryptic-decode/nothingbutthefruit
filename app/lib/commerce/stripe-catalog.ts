import 'server-only';

import { createAdminClient } from '@/app/lib/supabase/admin';
import { getStripeClient } from '@/app/lib/stripe/server';

const checkoutCurrency = 'usd';

export interface EbookCommerceSetup {
  status: 'active' | 'inactive' | 'missing' | 'unavailable';
}

export async function getEbookCommerceSetup(
  bookId: string
): Promise<EbookCommerceSetup> {
  if (
    !process.env.SUPABASE_SECRET_KEY?.trim() &&
    !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  ) {
    return { status: 'unavailable' };
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('ebook_commerce')
    .select('status')
    .eq('book_id', bookId)
    .maybeSingle();

  if (error) {
    console.error('[ebook-commerce] Could not load checkout setup', {
      bookId,
      code: error.code,
    });
    return { status: 'unavailable' };
  }

  return { status: data?.status ?? 'missing' };
}

async function createStripePrice(
  bookId: string,
  productId: string,
  priceCents: number
) {
  const stripe = getStripeClient();
  const price = await stripe.prices.create(
    {
      product: productId,
      currency: checkoutCurrency,
      unit_amount: priceCents,
      metadata: { book_id: bookId, product_type: 'ebook' },
    },
    {
      idempotencyKey: `nbtf-ebook-price-${bookId}-${priceCents}-${checkoutCurrency}`,
    }
  );

  if (!price.active) {
    return stripe.prices.update(price.id, { active: true });
  }

  return price;
}

export async function prepareEbookCommerce(bookId: string): Promise<void> {
  const supabase = createAdminClient();
  const { data: book, error: bookError } = await supabase
    .from('books')
    .select('id, product_type, status, title, description, price_cents, ebook_path')
    .eq('id', bookId)
    .single();

  if (bookError || !book) throw new Error('Book not found.');
  if (book.product_type !== 'ebook') {
    throw new Error('Only eBooks can use Stripe Checkout.');
  }
  if (book.status !== 'published') {
    throw new Error('Publish the eBook before preparing checkout.');
  }
  if (!book.ebook_path || !book.price_cents || book.price_cents <= 0) {
    throw new Error('The published eBook is missing its file or price.');
  }

  const { data: current, error: mappingError } = await supabase
    .from('ebook_commerce')
    .select('stripe_product_id, stripe_price_id')
    .eq('book_id', book.id)
    .maybeSingle();

  if (mappingError) throw new Error('The current checkout setup could not be loaded.');

  const stripe = getStripeClient();
  let productId = current?.stripe_product_id;

  if (productId) {
    await stripe.products.update(productId, {
      active: true,
      name: book.title,
      description: book.description,
      metadata: { book_id: book.id, product_type: 'ebook' },
    });
  } else {
    const product = await stripe.products.create(
      {
        active: true,
        name: book.title,
        description: book.description,
        metadata: { book_id: book.id, product_type: 'ebook' },
      },
      { idempotencyKey: `nbtf-ebook-product-${book.id}` }
    );
    productId = product.id;
  }

  let priceId = current?.stripe_price_id;
  if (priceId) {
    const currentPrice = await stripe.prices.retrieve(priceId);
    const priceStillMatches =
      currentPrice.product === productId &&
      currentPrice.currency === checkoutCurrency &&
      currentPrice.unit_amount === book.price_cents;

    if (priceStillMatches) {
      if (!currentPrice.active) {
        await stripe.prices.update(currentPrice.id, { active: true });
      }
    } else {
      priceId = (await createStripePrice(book.id, productId, book.price_cents)).id;
    }
  } else {
    priceId = (await createStripePrice(book.id, productId, book.price_cents)).id;
  }

  const { error: saveError } = await supabase.from('ebook_commerce').upsert(
    {
      book_id: book.id,
      stripe_product_id: productId,
      stripe_price_id: priceId,
      currency: checkoutCurrency,
      status: 'active',
    },
    { onConflict: 'book_id' }
  );

  if (saveError) {
    throw new Error('The Stripe details could not be saved to the book.');
  }

  await stripe.products.update(productId, { default_price: priceId });

  if (current?.stripe_price_id && current.stripe_price_id !== priceId) {
    await stripe.prices.update(current.stripe_price_id, { active: false });
  }
}

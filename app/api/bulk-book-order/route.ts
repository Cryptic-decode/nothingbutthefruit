import { NextRequest, NextResponse } from 'next/server';
import { sendBulkBookOrderEmail } from '../../lib/emailService';
import { getAllBooks } from '../../lib/books';
import { getPublishedPhysicalBooks } from '../../lib/catalog';
import { getClientIp, isRateLimited } from '../../lib/rateLimit';

export const runtime = 'nodejs';

interface BulkOrderItem {
  bookSlug: string;
  bookTitle: string;
  bookPrice: number;
  quantity: number;
}

interface BulkOrderRequestBody {
  fullName: string;
  email: string;
  phone: string;
  items: BulkOrderItem[];
  website?: string;
}

export async function POST(request: NextRequest) {
  const requestId =
    request.headers.get('x-request-id') ||
    (globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}`);

  try {
    const clientIp = getClientIp(request);
    if (isRateLimited({ key: clientIp, scope: 'bulk-book-order' })) {
      console.warn(`[bulk-book-order:${requestId}] Rate limit exceeded`);
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      );
    }

    console.log(`[bulk-book-order:${requestId}] API called`);

    const body: BulkOrderRequestBody = await request.json();

    // Honeypot check
    if (body.website && body.website.trim() !== '') {
      console.warn(`[bulk-book-order:${requestId}] Honeypot triggered`);
      return NextResponse.json(
        { success: true, message: 'Thank you for your order!' },
        { status: 200, headers: { 'x-request-id': requestId } }
      );
    }

    // Basic validation
    if (!body.fullName || !body.email || !body.phone || !body.items || body.items.length === 0) {
      return NextResponse.json(
        { error: 'All fields are required and at least one item must be selected.' },
        { status: 400 }
      );
    }

    const staticBooks = new Map(getAllBooks().map((book) => [book.slug, book]));
    const needsManagedCatalog = body.items.some(
      (item) => !staticBooks.has(item.bookSlug)
    );
    const managedCatalog = needsManagedCatalog
      ? await getPublishedPhysicalBooks()
      : { books: [], error: false };

    if (managedCatalog.error) {
      throw new Error('Unable to validate the published physical book catalog.');
    }

    const managedBooks = new Map(
      managedCatalog.books.map((book) => [book.slug, book])
    );
    const validatedItems: Array<{
      bookTitle: string;
      bookPrice: number;
      quantity: number;
    }> = [];

    // Resolve every title and price from the server-side catalog.
    for (const item of body.items) {
      const book = staticBooks.get(item.bookSlug) ?? managedBooks.get(item.bookSlug);
      if (!book) {
        return NextResponse.json(
          { error: `Invalid book: ${item.bookTitle}` },
          { status: 400 }
        );
      }
      const qty = parseInt(String(item.quantity), 10);
      if (isNaN(qty) || qty < 1 || qty > 1000) {
        return NextResponse.json(
          { error: `Invalid quantity for ${item.bookTitle}` },
          { status: 400 }
        );
      }
      validatedItems.push({
        bookTitle: book.title,
        bookPrice: book.price,
        quantity: qty,
      });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address' },
        { status: 400 }
      );
    }

    // Phone validation
    const phoneRegex = /^[\d\s\-+()]+$/;
    if (!phoneRegex.test(body.phone.trim())) {
      return NextResponse.json(
        { error: 'Please enter a valid phone number' },
        { status: 400 }
      );
    }

    // Sanitize
    const sanitizedData = {
      fullName: body.fullName.trim().substring(0, 100),
      email: body.email.trim().toLowerCase(),
      phone: body.phone.trim().substring(0, 20),
      items: validatedItems,
    };

    const result = await sendBulkBookOrderEmail(sanitizedData);

    console.log(`[bulk-book-order:${requestId}] Email sent successfully:`, result.messageId);

    return NextResponse.json(
      {
        success: true,
        message: 'Thank you for your bulk order! Pastor Dee will contact you soon with payment and delivery details.',
        messageId: result.messageId,
      },
      { status: 200, headers: { 'x-request-id': requestId } }
    );
  } catch (error) {
    const details =
      error instanceof Error
        ? { name: error.name, message: error.message }
        : { message: String(error) };
    console.error(`[bulk-book-order:${requestId}] API error:`, details);
    return NextResponse.json(
      { error: 'Failed to submit order. Please try again or contact us directly.' },
      { status: 500, headers: { 'x-request-id': requestId } }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { error: 'Method not allowed' },
    { status: 405 }
  );
}

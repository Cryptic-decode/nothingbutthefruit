export default function OrdersLoading() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14" role="status" aria-label="Loading eBook orders">
      <div className="h-4 w-28 animate-pulse rounded bg-purple-100" />
      <div className="mt-4 h-12 w-56 max-w-full animate-pulse rounded-xl bg-stone-200" />
      <div className="mt-4 h-6 w-full max-w-2xl animate-pulse rounded bg-stone-200" />
      <div className="mt-8 h-28 animate-pulse rounded-2xl border border-stone-200 bg-white" />
      <div className="mt-8 overflow-hidden rounded-3xl border border-stone-200 bg-white">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="grid gap-4 border-b border-stone-200 p-6 last:border-b-0 sm:grid-cols-4">
            <div className="h-5 animate-pulse rounded bg-stone-200" />
            <div className="h-5 animate-pulse rounded bg-stone-200" />
            <div className="h-5 animate-pulse rounded bg-stone-200" />
            <div className="h-5 animate-pulse rounded bg-stone-200" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

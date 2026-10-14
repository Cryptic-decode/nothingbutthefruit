begin;

create table if not exists public.book_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null
    check (
      name = trim(name)
      and length(name) between 1 and 80
    ),
  slug text not null
    check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists book_categories_name_unique_idx
  on public.book_categories (lower(name));

create unique index if not exists book_categories_slug_unique_idx
  on public.book_categories (lower(slug));

alter table public.books
  add column if not exists category_id uuid
  references public.book_categories (id)
  on delete restrict;

create index if not exists books_category_id_idx
  on public.books (category_id);

drop trigger if exists book_categories_set_updated_at on public.book_categories;
create trigger book_categories_set_updated_at
before update on public.book_categories
for each row execute function public.set_updated_at();

alter table public.book_categories enable row level security;

revoke all on table public.book_categories from anon, authenticated;
grant select on table public.book_categories to anon;
grant select, insert, update, delete
  on table public.book_categories
  to authenticated;

drop policy if exists "Anyone can view book categories" on public.book_categories;
create policy "Anyone can view book categories"
on public.book_categories
for select
to anon, authenticated
using (true);

drop policy if exists "Admins can create book categories" on public.book_categories;
create policy "Admins can create book categories"
on public.book_categories
for insert
to authenticated
with check ((select public.is_admin()));

drop policy if exists "Admins can update book categories" on public.book_categories;
create policy "Admins can update book categories"
on public.book_categories
for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Admins can delete unused book categories" on public.book_categories;
create policy "Admins can delete unused book categories"
on public.book_categories
for delete
to authenticated
using ((select public.is_admin()));

insert into public.book_categories (name, slug)
values
  ('Fruit Language', 'wyfl'),
  ('Singles', 'singles'),
  ('Marriage', 'marriage'),
  ('Through the Orchard', 'orchard')
on conflict do nothing;

commit;

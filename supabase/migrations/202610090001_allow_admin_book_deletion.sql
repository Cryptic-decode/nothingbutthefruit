grant delete on table public.books to authenticated;

create policy "Admins can delete books"
on public.books
for delete
to authenticated
using ((select public.is_admin()));

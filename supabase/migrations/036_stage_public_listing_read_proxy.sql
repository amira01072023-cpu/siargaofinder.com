-- Stage-only: route public listing reads through server-only Supabase clients.
-- Rollback:
-- drop policy if exists "deny direct public business listing reads" on public.business_listings;
-- create policy "public can read business listings" on public.business_listings for select to anon, authenticated using (true);

begin;
drop policy if exists "public can read business listings" on public.business_listings;
drop policy if exists "public read business listings" on public.business_listings;
create policy "deny direct public business listing reads"
on public.business_listings for select to anon, authenticated using (false);
commit;

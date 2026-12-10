-- Packs saved by signed-in users. A pack holds one expert's schema and answers as JSON.
-- Owners read and write their own packs; anyone with the link can read a published pack.
create table public.packs (
  id          uuid primary key default gen_random_uuid(),
  owner       text not null default auth.uid() references auth."user"(id) on delete cascade,
  mentor_name text not null check (char_length(mentor_name) between 1 and 80),
  title       text not null check (char_length(title) between 1 and 120),
  pack        jsonb not null check (pg_column_size(pack) < 500000 and pack->>'format' = 'unwritten-pack@1'),
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index packs_owner_idx on public.packs (owner);
create index packs_published_idx on public.packs (id) where published;

alter table public.packs enable row level security;

-- Read: your own packs, plus any published pack (share links use an unguessable uuid).
create policy "packs_select_own" on public.packs for select
  to authenticated using ((select auth.uid()) = owner);
create policy "packs_select_published" on public.packs for select
  to anon, authenticated using (published);

-- Write: only your own.
create policy "packs_insert_own" on public.packs for insert
  to authenticated with check ((select auth.uid()) = owner);
create policy "packs_update_own" on public.packs for update
  to authenticated using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner);
create policy "packs_delete_own" on public.packs for delete
  to authenticated using ((select auth.uid()) = owner);

-- The uuid key and owner come from defaults, so writes are granted column by column.
grant select on public.packs to anon, authenticated;
grant insert (mentor_name, title, pack, published) on public.packs to authenticated;
grant update (mentor_name, title, pack, published, updated_at) on public.packs to authenticated;
grant delete on public.packs to authenticated;

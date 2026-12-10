-- Remote interviews: a signed-in owner opens an interview for one pack's schema and
-- sends the link to the expert, who answers cards on their own phone without an account.
-- The link's uuid is the only way in; the owner can close it at any time.
create table public.interviews (
  id          uuid primary key default gen_random_uuid(),
  owner       text not null default auth.uid() references auth."user"(id) on delete cascade,
  mentor_name text not null check (char_length(mentor_name) between 1 and 80),
  schema      jsonb not null check (pg_column_size(schema) < 100000),
  open        boolean not null default true,
  created_at  timestamptz not null default now()
);
create index interviews_owner_idx on public.interviews (owner);

create table public.interview_answers (
  id           uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews(id) on delete cascade,
  answer       jsonb not null check (pg_column_size(answer) < 4000 and answer ? 'action' and answer ? 'scenario'),
  created_at   timestamptz not null default now()
);
create index interview_answers_interview_idx on public.interview_answers (interview_id, created_at);

alter table public.interviews enable row level security;
alter table public.interview_answers enable row level security;

-- Interviews: owners manage their own; anyone holding the link can read an open one.
create policy "interviews_select_own" on public.interviews for select
  to authenticated using ((select auth.uid()) = owner);
create policy "interviews_select_open" on public.interviews for select
  to anon, authenticated using (open);
create policy "interviews_insert_own" on public.interviews for insert
  to authenticated with check ((select auth.uid()) = owner);
create policy "interviews_update_own" on public.interviews for update
  to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
create policy "interviews_delete_own" on public.interviews for delete
  to authenticated using ((select auth.uid()) = owner);

-- Answers: the expert's device adds and reads answers while the interview is open;
-- the owner reads and removes them at any time.
create policy "answers_insert_open" on public.interview_answers for insert
  to anon, authenticated
  with check (exists (select 1 from public.interviews i where i.id = interview_id and i.open));
create policy "answers_select_open" on public.interview_answers for select
  to anon, authenticated
  using (exists (select 1 from public.interviews i where i.id = interview_id and i.open));
create policy "answers_select_owner" on public.interview_answers for select
  to authenticated
  using (exists (select 1 from public.interviews i where i.id = interview_id and i.owner = (select auth.uid())));
create policy "answers_delete_owner" on public.interview_answers for delete
  to authenticated
  using (exists (select 1 from public.interviews i where i.id = interview_id and i.owner = (select auth.uid())));

grant select on public.interviews to anon, authenticated;
grant insert (mentor_name, schema, open) on public.interviews to authenticated;
grant update (open) on public.interviews to authenticated;
grant delete on public.interviews to authenticated;
grant select on public.interview_answers to anon, authenticated;
grant insert (interview_id, answer) on public.interview_answers to anon, authenticated;
grant delete on public.interview_answers to authenticated;

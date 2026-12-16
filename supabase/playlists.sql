-- b2b playlists saved to each account, so they follow the user to any browser they sign in on.
-- Run once in Supabase: SQL Editor → New query → paste all of this → Run.

-- One row per playlist. A deleted playlist keeps its row (deleted, no data) so another browser
-- that still has it learns it was deleted instead of bringing it back.
create table if not exists public.playlists (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) <= 100),
  data jsonb check (octet_length(data::text) <= 5000000),
  updated_at timestamptz not null,
  deleted boolean not null default false,
  primary key (owner, id)
);

alter table public.playlists enable row level security;

-- Each user sees and changes only their own playlists.
drop policy if exists "Users read their own playlists" on public.playlists;
create policy "Users read their own playlists" on public.playlists
  for select to authenticated using (owner = auth.uid());

drop policy if exists "Users add their own playlists" on public.playlists;
create policy "Users add their own playlists" on public.playlists
  for insert to authenticated with check (owner = auth.uid());

drop policy if exists "Users change their own playlists" on public.playlists;
create policy "Users change their own playlists" on public.playlists
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- Shared transitions: a link to one transition in a playlist, like sharing a song on Spotify.
-- Run once in Supabase: SQL Editor → New query → paste all of this → Run.

-- A copy of the playlist and the take as they were when shared, so later edits don't change the link.
create table if not exists public.shared_transitions (
  id uuid primary key,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  shared_by text check (char_length(shared_by) <= 100),
  playlist jsonb not null check (octet_length(playlist::text) <= 1000000),
  take jsonb not null check (octet_length(take::text) <= 2000000),
  from_url text not null check (char_length(from_url) <= 2000),
  to_url text not null check (char_length(to_url) <= 2000),
  sound_path text check (sound_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webm|m4a)$')
);

alter table public.shared_transitions enable row level security;

-- Only a signed-in user can share, and only as themselves.
drop policy if exists "Users share as themselves" on public.shared_transitions;
create policy "Users share as themselves" on public.shared_transitions
  for insert to authenticated with check (owner = auth.uid());

drop policy if exists "Users delete their own shares" on public.shared_transitions;
create policy "Users delete their own shares" on public.shared_transitions
  for delete to authenticated using (owner = auth.uid());

-- No one can list the table. A link opens one share by its id, which is too long to guess.
create or replace function public.shared_transition(share_id uuid)
returns table (
  id uuid,
  shared_by text,
  created_at timestamptz,
  playlist jsonb,
  take jsonb,
  from_url text,
  to_url text,
  sound_path text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.shared_by, s.created_at, s.playlist, s.take, s.from_url, s.to_url, s.sound_path
  from public.shared_transitions s
  where s.id = share_id
$$;

revoke all on function public.shared_transition(uuid) from public;
grant execute on function public.shared_transition(uuid) to anon, authenticated;

-- The take's sound. Anyone with a share's link can play it; only its owner can upload it,
-- into a folder named after their user id. 20 MB is about 20 minutes of recorded mix.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('take-sounds', 'take-sounds', true, 20971520, array['audio/webm', 'audio/mp4'])
on conflict (id) do nothing;

drop policy if exists "Users upload their own take sounds" on storage.objects;
create policy "Users upload their own take sounds" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'take-sounds' and (storage.foldername(name))[1] = auth.uid()::text);

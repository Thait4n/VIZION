create table if not exists public.tracks (
  id text primary key,
  ep text not null check (ep in ('hiver','ete','rap','sorties')),
  title text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  track_id text not null references public.tracks(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (track_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  track_id text not null references public.tracks(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pseudo text not null check (char_length(btrim(pseudo)) between 2 and 24),
  content text not null check (char_length(btrim(content)) between 1 and 500),
  timestamp_seconds int check (timestamp_seconds is null or timestamp_seconds >= 0),
  status text not null default 'visible' check (status in ('visible','hidden','flagged')),
  created_at timestamptz not null default now()
);

create index if not exists comments_track_idx
  on public.comments (track_id, created_at desc);

create table if not exists public.banned_words (
  word text primary key
);

create or replace view public.track_stats
with (security_invoker = true) as
select
  t.id as track_id,
  (select count(*) from public.likes l where l.track_id = t.id) as likes_count,
  (select count(*) from public.comments c where c.track_id = t.id and c.status = 'visible') as comments_count
from public.tracks t;

alter table public.tracks enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.banned_words enable row level security;

drop policy if exists "tracks lisibles" on public.tracks;
create policy "tracks lisibles" on public.tracks for select using (true);

drop policy if exists "likes lisibles" on public.likes;
create policy "likes lisibles" on public.likes for select using (true);

drop policy if exists "liker" on public.likes;
create policy "liker" on public.likes for insert
  with check (auth.uid() = user_id);

drop policy if exists "unliker" on public.likes;
create policy "unliker" on public.likes for delete
  using (auth.uid() = user_id);

drop policy if exists "commentaires visibles" on public.comments;
create policy "commentaires visibles" on public.comments for select
  using (status = 'visible');

drop policy if exists "commenter" on public.comments;
create policy "commenter" on public.comments for insert
  with check (auth.uid() = user_id and status = 'visible');

drop policy if exists "supprimer son commentaire" on public.comments;
create policy "supprimer son commentaire" on public.comments for delete
  using (auth.uid() = user_id);

create extension if not exists unaccent;

create or replace function public.moderate_comment() returns trigger
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  normalized_text text;
begin
  new.pseudo := btrim(new.pseudo);
  new.content := btrim(new.content);
  normalized_text := lower(unaccent(new.pseudo || ' ' || new.content));
  normalized_text := translate(normalized_text, '013457', 'oieast');

  if exists (
    select 1
    from public.banned_words b
    where normalized_text like '%' || lower(unaccent(btrim(b.word))) || '%'
  ) then
    raise exception 'comment_rejected' using hint = 'Message refuse par la moderation.';
  end if;

  if (
    select count(*)
    from public.comments
    where user_id = new.user_id
      and created_at > now() - interval '1 minute'
  ) >= 3 then
    raise exception 'rate_limited' using hint = 'Doucement, attends un peu avant de reposter.';
  end if;

  return new;
end;
$$;

drop trigger if exists comments_moderation on public.comments;
create trigger comments_moderation
before insert on public.comments
for each row execute function public.moderate_comment();

insert into public.banned_words (word) values
  ('con'), ('connard'), ('connasse'), ('salope'), ('pute'), ('encule'), ('batard'),
  ('pute'), ('fdp'), ('nique'), ('merde'), ('abruti'), ('debile'), ('ta gueule'),
  ('bitch'), ('fuck'), ('shit'), ('asshole'), ('bastard'), ('idiot'), ('slut'),
  ('nazi'), ('raciste'), ('sale noir'), ('sale blanc'), ('enculer')
on conflict (word) do nothing;

insert into public.tracks (id, ep, title, position) values
  ('hiver-v1-raindrop-unmix','hiver','V1_RAINDROP_UNMIX (Maquette)',1),
  ('hiver-v1-sosmooth-unmix','hiver','V1_SOSMOOTH_UNMIX',2),
  ('hiver-v1-ftomberlapression-unmix','hiver','V1_FTOMBERLAPRESSION_UNMIX',3),
  ('hiver-v2-mavy-tuesparti-unmix','hiver','MAVIE_TUESPARTI_V2_UNMIX',4),
  ('hiver-v3-espagne-remastered-unmix','hiver','ESPAGNE_REMASTERED_V3_UNMIX',5),
  ('ete-v2-kata-mix-test','ete','KATAV2_MIX_TEST',1),
  ('ete-v1-mrlagent-unmix','ete','MRLAGENT_V1_UNMIX',2),
  ('ete-v1-prettybadgyal-unmix','ete','PRETTYBADGYAL_V1_UNMIX',3),
  ('ete-v1-colombo-poulet-unmix','ete','COLOMBO&POULET_V1_UNMIX',4),
  ('ete-v1-ilmfolalamonnaie-unmix','ete','ILMFOLAMONNAIE_UNMIX',5),
  ('rap-v1-21-c-le-gang-unmix','rap','21_C_LE_GANG_UNMIX',1),
  ('rap-v1-buzzdown-sature-unmix','rap','BUZZDOWN_V1_SATURE_MB_UNMIX',2),
  ('rap-v2-calmelejeu-unmix','rap','CALMELJEU_UNMIX',3),
  ('rap-v1-fuckedup-unmix','rap','FUCKEDUP_V1_UNMIX',4)
on conflict (id) do update set
  ep = excluded.ep,
  title = excluded.title,
  position = excluded.position;

do $$
begin
  alter publication supabase_realtime add table public.likes;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.comments;
exception when duplicate_object then null;
end $$;

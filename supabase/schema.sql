-- Önnur ferð: gagnagrunnur fyrir Supabase
-- Keyrðu þetta einu sinni í Supabase: SQL Editor > New query > líma > Run.

-- ============ PRÓFÍLAR ============
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text check (char_length(name) <= 60),
  email       text check (char_length(email) <= 80),   -- sýnilegt öðrum ef notandi fyllir inn
  phone       text check (char_length(phone) <= 20),
  loc         text check (char_length(loc) <= 40),
  bio         text check (char_length(bio) <= 300),
  avatar      text,                                     -- slóð í myndageymslu
  created_at  timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "Allir sjá prófíla" on public.profiles;
create policy "Allir sjá prófíla" on public.profiles for select using (true);
drop policy if exists "Notandi býr til eigin prófíl" on public.profiles;
create policy "Notandi býr til eigin prófíl" on public.profiles for insert with check (id = auth.uid());
drop policy if exists "Notandi breytir eigin prófíl" on public.profiles;
create policy "Notandi breytir eigin prófíl" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- Prófíll búinn til sjálfkrafa við nýskráningu (netfang er EKKI afritað, svo það verði ekki opinbert óvart)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'name', ''), 60))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ AUGLÝSINGAR ============
create table if not exists public.listings (
  id          uuid primary key default gen_random_uuid(),
  seller      uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 80),
  cat         text not null check (cat in ('skidi','skor','skidabunadur','fatnadur','hlaup','utivist','hjol','annad')),
  size        text check (char_length(size) <= 30),
  cond        text not null default 'B' check (cond in ('A','B','C')),
  price       integer not null check (price >= 0 and price <= 100000000),
  loc         text check (char_length(loc) <= 40),
  descr       text check (char_length(descr) <= 1500),
  photos      text[] not null default '{}' check (cardinality(photos) <= 6),
  status      text not null default 'til sölu' check (status in ('til sölu','selt')),
  created_at  timestamptz not null default now(),
  sold_at     timestamptz
);
create index if not exists listings_created_idx on public.listings (created_at desc);
create index if not exists listings_seller_idx on public.listings (seller);
alter table public.listings enable row level security;

drop policy if exists "Allir sjá auglýsingar" on public.listings;
create policy "Allir sjá auglýsingar" on public.listings for select using (true);
drop policy if exists "Seljandi setur inn" on public.listings;
create policy "Seljandi setur inn" on public.listings for insert with check (seller = auth.uid());
drop policy if exists "Seljandi breytir" on public.listings;
create policy "Seljandi breytir" on public.listings for update using (seller = auth.uid()) with check (seller = auth.uid());
drop policy if exists "Seljandi eyðir" on public.listings;
create policy "Seljandi eyðir" on public.listings for delete using (seller = auth.uid());

-- ============ SKILABOÐ (aðeins sendandi og viðtakandi sjá) ============
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  sender      uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient   uuid not null references public.profiles(id) on delete cascade,
  listing     uuid references public.listings(id) on delete set null,
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now(),
  read_at     timestamptz,
  check (sender <> recipient)
);
create index if not exists messages_pair_idx on public.messages (sender, recipient, created_at);
create index if not exists messages_recipient_idx on public.messages (recipient, read_at);
alter table public.messages enable row level security;

drop policy if exists "Aðilar samtals lesa" on public.messages;
create policy "Aðilar samtals lesa" on public.messages for select using (auth.uid() in (sender, recipient));
drop policy if exists "Senda sem maður sjálfur" on public.messages;
create policy "Senda sem maður sjálfur" on public.messages for insert with check (sender = auth.uid());
drop policy if exists "Viðtakandi merkir lesið" on public.messages;
create policy "Viðtakandi merkir lesið" on public.messages for update using (recipient = auth.uid()) with check (recipient = auth.uid());
-- Viðtakandi má aðeins breyta read_at, ekki texta skilaboðanna
revoke update on public.messages from authenticated, anon;
grant update (read_at) on public.messages to authenticated;

-- ============ RAUNTÍMI ============
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.listings;
exception when duplicate_object then null; end $$;

-- ============ MYNDAGEYMSLA ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "Notandi hleður upp í eigin möppu" on storage.objects;
create policy "Notandi hleður upp í eigin möppu" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Notandi eyðir eigin myndum" on storage.objects;
create policy "Notandi eyðir eigin myndum" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

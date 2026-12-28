-- Accounts and shared posts for Spill the Sauce.
-- Anyone can read. Signed-in people can write only their own rows.
-- Official badges, roles and hiding are set by staff, never by the app.

create schema if not exists private;
grant usage on schema private to anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text check (char_length(btrim(display_name)) between 2 and 40),
  role text not null default 'cook' check (role in ('cook', 'creator', 'chef', 'restaurant')),
  created_at timestamptz not null default now()
);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  dish text not null check (char_length(btrim(dish)) between 2 and 60),
  place text not null check (char_length(btrim(place)) between 2 and 60),
  vote_count int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.dishes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  request_id uuid references public.requests on delete set null,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  inspired_by text check (char_length(inspired_by) <= 60),
  minutes int not null check (minutes between 1 and 2880),
  serves int not null check (serves between 1 and 24),
  allergens text not null check (char_length(btrim(allergens)) between 2 and 120),
  ingredients jsonb not null check (
    jsonb_typeof(ingredients) = 'array' and jsonb_array_length(ingredients) between 1 and 60
    and octet_length(ingredients::text) < 16000),
  steps jsonb not null check (
    jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 40
    and octet_length(steps::text) < 24000),
  photo_path text check (starts_with(photo_path, author_id::text || '/')),
  art text, -- illustration for sample dishes only
  is_official boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.makes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  dish_id uuid not null references public.dishes on delete cascade,
  outcome text not null check (outcome in ('Nailed it', 'Pretty close', 'Kitchen chaos')),
  note text not null default '' check (char_length(note) <= 200),
  photo_path text check (starts_with(photo_path, author_id::text || '/')),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.request_votes (
  request_id uuid not null references public.requests on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  primary key (request_id, user_id)
);

create table public.saves (
  dish_id uuid not null references public.dishes on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (dish_id, user_id)
);

create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles on delete cascade,
  blocked_id uuid not null references public.profiles on delete cascade,
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid default auth.uid() references public.profiles on delete set null,
  target_type text not null check (target_type in ('dish', 'make', 'request')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 2 and 200),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);

create index on public.dishes (created_at desc);
create index on public.dishes (author_id);
create index on public.dishes (request_id);
create index on public.makes (dish_id, created_at desc);
create index on public.makes (author_id);
create index on public.requests (vote_count desc, created_at desc);
create index on public.requests (author_id);
create index on public.request_votes (user_id);
create index on public.saves (user_id);
create index on public.blocks (blocked_id);
create index on public.reports (target_type, target_id);

-- ---------- functions and triggers ----------

create function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
create trigger new_user after insert on auth.users
  for each row execute function private.new_user();

-- True when either person has blocked the other.
create function private.blocked_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = other)
       or (b.blocker_id = other and b.blocked_id = auth.uid()))
$$;

create function private.count_votes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.requests set vote_count = vote_count + 1 where id = new.request_id;
  else
    update public.requests set vote_count = vote_count - 1 where id = old.request_id;
  end if;
  return null;
end $$;
create trigger count_votes after insert or delete on public.request_votes
  for each row execute function private.count_votes();

create function private.vote_for_own_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.request_votes (request_id, user_id) values (new.id, new.author_id);
  return null;
end $$;
create trigger vote_for_own_request after insert on public.requests
  for each row execute function private.vote_for_own_request();

-- Three different people reporting a post hides it until staff look at it.
create function private.hide_reported() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(distinct r.reporter_id) from public.reports r
      where r.target_type = new.target_type and r.target_id = new.target_id and not r.resolved) >= 3 then
    if new.target_type = 'dish' then
      update public.dishes set hidden = true where id = new.target_id;
    elsif new.target_type = 'make' then
      update public.makes set hidden = true where id = new.target_id;
    else
      update public.requests set hidden = true where id = new.target_id;
    end if;
  end if;
  return null;
end $$;
create trigger hide_reported after insert on public.reports
  for each row execute function private.hide_reported();

-- Slows down spam: 20 posts of each kind per person per hour.
create function private.limit_posts() returns trigger
language plpgsql security definer set search_path = '' as $$
declare recent int;
begin
  execute format('select count(*) from public.%I where author_id = $1 and created_at > now() - interval ''1 hour''', tg_table_name)
    into recent using new.author_id;
  if recent >= 20 then
    raise exception 'You are posting very fast. Try again in an hour.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger limit_posts before insert on public.dishes for each row execute function private.limit_posts();
create trigger limit_posts before insert on public.makes for each row execute function private.limit_posts();
create trigger limit_posts before insert on public.requests for each row execute function private.limit_posts();

-- Deletes the caller's sign-in and, through cascades, everything they posted.
-- The app removes their photos from storage first.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on all functions in schema private from public;
grant execute on function private.blocked_with(uuid) to anon, authenticated;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- what the app may touch ----------

revoke all on public.profiles, public.requests, public.dishes, public.makes,
  public.request_votes, public.saves, public.blocks, public.reports from anon, authenticated;

grant select on public.profiles, public.requests, public.dishes, public.makes to anon, authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert (dish, place) on public.requests to authenticated;
grant insert (request_id, name, inspired_by, minutes, serves, allergens, ingredients, steps, photo_path)
  on public.dishes to authenticated;
grant insert (dish_id, outcome, note, photo_path) on public.makes to authenticated;
grant delete on public.requests, public.dishes, public.makes to authenticated;
grant select, delete on public.request_votes, public.saves, public.blocks to authenticated;
grant insert (request_id) on public.request_votes to authenticated;
grant insert (dish_id) on public.saves to authenticated;
grant insert (blocked_id) on public.blocks to authenticated;
grant insert (target_type, target_id, reason) on public.reports to authenticated;

alter table public.profiles enable row level security;
alter table public.requests enable row level security;
alter table public.dishes enable row level security;
alter table public.makes enable row level security;
alter table public.request_votes enable row level security;
alter table public.saves enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;

create policy "read names" on public.profiles for select to anon, authenticated using (true);
create policy "edit own name" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "read visible" on public.requests for select to anon, authenticated
  using (author_id = (select auth.uid()) or (not hidden and not private.blocked_with(author_id)));
create policy "read visible" on public.dishes for select to anon, authenticated
  using (author_id = (select auth.uid()) or (not hidden and not private.blocked_with(author_id)));
create policy "read visible" on public.makes for select to anon, authenticated
  using (author_id = (select auth.uid()) or (not hidden and not private.blocked_with(author_id)));

create policy "add own" on public.requests for insert to authenticated with check (author_id = (select auth.uid()));
create policy "add own" on public.dishes for insert to authenticated with check (author_id = (select auth.uid()));
create policy "add own" on public.makes for insert to authenticated with check (author_id = (select auth.uid()));
create policy "delete own" on public.requests for delete to authenticated using (author_id = (select auth.uid()));
create policy "delete own" on public.dishes for delete to authenticated using (author_id = (select auth.uid()));
create policy "delete own" on public.makes for delete to authenticated using (author_id = (select auth.uid()));

create policy "own votes" on public.request_votes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own saves" on public.saves for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own blocks" on public.blocks for all to authenticated
  using (blocker_id = (select auth.uid())) with check (blocker_id = (select auth.uid()));
create policy "send reports" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));

-- ---------- photos ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg']);

create policy "add photos to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "list own photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

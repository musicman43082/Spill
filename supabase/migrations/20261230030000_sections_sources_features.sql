-- Sections, recipe sources and weekly features (Sauce of the Week).
-- Only adds things, so app versions already on phones keep working.
-- Sections and features are managed by staff in the Supabase table editor, never by the app.

create table public.sections (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,30}$'),
  name text not null check (char_length(btrim(name)) between 2 and 30),
  sort int not null default 100
);
insert into public.sections (slug, name, sort) values
  ('sauces', 'Sauces', 10),
  ('mains', 'Mains', 20),
  ('snacks-sides', 'Snacks & sides', 30),
  ('breakfast', 'Breakfast', 40),
  ('baking', 'Baking', 50),
  ('desserts', 'Desserts', 60);

alter table public.dishes
  add column section text references public.sections on update cascade on delete set null,
  add column source_name text check (char_length(btrim(source_name)) between 2 and 80),
  add column source_url text check (
    char_length(source_url) <= 300
    and source_url ~* '^https://([a-z0-9-]+\.)+[a-z]{2,}([/?#]\S*)?$'),
  add constraint source_link_needs_name check (source_url is null or source_name is not null);
create index on public.dishes (section, created_at desc);

create table public.features (
  id uuid primary key default gen_random_uuid(),
  label text not null default 'Sauce of the Week' check (char_length(btrim(label)) between 2 and 40),
  dish_id uuid not null references public.dishes on delete cascade,
  prompt text not null check (char_length(btrim(prompt)) between 2 and 120),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null default now() + interval '7 days',
  check (ends_at > starts_at)
);
create index on public.features (starts_at desc);
create index on public.features (dish_id);

revoke all on public.sections, public.features from anon, authenticated;
grant select on public.sections, public.features to anon, authenticated;
grant insert (section, source_name, source_url) on public.dishes to authenticated;

alter table public.sections enable row level security;
alter table public.features enable row level security;
create policy "read sections" on public.sections for select to anon, authenticated using (true);
-- Upcoming features stay secret until they start.
create policy "read current" on public.features for select to anon, authenticated
  using (starts_at <= now() and ends_at > now());

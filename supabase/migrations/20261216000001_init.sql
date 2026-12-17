-- Kybernetes: core schema
create type stream_type as enum ('app','shop','service','trading','home','other');
create type stream_status as enum ('active','parked','done');
create type energy as enum ('high','low','any');
create type entry_kind as enum ('note','idea','touch','win','blocker');
create type job_status as enum ('lead','quoted','booked','done','invoiced','paid','lost');

create table streams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  type stream_type not null default 'other',
  status stream_status not null default 'active',
  left_off text,
  next_action text,
  next_energy energy not null default 'any',
  next_due date,
  pinned boolean not null default false,
  last_touched_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on streams (user_id, status);

create table people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  phone text, email text, notes text,
  last_contact_at timestamptz,
  created_at timestamptz not null default now()
);
create index on people (user_id);

create table entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  stream_id uuid references streams on delete set null,
  person_id uuid references people on delete set null,
  kind entry_kind not null default 'note',
  body text not null check (length(body) > 0),
  created_at timestamptz not null default now()
);
create index on entries (stream_id, created_at desc);
create index on entries (person_id, created_at desc);
create index on entries (user_id, created_at desc);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  stream_id uuid references streams on delete set null,
  person_id uuid references people on delete set null,
  title text not null,
  status job_status not null default 'lead',
  quoted_cents int check (quoted_cents >= 0),
  paid_cents int check (paid_cents >= 0),
  due date,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index on jobs (user_id, status);
create index on jobs (stream_id);
create index on jobs (person_id);

create table briefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('daily','weekly')),
  content text not null,
  created_at timestamptz not null default now()
);
create index on briefs (user_id, kind, created_at desc);

create table settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  free_hours text,
  timezone text not null default 'Australia/Perth'
);

-- A new entry touches its stream (resets the quiet timer) and its person (last contact).
-- Filing an inbox entry later (update of stream_id/person_id) also counts.
create function touch_from_entry() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if new.stream_id is not null and (tg_op = 'INSERT' or new.stream_id is distinct from old.stream_id) then
    update streams set last_touched_at = now() where id = new.stream_id;
  end if;
  if new.person_id is not null and (tg_op = 'INSERT' or new.person_id is distinct from old.person_id) then
    update people set last_contact_at = now() where id = new.person_id;
  end if;
  return new;
end $$;

create trigger entries_touch after insert or update of stream_id, person_id on entries
  for each row execute function touch_from_entry();

-- Owner-only access on every table
do $$ declare t text; begin
  foreach t in array array['streams','people','entries','jobs','briefs','settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy owner_all on %I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Live, opt-in couple location sharing. Location rows are deleted when a
-- member turns sharing off; only that member and their paired account can read.
create table if not exists public.relationship_locations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy double precision,
  updated_at timestamptz not null default now()
);

alter table public.relationship_locations enable row level security;

drop policy if exists relationship_locations_pair_read on public.relationship_locations;
create policy relationship_locations_pair_read on public.relationship_locations
  for select to authenticated
  using (
    user_id = private.current_account_user_id()
    or (
      private.are_paired(user_id, private.current_account_user_id())
    )
  );

drop policy if exists relationship_locations_owner_insert on public.relationship_locations;
create policy relationship_locations_owner_insert on public.relationship_locations
  for insert to authenticated
  with check (user_id = private.current_account_user_id());

drop policy if exists relationship_locations_owner_update on public.relationship_locations;
create policy relationship_locations_owner_update on public.relationship_locations
  for update to authenticated
  using (user_id = private.current_account_user_id())
  with check (user_id = private.current_account_user_id());

drop policy if exists relationship_locations_owner_delete on public.relationship_locations;
create policy relationship_locations_owner_delete on public.relationship_locations
  for delete to authenticated
  using (user_id = private.current_account_user_id());

grant select, insert, update, delete on public.relationship_locations to authenticated;

create table if not exists public.relationship_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  place_name text not null check (char_length(place_name) between 1 and 120),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  visited boolean not null default false,
  created_at timestamptz not null default now(),
  visited_at timestamptz
);

create index if not exists relationship_places_owner_created_idx
  on public.relationship_places(user_id, created_at desc);

alter table public.relationship_places enable row level security;

drop policy if exists relationship_places_pair_read on public.relationship_places;
create policy relationship_places_pair_read on public.relationship_places
  for select to authenticated
  using (
    user_id = private.current_account_user_id()
    or private.are_paired(user_id, private.current_account_user_id())
  );

drop policy if exists relationship_places_owner_insert on public.relationship_places;
create policy relationship_places_owner_insert on public.relationship_places
  for insert to authenticated
  with check (user_id = private.current_account_user_id());

drop policy if exists relationship_places_owner_update on public.relationship_places;
drop policy if exists relationship_places_pair_update on public.relationship_places;
create policy relationship_places_pair_update on public.relationship_places
  for update to authenticated
  using (
    user_id = private.current_account_user_id()
    or private.are_paired(user_id, private.current_account_user_id())
  )
  with check (
    user_id = private.current_account_user_id()
    or private.are_paired(user_id, private.current_account_user_id())
  );

drop policy if exists relationship_places_owner_delete on public.relationship_places;
create policy relationship_places_owner_delete on public.relationship_places
  for delete to authenticated
  using (user_id = private.current_account_user_id());

grant select, insert, delete on public.relationship_places to authenticated;
grant update (visited, visited_at) on public.relationship_places to authenticated;

alter table public.relationship_notifications
  drop constraint if exists relationship_notifications_kind_check;
alter table public.relationship_notifications
  add constraint relationship_notifications_kind_check
  check (kind in (
    'message', 'reply', 'shared_checkin', 'shared_want', 'shared_cycle',
    'shared_symptom', 'shared_entry', 'shared_place'
  ));

alter table public.relationship_notifications
  drop constraint if exists relationship_notifications_source_table_check;
alter table public.relationship_notifications
  add constraint relationship_notifications_source_table_check
  check (source_table in (
    'partner_messages', 'relationship_checkins', 'relationship_wants',
    'period_logs', 'period_symptoms', 'relationship_entries', 'relationship_places'
  ));

create or replace function private.notify_shared_relationship_place()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_partner_id uuid := private.partner_user_id(new.user_id);
begin
  if v_partner_id is not null then
    insert into public.relationship_notifications
      (recipient_id, actor_id, kind, source_table, source_id, dedupe_key)
    values
      (v_partner_id, new.user_id, 'shared_place', 'relationship_places', new.id,
       'shared_place:' || new.id::text)
    on conflict (dedupe_key) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists notify_shared_relationship_place on public.relationship_places;
create trigger notify_shared_relationship_place
  after insert on public.relationship_places
  for each row execute function private.notify_shared_relationship_place();

revoke all on function private.notify_shared_relationship_place() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'relationship_locations'
     ) then
    alter publication supabase_realtime add table public.relationship_locations;
  end if;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'relationship_places'
     ) then
    alter publication supabase_realtime add table public.relationship_places;
  end if;
end;
$$;

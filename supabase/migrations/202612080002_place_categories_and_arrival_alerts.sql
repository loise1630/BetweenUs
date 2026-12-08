alter table public.relationship_places
  add column if not exists category text not null default 'other'
  check (category in ('home', 'school', 'work', 'other'));

alter table public.relationship_notifications
  drop constraint if exists relationship_notifications_kind_check;
alter table public.relationship_notifications
  add constraint relationship_notifications_kind_check
  check (kind in (
    'message', 'reply', 'shared_checkin', 'shared_want', 'shared_cycle',
    'shared_symptom', 'shared_entry', 'shared_place', 'place_arrival', 'place_departure'
  ));

create table if not exists private.relationship_place_presence (
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id uuid not null references public.relationship_places(id) on delete cascade,
  inside boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

alter table private.relationship_place_presence enable row level security;

create or replace function private.notify_partner_place_arrivals()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_place record;
  v_distance_m double precision;
  v_was_inside boolean;
  v_is_inside boolean;
  v_partner_id uuid := private.partner_user_id(new.user_id);
begin
  if v_partner_id is null then return new; end if;
  -- Do not fire geofence transitions from a visibly inaccurate GPS fix.
  if new.accuracy is not null and new.accuracy > 50 then return new; end if;

  for v_place in
    select id, place_name, latitude, longitude
    from public.relationship_places
    where user_id in (new.user_id, v_partner_id)
  loop
    v_distance_m := 6371000 * 2 * asin(least(1, sqrt(
      sin(radians(v_place.latitude - new.latitude) / 2)^2
      + cos(radians(new.latitude)) * cos(radians(v_place.latitude))
      * sin(radians(v_place.longitude - new.longitude) / 2)^2
    )));

    select inside into v_was_inside
    from private.relationship_place_presence
    where user_id = new.user_id and place_id = v_place.id
    for update;
    if not found then v_was_inside := false; end if;

    v_is_inside := case when v_was_inside then v_distance_m < 150 else v_distance_m <= 100 end;
    insert into private.relationship_place_presence(user_id, place_id, inside, updated_at)
    values (new.user_id, v_place.id, v_is_inside, now())
    on conflict (user_id, place_id) do update
      set inside = excluded.inside, updated_at = excluded.updated_at;

    if v_is_inside and not v_was_inside then
      insert into public.relationship_notifications
        (recipient_id, actor_id, kind, source_table, source_id, dedupe_key)
      values
        (v_partner_id, new.user_id, 'place_arrival', 'relationship_places', v_place.id,
         'place_arrival:' || gen_random_uuid()::text)
      on conflict (dedupe_key) do nothing;
    elsif v_was_inside and not v_is_inside then
      insert into public.relationship_notifications
        (recipient_id, actor_id, kind, source_table, source_id, dedupe_key)
      values
        (v_partner_id, new.user_id, 'place_departure', 'relationship_places', v_place.id,
         'place_departure:' || gen_random_uuid()::text)
      on conflict (dedupe_key) do nothing;
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists notify_partner_place_arrivals on public.relationship_locations;
create trigger notify_partner_place_arrivals
  after insert or update of latitude, longitude on public.relationship_locations
  for each row execute function private.notify_partner_place_arrivals();

revoke all on function private.notify_partner_place_arrivals() from public, anon, authenticated;

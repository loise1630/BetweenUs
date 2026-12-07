alter table public.relationship_places
  add column if not exists notes text not null default '';

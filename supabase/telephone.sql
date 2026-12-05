-- Home : « Où est mon téléphone ? » — tables.
-- À exécuter une fois dans Supabase > SQL Editor > New query > coller > Run. Peut être relancé sans risque.

-- Jeton du raccourci de l'iPhone (un par foyer). Seule son empreinte est gardée.
create table if not exists public.telephone_jeton (
  foyer_id      uuid primary key references public.foyers(id) on delete cascade,
  jeton_hash    text not null unique,
  cree          timestamptz not null default now(),
  cree_par      text,
  dernier_envoi timestamptz
);
alter table public.telephone_jeton enable row level security;
drop policy if exists telephone_jeton_foyer on public.telephone_jeton;
create policy telephone_jeton_foyer on public.telephone_jeton for all
  using (foyer_id = public.mon_foyer()) with check (foyer_id = public.mon_foyer());
grant select, insert, update, delete on public.telephone_jeton to authenticated;
revoke all on public.telephone_jeton from anon;

-- Positions envoyées par l'iPhone (gardées 8 heures).
create table if not exists public.positions (
  id        bigserial primary key,
  foyer_id  uuid not null references public.foyers(id) on delete cascade,
  quand     timestamptz not null default now(),
  lat       double precision not null,
  lon       double precision not null,
  batterie  integer,
  motif     text not null default 'manuel'
);
create index if not exists positions_foyer_quand on public.positions (foyer_id, quand desc);
alter table public.positions enable row level security;
drop policy if exists positions_lecture on public.positions;
create policy positions_lecture on public.positions for select using (foyer_id = public.mon_foyer());
grant select on public.positions to authenticated;
revoke all on public.positions from anon;

-- Droits de la fonction « position » (côté serveur uniquement)
grant usage on schema public to service_role;
grant select, update on public.telephone_jeton to service_role;
grant select, insert, delete on public.positions to service_role;
grant usage, select on sequence public.positions_id_seq to service_role;

do $$ begin
  begin alter publication supabase_realtime add table public.positions; exception when duplicate_object then null; end;
end $$;

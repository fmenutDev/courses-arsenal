-- Home : tables du planning familial (étape P1 — présences) et historique.
-- À exécuter une fois dans Supabase > SQL Editor > New query > coller > Run.
-- Peut être relancé sans risque.

create table if not exists public.membres_planning (
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  id       text not null,
  prenom   text not null,
  ordre    integer not null default 0,
  actif    boolean not null default true,
  maj      timestamptz not null default now(),
  primary key (foyer_id, id)
);

create table if not exists public.presences (
  foyer_id    uuid not null references public.foyers(id) on delete cascade,
  membre_id   text not null,
  jour        date not null,
  statut      text not null check (statut in ('present', 'absent', 'partiel')),
  periodes    text[] not null default '{}',
  commentaire text not null default '',
  maj         timestamptz not null default now(),
  primary key (foyer_id, membre_id, jour)
);

-- Semaine habituelle : un enregistrement par membre et par date d'effet.
-- jours = {"1": {"statut": "present", "periodes": []}, ... "7": {...}}  (1 = lundi)
create table if not exists public.modeles (
  foyer_id  uuid not null references public.foyers(id) on delete cascade,
  membre_id text not null,
  depuis    date not null,
  jours     jsonb not null default '{}',
  maj       timestamptz not null default now(),
  primary key (foyer_id, membre_id, depuis)
);

-- Historique : qui, quand, avant, après. Les annulations sont des entrées à part.
create table if not exists public.historique (
  foyer_id      uuid not null references public.foyers(id) on delete cascade,
  id            text not null,
  quand         timestamptz not null default now(),
  auteur        text not null,
  auteur_id     text,
  tbl           text not null,
  cle           text not null,
  avant         jsonb,
  apres         jsonb,
  annulation_de text,
  annule_par    text,
  primary key (foyer_id, id)
);
create index if not exists historique_quand on public.historique (foyer_id, quand desc);

drop trigger if exists maj_membres_planning on public.membres_planning;
create trigger maj_membres_planning before update on public.membres_planning for each row execute function public.touche_maj();
drop trigger if exists maj_presences on public.presences;
create trigger maj_presences before update on public.presences for each row execute function public.touche_maj();
drop trigger if exists maj_modeles on public.modeles;
create trigger maj_modeles before update on public.modeles for each row execute function public.touche_maj();

alter table public.membres_planning enable row level security;
alter table public.presences        enable row level security;
alter table public.modeles          enable row level security;
alter table public.historique       enable row level security;

drop policy if exists membres_planning_foyer on public.membres_planning;
create policy membres_planning_foyer on public.membres_planning for all
  using (foyer_id = public.mon_foyer()) with check (foyer_id = public.mon_foyer());
drop policy if exists presences_foyer on public.presences;
create policy presences_foyer on public.presences for all
  using (foyer_id = public.mon_foyer()) with check (foyer_id = public.mon_foyer());
drop policy if exists modeles_foyer on public.modeles;
create policy modeles_foyer on public.modeles for all
  using (foyer_id = public.mon_foyer()) with check (foyer_id = public.mon_foyer());
-- Historique : lecture et ajout par le foyer ; une entrée ne peut être modifiée que pour la marquer annulée.
drop policy if exists historique_lecture on public.historique;
create policy historique_lecture on public.historique for select using (foyer_id = public.mon_foyer());
drop policy if exists historique_ajout on public.historique;
create policy historique_ajout on public.historique for insert with check (foyer_id = public.mon_foyer());
drop policy if exists historique_marque on public.historique;
create policy historique_marque on public.historique for update
  using (foyer_id = public.mon_foyer()) with check (foyer_id = public.mon_foyer());

grant select, insert, update, delete on public.membres_planning, public.presences, public.modeles to authenticated;
grant select, insert, update on public.historique to authenticated;
revoke all on public.membres_planning, public.presences, public.modeles, public.historique from anon;

do $$ begin
  begin alter publication supabase_realtime add table public.membres_planning; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.presences;        exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.modeles;          exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.historique;       exception when duplicate_object then null; end;
end $$;

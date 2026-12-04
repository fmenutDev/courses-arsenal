-- Home : tâches et responsabilités (étape P4 du planning).
-- À exécuter une fois dans Supabase > SQL Editor > New query > coller > Run. Peut être relancé sans risque.
--   responsables : identifiants des membres ([] = à attribuer)
--   recurrence   : comme pour les événements
--   exceptions   : {"AAAA-MM-JJ": "annule"} ou {"AAAA-MM-JJ": {champs modifiés, "date": nouvelle date si reportée}}
--   faits        : {"AAAA-MM-JJ": {"<membre>": {"par": "Prénom", "quand": "…"}}}  (« _ » si personne n'est désigné)

create table if not exists public.taches (
  foyer_id     uuid not null references public.foyers(id) on delete cascade,
  id           text not null,
  titre        text not null,
  categorie    text not null default 'menage',
  echeance     date not null,
  heure        text,
  responsables jsonb not null default '[]',
  obligatoire  boolean not null default true,
  urgente      boolean not null default false,
  description  text not null default '',
  recurrence   jsonb not null default '{"freq": "none"}',
  exceptions   jsonb not null default '{}',
  faits        jsonb not null default '{}',
  maj          timestamptz not null default now(),
  primary key (foyer_id, id)
);

drop trigger if exists maj_taches on public.taches;
create trigger maj_taches before update on public.taches for each row execute function public.touche_maj();

alter table public.taches enable row level security;
drop policy if exists taches_foyer on public.taches;
create policy taches_foyer on public.taches for all
  using (foyer_id = public.mon_foyer()) with check (foyer_id = public.mon_foyer());

grant select, insert, update, delete on public.taches to authenticated;
revoke all on public.taches from anon;

do $$ begin
  begin alter publication supabase_realtime add table public.taches; exception when duplicate_object then null; end;
end $$;

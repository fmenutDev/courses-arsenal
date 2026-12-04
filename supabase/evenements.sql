-- Home : événements familiaux (étape P3 du planning).
-- À exécuter une fois dans Supabase > SQL Editor > New query > coller > Run. Peut être relancé sans risque.
--   membres    : identifiants des membres concernés ([] = toute la famille)
--   recurrence : {"freq": "none|daily|weekly|monthly|yearly", "interval": 1, "jours": [1..7], "jusqu": "AAAA-MM-JJ" ou null}
--   exceptions : {"AAAA-MM-JJ": "annule"} ou {"AAAA-MM-JJ": {champs modifiés pour cette date}}

create table if not exists public.evenements (
  foyer_id    uuid not null references public.foyers(id) on delete cascade,
  id          text not null,
  titre       text not null,
  categorie   text not null default 'autre',
  debut       date not null,
  fin         date not null,
  journee     boolean not null default true,
  heure_debut text,
  heure_fin   text,
  lieu        text not null default '',
  description text not null default '',
  membres     jsonb not null default '[]',
  recurrence  jsonb not null default '{"freq": "none"}',
  exceptions  jsonb not null default '{}',
  maj         timestamptz not null default now(),
  primary key (foyer_id, id),
  check (fin >= debut)
);

drop trigger if exists maj_evenements on public.evenements;
create trigger maj_evenements before update on public.evenements for each row execute function public.touche_maj();

alter table public.evenements enable row level security;
drop policy if exists evenements_foyer on public.evenements;
create policy evenements_foyer on public.evenements for all
  using (foyer_id = public.mon_foyer()) with check (foyer_id = public.mon_foyer());

grant select, insert, update, delete on public.evenements to authenticated;
revoke all on public.evenements from anon;

do $$ begin
  begin alter publication supabase_realtime add table public.evenements; exception when duplicate_object then null; end;
end $$;

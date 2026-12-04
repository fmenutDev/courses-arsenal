-- Home : invités (étape P2 du planning).
-- À exécuter une fois dans Supabase > SQL Editor > New query > coller > Run. Peut être relancé sans risque.
-- membre_id = l'identifiant d'un membre (ses accompagnants), ou '_foyer' pour les invités du foyer.

create table if not exists public.invites (
  foyer_id    uuid not null references public.foyers(id) on delete cascade,
  jour        date not null,
  membre_id   text not null,
  dejeuner    integer not null default 0 check (dejeuner between 0 and 50),
  diner       integer not null default 0 check (diner between 0 and 50),
  commentaire text not null default '',
  maj         timestamptz not null default now(),
  primary key (foyer_id, jour, membre_id)
);

drop trigger if exists maj_invites on public.invites;
create trigger maj_invites before update on public.invites for each row execute function public.touche_maj();

alter table public.invites enable row level security;
drop policy if exists invites_foyer on public.invites;
create policy invites_foyer on public.invites for all
  using (foyer_id = public.mon_foyer()) with check (foyer_id = public.mon_foyer());

grant select, insert, update, delete on public.invites to authenticated;
revoke all on public.invites from anon;

do $$ begin
  begin alter publication supabase_realtime add table public.invites; exception when duplicate_object then null; end;
end $$;

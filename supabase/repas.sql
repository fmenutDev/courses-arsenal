-- Home : menus des repas (étape P5 du planning).
-- À exécuter une fois dans Supabase > SQL Editor > New query > coller > Run. Peut être relancé sans risque.

create table if not exists public.repas (
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  jour     date not null,
  repas    text not null check (repas in ('dejeuner', 'diner')),
  menu     text not null default '',
  maj      timestamptz not null default now(),
  primary key (foyer_id, jour, repas)
);

drop trigger if exists maj_repas on public.repas;
create trigger maj_repas before update on public.repas for each row execute function public.touche_maj();

alter table public.repas enable row level security;
drop policy if exists repas_foyer on public.repas;
create policy repas_foyer on public.repas for all
  using (foyer_id = public.mon_foyer()) with check (foyer_id = public.mon_foyer());

grant select, insert, update, delete on public.repas to authenticated;
revoke all on public.repas from anon;

do $$ begin
  begin alter publication supabase_realtime add table public.repas; exception when duplicate_object then null; end;
end $$;

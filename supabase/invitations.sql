-- Home : invitations envoyées par e-mail depuis Réglages → Membres.
-- À exécuter une fois dans Supabase > SQL Editor > New query > coller > Run. Peut être relancé sans risque.

create table if not exists public.invitations (
  id        bigserial primary key,
  foyer_id  uuid not null references public.foyers(id) on delete cascade,
  email     text not null,
  prenom    text,
  par       text,
  envoye    timestamptz not null default now()
);
create index if not exists invitations_foyer on public.invitations (foyer_id, envoye desc);
alter table public.invitations enable row level security;
drop policy if exists invitations_lecture on public.invitations;
create policy invitations_lecture on public.invitations for select using (foyer_id = public.mon_foyer());
grant select on public.invitations to authenticated;
revoke all on public.invitations from anon;

-- Droits de la fonction « inviter » (côté serveur uniquement)
grant usage on schema public to service_role;
grant select on public.membres, public.foyers to service_role;
grant select, insert on public.invitations to service_role;
grant usage, select on sequence public.invitations_id_seq to service_role;

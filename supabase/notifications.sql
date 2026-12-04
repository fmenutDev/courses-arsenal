-- Home : notifications sur téléphone (étape P6) — tables.
-- À exécuter une fois dans Supabase > SQL Editor > New query > coller > Run. Peut être relancé sans risque.

-- Un enregistrement par téléphone abonné.
create table if not exists public.push_abonnements (
  id         text primary key,                       -- empreinte de l'adresse d'envoi
  foyer_id   uuid not null references public.foyers(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  membre_id  text,                                   -- la ligne du planning de cette personne
  endpoint   text not null,
  p256dh     text not null,
  auth       text not null,
  prefs      jsonb not null default '{"veille": true, "jour": true, "retard": true, "silence_debut": "22:00", "silence_fin": "07:00"}',
  cree       timestamptz not null default now(),
  maj        timestamptz not null default now()
);
drop trigger if exists maj_push_abonnements on public.push_abonnements;
create trigger maj_push_abonnements before update on public.push_abonnements for each row execute function public.touche_maj();

alter table public.push_abonnements enable row level security;
drop policy if exists push_les_miens on public.push_abonnements;
create policy push_les_miens on public.push_abonnements for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and foyer_id = public.mon_foyer());
grant select, insert, update, delete on public.push_abonnements to authenticated;
revoke all on public.push_abonnements from anon;

-- Rappels déjà envoyés (pour ne jamais envoyer deux fois le même). Réservé à la fonction d'envoi.
create table if not exists public.push_envois (
  cle      text primary key,
  foyer_id uuid,
  envoye   timestamptz not null default now()
);
alter table public.push_envois enable row level security;
revoke all on public.push_envois from anon, authenticated;

-- Droits de la fonction d'envoi (les projets récents n'en donnent aucun par défaut)
grant usage on schema public to service_role;
grant select on public.taches to service_role;
grant select, insert, update, delete on public.push_abonnements to service_role;
grant select, insert, update, delete on public.push_envois to service_role;

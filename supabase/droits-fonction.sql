-- Home : droits de la fonction d'envoi (rôle « service_role », utilisé uniquement côté serveur).
-- Les projets Supabase récents ne donnent aucun droit par défaut, même à ce rôle.
-- À exécuter une fois dans Supabase > SQL Editor > New query > coller > Run.
grant usage on schema public to service_role;
grant select on public.taches to service_role;
grant select, insert, update, delete on public.push_abonnements to service_role;
grant select, insert, update, delete on public.push_envois to service_role;

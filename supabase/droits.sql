-- Courses Arsenal : droits d'accès (complément à schema.sql, déjà inclus dedans pour une nouvelle installation)
-- Les projets Supabase récents n'ouvrent plus les tables par défaut.
-- Seules les personnes connectées y ont droit ; les règles RLS limitent chacune à son foyer.
grant usage on schema public to authenticated;
grant select on public.foyers, public.membres to authenticated;
grant select, insert, update, delete on public.articles, public.listes, public.lignes to authenticated;
revoke all on public.foyers, public.membres, public.articles, public.listes, public.lignes from anon;

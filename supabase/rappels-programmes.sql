-- Home : déclenche la fonction « rappels » toutes les 15 minutes.
-- À exécuter APRÈS avoir déployé la fonction et défini ses secrets.
-- Remplacer CRON_SECRET_ICI par la valeur CRON_SECRET (fichier supabase/secrets.local.txt, jamais publié).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('home-rappels') where exists (select 1 from cron.job where jobname = 'home-rappels');
select cron.schedule('home-rappels', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://okqporasfbhqumxkpuxm.supabase.co/functions/v1/rappels',
    headers := '{"Content-Type": "application/json", "x-cron-secret": "CRON_SECRET_ICI"}'::jsonb,
    body := '{}'::jsonb
  )
$$);

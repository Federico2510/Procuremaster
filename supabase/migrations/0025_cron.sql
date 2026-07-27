-- Requires pg_cron extension (enabled in 0001_extensions.sql)
select cron.schedule(
  'purge-old-notifications',
  '0 3 * * *', -- daily at 3am UTC
  $$ delete from public.notifications where created_at < now() - interval '90 days'; $$
);

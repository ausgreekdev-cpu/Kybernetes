-- Scheduled BDM briefs. Requires two Vault secrets (see README):
--   project_url  = https://YOUR-PROJECT.supabase.co
--   cron_secret  = the same random string you set as the CRON_SECRET function secret
-- Times are UTC. Perth is UTC+8 with no daylight saving:
--   06:30 Perth daily  = 22:30 UTC the previous day
--   18:00 Perth Sunday = 10:00 UTC Sunday
create extension if not exists pg_cron;
create extension if not exists pg_net;

create function call_bdm(action text) returns void
language plpgsql security definer set search_path = public, extensions, vault as $$
begin
  perform net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/bdm',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := jsonb_build_object('action', action),
    timeout_milliseconds := 60000
  );
end $$;
revoke execute on function call_bdm(text) from public, anon, authenticated;

select cron.schedule('bdm-daily-brief', '30 22 * * *', $$select call_bdm('brief')$$);
select cron.schedule('bdm-weekly-review', '0 10 * * 0', $$select call_bdm('weekly')$$);

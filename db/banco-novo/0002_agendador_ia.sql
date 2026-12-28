-- =====================================================================
-- Agendador da Análise IA — SOMENTE para o Supabase NOVO.
-- Aplique depois de 0001_seguranca_auth.sql e depois que o app estiver
-- publicado (precisa da URL pública).
--
-- A cada 2 minutos o pg_cron chama, via pg_net:
--   POST <url-do-app>/api/public/ia/processar
--   Authorization: Bearer <IA_PROCESSAR_SECRET>
--
-- A URL e o segredo NÃO ficam neste arquivo: são lidos do Vault na hora de
-- cada execução. Antes de aplicar, no SQL Editor (não salve isso no Git):
--
--   select vault.create_secret('https://SEU-APP.exemplo.com', 'ia_processar_url');
--   select vault.create_secret('<mesmo valor de IA_PROCESSAR_SECRET>', 'ia_processar_secret');
--
-- Para trocar um valor depois:
--   select vault.update_secret(id, '<novo valor>') from vault.secrets where name = 'ia_processar_secret';
-- (Na rotação, configure IA_PROCESSAR_SECRET_PREVIOUS no servidor antes de trocar aqui.)
--
-- Conferir execuções:
--   select * from cron.job_run_details order by start_time desc limit 20;
--   select status_code, content from net._http_response order by created desc limit 20;
-- Desligar:
--   select cron.unschedule('ia-processar');
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if (select count(*) from vault.decrypted_secrets
      where name in ('ia_processar_url', 'ia_processar_secret')
        and coalesce(decrypted_secret, '') <> '') < 2 then
    raise exception 'Crie antes os segredos ia_processar_url e ia_processar_secret no Vault (ver topo do arquivo).';
  end if;
  if length((select decrypted_secret from vault.decrypted_secrets where name = 'ia_processar_secret')) < 32 then
    raise exception 'ia_processar_secret precisa ter no mínimo 32 caracteres (igual a IA_PROCESSAR_SECRET).';
  end if;
  if (select decrypted_secret from vault.decrypted_secrets where name = 'ia_processar_url') !~ '^https://' then
    raise exception 'ia_processar_url precisa começar com https://';
  end if;
end $$;

-- Idempotente: reaplicar o arquivo substitui o job.
select cron.unschedule(jobid) from cron.job where jobname = 'ia-processar';

select cron.schedule(
  'ia-processar',
  '*/2 * * * *',
  $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'ia_processar_url'), '/')
             || '/api/public/ia/processar',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'ia_processar_secret')
      ),
      body := '{}'::jsonb,
      -- 10 min: um passo da IA pode levar minutos, e na Cloudflare (Workers) o pedido é cancelado se
      -- quem chamou desistir; com prazo curto a etapa cairia e, após 2 quedas, a análise pausaria.
      timeout_milliseconds := 600000
    );
  $job$
);

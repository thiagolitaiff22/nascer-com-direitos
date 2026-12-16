-- 66 · Correções da análise geral de bugs (16/12/2026)
-- Pedido: "ATUALIZE TODOS OS BUGS E REATUALIZE O SISTEMA OFICIAL".
--
-- 1) Agenda a régua de avisos (a cada 10 min, 8h às 17h50 de Manaus) e a consulta diária ao DataJud (7h de Manaus, seg a sáb),
--    que nunca tinham sido agendadas (o 06_agendador.sql ficou com SEU-PROJETO). A régua continua DESLIGADA na configuração:
--    o agendamento só roda quando alguém ligar a régua em Configurações. O DataJud só consulta e marca novidade na mãe;
--    precisa da chave pública do CNJ em Configurações › Integrações.
-- 2) Configurações (tabela config): só administradores criam e alteram. Antes, qualquer pessoa da equipe podia mudar pela API.
-- 3) Higiene apontada pelo Supabase: caminho de busca fixo nas 4 funções que não tinham.
-- Não apaga dados. Pode rodar de novo.

-- 1) agendadores
do $$
declare v_url text := 'https://rqgaliouhuulycbxxmjd.supabase.co/functions/v1/lembrete-whatsapp';
begin
  perform cron.unschedule(jobid) from cron.job where jobname in ('regua-avisos', 'tribunal-datajud');
  perform cron.schedule('regua-avisos', '*/10 12-21 * * *', format($job$
    select net.http_post(
      url := %L,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-regua-token', (select valor from public.segredos where nome = 'regua_token')),
      body := '{"acao":"regua"}'::jsonb,
      timeout_milliseconds := 120000
    );
  $job$, v_url));
  perform cron.schedule('tribunal-datajud', '0 11 * * 1-6', format($job$
    select net.http_post(
      url := %L,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-regua-token', (select valor from public.segredos where nome = 'regua_token')),
      body := '{"acao":"tribunal-cron"}'::jsonb,
      timeout_milliseconds := 120000
    );
  $job$, v_url));
end $$;

-- 2) configurações só para administradores
drop policy if exists membro_cria on public.config;
drop policy if exists membro_altera on public.config;
drop policy if exists admin_cria on public.config;
drop policy if exists admin_altera on public.config;
create policy admin_cria on public.config for insert to authenticated with check ((select public.minha_funcao()) = 'admin');
create policy admin_altera on public.config for update to authenticated using ((select public.minha_funcao()) = 'admin') with check ((select public.minha_funcao()) = 'admin');

-- 3) caminho de busca fixo
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('carimbar', 'etapa_da_cliente', 'nit_valido', 'proteger_ultimo_admin')
  loop
    execute format('alter function %s set search_path = public, extensions', f.sig);
  end loop;
end $$;

-- conferência
select jobname, schedule, active from cron.job order by 1;

-- 64 · Fluxo sem travas, Fase 1 (16/12/2026)
-- Pedido: "arrumar como esses clientes vão chegar no sistema... os cadastros rápidos, o closer... o pós-venda, que agora chamamos de
-- Sucesso do cliente... para que esse fluxo de fato funcione e não tenha travas".
--
-- O que este arquivo faz no banco (o sistema já faz o mesmo na tela quando alguém está com ele aberto; aqui vale também de madrugada):
-- 1) Cadastro rápido que chega sem closer ganha um closer em rodízio: o closer ativo (equipe.cargo = 'closer') com menos mães abertas.
--    Grava contatoCloser, contatoCloserEmail e distribuidoEm (o prazo de 15 minutos do primeiro contato conta daqui).
-- 2) Mãe com contrato no Sucesso do cliente (antes da Fila de protocolo) e sem responsável ganha o agente de Sucesso do cliente
--    (equipe.cargo = 'posvenda') com menos mães. Grava posResp, posRespEmail e posDistribuidoEm.
-- 3) Desliga a multa automática de 50% do "Em contato" (agendador contato-expirar do SQL 48). O prazo passa a contar da chegada da mãe
--    e o atraso aparece em vermelho na lista do Cadastro rápido, sem desconto automático.
-- 4) Distribui agora as mães que já estão sem dono.
-- Só acrescenta um gatilho e uma função, e completa campos vazios: não apaga dados. Pode rodar de novo.

-- 1 e 2) escolha do dono
create or replace function public.dono_da_vez(p_cargo text) returns public.equipe
language sql stable security definer set search_path = public as $$
  select e.* from public.equipe e
  where e.ativo and e.cargo = p_cargo and coalesce(e.email, '') <> ''
  order by (
    select count(*) from public.clientes c
    where case when p_cargo = 'closer'
      then coalesce(c.data ->> 'cadastroRapido', 'false') = 'true' and coalesce(c.data ->> 'contratoEm', '') = ''
           and coalesce(c.data ->> 'leadStatus', '') <> 'desqualificado' and coalesce(c.data ->> 'arquivado', 'false') <> 'true'
           and lower(coalesce(c.data ->> 'contatoCloserEmail', '')) = lower(e.email)
      else coalesce(c.data ->> 'contratoEm', '') <> '' and coalesce(c.data ->> 'arquivado', 'false') <> 'true'
           and coalesce(c.data ->> 'processo', '') = '' and coalesce(c.data ->> 'der', '') = '' and coalesce(c.data ->> 'protocoloInss', '') = ''
           and lower(coalesce(c.data ->> 'posRespEmail', '')) = lower(e.email)
    end
  ), e.nome
  limit 1
$$;
revoke all on function public.dono_da_vez(text) from public, anon, authenticated;

create or replace function public.distribuir_dono() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb := new.data; u public.equipe; agora text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  -- cadastro rápido esperando o closer, sem closer
  if coalesce(d ->> 'cadastroRapido', 'false') = 'true' and coalesce(d ->> 'contratoEm', '') = ''
     and coalesce(d ->> 'leadStatus', '') <> 'desqualificado' and coalesce(d ->> 'arquivado', 'false') <> 'true'
     and coalesce(d ->> 'processo', '') = '' and coalesce(d ->> 'contatoCloserEmail', '') = '' then
    u := public.dono_da_vez('closer');
    if u.email is not null then
      d := d || jsonb_build_object('contatoCloser', coalesce(nullif(u.nome, ''), u.email), 'contatoCloserEmail', lower(u.email), 'distribuidoEm', agora);
    end if;
  end if;
  -- contrato fechado, ainda no Sucesso do cliente (antes da Fila de protocolo e do INSS), sem responsável
  if coalesce(d ->> 'contratoEm', '') <> '' and coalesce(d ->> 'arquivado', 'false') <> 'true'
     and coalesce(d ->> 'processo', '') = '' and coalesce(d ->> 'der', '') = '' and coalesce(d ->> 'protocoloInss', '') = ''
     and coalesce(d ->> 'pvAnalise', '') not in ('em_analise', 'aprovado') and coalesce(d ->> 'posRespEmail', '') = '' then
    u := public.dono_da_vez('posvenda');
    if u.email is not null then
      d := d || jsonb_build_object('posResp', coalesce(nullif(u.nome, ''), u.email), 'posRespEmail', lower(u.email), 'posDistribuidoEm', agora);
    end if;
  end if;
  new.data := d;
  return new;
end $$;

drop trigger if exists distribuir_dono on public.clientes;
create trigger distribuir_dono before insert or update on public.clientes
  for each row execute function public.distribuir_dono();

-- 3) sem multa automática do "Em contato"
do $$ begin
  if exists (select 1 from cron.job where jobname = 'contato-expirar') then perform cron.unschedule('contato-expirar'); end if;
exception when undefined_table or invalid_schema_name then null;
end $$;

-- 4) distribui agora quem já está sem dono (o gatilho completa só os campos vazios)
update public.clientes c set data = c.data
where (coalesce(c.data ->> 'cadastroRapido', 'false') = 'true' and coalesce(c.data ->> 'contratoEm', '') = '' and coalesce(c.data ->> 'leadStatus', '') <> 'desqualificado'
       and coalesce(c.data ->> 'arquivado', 'false') <> 'true' and coalesce(c.data ->> 'contatoCloserEmail', '') = '')
   or (coalesce(c.data ->> 'contratoEm', '') <> '' and coalesce(c.data ->> 'arquivado', 'false') <> 'true' and coalesce(c.data ->> 'processo', '') = ''
       and coalesce(c.data ->> 'der', '') = '' and coalesce(c.data ->> 'protocoloInss', '') = '' and coalesce(c.data ->> 'posRespEmail', '') = '');

-- conferência: as mães sem dono devem dar 0 (se der mais, falta closer ou agente de Sucesso do cliente ativo na equipe)
select
  (select count(*) from public.clientes where coalesce(data ->> 'cadastroRapido', 'false') = 'true' and coalesce(data ->> 'contratoEm', '') = ''
     and coalesce(data ->> 'leadStatus', '') <> 'desqualificado' and coalesce(data ->> 'arquivado', 'false') <> 'true' and coalesce(data ->> 'contatoCloserEmail', '') = '') as rapido_sem_closer,
  (select count(*) from public.clientes where coalesce(data ->> 'contratoEm', '') <> '' and coalesce(data ->> 'arquivado', 'false') <> 'true' and coalesce(data ->> 'processo', '') = ''
     and coalesce(data ->> 'der', '') = '' and coalesce(data ->> 'protocoloInss', '') = '' and coalesce(data ->> 'posRespEmail', '') = '') as sucesso_sem_responsavel,
  (select count(*) from cron.job where jobname = 'contato-expirar') as multa_ligada;

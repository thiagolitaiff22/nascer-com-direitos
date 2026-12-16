-- 65 · Supervisão geral no aplicativo, com o mesmo CPF e a mesma senha do sistema (16/12/2026)
-- Pedido: "o mesmo cadastro da Manu deve ser o do Kalleb... eles têm acesso tanto ao sistema quanto ao aplicativo, com a mesma senha".
-- O gestor (administrador) já entra no aplicativo com o CPF e a senha do sistema (SQL 59). A Supervisão geral (cargo 'supervisao', SQL 63)
-- era mandada para o sistema. Agora ela entra no aplicativo do mesmo jeito que o gestor:
-- 1) gestor_app_entrar: aceita administrador ou Supervisão geral ativa.
-- 2) gestor_painel: a Supervisão geral vê a rede inteira (todos os supervisores e consultores), como no sistema.
-- 3) gestor_criar_parceiro: a Supervisão geral também cadastra consultores pelo aplicativo; os valores de repasse ficam zerados até o gestor definir.
-- Só troca funções: não altera nem apaga dados. Pode rodar de novo.

-- 1) entrada no aplicativo
create or replace function public.gestor_app_entrar()
returns jsonb language plpgsql security definer set search_path = public as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', '')); nm text; pid text; t text;
begin
  if em = '' then return jsonb_build_object('erro', 'Entre de novo.'); end if;
  select q.nome into nm from public.equipe q where lower(q.email) = em and coalesce(q.ativo, true)
    and (coalesce(public.minha_funcao(), '') = 'admin' or q.cargo = 'supervisao') limit 1;
  if nm is null then return jsonb_build_object('erro', 'Este acesso é só para gestores e para a Supervisão geral.'); end if;
  pid := 'gestor:' || em;
  select token into t from public.campo_acessos where prosp_id = pid and ativo order by criado_em desc limit 1;
  if t is null then
    t := replace(replace(encode(extensions.gen_random_bytes(18), 'base64'), '+', '-'), '/', '_');
    insert into public.campo_acessos (token, prosp_id, criado_por) values (t, pid, pid);
  end if;
  return jsonb_build_object('ok', true, 'token', t, 'nome', nm);
end $$;
revoke all on function public.gestor_app_entrar() from public, anon;
grant execute on function public.gestor_app_entrar() to authenticated;

-- 2) painel no aplicativo
create or replace function public.gestor_painel(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare pid text; em text; nm text; r jsonb; tudo boolean;
begin
  select a.prosp_id into pid from public.campo_acessos a where a.token = p_token and a.ativo and length(p_token) >= 20 and a.prosp_id like 'gestor:%';
  if pid is null then return null; end if;
  em := substr(pid, 8);
  select q.nome into nm from public.equipe q where lower(q.email) = em and coalesce(q.ativo, true) limit 1;
  if nm is null then return null; end if;   -- saiu da equipe: o acesso deixa de mostrar a rede
  -- Supervisão geral (SQL 65): vê a rede inteira, como no sistema
  tudo := exists (select 1 from public.equipe q where lower(q.email) = em and coalesce(q.ativo, true) and q.cargo = 'supervisao');
  with l1 as (   -- a equipe do gestor: o "Gestor responsável" escolhido no BI; sem escolha, quem o gestor cadastrou pelo painel dele
    select p.id, p.data from public.prospectadores p
    where lower(coalesce(p.data ->> 'gestorEmail', case when p.data ->> 'criadoPor' like 'gestor:%' then substr(p.data ->> 'criadoPor', 8) end, '')) = em
       or (tudo and coalesce(p.data ->> 'prospectadorId', '') = '')
  ), l2 as (     -- parceiros dos prospectadores dele
    select x.id, x.data, l1.id as via from public.prospectadores x join l1 on x.data ->> 'prospectadorId' = l1.id
    where not exists (select 1 from l1 z where z.id = x.id)
  ), todos as (
    select id, id as dono from l1 union all select id, via as dono from l2
  ), cl as (     -- mães da rede (e as que o gestor mesmo cadastrou no BI)
    select c.id, c.data, t.dono from public.clientes c join todos t on t.id = c.data ->> 'responsavelId'
    union all
    select c.id, c.data, null from public.clientes c
    where (lower(coalesce(c.data ->> 'criadoPorEmail', '')) = em or c.data ->> 'responsavelId' = pid) and not exists (select 1 from todos t where t.id = c.data ->> 'responsavelId')
  )
  select jsonb_build_object(
    'atualizado', now(), 'nome', nm,
    'parceiros', coalesce((select jsonb_agg(jsonb_build_object(
        'id', l1.id, 'nome', coalesce(l1.data ->> 'nome', ''), 'perfil', coalesce(l1.data ->> 'perfil', 'parceiro'),
        'tipo', coalesce(l1.data ->> 'tipo', 'pessoa'), 'clinica', coalesce(l1.data ->> 'clinica', ''),
        'cidade', coalesce(nullif(l1.data ->> 'cidadeParc', ''), l1.data ->> 'regiao', ''), 'telefone', coalesce(l1.data ->> 'telefone', ''),
        'usuario', (select l.usuario from public.campo_logins l where l.prosp_id = l1.id limit 1),
        'ativo', coalesce((select l.ativo from public.campo_logins l where l.prosp_id = l1.id limit 1), false),
        'criadoEm', coalesce(l1.data ->> 'criadoEm', ''),
        'indicacoes', (select count(*) from cl where cl.dono = l1.id),
        'contratos', (select count(*) from cl where cl.dono = l1.id and coalesce(trim(cl.data ->> 'contratoEm'), '') <> ''),
        'concedidos', (select count(*) from cl where cl.dono = l1.id and (cl.data ->> 'inssStatus' = 'concedido' or cl.data ->> 'resultado' in ('procedente', 'parcial', 'acordo'))),
        'parceirosQtd', (select count(*) from l2 where l2.via = l1.id),
        'rede', coalesce((select jsonb_agg(jsonb_build_object(
            'id', l2.id, 'nome', coalesce(l2.data ->> 'nome', ''), 'perfil', coalesce(l2.data ->> 'perfil', 'parceiro'),
            'tipo', coalesce(l2.data ->> 'tipo', 'pessoa'), 'clinica', coalesce(l2.data ->> 'clinica', ''),
            'cidade', coalesce(nullif(l2.data ->> 'cidadeParc', ''), l2.data ->> 'regiao', ''), 'telefone', coalesce(l2.data ->> 'telefone', ''),
            'usuario', (select l.usuario from public.campo_logins l where l.prosp_id = l2.id limit 1),
            'ativo', coalesce((select l.ativo from public.campo_logins l where l.prosp_id = l2.id limit 1), false),
            'criadoEm', coalesce(l2.data ->> 'criadoEm', ''),
            'indicacoes', (select count(*) from cl where cl.data ->> 'responsavelId' = l2.id),
            'contratos', (select count(*) from cl where cl.data ->> 'responsavelId' = l2.id and coalesce(trim(cl.data ->> 'contratoEm'), '') <> ''),
            'concedidos', (select count(*) from cl where cl.data ->> 'responsavelId' = l2.id and (cl.data ->> 'inssStatus' = 'concedido' or cl.data ->> 'resultado' in ('procedente', 'parcial', 'acordo'))))
          order by l2.data ->> 'nome') from l2 where l2.via = l1.id), '[]'::jsonb))
      order by (select count(*) from cl where cl.dono = l1.id) desc, l1.data ->> 'nome') from l1), '[]'::jsonb),
    'clientes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', cl.id, 'nome', cl.data ->> 'nome', 'contato', cl.data ->> 'contato',
        'cadastro', coalesce(nullif(cl.data ->> 'dataCadastro', ''), left(cl.data ->> 'criadoEm', 10)),
        'tipoSegurada', cl.data ->> 'tipoSegurada', 'crianca', cl.data ->> 'crianca', 'criancaNasc', cl.data ->> 'criancaNasc',
        'requerido', coalesce(trim(cl.data ->> 'der'), '') <> '' or coalesce(trim(cl.data ->> 'protocoloInss'), '') <> '',
        'inssStatus', cl.data ->> 'inssStatus', 'protocolado', coalesce(trim(cl.data ->> 'processo'), '') <> '',
        'audData', cl.data ->> 'audData', 'audHora', cl.data ->> 'audHora', 'online', coalesce(cl.data ->> 'online', '') = 'true',
        'resultado', case when cl.data ->> 'resultado' in ('procedente', 'parcial', 'acordo', 'improcedente', 'extinto', 'ausente') then cl.data ->> 'resultado' end,
        'comparecimento', cl.data ->> 'comparecimento', 'origem', cl.data ->> 'origem',
        'faltaDocs', cl.data -> 'faltaDocs', 'temPasta', coalesce(cl.data ->> 'pastaId', '') <> '',
        'confirmada', coalesce(trim(cl.data ->> 'contratoEm'), '') <> '',
        'liberada', (cl.data ->> 'inssStatus' = 'concedido' or cl.data ->> 'resultado' in ('procedente', 'parcial', 'acordo')),
        'desqualificada', cl.data ->> 'leadStatus' = 'desqualificado', 'arquivada', coalesce(cl.data ->> 'arquivado', '') = 'true',
        'resp', cl.data ->> 'responsavelId', 'dono', cl.dono,
        'parceiro', (select coalesce(nullif(p.data ->> 'clinica', ''), p.data ->> 'nome') from public.prospectadores p where p.id = cl.data ->> 'responsavelId'),
        'prospectador', (select p.data ->> 'nome' from public.prospectadores p where p.id = cl.dono))
      order by cl.data ->> 'criadoEm' desc) from cl), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke all on function public.gestor_painel(text) from public;
grant execute on function public.gestor_painel(text) to anon, authenticated;

-- 3) cadastro de consultores pelo aplicativo
create or replace function public.gestor_criar_parceiro(
  p_token text, p_nome text, p_tipo text, p_clinica text, p_cidade text, p_telefone text, p_usuario text, p_senha text,
  p_ganho boolean default true, p_com_conf numeric default 0, p_com_lib numeric default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me text; em text; u text := lower(trim(coalesce(p_usuario, ''))); novo text; reg text; tp text; adm boolean;
begin
  if u ~ '^[0-9. -]+$' then u := regexp_replace(u, '\D', '', 'g'); end if;
  select a.prosp_id into me from public.campo_acessos a where a.token = p_token and a.ativo and length(p_token) >= 20 and a.prosp_id like 'gestor:%';
  if me is null then return jsonb_build_object('erro', 'Acesso inválido. Entre de novo.'); end if;
  em := substr(me, 8);
  -- só quem continua na equipe do BI como administrador (o mesmo que o aplicativo exige para entrar como gestor)
  select case when coalesce(array_length(q.estados, 1), 0) = 1 then q.estados[1] else '' end into reg
    from public.equipe q where lower(q.email) = em and coalesce(q.ativo, true) and (q.funcao = 'admin' or q.cargo = 'supervisao') limit 1;
  if not found then return jsonb_build_object('erro', 'Este acesso é só para gestores e para a Supervisão geral.'); end if;
  -- valores de repasse: só o gestor define (SQL 63); o consultor que a Supervisão geral cadastra fica com os valores zerados até o gestor definir no sistema
  adm := exists (select 1 from public.equipe q where lower(q.email) = em and coalesce(q.ativo, true) and q.funcao = 'admin');
  if not adm then p_com_conf := 0; p_com_lib := 0; end if;
  if length(trim(coalesce(p_nome, ''))) < 3 then return jsonb_build_object('erro', 'Informe o nome do parceiro.'); end if;
  tp := case when p_tipo = 'clinica' then 'clinica' else 'pessoa' end;
  if tp = 'clinica' and length(trim(coalesce(p_clinica, ''))) < 2 then return jsonb_build_object('erro', 'Informe o nome da clínica.'); end if;
  if u !~ '^[a-z0-9._-]{3,30}$' then return jsonb_build_object('erro', 'Usuário: de 3 a 30 letras ou números, sem espaço nem acento.'); end if;
  if length(coalesce(p_senha, '')) < 6 then return jsonb_build_object('erro', 'A senha precisa ter pelo menos 6 caracteres.'); end if;
  if exists (select 1 from public.campo_logins where usuario = u) then return jsonb_build_object('erro', 'Este usuário já existe. Escolha outro.'); end if;
  novo := replace(gen_random_uuid()::text, '-', '');
  insert into public.prospectadores (id, data) values (novo, jsonb_build_object(
    'nome', trim(p_nome), 'tipo', tp, 'clinica', case when tp = 'clinica' then trim(p_clinica) else '' end,
    'regiao', trim(coalesce(p_cidade, '')), 'regiaoId', coalesce(reg, ''), 'gestorEmail', em,
    'telefone', trim(coalesce(p_telefone, '')), 'ativo', true, 'semGanho', not coalesce(p_ganho, true),
    'comConf', case when coalesce(p_ganho, true) then greatest(coalesce(p_com_conf, 0), 0) else 0 end,
    'comLib', case when coalesce(p_ganho, true) then greatest(coalesce(p_com_lib, 0), 0) else 0 end,
    'criadoEm', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'atualizadoEm', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'criadoPor', me));
  insert into public.campo_logins (usuario, prosp_id, senha_hash, senha_ver, trocar_senha, atualizado_por)
  values (u, novo, extensions.crypt(p_senha, extensions.gen_salt('bf')), p_senha, true, me);
  return jsonb_build_object('ok', true, 'id', novo, 'usuario', u);
end $$;
revoke all on function public.gestor_criar_parceiro(text, text, text, text, text, text, text, text, boolean, numeric, numeric) from public;
grant execute on function public.gestor_criar_parceiro(text, text, text, text, text, text, text, text, boolean, numeric, numeric) to anon, authenticated;

-- conferência: quem entra no aplicativo com o CPF e a senha do sistema
select nome, funcao, cargo, cpf from public.equipe where ativo and (funcao = 'admin' or cargo = 'supervisao') order by nome;

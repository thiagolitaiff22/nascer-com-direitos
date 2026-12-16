-- 63 · Supervisão geral cadastra consultores e supervisores (09/12 e 16/12/2026)
-- Pedido: "a Manuela, supervisora-chefe, geral, não está conseguindo cadastrar consultores e nem supervisores".
-- Nomes: consultor = parceiro (pessoa) · supervisor = prospectador (tem login no aplicativo e cadastra parceiros na região dele).
-- Novo cargo "supervisao" (Supervisão geral) na equipe; a funcao continua 'assistente': não vira administradora.
-- No sistema (BI), a supervisão geral cadastra e edita consultores/parceiros e supervisores e cria o usuário e a senha deles no aplicativo.
-- Os valores de repasse (quanto o parceiro e o prospectador recebem) continuam só com o gestor.
-- 1) cargo 'supervisao' aceito na tabela equipe
-- 2) pode_cadastrar_parceiros(): administrador ou supervisão geral ativa
-- 3) campo_link, campo_url_status, campo_login_status e campo_definir_login: liberadas também para a supervisão geral,
--    só para parceiros e prospectadores que existem (nunca para o acesso "gestor:" de um administrador)
-- 4) supervisor cadastrado pelo BI sem região: a região passa a ser o estado informado (o aplicativo usa a região
--    para listar as cidades e para o estado dos parceiros que ele cadastrar)
-- Só troca funções e completa a região vazia: não apaga dados. Pode rodar de novo.

-- 1) cargo
alter table public.equipe drop constraint if exists equipe_cargo_check;
alter table public.equipe add constraint equipe_cargo_check
  check (cargo is null or cargo in ('closer', 'operacional', 'judicial', 'posvenda', 'supervisao', 'admin'));

-- 2) quem pode cadastrar consultores/parceiros e supervisores
create or replace function public.pode_cadastrar_parceiros()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.minha_funcao() = 'admin', false) or exists (
    select 1 from public.equipe q
    where q.email = lower(coalesce(auth.jwt() ->> 'email', '')) and q.ativo and q.cargo = 'supervisao')
$$;
revoke all on function public.pode_cadastrar_parceiros() from public, anon;
grant execute on function public.pode_cadastrar_parceiros() to authenticated;

-- a supervisão geral só mexe no acesso de parceiros e prospectadores cadastrados (o administrador continua sem limite)
create or replace function public.pode_mexer_acesso(p_prosp text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.minha_funcao() = 'admin', false) or (
    public.pode_cadastrar_parceiros()
    and coalesce(p_prosp, '') not like 'gestor:%'
    and exists (select 1 from public.prospectadores p where p.id = p_prosp))
$$;
revoke all on function public.pode_mexer_acesso(text) from public, anon;
grant execute on function public.pode_mexer_acesso(text) to authenticated;

-- 3a) link do aplicativo (mesma função do SQL 09)
create or replace function public.campo_link(p_prosp text, p_novo boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if not public.pode_mexer_acesso(p_prosp) then raise exception 'Só o gestor ou a supervisão geral.'; end if;
  if p_novo then update public.campo_acessos set ativo = false where prosp_id = p_prosp; end if;
  select token into t from public.campo_acessos where prosp_id = p_prosp and ativo order by criado_em desc limit 1;
  if t is null then
    t := replace(replace(encode(extensions.gen_random_bytes(18), 'base64'), '+', '-'), '/', '_');
    insert into public.campo_acessos (token, prosp_id, criado_por) values (t, p_prosp, lower(auth.jwt() ->> 'email'));
  end if;
  return t;
end $$;
revoke all on function public.campo_link(text, boolean) from public, anon;
grant execute on function public.campo_link(text, boolean) to authenticated;

-- 3b) aviso "script do Google configurado" na tela do aplicativo (mesma função do SQL 09)
create or replace function public.campo_url_status()
returns text language sql stable security definer set search_path = public as $$
  select envio_url from public.campo_config where id = 1 and public.pode_cadastrar_parceiros()
$$;
revoke all on function public.campo_url_status() from public, anon;
grant execute on function public.campo_url_status() to authenticated;

-- 3c) usuário e senha atuais (mesma função do SQL 14)
create or replace function public.campo_login_status(p_prosp text)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.pode_mexer_acesso(p_prosp) then
    (select jsonb_build_object('usuario', usuario, 'senha', senha_ver, 'ativo', ativo, 'atualizado_em', atualizado_em) from public.campo_logins where prosp_id = p_prosp)
  end
$$;
revoke all on function public.campo_login_status(text) from public, anon;
grant execute on function public.campo_login_status(text) to authenticated;

-- 3d) criar ou trocar usuário e senha (mesma função do SQL 44)
create or replace function public.campo_definir_login(p_prosp text, p_usuario text, p_senha text, p_provisoria boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare u text := lower(trim(coalesce(p_usuario, '')));
begin
  if not public.pode_mexer_acesso(p_prosp) then raise exception 'Só o gestor ou a supervisão geral.'; end if;
  if u ~ '^[0-9. -]+$' then u := regexp_replace(u, '\D', '', 'g'); end if;
  if u !~ '^[a-z0-9._-]{3,30}$' then raise exception 'Usuário: de 3 a 30 letras ou números, sem espaço nem acento.'; end if;
  if length(coalesce(p_senha, '')) < 6 then raise exception 'A senha precisa ter pelo menos 6 caracteres.'; end if;
  if exists (select 1 from public.campo_logins where usuario = u and prosp_id <> p_prosp) then raise exception 'Este usuário já é de outro prospectador.'; end if;
  delete from public.campo_logins where prosp_id = p_prosp and usuario <> u;
  insert into public.campo_logins (usuario, prosp_id, senha_hash, senha_ver, trocar_senha, atualizado_por)
  values (u, p_prosp, extensions.crypt(p_senha, extensions.gen_salt('bf')), p_senha, coalesce(p_provisoria, false), lower(auth.jwt() ->> 'email'))
  on conflict (usuario) do update set senha_hash = excluded.senha_hash, senha_ver = excluded.senha_ver, trocar_senha = excluded.trocar_senha,
    ativo = true, erros = 0, bloqueado_ate = null, atualizado_em = now(), atualizado_por = excluded.atualizado_por;
  return u;
end $$;
revoke all on function public.campo_definir_login(text, text, text, boolean) from public, anon;
grant execute on function public.campo_definir_login(text, text, text, boolean) to authenticated;

-- 4) região do supervisor cadastrado pelo BI (estado informado no cadastro)
update public.prospectadores
   set data = data || jsonb_build_object('regiaoId', upper(data ->> 'ufParc'))
 where data ->> 'perfil' = 'prospectador' and coalesce(data ->> 'regiaoId', '') = '' and coalesce(data ->> 'ufParc', '') ~ '^[A-Za-z]{2}$';

-- conferência
select pg_get_constraintdef(oid) like '%supervisao%' as cargo_ok,
       position('pode_mexer_acesso' in pg_get_functiondef('public.campo_definir_login(text,text,text,boolean)'::regprocedure)) > 0 as login_ok
from pg_constraint where conname = 'equipe_cargo_check';

-- Para dar o cargo (o gestor também pode fazer em Configurações › Equipe › Cargo: Supervisão geral):
-- update public.equipe set cargo = 'supervisao' where email = '<e-mail de acesso dela>';

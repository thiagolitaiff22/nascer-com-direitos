-- 63 · Supervisor cadastra parceiros e prospectadores (09/12/2026)
-- Pedido: "a Manuela [...] é uma supervisora. Parceiros, consultoras, ela pode cadastrar lá."
-- Novo cargo "supervisor" na equipe (funcao continua 'assistente': não vira administrador).
-- No sistema (BI), o supervisor cadastra e edita parceiros e prospectadores e cria o usuário e a senha deles no aplicativo.
-- Os valores de repasse (quanto o parceiro e o prospectador recebem) continuam só com o gestor.
-- 1) cargo 'supervisor' aceito na tabela equipe
-- 2) pode_cadastrar_parceiros(): administrador ou supervisor ativo
-- 3) campo_link, campo_url_status, campo_login_status e campo_definir_login: liberadas também para o supervisor,
--    só para parceiros e prospectadores que existem (nunca para o acesso "gestor:" de um administrador)
-- Só troca e acrescenta: não altera nem apaga dados. Pode rodar de novo.

-- 1) cargo
alter table public.equipe drop constraint if exists equipe_cargo_check;
alter table public.equipe add constraint equipe_cargo_check
  check (cargo is null or cargo in ('closer', 'operacional', 'judicial', 'posvenda', 'supervisor', 'admin'));

-- 2) quem pode cadastrar parceiros e prospectadores
create or replace function public.pode_cadastrar_parceiros()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.minha_funcao() = 'admin', false) or exists (
    select 1 from public.equipe q
    where q.email = lower(coalesce(auth.jwt() ->> 'email', '')) and q.ativo and q.cargo = 'supervisor')
$$;
revoke all on function public.pode_cadastrar_parceiros() from public, anon;
grant execute on function public.pode_cadastrar_parceiros() to authenticated;

-- o supervisor só mexe no acesso de parceiros e prospectadores cadastrados (o administrador continua sem limite)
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
  if not public.pode_mexer_acesso(p_prosp) then raise exception 'Só o gestor ou o supervisor.'; end if;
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
  if not public.pode_mexer_acesso(p_prosp) then raise exception 'Só o gestor ou o supervisor.'; end if;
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

-- conferência
select pg_get_constraintdef(oid) like '%supervisor%' as cargo_ok,
       position('pode_mexer_acesso' in pg_get_functiondef('public.campo_definir_login(text,text,text,boolean)'::regprocedure)) > 0 as login_ok
from pg_constraint where conname = 'equipe_cargo_check';

-- Para dar o cargo à supervisora (o gestor também pode fazer em Configurações › Equipe › Cargo: Supervisor):
-- update public.equipe set cargo = 'supervisor' where email = '<e-mail de acesso dela>';

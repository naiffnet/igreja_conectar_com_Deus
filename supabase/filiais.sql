-- =========================================================
-- Congregações (filiais) · regras de acesso por congregação
-- Rode este arquivo inteiro em: Supabase → SQL Editor → New query → Run.
-- Precisa do schema.sql já rodado. Pode rodar de novo sem perder dados.
--
-- Como funciona:
--   • Cada registro do ERP guarda a congregação em dados->>'filial'.
--     Registro sem esse campo é da sede (assim os dados antigos não mudam).
--   • erp_usuarios.filial diz de qual congregação é cada usuário.
--     Vazio = sede. Para o perfil Pastor, vazio = pastor presidente (rede inteira).
--   • Pastor presidente: vê e altera tudo. Os demais: só a própria congregação,
--     e dentro dela continuam valendo as regras de cada perfil.
--   • Só o pastor presidente cria congregações e define quem é pastor.
-- =========================================================

alter table public.erp_usuarios add column if not exists filial text;

-- ---------- Funções de apoio ----------
create or replace function public.erp_minha_filial() returns text
language sql stable security definer set search_path = public as $$
  select filial from public.erp_usuarios where user_id = auth.uid()
$$;

-- Id da sede: a congregação marcada como sede (ou Eldorado do Sul, antes do primeiro cadastro)
create or replace function public.erp_sede() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select id from public.erp_registros
                   where tabela = 'filiais' and dados->>'sede' = 'Sim' order by id limit 1), 'eldoradodosul')
$$;

-- O usuário logado é o pastor presidente (Pastor sem congregação)?
create or replace function public.erp_rede() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.erp_usuarios
                 where user_id = auth.uid() and papel = 'pastor' and filial is null)
$$;

-- O registro (dados) é da congregação do usuário logado?
create or replace function public.erp_na_minha_filial(d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(d->>'filial', ''), public.erp_sede())
       = coalesce(public.erp_minha_filial(), public.erp_sede())
$$;

-- ---------- Regras de acesso por perfil e congregação ----------
-- Leitura
create or replace function public.erp_pode_ler(t text, d jsonb) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare p text := public.erp_papel(); g text := public.erp_meu_gc();
begin
  if p is null then return false; end if;
  if public.erp_rede() then return true; end if;
  -- Configurações gerais e a lista de congregações (sem dados pessoais): todos os perfis leem
  if t = '_meta' then return true; end if;
  if t = 'filiais' then return true; end if;
  -- Daqui para baixo: só registros da própria congregação
  if not public.erp_na_minha_filial(d) then return false; end if;
  if p = 'pastor' then return true; end if;
  -- Gabinete pastoral: só o pastor
  if t = 'pastoral' then return false; end if;
  -- Pedidos de oração sigilosos: só o pastor
  if t = 'oracao' and coalesce(d->>'sigiloso','') = 'Sim' then return false; end if;
  -- Agenda: compromissos de toda a liderança; os marcados "Só o pastor", só ele vê
  if t = 'compromissos' then return coalesce(d->>'para','') <> 'Só o pastor'; end if;

  if p = 'secretaria' then
    return t not in ('financeiro','contas','missoes');
  elsif p = 'tesouraria' then
    return t in ('financeiro','contas','missoes','patrimonio','eventos','inscricoes',
                 'pessoas','ministerios','gcs');
  elsif p = 'lider' then
    return t in ('ministerios','escalas','bloqueios','eventos','inscricoes','criancas','checkins',
                 'expedicionarios','expEquipes','expEncontros','expPontos',
                 'avisos','oracao','pessoas','familias','cultos','gcs');
  elsif p = 'gc' then
    if g is null then return false; end if;
    if t = 'gcs'          then return d->>'id' = g; end if;
    if t = 'relatoriosGc' then return d->>'gc' = g; end if;
    if t = 'pessoas'      then return d->>'gc' = g; end if;
    if t = 'visitantes'   then return coalesce(d->>'consolidador','') = ''
                                   or public.erp_pessoa_do_meu_gc(d->>'consolidador'); end if;
    if t = 'oracao'       then return true; end if;
    if t in ('ministerios','cultos','eventos') then return true; end if;
    return false;
  end if;
  return false;
end $$;

-- Gravação (criar, alterar, excluir)
create or replace function public.erp_pode_gravar(t text, d jsonb) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare p text := public.erp_papel(); g text := public.erp_meu_gc();
begin
  if p is null then return false; end if;
  if public.erp_rede() then return true; end if;
  -- Congregações: o pastor local só altera o cadastro da própria
  if t = 'filiais' then return p = 'pastor' and d->>'id' = public.erp_minha_filial(); end if;
  -- Configurações gerais: pastor e secretaria (como antes)
  if t = '_meta' then return p in ('pastor','secretaria'); end if;
  -- Daqui para baixo: só registros da própria congregação
  if not public.erp_na_minha_filial(d) then return false; end if;
  if p = 'pastor' then return true; end if;
  if t = 'pastoral' then return false; end if;
  if t = 'oracao' and coalesce(d->>'sigiloso','') = 'Sim' then return false; end if;
  if t = 'compromissos' then return coalesce(d->>'para','') <> 'Só o pastor'; end if;

  if p = 'secretaria' then
    return t not in ('financeiro','contas','missoes');
  elsif p = 'tesouraria' then
    return t in ('financeiro','contas','missoes','patrimonio','eventos','inscricoes');
  elsif p = 'lider' then
    return t in ('ministerios','escalas','bloqueios','eventos','inscricoes','criancas','checkins',
                 'expedicionarios','expEquipes','expEncontros','expPontos','avisos','oracao');
  elsif p = 'gc' then
    if g is null then return false; end if;
    if t = 'gcs'          then return d->>'id' = g; end if;
    if t = 'relatoriosGc' then return d->>'gc' = g; end if;
    if t = 'pessoas'      then return d->>'gc' = g; end if;
    if t = 'visitantes'   then return coalesce(d->>'consolidador','') = ''
                                   or public.erp_pessoa_do_meu_gc(d->>'consolidador'); end if;
    if t = 'oracao'       then return true; end if;
    return false;
  end if;
  return false;
end $$;

-- ---------- Usuários: o pastor local cuida só da própria congregação ----------
drop policy if exists "usuarios: ver"     on public.erp_usuarios;
drop policy if exists "usuarios: alterar" on public.erp_usuarios;
drop policy if exists "usuarios: excluir" on public.erp_usuarios;
-- Vê: a própria conta; o presidente vê todos; o pastor local vê os da congregação dele
-- e as contas novas ainda sem perfil (para poder liberar quem chegou).
create policy "usuarios: ver" on public.erp_usuarios for select to authenticated
  using (user_id = auth.uid() or public.erp_rede()
         or (public.erp_papel() = 'pastor'
             and (papel is null or coalesce(filial, public.erp_sede()) = public.erp_minha_filial())));
-- Altera: o presidente, qualquer um; o pastor local, só para a própria congregação
-- e sem criar outro pastor.
create policy "usuarios: alterar" on public.erp_usuarios for update to authenticated
  using (public.erp_rede()
         or (public.erp_papel() = 'pastor'
             and (papel is null or coalesce(filial, public.erp_sede()) = public.erp_minha_filial())))
  with check (public.erp_rede()
              or (public.erp_papel() = 'pastor' and filial = public.erp_minha_filial()
                  and (papel is distinct from 'pastor' or user_id = auth.uid())));
create policy "usuarios: excluir" on public.erp_usuarios for delete to authenticated
  using (public.erp_rede() and user_id <> auth.uid());

-- O pastor não pode tirar o próprio acesso, nem sair da rede inteira sendo o presidente.
create or replace function public.erp_protege_pastor() returns trigger
language plpgsql as $$
begin
  if old.user_id = auth.uid() and old.papel = 'pastor' and new.papel is distinct from 'pastor' then
    raise exception 'Você não pode tirar o seu próprio acesso de pastor.';
  end if;
  if old.user_id = auth.uid() and old.papel = 'pastor' and old.filial is null and new.filial is not null then
    raise exception 'O pastor presidente não pode se mudar para uma congregação. Outro presidente precisa fazer isso.';
  end if;
  return new;
end $$;

-- ---------- Histórico: o pastor local lê o da própria congregação ----------
drop policy if exists "auditoria: pastor le" on public.erp_auditoria;
drop policy if exists "auditoria: ler"       on public.erp_auditoria;
create policy "auditoria: ler" on public.erp_auditoria for select to authenticated
  using (public.erp_rede()
         or (public.erp_papel() = 'pastor' and tabela not in ('_meta','filiais')
             and public.erp_na_minha_filial(coalesce(depois, antes))));

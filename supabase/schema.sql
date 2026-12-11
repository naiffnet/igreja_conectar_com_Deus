-- =========================================================
-- ERP Igreja Conectar com Deus · banco de dados (Supabase)
-- Rode este arquivo inteiro UMA vez em: Supabase → SQL Editor → New query → Run.
-- Pode rodar de novo sem perder dados (ele só recria funções e regras).
-- =========================================================

-- ---------- Tabelas ----------

-- Quem pode entrar no sistema e com qual perfil.
-- papel vazio = conta criada, mas ainda sem acesso (o pastor libera em Configurações).
create table if not exists public.erp_usuarios (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  nome       text,
  papel      text check (papel in ('pastor','secretaria','tesouraria','lider','gc')),
  gc         text,          -- para o líder de GC: o id do GC que ele lidera
  filial     text,          -- congregação (vazio = sede; Pastor sem congregação = pastor presidente)
  criado_em  timestamptz not null default now()
);

-- Todos os cadastros do sistema. "tabela" é o módulo (pessoas, visitantes, financeiro...),
-- "id" é o id do registro e "dados" é o registro inteiro, do jeito que o sistema já usa.
create table if not exists public.erp_registros (
  tabela          text not null,
  id              text not null,
  dados           jsonb not null default '{}'::jsonb,
  atualizado_em   timestamptz not null default now(),
  atualizado_por  uuid default auth.uid(),
  primary key (tabela, id)
);

-- Registro de auditoria: quem criou, alterou ou excluiu, e quando. Ninguém apaga.
create table if not exists public.erp_auditoria (
  n          bigint generated always as identity primary key,
  quando     timestamptz not null default now(),
  quem       uuid,
  acao       text not null,
  tabela     text not null,
  id         text not null,
  antes      jsonb,
  depois     jsonb
);

-- ---------- Quem é o usuário logado ----------
create or replace function public.erp_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from public.erp_usuarios where user_id = auth.uid()
$$;

create or replace function public.erp_meu_gc() returns text
language sql stable security definer set search_path = public as $$
  select gc from public.erp_usuarios where user_id = auth.uid()
$$;

-- A pessoa (id) está no GC do líder logado?
create or replace function public.erp_pessoa_do_meu_gc(pid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.erp_registros
                 where tabela = 'pessoas' and id = pid and dados->>'gc' = public.erp_meu_gc())
$$;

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

-- ---------- RLS: ativa as regras ----------
alter table public.erp_usuarios  enable row level security;
alter table public.erp_registros enable row level security;
alter table public.erp_auditoria enable row level security;

drop policy if exists "registros: ler"     on public.erp_registros;
drop policy if exists "registros: criar"   on public.erp_registros;
drop policy if exists "registros: alterar" on public.erp_registros;
drop policy if exists "registros: excluir" on public.erp_registros;
create policy "registros: ler"     on public.erp_registros for select to authenticated using (public.erp_pode_ler(tabela, dados));
create policy "registros: criar"   on public.erp_registros for insert to authenticated with check (public.erp_pode_gravar(tabela, dados));
create policy "registros: alterar" on public.erp_registros for update to authenticated
  using (public.erp_pode_gravar(tabela, dados)) with check (public.erp_pode_gravar(tabela, dados));
create policy "registros: excluir" on public.erp_registros for delete to authenticated using (public.erp_pode_gravar(tabela, dados));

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


drop policy if exists "auditoria: pastor le" on public.erp_auditoria;
drop policy if exists "auditoria: ler"       on public.erp_auditoria;
create policy "auditoria: ler" on public.erp_auditoria for select to authenticated
  using (public.erp_rede()
         or (public.erp_papel() = 'pastor' and tabela not in ('_meta','filiais')
             and public.erp_na_minha_filial(coalesce(depois, antes))));
-- (nenhuma regra de alterar/excluir na auditoria: ninguém consegue apagar)

-- Visitantes do site (anon) não acessam nada destas tabelas.
revoke all on public.erp_usuarios, public.erp_registros, public.erp_auditoria from anon;

-- ---------- Gatilhos ----------
-- Carimba quem alterou e quando
create or replace function public.erp_carimbar() returns trigger
language plpgsql as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end $$;
drop trigger if exists erp_carimbar on public.erp_registros;
create trigger erp_carimbar before insert or update on public.erp_registros
  for each row execute function public.erp_carimbar();

-- Auditoria
create or replace function public.erp_auditar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into public.erp_auditoria(quem, acao, tabela, id, antes) values (auth.uid(), 'excluiu', old.tabela, old.id, old.dados);
    return old;
  elsif tg_op = 'UPDATE' then
    if new.dados is distinct from old.dados then
      insert into public.erp_auditoria(quem, acao, tabela, id, antes, depois) values (auth.uid(), 'alterou', new.tabela, new.id, old.dados, new.dados);
    end if;
    return new;
  else
    insert into public.erp_auditoria(quem, acao, tabela, id, depois) values (auth.uid(), 'criou', new.tabela, new.id, new.dados);
    return new;
  end if;
end $$;
drop trigger if exists erp_auditar on public.erp_registros;
create trigger erp_auditar after insert or update or delete on public.erp_registros
  for each row execute function public.erp_auditar();

-- Nova conta criada: entra na lista de usuários SEM acesso.
-- Exceção: a primeiríssima conta do sistema vira Pastor / Administrador.
create or replace function public.erp_nova_conta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.erp_usuarios(user_id, email, nome, papel)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nome', ''),
          case when not exists (select 1 from public.erp_usuarios) then 'pastor' end)
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists erp_nova_conta on auth.users;
create trigger erp_nova_conta after insert on auth.users
  for each row execute function public.erp_nova_conta();

-- O pastor não pode tirar o próprio acesso (para nunca ficar sem administrador).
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

-- ---------- Site público: lista de GCs ----------
-- O visitante do site (sem login) só recebe estes campos dos GCs ativos.
-- Endereço da casa, anfitrião e telefones NUNCA saem daqui.
create or replace function public.site_gcs()
returns table (id text, nome text, publico text, bairro text, dia text, horario text, lider text)
language sql stable security definer set search_path = public as $$
  select g.id, g.dados->>'nome', g.dados->>'publico', g.dados->>'bairro', g.dados->>'dia', g.dados->>'horario',
         split_part(coalesce(p.dados->>'nome', ''), ' ', 1)   -- só o primeiro nome do líder
  from public.erp_registros g
  left join public.erp_registros p on p.tabela = 'pessoas' and p.id = g.dados->>'lider'
  where g.tabela = 'gcs' and coalesce(g.dados->>'status', 'Ativo') <> 'Inativo'
    and coalesce(nullif(g.dados->>'filial', ''), public.erp_sede()) = public.erp_sede()   -- página principal: GCs da sede (as outras congregações estão em cidade.sql)
  order by g.dados->>'bairro', g.dados->>'nome'
$$;
revoke all on function public.site_gcs() from public;
grant execute on function public.site_gcs() to anon, authenticated;

drop trigger if exists erp_protege_pastor on public.erp_usuarios;
create trigger erp_protege_pastor before update on public.erp_usuarios
  for each row execute function public.erp_protege_pastor();

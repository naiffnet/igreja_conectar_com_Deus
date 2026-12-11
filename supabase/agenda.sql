-- Agenda: permite a todos os perfis da liderança ler e gravar compromissos;
-- os compromissos marcados "Só o pastor" só o pastor lê e grava.
-- Rode uma vez no SQL Editor do Supabase (atualiza as duas funções de regras; o schema.sql já está igual).

-- ---------- Regras de acesso por perfil ----------
-- Leitura
create or replace function public.erp_pode_ler(t text, d jsonb) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare p text := public.erp_papel(); g text := public.erp_meu_gc();
begin
  if p is null then return false; end if;
  if p = 'pastor' then return true; end if;
  -- Gabinete pastoral: só o pastor
  if t = 'pastoral' then return false; end if;
  -- Pedidos de oração sigilosos: só o pastor
  if t = 'oracao' and coalesce(d->>'sigiloso','') = 'Sim' then return false; end if;
  -- Configurações gerais (sem dados pessoais): todos os perfis leem
  if t = '_meta' then return true; end if;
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

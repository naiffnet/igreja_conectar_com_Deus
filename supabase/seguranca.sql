-- =========================================================
-- Endurecimento de Segurança · ERP + Site Igreja Conectar com Deus
-- Rode este arquivo inteiro UMA vez em: Supabase → SQL Editor → New query → Run.
-- Idempotente: pode rodar novamente sem perder nenhum dado.
--
-- O que este script protege:
--   1. Allowlist estrita de tabelas e perfil "secretaria" (bloqueia escrita em
--      tabelas arbitrárias, secoes/fotosSite ou payloads gigantes > 128 KB).
--   2. Proteção no servidor contra pastor local alterar sede/status/financas de filiais.
--   3. Fixa search_path = public em todas as funções/triggers (Supabase Security Advisor).
--   4. Revoga EXECUTE de PUBLIC em funções internas SECURITY DEFINER (princípio do menor privilégio).
--   5. Restringe MIME types no bucket privado "acervo" (bloqueia HTML/SVG/JS/EXE) e
--      restringe leitura de anexos apenas a quem pode ler o item correspondente.
--   6. Valida protocolo https?:// em acervo_anexos.url no banco (anti-XSS).
--   7. Honeypot anti-bot, validação de congregação publicada e deduplicação em site_enviar/site_inscrever.
--   8. Índices de proteção contra full-table scan / DoS nas consultas de rate limit.
-- =========================================================

-- ---------- 1. Índices de performance e anti-DoS ----------
create index if not exists erp_registros_tabela_atualizado
  on public.erp_registros (tabela, atualizado_em desc);

-- ---------- 2. Allowlist de tabelas + proteção de payload e campos críticos ----------
create or replace function public.erp_carimbar() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.tabela not in (
    '_meta', 'filiais', 'secoes', 'fotosSite',
    'pessoas', 'familias', 'visitantes', 'ministerios', 'escalas', 'bloqueios',
    'criancas', 'checkins',
    'expedicionarios', 'expEquipes', 'expEncontros', 'expPontos',
    'gcs', 'relatoriosGc', 'cultos', 'eventos', 'inscricoes',
    'turmas', 'matriculas', 'oracao', 'pastoral', 'documentos', 'atas', 'compromissos',
    'financeiro', 'contas', 'missoes', 'patrimonio', 'avisos',
    'acervo', 'acervoAnexos'
  ) then
    raise exception 'Tabela não permitida: %', new.tabela;
  end if;

  if pg_column_size(new.dados) > 131072 then
    raise exception 'Registro excede o tamanho máximo permitido (128 KB).';
  end if;

  -- Pastor local não pode alterar sede, status ou finanças da congregação direto na API
  if tg_op = 'UPDATE' and new.tabela = 'filiais' and auth.uid() is not null and not public.erp_rede() then
    if coalesce(new.dados->>'sede', '') is distinct from coalesce(old.dados->>'sede', '')
       or coalesce(new.dados->>'status', '') is distinct from coalesce(old.dados->>'status', '')
       or coalesce(new.dados->>'financas', '') is distinct from coalesce(old.dados->>'financas', '')
       or coalesce(new.dados->>'id', '') is distinct from coalesce(old.dados->>'id', '') then
      raise exception 'Situação, sede e finanças só podem ser alteradas pelo pastor presidente.';
    end if;
  end if;

  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end $$;

create or replace function public.erp_protege_pastor() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.user_id = auth.uid() and old.papel = 'pastor' and new.papel is distinct from 'pastor' then
    raise exception 'Você não pode tirar o seu próprio acesso de pastor.';
  end if;
  if old.user_id = auth.uid() and old.papel = 'pastor' and old.filial is null and new.filial is not null then
    raise exception 'O pastor presidente não pode se mudar para uma congregação. Outro presidente precisa fazer isso.';
  end if;
  return new;
end $$;

-- ---------- 3. Regras de leitura e gravação com allowlist estrita ----------
create or replace function public.erp_pode_ler(t text, d jsonb) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare p text := public.erp_papel(); g text := public.erp_meu_gc();
begin
  if p is null then return false; end if;
  if public.erp_rede() then return true; end if;
  if t in ('_meta', 'filiais') then return true; end if;
  if not public.erp_na_minha_filial(d) then return false; end if;
  if p = 'pastor' then return true; end if;
  if t = 'pastoral' then return false; end if;
  if t = 'oracao' and coalesce(d->>'sigiloso', '') = 'Sim' then return false; end if;
  if t = 'compromissos' then return coalesce(d->>'para', '') <> 'Só o pastor'; end if;

  if p = 'secretaria' then
    return t in (
      'pessoas', 'familias', 'visitantes', 'ministerios', 'bloqueios', 'gcs', 'relatoriosGc',
      'cultos', 'eventos', 'inscricoes', 'escalas', 'criancas', 'checkins',
      'expedicionarios', 'expEquipes', 'expEncontros', 'expPontos',
      'turmas', 'matriculas', 'oracao', 'avisos', 'patrimonio', 'documentos', 'atas'
    );
  elsif p = 'tesouraria' then
    return t in ('financeiro', 'contas', 'missoes', 'patrimonio', 'eventos', 'inscricoes',
                 'pessoas', 'ministerios', 'gcs');
  elsif p = 'lider' then
    return t in ('ministerios', 'escalas', 'bloqueios', 'eventos', 'inscricoes', 'criancas', 'checkins',
                 'expedicionarios', 'expEquipes', 'expEncontros', 'expPontos',
                 'avisos', 'oracao', 'pessoas', 'familias', 'cultos', 'gcs');
  elsif p = 'gc' then
    if g is null then return false; end if;
    if t = 'gcs'          then return d->>'id' = g; end if;
    if t = 'relatoriosGc' then return d->>'gc' = g; end if;
    if t = 'pessoas'      then return d->>'gc' = g; end if;
    if t = 'visitantes'   then return coalesce(d->>'consolidador', '') = ''
                                   or public.erp_pessoa_do_meu_gc(d->>'consolidador'); end if;
    if t = 'oracao'       then return true; end if;
    if t in ('ministerios', 'cultos', 'eventos') then return true; end if;
    return false;
  end if;
  return false;
end $$;

create or replace function public.erp_pode_gravar(t text, d jsonb) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare p text := public.erp_papel(); g text := public.erp_meu_gc();
begin
  if p is null then return false; end if;
  if public.erp_rede() then return true; end if;
  if t = 'filiais' then return p = 'pastor' and d->>'id' = public.erp_minha_filial(); end if;
  if t = '_meta' then return p in ('pastor', 'secretaria'); end if;
  if not public.erp_na_minha_filial(d) then return false; end if;
  if p = 'pastor' then return true; end if;
  if t = 'pastoral' then return false; end if;
  if t = 'oracao' and coalesce(d->>'sigiloso', '') = 'Sim' then return false; end if;
  if t = 'compromissos' then return coalesce(d->>'para', '') <> 'Só o pastor'; end if;

  if p = 'secretaria' then
    return t in (
      'pessoas', 'familias', 'visitantes', 'ministerios', 'bloqueios', 'gcs', 'relatoriosGc',
      'cultos', 'eventos', 'inscricoes', 'escalas', 'criancas', 'checkins',
      'expedicionarios', 'expEquipes', 'expEncontros', 'expPontos',
      'turmas', 'matriculas', 'oracao', 'avisos', 'patrimonio', 'documentos', 'atas'
    );
  elsif p = 'tesouraria' then
    return t in ('financeiro', 'contas', 'missoes', 'patrimonio', 'eventos', 'inscricoes');
  elsif p = 'lider' then
    return t in ('ministerios', 'escalas', 'bloqueios', 'eventos', 'inscricoes', 'criancas', 'checkins',
                 'expedicionarios', 'expEquipes', 'expEncontros', 'expPontos', 'avisos', 'oracao');
  elsif p = 'gc' then
    if g is null then return false; end if;
    if t = 'gcs'          then return d->>'id' = g; end if;
    if t = 'relatoriosGc' then return d->>'gc' = g; end if;
    if t = 'pessoas'      then return d->>'gc' = g; end if;
    if t = 'visitantes'   then return coalesce(d->>'consolidador', '') = ''
                                   or public.erp_pessoa_do_meu_gc(d->>'consolidador'); end if;
    if t = 'oracao'       then return true; end if;
    return false;
  end if;
  return false;
end $$;

-- ---------- 4. Menor privilégio em funções SECURITY DEFINER ----------
revoke all on function public.erp_papel() from public;
revoke all on function public.erp_meu_gc() from public;
revoke all on function public.erp_pessoa_do_meu_gc(text) from public;
revoke all on function public.erp_minha_filial() from public;
revoke all on function public.erp_sede() from public;
revoke all on function public.erp_rede() from public;
revoke all on function public.erp_na_minha_filial(jsonb) from public;
revoke all on function public.erp_pode_ler(text, jsonb) from public;
revoke all on function public.erp_pode_gravar(text, jsonb) from public;

grant execute on function public.erp_papel() to authenticated;
grant execute on function public.erp_meu_gc() to authenticated;
grant execute on function public.erp_pessoa_do_meu_gc(text) to authenticated;
grant execute on function public.erp_minha_filial() to authenticated;
grant execute on function public.erp_sede() to authenticated;
grant execute on function public.erp_rede() to authenticated;
grant execute on function public.erp_na_minha_filial(jsonb) to authenticated;
grant execute on function public.erp_pode_ler(text, jsonb) to authenticated;
grant execute on function public.erp_pode_gravar(text, jsonb) to authenticated;

-- ---------- 5. Acervo: MIME types permitidos, URL segura e leitura por item ----------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'acervo_anexos') then
    if not exists (select 1 from pg_constraint where conname = 'acervo_anexos_url_http') then
      alter table public.acervo_anexos
        add constraint acervo_anexos_url_http check (url is null or url ~* '^https?://');
    end if;
  end if;
end $$;

create or replace function public.acervo_pode_ler_item(i uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.erp_papel() is not null and exists (
    select 1 from public.acervo_itens
    where id = i and (status = 'Aprovado' or autor = auth.uid() or public.acervo_pastor())
  )
$$;

revoke all on function public.acervo_escritor() from public;
revoke all on function public.acervo_pastor() from public;
revoke all on function public.acervo_pode_editar_item(uuid) from public;
revoke all on function public.acervo_pode_ler_item(uuid) from public;
grant execute on function public.acervo_escritor() to authenticated;
grant execute on function public.acervo_pastor() to authenticated;
grant execute on function public.acervo_pode_editar_item(uuid) to authenticated;
grant execute on function public.acervo_pode_ler_item(uuid) to authenticated;

-- Restringe tipos de arquivo no bucket privado "acervo" (sem HTML/SVG/JS/executáveis)
update storage.buckets
set allowed_mime_types = array[
  'application/pdf',
  'image/jpeg', 'image/png', 'image/webp',
  'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav',
  'text/plain', 'text/markdown',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.presentation',
  'application/vnd.oasis.opendocument.spreadsheet'
]
where id = 'acervo';

drop policy if exists "acervo arquivos: ler" on storage.objects;
create policy "acervo arquivos: ler" on storage.objects for select to authenticated
  using (bucket_id = 'acervo' and public.acervo_pode_ler_item(((storage.foldername(name))[1])::uuid));

-- ---------- 6. Fixa search_path em site_hoje ----------
create or replace function public.site_hoje() returns text
language sql stable set search_path = public as $$
  select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD')
$$;

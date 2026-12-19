-- =========================================================
-- Acervo de Ensino da Conectar com Deus · banco de dados (Supabase)
-- Biblioteca universal de materiais: Escola, faixas etárias, ministérios,
-- GCs, processos da igreja e formação de líderes. É conteúdo da sede,
-- igual para todas as congregações.
--
-- Rode este arquivo inteiro em: Supabase → SQL Editor → New query → Run.
-- Precisa do schema.sql já rodado (usa a função erp_papel()).
-- Pode rodar de novo sem perder dados.
--
-- Regras:
--   • Ler: qualquer pessoa com perfil no ERP lê os materiais APROVADOS
--     e os próprios rascunhos. O pastor lê tudo.
--   • Escrever: pastor, secretaria, líder de ministério e líder de GC criam
--     rascunhos e enviam para revisão. Só o pastor aprova e publica.
--   • Visitantes do site (sem login) não acessam nada.
-- =========================================================

-- ---------- Tabelas ----------
create table if not exists public.acervo_itens (
  id              uuid primary key default gen_random_uuid(),
  area            text not null check (area in ('escola','faixas','ministerios','gcs','processos','lideranca')),
  colecao         text not null,                 -- ex.: 'Kids', 'Louvor', 'Módulo 1 – Conhecendo a CRISTO'
  tipo            text not null,                 -- ex.: 'Propósito e processo', 'Lição / aula'
  titulo          text not null,
  resumo          text not null default '',
  proposito       text not null default '',      -- por que fazemos
  base_biblica    text not null default '',
  processo        text not null default '',      -- como fazemos, passo a passo
  conteudo        text not null default '',      -- texto completo do material
  publico         text not null default 'Líderes',
  ordem           int  not null default 0,
  status          text not null default 'Rascunho' check (status in ('Rascunho','Em revisão','Aprovado','Arquivado')),
  versao          int  not null default 1,
  nota_revisao    text not null default '',      -- recado do pastor ao devolver
  autor           uuid default auth.uid(),
  autor_nome      text,
  aprovado_por    uuid,
  aprovado_em     timestamptz,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  atualizado_por  uuid default auth.uid()
);
create index if not exists acervo_itens_area on public.acervo_itens (area, colecao, ordem);

create table if not exists public.acervo_anexos (
  id         uuid primary key default gen_random_uuid(),
  item       uuid not null references public.acervo_itens(id) on delete cascade,
  nome       text not null,
  tipo       text not null check (tipo in ('arquivo','link')),
  caminho    text,          -- arquivo: caminho no Storage (bucket "acervo")
  url        text check (url is null or url ~* '^https?://'),   -- link: endereço seguro (YouTube, Drive...)
  tamanho    bigint,
  criado_em  timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index if not exists acervo_anexos_item on public.acervo_anexos (item);

-- Cada vez que um material aprovado muda, a versão anterior fica guardada aqui.
create table if not exists public.acervo_versoes (
  n       bigint generated always as identity primary key,
  item    uuid not null references public.acervo_itens(id) on delete cascade,
  versao  int not null,
  dados   jsonb not null,
  quando  timestamptz not null default now(),
  quem    uuid
);

-- ---------- Quem pode o quê ----------
create or replace function public.acervo_escritor() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.erp_papel() in ('pastor','secretaria','lider','gc'), false)
$$;

create or replace function public.acervo_pastor() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.erp_papel() = 'pastor', false)
$$;

-- O usuário pode mexer neste item? (pastor sempre; autor só antes de aprovado)
create or replace function public.acervo_pode_editar_item(i uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.acervo_pastor() or exists (
    select 1 from public.acervo_itens
    where id = i and autor = auth.uid() and status in ('Rascunho','Em revisão') and public.acervo_escritor())
$$;

-- O usuário pode ler este item? (aprovado, autor ou pastor)
create or replace function public.acervo_pode_ler_item(i uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.erp_papel() is not null and exists (
    select 1 from public.acervo_itens
    where id = i and (status = 'Aprovado' or autor = auth.uid() or public.acervo_pastor()))
$$;

revoke all on function public.acervo_escritor() from public;
revoke all on function public.acervo_pastor() from public;
revoke all on function public.acervo_pode_editar_item(uuid) from public;
revoke all on function public.acervo_pode_ler_item(uuid) from public;
grant execute on function public.acervo_escritor() to authenticated;
grant execute on function public.acervo_pastor() to authenticated;
grant execute on function public.acervo_pode_editar_item(uuid) to authenticated;
grant execute on function public.acervo_pode_ler_item(uuid) to authenticated;

-- ---------- Gatilhos ----------
create or replace function public.acervo_antes() returns trigger
language plpgsql security definer set search_path = public as $$
declare pastor boolean := public.acervo_pastor();
begin
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  if tg_op = 'INSERT' then
    new.criado_em := now();
    new.versao := 1;
    if not pastor or new.autor is null then new.autor := auth.uid(); end if;
    new.autor_nome := coalesce((select nome from public.erp_usuarios where user_id = new.autor), new.autor_nome);
  else
    new.autor := old.autor; new.autor_nome := old.autor_nome; new.criado_em := old.criado_em;
    new.versao := old.versao;
    -- Material aprovado que muda de conteúdo: guarda a versão anterior e sobe o número
    if old.status = 'Aprovado' and (new.titulo, new.resumo, new.proposito, new.base_biblica, new.processo, new.conteudo)
       is distinct from (old.titulo, old.resumo, old.proposito, old.base_biblica, old.processo, old.conteudo) then
      insert into public.acervo_versoes(item, versao, dados, quem) values (old.id, old.versao, to_jsonb(old), auth.uid());
      new.versao := old.versao + 1;
    end if;
  end if;
  -- Só o pastor aprova
  if tg_op = 'INSERT' then
    if new.status = 'Aprovado' then
      if not pastor then raise exception 'Só o pastor pode aprovar materiais do acervo.'; end if;
      new.aprovado_por := auth.uid(); new.aprovado_em := now();
    else
      new.aprovado_por := null; new.aprovado_em := null;
    end if;
  elsif new.status = 'Aprovado' and old.status is distinct from 'Aprovado' then
    if not pastor then raise exception 'Só o pastor pode aprovar materiais do acervo.'; end if;
    new.aprovado_por := auth.uid(); new.aprovado_em := now();
  else
    new.aprovado_por := old.aprovado_por; new.aprovado_em := old.aprovado_em;
  end if;
  -- Só o pastor escreve o recado de revisão
  if not pastor then
    if tg_op = 'INSERT' then new.nota_revisao := '';
    else new.nota_revisao := old.nota_revisao; end if;
  end if;
  return new;
end $$;
drop trigger if exists acervo_antes on public.acervo_itens;
create trigger acervo_antes before insert or update on public.acervo_itens
  for each row execute function public.acervo_antes();

-- ---------- RLS ----------
alter table public.acervo_itens   enable row level security;
alter table public.acervo_anexos  enable row level security;
alter table public.acervo_versoes enable row level security;

drop policy if exists "acervo: ler"     on public.acervo_itens;
drop policy if exists "acervo: criar"   on public.acervo_itens;
drop policy if exists "acervo: alterar" on public.acervo_itens;
drop policy if exists "acervo: excluir" on public.acervo_itens;
create policy "acervo: ler" on public.acervo_itens for select to authenticated
  using (public.erp_papel() is not null and (status = 'Aprovado' or autor = auth.uid() or public.acervo_pastor()));
create policy "acervo: criar" on public.acervo_itens for insert to authenticated
  with check (public.acervo_escritor() and (public.acervo_pastor() or status in ('Rascunho','Em revisão')));
create policy "acervo: alterar" on public.acervo_itens for update to authenticated
  using (public.acervo_pastor() or (autor = auth.uid() and public.acervo_escritor() and status in ('Rascunho','Em revisão')))
  with check (public.acervo_pastor() or (autor = auth.uid() and status in ('Rascunho','Em revisão')));
create policy "acervo: excluir" on public.acervo_itens for delete to authenticated
  using (public.acervo_pastor() or (autor = auth.uid() and status = 'Rascunho'));

drop policy if exists "anexos: ler"     on public.acervo_anexos;
drop policy if exists "anexos: criar"   on public.acervo_anexos;
drop policy if exists "anexos: excluir" on public.acervo_anexos;
create policy "anexos: ler" on public.acervo_anexos for select to authenticated
  using (exists (select 1 from public.acervo_itens i where i.id = item));   -- vale a regra de leitura do item
create policy "anexos: criar" on public.acervo_anexos for insert to authenticated
  with check (public.acervo_pode_editar_item(item));
create policy "anexos: excluir" on public.acervo_anexos for delete to authenticated
  using (public.acervo_pode_editar_item(item));

drop policy if exists "versoes: pastor le" on public.acervo_versoes;
create policy "versoes: pastor le" on public.acervo_versoes for select to authenticated
  using (public.acervo_pastor());

revoke all on public.acervo_itens, public.acervo_anexos, public.acervo_versoes from anon;
grant select, insert, update, delete on public.acervo_itens, public.acervo_anexos to authenticated;
grant select on public.acervo_versoes to authenticated;

-- ---------- Arquivos (PDF, slides, áudio) ----------
-- Pasta privada "acervo": só quem tem perfil no ERP baixa, por link temporário.
-- Limite de 50 MB por arquivo (o plano gratuito tem 1 GB no total).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('acervo', 'acervo', false, 52428800, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
  'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav',
  'text/plain', 'text/markdown',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.text', 'application/vnd.oasis.opendocument.presentation', 'application/vnd.oasis.opendocument.spreadsheet'
])
on conflict (id) do update set public = false, file_size_limit = 52428800, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "acervo arquivos: ler"     on storage.objects;
drop policy if exists "acervo arquivos: enviar"  on storage.objects;
drop policy if exists "acervo arquivos: excluir" on storage.objects;
create policy "acervo arquivos: ler" on storage.objects for select to authenticated
  using (bucket_id = 'acervo' and public.acervo_pode_ler_item(((storage.foldername(name))[1])::uuid));
-- O arquivo vai para a pasta com o id do item: acervo/<item>/<arquivo>
create policy "acervo arquivos: enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'acervo' and public.acervo_pode_editar_item(((storage.foldername(name))[1])::uuid));
create policy "acervo arquivos: excluir" on storage.objects for delete to authenticated
  using (bucket_id = 'acervo' and public.acervo_pode_editar_item(((storage.foldername(name))[1])::uuid));

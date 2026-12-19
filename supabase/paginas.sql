-- =========================================================
-- Página de cada congregação: fotos próprias e inscrição em eventos pelo site
-- Rode este arquivo inteiro em: Supabase → SQL Editor → New query → Run.
-- Precisa do schema.sql, filiais.sql e cidade.sql já rodados. Pode rodar de novo sem perder dados.
--
-- Fotos (Storage "site-fotos"): públicas, porque aparecem no site.
--   Só o pastor envia ou apaga, e só na pasta da própria congregação
--   (o pastor presidente, em todas). O ERP só envia com a confirmação de que
--   há autorização por escrito de quem aparece.
-- Inscrição (site_inscrever): o visitante só CRIA uma inscrição num evento
--   marcado "Mostrar no site" e "Inscrição pelo site", de página publicada,
--   dentro do prazo e das vagas. Não lê nada, não altera nem apaga.
-- =========================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-fotos', 'site-fotos', true, 6291456, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Pasta = id da congregação (a da sede também tem pasta própria)
create or replace function public.site_fotos_pode(caminho text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.erp_papel() = 'pastor'
     and (public.erp_rede() or (storage.foldername(caminho))[1] = coalesce(public.erp_minha_filial(), public.erp_sede()))
$$;

drop policy if exists "site-fotos: enviar"  on storage.objects;
drop policy if exists "site-fotos: trocar"  on storage.objects;
drop policy if exists "site-fotos: excluir" on storage.objects;
create policy "site-fotos: enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-fotos' and public.site_fotos_pode(name));
create policy "site-fotos: trocar" on storage.objects for update to authenticated
  using (bucket_id = 'site-fotos' and public.site_fotos_pode(name));
create policy "site-fotos: excluir" on storage.objects for delete to authenticated
  using (bucket_id = 'site-fotos' and public.site_fotos_pode(name));

-- Inscrição num evento pela página da congregação
create or replace function public.site_inscrever(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  ev     record;
  hoje   text := public.site_hoje();
  nome   text := left(btrim(coalesce(p->>'nome', '')), 60);
  fone   text := left(regexp_replace(coalesce(p->>'telefone', ''), '[^0-9()+ -]', '', 'g'), 20);
  dig    text := regexp_replace(coalesce(p->>'telefone', ''), '\D', '', 'g');
  resp   text := left(btrim(coalesce(p->>'respostas', '')), 800);
  vagas  int;
  pago   boolean;
  n      int;
  novo   text;
begin
  if coalesce(btrim(p->>'website'), '') <> '' then raise exception 'Envio inválido.'; end if;
  select id, dados d into ev from public.erp_registros
   where tabela = 'eventos' and id = left(coalesce(p->>'evento', ''), 80);
  if ev.id is null or coalesce(ev.d->>'site', '') <> 'Sim' or coalesce(ev.d->>'inscSite', '') <> 'Sim'
     or not exists (select 1 from public.erp_registros where tabela = 'filiais'
                     and id = coalesce(nullif(ev.d->>'filial', ''), public.erp_sede())
                     and dados->>'pagina' = 'Publicada' and coalesce(dados->>'status', '') <> 'Inativa') then
    raise exception 'Este evento não recebe inscrições pelo site.';
  end if;
  if coalesce(ev.d->>'status', '') in ('Cancelado', 'Realizado')
     or coalesce(nullif(ev.d->>'data', ''), '9999') < hoje
     or (coalesce(ev.d->>'inscAte', '') <> '' and ev.d->>'inscAte' < hoje) then
    raise exception 'As inscrições para este evento estão encerradas.';
  end if;
  if length(nome) < 2 or length(dig) < 10 then raise exception 'Nome e WhatsApp são obrigatórios.'; end if;
  -- LGPD: só grava com a autorização marcada
  if coalesce(p->>'lgpd', '') <> 'true' then raise exception 'Marque a autorização para guardarmos os seus dados.'; end if;

  select count(*) into n from public.erp_registros
   where tabela = 'inscricoes' and atualizado_por is null and dados->>'origem' = 'Site'
     and atualizado_em > now() - interval '10 minutes';
  if n >= 60 then raise exception 'Recebemos muitas inscrições agora. Tente de novo em alguns minutos.'; end if;

  -- a mesma pessoa de novo no mesmo evento: não duplica
  if exists (select 1 from public.erp_registros where tabela = 'inscricoes' and dados->>'evento' = ev.id
              and regexp_replace(coalesce(dados->>'telefone', ''), '\D', '', 'g') = dig
              and lower(coalesce(dados->>'nome', '')) = lower(nome)) then
    return jsonb_build_object('ok', true, 'repetida', true);
  end if;

  vagas := coalesce(nullif(regexp_replace(coalesce(ev.d->>'vagas', ''), '\D', '', 'g'), ''), '0')::int;
  if vagas > 0 then
    select count(*) into n from public.erp_registros where tabela = 'inscricoes' and dados->>'evento' = ev.id;
    if n >= vagas then raise exception 'As vagas deste evento acabaram.'; end if;
  end if;

  pago := coalesce(ev.d->>'valor', '') ~ '^[0-9]+([.][0-9]+)?$' and (ev.d->>'valor')::numeric > 0;
  novo := 'site' || replace(gen_random_uuid()::text, '-', '');
  insert into public.erp_registros (tabela, id, dados) values ('inscricoes', novo, jsonb_strip_nulls(jsonb_build_object(
    'id', novo, 'evento', ev.id, 'nome', nome, 'telefone', fone, 'data', hoje,
    'pago', case when pago then 'Pendente' else 'Isento' end, 'presente', '—',
    'obs', nullif(resp, ''), 'origem', 'Site', 'filial', nullif(ev.d->>'filial', ''),
    'consentimento', 'Site, ' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI'))));
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.site_inscrever(jsonb) from public;
revoke all on function public.site_fotos_pode(text) from public;
grant execute on function public.site_inscrever(jsonb) to anon, authenticated;
grant execute on function public.site_fotos_pode(text) to authenticated;

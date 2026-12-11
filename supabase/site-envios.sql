-- =========================================================
-- Cadastro "Conecte-se" e pedido de oração do site gravando direto no ERP
-- Rode este arquivo inteiro em: Supabase → SQL Editor → New query → Run.
-- Precisa do schema.sql e do filiais.sql já rodados. Pode rodar de novo sem perder dados.
--
-- O visitante do site (sem login) só consegue CRIAR, por esta função:
--   • um registro em Novos Conectados (visitantes), e/ou
--   • um pedido de oração.
-- Ele não lê nada, não altera nem apaga. O banco decide id, data, etapa, prazo
-- e origem; o texto vindo do site é cortado no tamanho máximo de cada campo.
-- Proteção contra abuso: no máximo 30 envios do site a cada 10 minutos.
-- =========================================================

create or replace function public.site_enviar(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  t      text := coalesce(p->>'tipo', '');
  hoje   date := (now() at time zone 'America/Sao_Paulo')::date;
  sede   text := public.erp_sede();
  fil    text := nullif(left(btrim(coalesce(p->>'filial', '')), 40), '');
  nome   text := left(btrim(coalesce(p->>'nome', '')), 60);
  fone   text := left(regexp_replace(coalesce(p->>'telefone', ''), '[^0-9()+ -]', '', 'g'), 20);
  pedido text := left(btrim(coalesce(p->>'pedido', '')), 800);
  txt    text := '';
  n      int;
  novo   text;
  aceite text;
begin
  if t not in ('conecte', 'oracao') then raise exception 'Envio inválido.'; end if;
  -- LGPD: só grava com a autorização marcada; fica registrado quando ela foi dada
  if coalesce(p->>'lgpd', '') <> 'true' then raise exception 'Marque a autorização para guardarmos os seus dados.'; end if;
  aceite := 'Site, ' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI');

  select count(*) into n from public.erp_registros
   where atualizado_por is null and dados->>'origem' = 'Site' and atualizado_em > now() - interval '10 minutes';
  if n >= 30 then raise exception 'Recebemos muitos envios agora. Tente de novo em alguns minutos.'; end if;

  -- Congregação: só uma que exista; a sede fica sem o campo (como os registros antigos)
  if fil is not null and not exists (select 1 from public.erp_registros where tabela = 'filiais' and id = fil) then fil := null; end if;
  if fil = sede then fil := null; end if;

  if t = 'conecte' then
    if length(nome) < 2 or length(regexp_replace(fone, '\D', '', 'g')) < 10 then
      raise exception 'Nome e WhatsApp são obrigatórios.';
    end if;
    novo := 'site' || replace(gen_random_uuid()::text, '-', '');
    insert into public.erp_registros (tabela, id, dados) values ('visitantes', novo, jsonb_strip_nulls(jsonb_build_object(
      'id', novo, 'nome', nome, 'telefone', fone,
      'bairro', nullif(left(btrim(coalesce(p->>'bairro', '')), 60), ''),
      'cidade', nullif(left(btrim(coalesce(p->>'cidade', '')), 60), ''),
      'data', to_char(hoje, 'YYYY-MM-DD'), 'origem', 'Site',
      'interesse', nullif(left(coalesce(p->>'interesse', ''), 80), ''),
      'participa', nullif(left(coalesce(p->>'participa', ''), 80), ''),
      'momento', nullif(left(coalesce(p->>'momento', ''), 80), ''),
      'horario', nullif(left(coalesce(p->>'horario', ''), 30), ''),
      'etapa', 'Novo contato', 'prazo', to_char(hoje + 2, 'YYYY-MM-DD'),
      'obs', nullif(left(coalesce(p->>'obs', ''), 600), ''),
      'consentimento', aceite,
      'filial', fil)));
    txt := 'cadastro';
  elsif length(pedido) < 3 then
    raise exception 'Escreva o seu pedido.';
  end if;

  if length(pedido) >= 3 then
    novo := 'site' || replace(gen_random_uuid()::text, '-', '');
    insert into public.erp_registros (tabela, id, dados) values ('oracao', novo, jsonb_strip_nulls(jsonb_build_object(
      'id', novo, 'nome', coalesce(nullif(nome, ''), 'Anônimo'), 'pedido', pedido,
      'data', to_char(hoje, 'YYYY-MM-DD'), 'status', 'Aberto', 'origem', 'Site',
      'sigiloso', case when p->>'sigiloso' = 'true' then 'Sim' else 'Não' end,
      'consentimento', aceite,
      'filial', fil)));
    txt := trim(txt || ' oracao');
  end if;
  return txt;
end $$;

revoke all on function public.site_enviar(jsonb) from public;
grant execute on function public.site_enviar(jsonb) to anon, authenticated;

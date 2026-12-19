-- =========================================================
-- Envios públicos do site gravando direto no ERP:
--   • "conecte": CRM · Pré e Pós-Conversão (visitantes)
--   • "oracao":  Pedido de oração centralizado (pop-up direto, sem exigir congregação)
--   • "cultinho": Pré-cadastro de criança para Entrega e Busca no Cultinho (criancas)
-- Rode este arquivo inteiro em: Supabase → SQL Editor → New query → Run.
-- Precisa do schema.sql e do filiais.sql já rodados. Pode rodar de novo sem perder dados.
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
  dig    text := regexp_replace(coalesce(p->>'telefone', ''), '\D', '', 'g');
  pedido text := left(btrim(coalesce(p->>'pedido', '')), 800);
  mom    text := left(coalesce(p->>'momento', ''), 80);
  inter  text := left(coalesce(p->>'interesse', ''), 80);
  conv   boolean := false;
  txt    text := '';
  n      int;
  novo   text;
  aceite text;
begin
  if coalesce(btrim(p->>'website'), '') <> '' then raise exception 'Envio inválido.'; end if;
  if t not in ('conecte', 'oracao', 'cultinho') then raise exception 'Envio inválido.'; end if;
  if coalesce(p->>'lgpd', '') <> 'true' then raise exception 'Marque a autorização para guardarmos os seus dados.'; end if;
  aceite := 'Site, ' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI');

  select count(*) into n from public.erp_registros
   where atualizado_por is null and dados->>'origem' = 'Site' and atualizado_em > now() - interval '10 minutes';
  if n >= 30 then raise exception 'Recebemos muitos envios agora. Tente de novo em alguns minutos.'; end if;

  if fil is not null and not exists (
    select 1 from public.erp_registros
    where tabela = 'filiais' and id = fil
      and dados->>'pagina' = 'Publicada' and coalesce(dados->>'status', '') <> 'Inativa'
  ) then fil := null; end if;
  if fil = sede then fil := null; end if;

  -- Pré-cadastro para Entrega e Busca no Cultinho (criancas)
  if t = 'cultinho' then
    if length(nome) < 2 or length(dig) < 10 or length(btrim(coalesce(p->>'responsavel', ''))) < 2 then
      raise exception 'Informe o nome da criança, o responsável e o WhatsApp.';
    end if;
    if coalesce(p->>'nascimento', '') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'Informe a data de nascimento da criança.';
    end if;
    novo := 'site' || replace(gen_random_uuid()::text, '-', '');
    insert into public.erp_registros (tabela, id, dados) values ('criancas', novo, jsonb_strip_nulls(jsonb_build_object(
      'id', novo,
      'nome', nome,
      'nascimento', p->>'nascimento',
      'sala', case when coalesce(p->>'sala', '') in ('Berçário (0–2)', 'Maternal (3–5)', 'Kids (6–8)', 'Juniores (9–11)')
                   then p->>'sala' else 'Kids (6–8)' end,
      'responsavel', left(btrim(coalesce(p->>'responsavel', '')), 60),
      'parentescoResp', nullif(left(btrim(coalesce(p->>'parentescoResp', '')), 30), ''),
      'telefone', fone,
      'autorizados', nullif(left(btrim(coalesce(p->>'autorizados', '')), 160), ''),
      'alergias', nullif(left(btrim(coalesce(p->>'alergias', '')), 300), ''),
      'autorizacao', 'Sim',
      'imagem', 'Não autorizado',
      'origem', 'Site',
      'data', to_char(hoje, 'YYYY-MM-DD'),
      'consentimento', aceite,
      'filial', fil)));
    return 'cultinho';
  end if;

  if t = 'conecte' then
    if length(nome) < 2 or length(dig) < 10 then
      raise exception 'Nome e WhatsApp são obrigatórios.';
    end if;
    if exists (
      select 1 from public.erp_registros
      where tabela = 'visitantes' and atualizado_por is null and dados->>'origem' = 'Site'
        and atualizado_em > now() - interval '10 minutes'
        and regexp_replace(coalesce(dados->>'telefone', ''), '\D', '', 'g') = dig
    ) then
      return 'cadastro';
    end if;

    conv := (mom ~* 'Entreguei|voltando') or (inter ~* 'Aceitei Jesus|Reconcilia');
    novo := 'site' || replace(gen_random_uuid()::text, '-', '');
    insert into public.erp_registros (tabela, id, dados) values ('visitantes', novo, jsonb_strip_nulls(jsonb_build_object(
      'id', novo, 'nome', nome, 'telefone', fone,
      'bairro', nullif(left(btrim(coalesce(p->>'bairro', '')), 60), ''),
      'cidade', nullif(left(btrim(coalesce(p->>'cidade', '')), 60), ''),
      'data', to_char(hoje, 'YYYY-MM-DD'), 'origem', 'Site',
      'interesse', nullif(inter, ''),
      'participa', nullif(left(coalesce(p->>'participa', ''), 80), ''),
      'momento', nullif(mom, ''),
      'horario', nullif(left(coalesce(p->>'horario', ''), 30), ''),
      'convertido', case when conv then 'Sim' else 'Não' end,
      'dataConversao', case when conv then to_char(hoje, 'YYYY-MM-DD') else null end,
      'etapa', case when conv then 'Decisão por Cristo' else 'Novo contato' end,
      'prazo', to_char(hoje + 2, 'YYYY-MM-DD'),
      'obs', nullif(left(coalesce(p->>'obs', ''), 600), ''),
      'consentimento', aceite,
      'filial', fil)));
    txt := 'cadastro';
  elsif length(pedido) < 3 then
    raise exception 'Escreva o seu pedido.';
  end if;

  if length(pedido) >= 3 then
    novo := 'site' || replace(gen_random_uuid()::text, '-', '');
    -- Pedido de oração fica centralizado (sem encaminhar para congregações quando t = 'oracao')
    insert into public.erp_registros (tabela, id, dados) values ('oracao', novo, jsonb_strip_nulls(jsonb_build_object(
      'id', novo, 'nome', coalesce(nullif(nome, ''), 'Anônimo'), 'telefone', nullif(fone, ''), 'pedido', pedido,
      'data', to_char(hoje, 'YYYY-MM-DD'), 'status', 'Aberto', 'origem', 'Site',
      'sigiloso', case when p->>'sigiloso' = 'true' then 'Sim' else 'Não' end,
      'consentimento', aceite,
      'filial', case when t = 'oracao' then null else fil end)));
    txt := trim(txt || ' oracao');
  end if;
  return txt;
end $$;

revoke all on function public.site_enviar(jsonb) from public;
grant execute on function public.site_enviar(jsonb) to anon, authenticated;

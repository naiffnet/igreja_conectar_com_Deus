-- =========================================================
-- Página de cada congregação no site (conectar.../<cidade>)
-- Rode este arquivo inteiro em: Supabase → SQL Editor → New query → Run.
-- Precisa do schema.sql e do filiais.sql já rodados. Pode rodar de novo sem perder dados.
--
-- O visitante do site (sem login) só recebe, por estas funções, o que o pastor
-- marcou como público, e só de congregação com a página "Publicada":
--   • dados da congregação (endereço do templo, contatos, cultos, textos da página);
--   • eventos marcados "Mostrar no site", ministérios ativos, GCs ativos,
--     mensagens com vídeo e avisos marcados "Mostrar no site";
--   • de líderes, só o primeiro nome.
-- Endereço das casas dos GCs, telefones e qualquer dado de pessoa NUNCA saem daqui.
-- =========================================================

-- Dia de hoje no horário de Brasília (o banco trabalha em UTC)
create or replace function public.site_hoje() returns text
language sql stable set search_path = public as $$
  select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD')
$$;

-- Tudo o que a página de uma congregação mostra. Devolve vazio (null) se a
-- congregação não existe, está inativa ou a página ainda não foi publicada.
create or replace function public.site_filial(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  with f as (
    select id, dados d from public.erp_registros
    where tabela = 'filiais' and id = p_slug
      and dados->>'pagina' = 'Publicada' and coalesce(dados->>'status', '') <> 'Inativa'
  ), r as (
    select x.tabela, x.dados d from public.erp_registros x, f
    where x.tabela in ('eventos', 'ministerios', 'gcs', 'cultos', 'avisos', 'pessoas', 'secoes', 'inscricoes')
      and coalesce(nullif(x.dados->>'filial', ''), public.erp_sede()) = f.id
  ), nome1 as (   -- só o primeiro nome de quem lidera
    select d->>'id' id, split_part(coalesce(d->>'nome', ''), ' ', 1) n from r where tabela = 'pessoas'
  )
  select jsonb_build_object(
    'filial', (select jsonb_build_object('id', f.id) || jsonb_strip_nulls(jsonb_build_object(
        'nome', d->>'nome', 'cidade', d->>'cidade', 'uf', d->>'uf', 'endereco', d->>'endereco', 'bairro', d->>'bairro',
        'whatsapp', d->>'whatsapp', 'email', d->>'email', 'instagram', d->>'instagram', 'youtube', d->>'youtube',
        'facebook', d->>'facebook', 'pix', d->>'pix', 'tiktok', d->>'tiktok', 'outraRede', d->>'outraRede',
        'outraRedeNome', d->>'outraRedeNome', 'transmissao', d->>'transmissao', 'linkLive', d->>'linkLive',
        'cultos', d->>'cultos', 'ceia', d->>'ceia', 'pastorNome', d->>'pastorNome', 'sede', d->>'sede',
        'boasVindas', d->>'boasVindas', 'sobre', d->>'sobre', 'capa', d->>'capa', 'mostrar', d->'mostrar')) from f),
    'eventos', coalesce((select jsonb_agg(e order by e->>'data') from (
        select jsonb_strip_nulls(jsonb_build_object('id', d->>'id', 'titulo', d->>'titulo', 'data', d->>'data', 'hora', d->>'hora',
          'local', d->>'local', 'desc', d->>'desc', 'valor', d->>'valor', 'vagas', d->>'vagas', 'status', d->>'status',
          'foto', d->>'foto', 'inscSite', d->>'inscSite', 'inscAte', d->>'inscAte', 'perguntas', d->>'perguntas',
          'inscritos', (select count(*) from r i where i.tabela = 'inscricoes' and i.d->>'evento' = r.d->>'id'))) e
        from r where tabela = 'eventos' and d->>'site' = 'Sim' and coalesce(d->>'status', '') <> 'Cancelado'
          and coalesce(nullif(d->>'data', ''), '9999') >= public.site_hoje()
        order by d->>'data' limit 30) s), '[]'::jsonb),
    'ministerios', coalesce((select jsonb_agg(m order by m->>'nome') from (
        select jsonb_strip_nulls(jsonb_build_object('nome', d->>'nome', 'icone', d->>'icone', 'desc', d->>'desc', 'reuniao', d->>'reuniao',
          'lider', (select n from nome1 where nome1.id = r.d->>'lider'))) m
        from r where tabela = 'ministerios' and d->>'status' = 'Ativo') s), '[]'::jsonb),
    'gcs', coalesce((select jsonb_agg(g order by g->>'bairro', g->>'nome') from (
        select jsonb_strip_nulls(jsonb_build_object('id', d->>'id', 'nome', d->>'nome', 'publico', d->>'publico', 'bairro', d->>'bairro',
          'dia', d->>'dia', 'horario', d->>'horario', 'lider', (select n from nome1 where nome1.id = r.d->>'lider'))) g
        from r where tabela = 'gcs' and coalesce(d->>'status', 'Ativo') <> 'Inativo') s), '[]'::jsonb),
    'mensagens', coalesce((select jsonb_agg(c order by c->>'data' desc) from (
        select jsonb_strip_nulls(jsonb_build_object('data', d->>'data', 'tipo', d->>'tipo', 'tema', d->>'tema',
          'pregador', d->>'pregador', 'video', d->>'video')) c
        from r where tabela = 'cultos' and coalesce(d->>'video', '') <> ''
        order by d->>'data' desc limit 6) s), '[]'::jsonb),
    'avisos', coalesce((select jsonb_agg(a order by a->>'data' desc) from (
        select jsonb_strip_nulls(jsonb_build_object('titulo', d->>'titulo', 'texto', d->>'texto', 'data', d->>'data')) a
        from r where tabela = 'avisos' and d->>'site' = 'Sim'
          and coalesce(d->>'data', '') <= public.site_hoje()
          and coalesce(d->>'data', '') >= to_char((now() at time zone 'America/Sao_Paulo')::date - 60, 'YYYY-MM-DD')
        order by d->>'data' desc limit 10) s), '[]'::jsonb),
    -- Seções próprias (ERP → Seções da página): só as publicadas, dentro do período
    'secoes', coalesce((select jsonb_agg(s) from (
        select jsonb_strip_nulls(jsonb_build_object('id', d->>'id', 'tipo', d->>'tipo', 'titulo', d->>'titulo', 'chamada', d->>'chamada',
          'posicao', d->>'posicao', 'texto', d->>'texto', 'imagem', d->>'imagem', 'fotos', d->>'fotos', 'video', d->>'video',
          'lado', d->>'lado', 'estilo', d->>'estilo', 'evento', d->>'evento', 'contagem', d->>'contagem', 'acao', d->>'acao',
          'botao', d->>'botao', 'link', d->>'link', 'ordem', d->>'ordem', 'status', d->>'status')) s
        from r where tabela = 'secoes' and d->>'status' = 'Publicada'
          and coalesce(nullif(d->>'inicio', ''), '0000') <= public.site_hoje()
          and coalesce(nullif(d->>'fim', ''), '9999') >= public.site_hoje()
        limit 40) s), '[]'::jsonb)
  )
  where exists (select 1 from f)
$$;

-- Congregações com página publicada (para "Encontre uma Conectar perto de você")
create or replace function public.site_filiais() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'id', id, 'nome', dados->>'nome', 'cidade', dados->>'cidade', 'uf', dados->>'uf',
           'bairro', dados->>'bairro', 'endereco', dados->>'endereco', 'sede', dados->>'sede',
           'cultos', dados->>'cultos', 'capa', dados->>'capa'))
         order by dados->>'sede' desc, dados->>'cidade'), '[]'::jsonb)
  from public.erp_registros
  where tabela = 'filiais' and dados->>'pagina' = 'Publicada' and coalesce(dados->>'status', '') <> 'Inativa'
$$;

-- A lista de GCs da página principal (hoje, a de Eldorado do Sul) mostra só os GCs da sede.
create or replace function public.site_gcs()
returns table (id text, nome text, publico text, bairro text, dia text, horario text, lider text)
language sql stable security definer set search_path = public as $$
  select g.id, g.dados->>'nome', g.dados->>'publico', g.dados->>'bairro', g.dados->>'dia', g.dados->>'horario',
         split_part(coalesce(p.dados->>'nome', ''), ' ', 1)   -- só o primeiro nome do líder
  from public.erp_registros g
  left join public.erp_registros p on p.tabela = 'pessoas' and p.id = g.dados->>'lider'
  where g.tabela = 'gcs' and coalesce(g.dados->>'status', 'Ativo') <> 'Inativo'
    and coalesce(nullif(g.dados->>'filial', ''), public.erp_sede()) = public.erp_sede()
  order by g.dados->>'bairro', g.dados->>'nome'
$$;

revoke all on function public.site_filial(text) from public;
revoke all on function public.site_filiais() from public;
revoke all on function public.site_gcs() from public;
grant execute on function public.site_filial(text) to anon, authenticated;
grant execute on function public.site_filiais() to anon, authenticated;
grant execute on function public.site_gcs() to anon, authenticated;

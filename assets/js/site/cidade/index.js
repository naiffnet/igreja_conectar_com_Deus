/* Ponto de entrada da página de congregação (cidade.html e 404.html). */
import { getNuvemConfig } from '../../shared/config.js';
import { SEDE_PADRAO } from '../../shared/dados.js';
import { esc, slug, horaCurta } from '../../shared/utils.js';
import { DIAS_SEMANA } from '../../shared/redes.js';
import { copiarTexto } from '../../shared/dialog.js';
import { rpcPublico } from '../../shared/supabase-rpc.js';
import { aqui } from './helpers.js';
import { renderPaginaCidade } from './render.js';
import { montarSecoes } from './secoes.js';
import { montarAssista } from './assista.js';
import { montarEventos } from './eventos.js';
import { montarConecte } from './conecte.js';

const q = new URLSearchParams(location.search);
const previa = q.has('previa');
const el = document.getElementById('cidade');

function slugDaPagina() {
  if (q.get('c')) return slug(q.get('c'));
  const partes = location.pathname.split('/').filter(Boolean);
  return slug(decodeURIComponent(partes.pop() || '').replace(/\.html?$/, ''));
}

function desenhar(D) {
  const ctx = renderPaginaCidade(el, D, { previa });
  const r = document.getElementById('rodape-local');
  if (r) r.textContent = ctx.local;

  montarConecte(ctx.f, ctx.zap, { previa });
  montarAssista(ctx.cultos, ctx.live, ctx.rLive, ctx.vids);
  montarSecoes();
  montarEventos({ ...ctx, previa });

  const pix = el.querySelector('[data-pix]');
  if (pix) {
    pix.addEventListener('click', () => copiarTexto(pix.dataset.pix, pix, { rotuloPadrao: 'Copiar chave' }));
  }

  // Área do Membro abre o ERP desta congregação
  document.querySelectorAll('a.nav-membro').forEach(a => {
    a.setAttribute('href', 'erp/index.html?c=' + encodeURIComponent(ctx.f.id));
  });

  // Menu: "Dias e horários" leva para os cultos desta cidade
  document.querySelectorAll('a[href="index.html#cultos"]').forEach(a => {
    a.setAttribute('href', aqui('#cultos'));
    const s = a.querySelector('small');
    if (s) s.textContent = ctx.cultos.map(c => `${DIAS_SEMANA[c.dia].slice(0, 3)} ${horaCurta(c.hora)}`).join(' · ') || 'Nesta cidade';
  });

  if (/^#[\w-]+$/.test(location.hash) && !/^#(evento|inscricao)-/.test(location.hash)) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
}

async function naoEncontrada() {
  document.title = 'Página não encontrada · Igreja Conectar com Deus';
  let lista = [];
  try { lista = await rpcPublico('site_filiais'); } catch { /* sem conexão */ }
  el.innerHTML = `
    <section class="hero hero-curto"><div class="wrap hero-in">
      <p class="kicker">Ops!</p><h1>Página não encontrada</h1>
      <p class="lead">O endereço pode ter mudado ou ainda não existe.${lista.length ? ' Veja onde a Conectar com Deus está:' : ''}</p>
      <div class="hero-cta"><a class="btn" href="index.html">Ir para a página inicial</a></div>
    </div></section>
    ${lista.length ? `<section class="sec"><div class="wrap"><p class="kicker">Encontre uma Conectar perto de você</p><h2>Nossas congregações</h2>
      <div class="ev-grade">${lista.map(c => `<a class="ev-card" href="${esc(c.id)}"><span class="ev-data"><b>⛪</b></span>
        <span class="ev-txt"><b>${esc(c.cidade || c.nome)}${c.uf ? ' – ' + esc(c.uf) : ''}</b><small>${esc([c.endereco, c.bairro].filter(Boolean).join(' – ') || c.nome || '')}</small></span><span class="ev-mais" aria-hidden="true">→</span></a>`).join('')}</div>
    </div></section>` : ''}`;
}

async function iniciar() {
  if (!el) return;
  if (previa) {
    document.body.classList.add('em-previa');
    el.insertAdjacentHTML('beforebegin', '<div class="previa-faixa">👁 Prévia: só você está vendo. A página aparece para todos quando for publicada no ERP.</div>');
    let recebeu = false;
    window.addEventListener('message', e => {
      if (e.origin !== location.origin || e.data?.tipo !== 'previa-cidade') return;
      recebeu = true;
      desenhar(e.data.dados);
    });
    window.opener?.postMessage({ tipo: 'cidade-pronta' }, location.origin);
    setTimeout(() => {
      if (!recebeu) {
        const h1 = el.querySelector('h1');
        if (h1) h1.textContent = 'Abra a prévia pelo botão "Pré-visualizar" no ERP.';
      }
    }, 4000);
    return;
  }

  const s = slugDaPagina();
  const cfg = getNuvemConfig();
  if (!s || !cfg.url || !cfg.chave) return naoEncontrada();
  let d = null;
  try { d = await rpcPublico('site_filial', { p_slug: s }); } catch { /* fallback abaixo */ }
  if (d && d.filial) desenhar(d);
  else if (s === SEDE_PADRAO.id) desenhar({ filial: SEDE_PADRAO });
  else naoEncontrada();
}

iniciar();

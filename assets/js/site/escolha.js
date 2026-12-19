/* Seletor de congregação para páginas gerais e página da rede.
   Todo botão de cadastro, pedido de oração ou "quero servir" pergunta antes a cidade
   e leva para o formulário da página daquela congregação. */
import { MINISTERIOS_BASE, SEDE_PADRAO } from '../shared/dados.js';
import { esc, slugMin } from '../shared/utils.js';
import { ativarLightDismiss } from '../shared/dialog.js';
import { rpcPublico } from '../shared/supabase-rpc.js';

const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
export const urlCidade = id => (local ? 'cidade.html?c=' + encodeURIComponent(id) : encodeURIComponent(id));
const quero = t => '#quero-' + encodeURIComponent(t);

const TITULOS = {
  '#conecte': ['👋', 'Em qual cidade você quer se conectar?'],
  '#conecte-online': ['📱', 'De qual congregação você quer fazer parte?'],
  '#pedir-oracao': ['🙏', 'Qual congregação vai orar por você?'],
  '#pedir-oracao-online': ['🙏', 'Qual congregação vai orar por você?']
};

let listaCache = null;
async function congregacoes() {
  if (listaCache) return listaCache;
  let l = [];
  try {
    l = await rpcPublico('site_filiais');
  } catch { /* sem conexão: usa apenas a sede */ }
  if (!Array.isArray(l)) l = [];
  if (!l.some(c => c.id === SEDE_PADRAO.id)) l.unshift(SEDE_PADRAO);
  listaCache = l;
  return l;
}

let dlg = null;

export async function abrirEscolha(destino) {
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.className = 'cx-dlg esc-dlg';
    dlg.setAttribute('aria-labelledby', 'esc-titulo');
    document.body.appendChild(dlg);
    ativarLightDismiss(dlg);
    dlg.addEventListener('click', e => {
      if (e.target.closest('[data-fechar]')) dlg.close();
    });
  }
  const assunto = destino.startsWith('#quero-') ? decodeURIComponent(destino.slice(7)) : '';
  const [ic, titulo] = TITULOS[destino] || ['📍', 'Em qual cidade?'];
  const desenhar = l => {
    dlg.innerHTML = `<button type="button" class="cx-x" data-fechar aria-label="Fechar">✕</button>
      <div class="cx-topo"><span class="esc-ic" aria-hidden="true">${ic}</span>
        <h2 id="esc-titulo" tabindex="-1">${esc(titulo)}</h2>
        ${assunto ? `<p class="cx-sentido">Você quer: <b>${esc(assunto)}</b></p>` : ''}
        <p class="cx-sentido">Cada cidade tem a sua equipe. O que você enviar vai direto para a congregação que escolher.</p></div>
      <div class="ev-grade esc-lista">${l ? l.map(c => `<a class="ev-card" href="${urlCidade(c.id)}${destino}">
          <span class="ev-data"><b>⛪</b></span>
          <span class="ev-txt"><b>${esc(c.cidade || c.nome)}${c.uf ? ' – ' + esc(c.uf) : ''}${c.sede === 'Sim' ? ' <span class="tag-sede">Sede</span>' : ''}</b>
            <small>${esc([c.endereco, c.bairro].filter(Boolean).join(' – '))}</small></span>
          <span class="ev-mais" aria-hidden="true">→</span></a>`).join('') : '<p class="cx-sentido">Carregando as cidades…</p>'}</div>
      <p class="cx-sentido esc-longe">Mora longe de todas? Escolha a sede: ela transmite os cultos ao vivo e acompanha quem participa online.</p>`;
  };
  desenhar(null);
  if (!dlg.open) dlg.showModal();
  desenhar(await congregacoes());
  setTimeout(() => dlg.querySelector('h2')?.focus({ preventScroll: true }), 30);
}

export function initEscolha() {
  if (local) {
    document.querySelectorAll('#lista-congregacoes a[href]').forEach(a => {
      const h = a.getAttribute('href');
      if (/^[a-z0-9]+$/.test(h)) a.setAttribute('href', urlCidade(h));
    });
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-capta]');
    if (!a) return;
    e.preventDefault();
    abrirEscolha(a.dataset.capta);
  });

  if (!document.getElementById('lista-congregacoes')) return;
  const mins = MINISTERIOS_BASE.filter(m => !m.apoio);
  const nomeMin = s => mins.find(m => slugMin(m.nome) === s)?.nome || '';

  const destinoDe = h => {
    if (TITULOS[h]) return h;
    if (h === '#conecte-gc') return quero('Participar de um GC');
    if (h === '#servir') return quero('Servir em um ministério');
    if (h.startsWith('#servir-')) {
      const n = nomeMin(h.slice(8));
      return quero(n ? 'Servir no ministério ' + n : 'Servir em um ministério');
    }
    return '';
  };

  const rota = () => {
    const d = destinoDe(location.hash);
    if (!d) return;
    history.replaceState(null, '', location.pathname + location.search);
    abrirEscolha(d);
  };

  window.addEventListener('hashchange', rota);
  rota();
}

initEscolha();

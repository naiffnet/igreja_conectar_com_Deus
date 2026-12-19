/* Menu lateral, atalhos relacionados, roteamento por hash e ciclo de inicialização da tela. */
import { dbLer, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc } from '../../../assets/js/shared/utils.js';
import { Nuvem } from './nuvem.js';
import { $, store, PERFIS, tabela, pode, visivel } from './state.js';
import { definirDados, migrarFiliais, montarSeletorFilial } from './filiais-state.js';
import { renderLista } from './ui.js';
import { semear, migrar } from './seed.js';

function contadorMenu(id) {
  if (id === 'oracao') return tabela('oracao').filter(o => o.status === 'Aberto' && !store.MOD.oracao.oculta(o)).length;
  if (id === 'pagarReceber') return tabela('financeiro').filter(f => f.situacao === 'Pendente' && f.data < hojeISO()).length;
  if (store.contadorExtras[id]) return store.contadorExtras[id]();
  return 0;
}

export function marcarMenu(id = location.hash.slice(1) || 'painel') {
  $('#menu')?.querySelectorAll('a').forEach(a => a.classList.toggle('ativo', a.dataset.ids.split(' ').includes(id)));
}

export function montarMenu() {
  montarSeletorFilial();
  const link = (href, ids, icone, nome, n) =>
    `<a href="#${href}" data-ids="${ids.join(' ')}">${icone} ${esc(nome)}${n ? `<span class="badge">${n}</span>` : ''}</a>`;
  let html = '';
  for (const s of store.MENU) {
    let corpo = '';
    let subPend = '';
    for (const it of s.itens) {
      if (typeof it === 'object' && it.sub) { subPend = `<div class="sub">${esc(it.sub)}</div>`; continue; }
      let a = '';
      if (typeof it === 'object' && it.abas) {
        const vis = it.abas.filter(id => store.MOD[id] && visivel(store.MOD[id]));
        if (vis.length) a = link(vis[0], vis, it.icone, it.nome, 0);
      } else if (store.MOD[it] && visivel(store.MOD[it])) {
        a = link(it, [it], store.MOD[it].icone, store.MOD[it].nome, contadorMenu(it));
      }
      if (a) { corpo += subPend + a; subPend = ''; }
    }
    if (!corpo) continue;
    html += s.secao
      ? `<details class="secao" data-secao="${esc(s.secao)}" ${store.menuFechadas.has(s.secao) ? '' : 'open'}><summary>${s.icone} ${esc(s.secao)}</summary>${corpo}</details>`
      : corpo;
  }
  const menuEl = $('#menu');
  if (!menuEl) return;
  menuEl.innerHTML = html;
  menuEl.querySelectorAll('details.secao').forEach(d => {
    d.addEventListener('toggle', () => (d.open ? store.menuFechadas.delete(d.dataset.secao) : store.menuFechadas.add(d.dataset.secao)));
  });
  marcarMenu();
}

export function desenharRelacionados(id) {
  const el = $('#relacionados');
  if (!el) return;
  let html = '';
  if (store.EXPEDICAO?.abas.includes(id)) {
    const vis = store.EXPEDICAO.abas.filter(x => visivel(store.MOD[x]));
    html += `<div class="abas">${vis.map(x => `<a href="#${x}" class="${x === id ? 'ativa' : ''}">${store.MOD[x].icone} ${store.EXPEDICAO.rotulos[x]}</a>`).join('')}</div>`;
  }
  const atalhos = (store.RELACIONADOS[id] || []).map(r => {
    if (r.startsWith('acervo:')) {
      const area = r.slice(7);
      return pode('acervo') ? `<button type="button" class="atalho" data-acao="abrir-acervo" data-area="${esc(area)}">📘 ${esc(store.ACERVO_ROTULO[area])}</button>` : '';
    }
    return store.MOD[r] && visivel(store.MOD[r]) ? `<a class="atalho" href="#${r}">${store.MOD[r].icone} ${esc(store.MOD[r].nome)}</a>` : '';
  }).filter(Boolean);
  if (atalhos.length) html += `<div class="atalhos"><small>Relacionados:</small>${atalhos.join('')}</div>`;
  el.innerHTML = html;
  el.hidden = !html;
}

export function rota() {
  if (!store.perfil) return;
  if (!Nuvem.ativa) definirDados(dbLer());
  let id = location.hash.slice(1) || 'painel';
  if (!store.MOD[id] || !visivel(store.MOD[id])) id = 'painel';
  const m = store.MOD[id];
  marcarMenu(id);
  desenharRelacionados(id);
  $('#titulo').textContent = m.icone + ' ' + m.nome;
  $('#lateral').classList.remove('aberta');
  m.custom ? m.custom(m) : renderLista(m);
}

export function iniciar() {
  if (!Nuvem.ativa) definirDados(dbLer());
  semear();
  migrar();
  migrarFiliais();
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#perfil-atual').textContent = PERFIS[store.perfil].icone + ' ' + (store.usuario?.nome || PERFIS[store.perfil].nome);
  $('#perfil-atual').title = PERFIS[store.perfil].nome + (store.usuario?.email ? ' · ' + store.usuario.email : '');
  montarMenu();
  rota();
}

store.montarMenu = montarMenu;
store.rota = rota;
store.iniciar = iniciar;

window.addEventListener('hashchange', rota);
$('#btn-menu')?.addEventListener('click', () => $('#lateral').classList.toggle('aberta'));

/* Projeção multi-congregação (dbTodo ↔ db), seletor de filial e cultos fixos. */
import { dbLer } from '../../../assets/js/shared/dados.js';
import { esc } from '../../../assets/js/shared/utils.js';
import { lerCultosDetalhado } from '../../../assets/js/shared/redes.js';
import { Nuvem } from './nuvem.js';
import { $, store, FILIAL_PADRAO, GLOBAIS, salvar, diaSemana } from './state.js';

/* Entrou pela "Área do Membro" da página de uma cidade (erp/?c=guaiba) */
(() => {
  const c = new URLSearchParams(location.search).get('c');
  if (!c) return;
  store.verFilial = c.toLowerCase().replace(/[^a-z0-9]/g, '');
  sessionStorage.setItem('conectar_ver_filial', store.verFilial);
  history.replaceState(null, '', location.pathname + location.hash);
})();

export const listaFiliais = () => (store.dbTodo.filiais && store.dbTodo.filiais.length ? store.dbTodo.filiais : [FILIAL_PADRAO]);
export const filialPorId = id => listaFiliais().find(f => f.id === id);
export const sedeId = () => (listaFiliais().find(f => f.sede === 'Sim') || listaFiliais()[0]).id;
export const filialDe = r => (r && r.filial) || sedeId();
export const nomeFilial = id => { const f = filialPorId(id); return f ? (f.cidade || f.nome) : (id || ''); };
export const variasFiliais = () => listaFiliais().length > 1;

export function minhaFilial() {
  if (Nuvem.ativa) return store.usuario?.filial || null;
  return sessionStorage.getItem('conectar_filial_demo') || null;
}

export const ehRede = () => store.perfil === 'pastor' && !minhaFilial();

export function filialAtual() {
  if (!ehRede()) return minhaFilial() || sedeId();
  return store.verFilial && filialPorId(store.verFilial) ? store.verFilial : '';
}

export function aplicarVisao() {
  store.visaoDe = filialAtual();
  if (!store.visaoDe) { store.db = store.dbTodo; return; }
  store.db = {};
  for (const [k, v] of Object.entries(store.dbTodo)) {
    store.db[k] = Array.isArray(v) && !GLOBAIS.includes(k) ? v.filter(r => filialDe(r) === store.visaoDe) : v;
  }
}

export function definirDados(todo) {
  store.dbTodo = todo || {};
  aplicarVisao();
}

export function fundir() {
  if (store.db === store.dbTodo) return;
  const f = store.visaoDe;
  const sede = sedeId();
  for (const [k, v] of Object.entries(store.db)) {
    if (!Array.isArray(v) || GLOBAIS.includes(k)) { store.dbTodo[k] = v; continue; }
    if (f !== sede) v.forEach(r => { if (r && typeof r === 'object' && !r.filial) r.filial = f; });
    const naVisao = new Set(v.map(r => r && r.id));
    store.dbTodo[k] = (store.dbTodo[k] || []).filter(r => filialDe(r) !== f && !naVisao.has(r.id)).concat(v);
  }
}
store.fundir = fundir;

export function migrarFiliais() {
  if (!ehRede()) return;
  const sede = (store.dbTodo.filiais || []).find(f => f.id === FILIAL_PADRAO.id);
  if (sede) {
    const falta = ['endereco', 'bairro', 'whatsapp', 'capa', 'pagina', ...(sede.contatosV2 ? [] : ['email', 'youtube', 'facebook'])].filter(k => !sede[k]);
    if (falta.length || !sede.contatosV2) {
      falta.forEach(k => { sede[k] = FILIAL_PADRAO[k]; });
      sede.contatosV2 = 1;
      salvar();
    }
    return;
  }
  if ((store.dbTodo.filiais || []).length) return;
  store.dbTodo.filiais = [{ ...FILIAL_PADRAO }];
  if (store.db !== store.dbTodo) store.db.filiais = store.dbTodo.filiais;
  salvar();
}

export function montarSeletorFilial() {
  const el = $('#filial-sel');
  if (!el) return;
  if (!variasFiliais() && !minhaFilial()) {
    el.replaceChildren();
    el.hidden = true;
    return;
  }
  el.hidden = false;
  if (ehRede()) {
    el.innerHTML = `<select aria-label="Congregação" id="sel-filial-topo">
      <option value="">🏛️ Toda a rede</option>
      ${listaFiliais().map(f => `<option value="${esc(f.id)}" ${f.id === store.visaoDe ? 'selected' : ''}>⛪ ${esc(nomeFilial(f.id))}${f.status === 'Ativa' ? '' : ' (' + esc(f.status || '') + ')'}</option>`).join('')}
    </select>`;
    $('#sel-filial-topo')?.addEventListener('change', e => trocarFilial(e.target.value));
  } else {
    el.innerHTML = `<span class="filial-fixa">⛪ ${esc(nomeFilial(filialAtual()))}</span>`;
  }
}

export function trocarFilial(id) {
  store.verFilial = id;
  sessionStorage.setItem('conectar_ver_filial', id);
  if (Nuvem.ativa) aplicarVisao();
  else definirDados(dbLer());
  store.montarMenu();
  store.rota();
}

export const mostrarColunaFilial = m => !store.visaoDe && variasFiliais() && !GLOBAIS.includes(m.id);

export function camposComFilial(m) {
  if (!mostrarColunaFilial(m)) return m.campos;
  return [{
    k: 'filial', l: 'Congregação', t: 'select', req: 1,
    op: () => listaFiliais().filter(f => f.status !== 'Inativa').map(f => ({ v: f.id, t: nomeFilial(f.id) }))
  }, ...m.campos];
}

export const filialDaPagina = () => store.visaoDe || (variasFiliais() ? '' : sedeId());
export const raizSite = () => location.origin + location.pathname.replace(/erp\/[^/]*$/, '');
export const urlPagina = fid => (/github\.io$/.test(location.hostname) ? raizSite() + fid : raizSite() + 'cidade.html?c=' + encodeURIComponent(fid));

export function cultosFixosDo(iso) {
  const w = diaSemana(iso);
  const fs = store.visaoDe ? [filialPorId(store.visaoDe) || FILIAL_PADRAO] : listaFiliais().filter(f => f.status !== 'Inativa');
  const prefixo = !store.visaoDe && fs.length > 1;
  return fs.flatMap(f => lerCultosDetalhado(f.cultos).ok.filter(c => c.dia === w).map(c => ({
    hora: c.hora,
    titulo: (prefixo ? nomeFilial(f.id) + ' · ' : '') + c.nome + (w === 0 && f.ceia === '1º domingo do mês' && +iso.slice(8) <= 7 ? ' · Santa Ceia' : '')
  })));
}

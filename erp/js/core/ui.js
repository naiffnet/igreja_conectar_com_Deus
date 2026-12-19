/* Motor genérico de UI do ERP: listas, tabelas acessíveis, diálogos, formulários, CRUD e CSV. */
import { novoId, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, brl, dataBR, baixarBlob } from '../../../assets/js/shared/utils.js';
import { ativarLightDismiss } from '../../../assets/js/shared/dialog.js';
import { $, store, tabela, salvar, nomeDe, opsDe, textoCampo, registrarAcoes } from './state.js';
import { mostrarColunaFilial, camposComFilial, filialDe, nomeFilial, sedeId } from './filiais-state.js';

export function corTag(v) {
  if (['Ativo', 'Confirmado', 'Concluído', 'Respondido', 'Membro', 'Batizado', 'Decisão por Cristo', 'Entrada', 'Realizado'].includes(v)) return 'verde';
  if (['Inativo', 'Não pode', 'Desistente', 'Saída', 'Cancelado', 'Falecido'].includes(v)) return 'vermelho';
  if (['Pendente', 'Aberto', 'Novo contato', 'Em formação', 'Inscrições abertas'].includes(v)) return 'amarelo';
  return 'azul';
}

export function rotulo(m, k) {
  return m.rotulos?.[k] || m.campos.find(c => c.k === k)?.l || k;
}

export function valorCel(m, r, k) {
  if (m.oculta?.(r) && ['pedido', 'nome'].includes(k)) return k === 'pedido' ? '🔒 Pedido sigiloso' : '—';
  if (m.calc?.[k]) return m.calc[k](r);
  const c = m.campos.find(x => x.k === k) || {};
  const v = r[k];
  if (v == null || v === '') return '<span style="color:#b5c1c3">—</span>';
  if (c.t === 'date') return dataBR(v);
  if (c.t === 'money') return brl(v);
  if (c.t === 'multi') return v.map(x => `<span class="tag">${esc(c.ref ? nomeDe(c.ref, x) : x)}</span>`).join(' ');
  if (c.ref) return esc(nomeDe(c.ref, v));
  if (['status', 'etapa', 'confirmado', 'situacao', 'tipo'].includes(k)) return `<span class="tag ${corTag(v)}">${esc(v)}</span>`;
  if (c.t === 'textarea' || k === 'pedido') return esc(String(v).slice(0, 90)) + (String(v).length > 90 ? '…' : '');
  return esc(v);
}

export function linhasFiltradas(m) {
  const st = store.estado[m.id] || {};
  let rows = tabela(m.id).filter(r => !m.esconder?.(r));
  if (st.filtro) rows = rows.filter(r => r[m.filtro] === st.filtro);
  if (st.busca) {
    const b = st.busca.toLowerCase();
    rows = rows.filter(r => !m.oculta?.(r) && m.campos.map(c => textoCampo(c, r[c.k])).join(' ').toLowerCase().includes(b));
  }
  if (m.ordem) {
    rows = rows.toSorted((a, b) => (b[m.ordem] || '').localeCompare(a[m.ordem] || ''));
  } else {
    const c0 = m.campos.find(c => c.k === m.colunas[0]);
    rows = rows.toSorted((a, b) => textoCampo(c0, a[m.colunas[0]]).localeCompare(textoCampo(c0, b[m.colunas[0]])));
  }
  return rows;
}

export function desenharTabela(m) {
  const rows = linhasFiltradas(m);
  if (!rows.length) {
    $('#tab').innerHTML = '<div class="vazio">Nenhum registro ainda. Clique em <b>+ Novo</b> para começar.</div>';
    return;
  }
  const colF = mostrarColunaFilial(m);
  $('#tab').innerHTML = `<table><thead><tr>${colF ? '<th>Congregação</th>' : ''}${m.colunas.map(k => `<th>${rotulo(m, k)}</th>`).join('')}<th></th></tr></thead><tbody>
    ${rows.map(r => `<tr>${colF ? `<td>${esc(nomeFilial(filialDe(r)))}</td>` : ''}${m.colunas.map(k => `<td class="${['pedido', 'texto', 'tema', 'ministerios', 'turma', 'modulo'].includes(k) ? 'quebra' : ''}">${valorCel(m, r, k)}</td>`).join('')}
      <td class="acoes">${m.acoesExtra ? m.acoesExtra(r) : ''} ${m.oculta?.(r) ? '' : `<button type="button" class="btn peq sec" data-acao="editar" data-mod="${esc(m.id)}" data-id="${esc(r.id)}">Editar</button>
      <button type="button" class="btn peq perigo" data-acao="excluir" data-mod="${esc(m.id)}" data-id="${esc(r.id)}" aria-label="Excluir">✕</button>`}</td></tr>`).join('')}
    </tbody></table><div class="rodape-tab">${rows.length} registro(s)</div>`;
}

export function renderLista(m) {
  const st = store.estado[m.id] = store.estado[m.id] || { busca: '', filtro: '' };
  const campoF = m.filtro && m.campos.find(c => c.k === m.filtro);
  const opsF = campoF ? opsDe(campoF) : [];
  $('#conteudo').innerHTML = `
    ${m.desc ? `<p class="desc-mod">${m.desc}</p>` : ''}
    <div id="topo-mod"></div>
    <div class="ferramentas">
      <input id="busca" placeholder="Buscar..." value="${esc(st.busca)}">
      ${campoF ? `<select id="filtro"><option value="">${campoF.l}: todos</option>${opsF.map(o => `<option value="${esc(o.v)}" ${o.v === st.filtro ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>` : ''}
      <button type="button" class="btn sec" data-acao="exportar-csv" data-mod="${esc(m.id)}">⬇ Exportar</button>
      <button type="button" class="btn" data-acao="editar" data-mod="${esc(m.id)}">+ Novo</button>
    </div>
    <div class="caixa"><div class="tabela-wrap" id="tab" tabindex="0" role="region" aria-label="Tabela de ${esc(m.nome)}"></div></div>`;
  $('#busca').oninput = e => { st.busca = e.target.value; desenharTabela(m); };
  if (campoF) $('#filtro').onchange = e => { st.filtro = e.target.value; desenharTabela(m); };
  if (m.topo) m.topo($('#topo-mod'));
  desenharTabela(m);
}

export function campoHTML(c, v) {
  if (c.t === 'foto' || c.t === 'fotos') return store.campoFotoHTML(c, v);
  const ops = (c.t === 'select' || c.t === 'multi') ? opsDe(c) : [];
  const req = c.req ? 'required' : '';
  const cls = c.largo ? 'largo' : '';
  const val = esc(v ?? '');
  const comAtual = atuais => [...atuais.filter(x => x && !ops.some(o => o.v === x)).map(x => ({ v: x, t: textoCampo(c, x) })), ...ops];
  let inp;
  if (c.t === 'select') {
    const lista = comAtual(v ? [v] : []);
    inp = `<select name="${c.k}" ${req}>${c.vazio ? '<option value="">—</option>' : ''}${lista.map(o => `<option value="${esc(o.v)}" ${o.v === v ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;
  } else if (c.t === 'multi') {
    const lista = comAtual(v || []);
    inp = `<div class="multi">${lista.map(o => `<label><input type="checkbox" name="${c.k}" value="${esc(o.v)}" ${(v || []).includes(o.v) ? 'checked' : ''}>${esc(o.t)}</label>`).join('')}</div>`;
  } else if (c.t === 'textarea') {
    inp = `<textarea name="${c.k}" rows="3" ${req}>${val}</textarea>`;
  } else {
    const tipo = c.t === 'money' ? 'number" step="0.01" min="0' : (c.t || 'text');
    inp = `<input name="${c.k}" type="${tipo}" value="${val}" placeholder="${esc(c.ph || '')}" ${req}>`;
  }
  return `<label class="${cls}">${c.l}${c.req ? ' *' : ''}${inp}</label>`;
}

export function dialogo(titulo, campos, valores, aoSalvar, extraHTML = '') {
  $('#dlg-titulo').textContent = titulo;
  $('#dlg-campos').innerHTML = (extraHTML ? `<div class="extra">${extraHTML}</div>` : '') + campos.map(c => campoHTML(c, valores[c.k])).join('');
  $('#dlg-form').onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const o = {};
    campos.forEach(c => { o[c.k] = c.t === 'multi' ? fd.getAll(c.k) : (fd.get(c.k) ?? '').toString().trim(); });
    if (aoSalvar(o) === false) return;
    salvar();
    $('#dlg').close();
    store.montarMenu();
    store.rota();
  };
  $('#dlg').showModal();
  $('#dlg-campos')?.querySelector('input:not([type=hidden]), select, textarea')?.focus({ preventScroll: true });
}

export function abrirFicha(html) {
  const dlg = $('#ficha');
  ativarLightDismiss(dlg);
  $('#ficha-conteudo').innerHTML = html;
  if (!dlg.open) dlg.showModal();
}

export function editar(mid, rid) {
  const m = store.MOD[mid];
  if (!m) return;
  const r = rid ? tabela(m.id).find(x => x.id === rid) : null;
  const campos = camposComFilial(m);
  let valores = r || Object.fromEntries(m.campos.filter(c => c.padrao).map(c => [c.k, c.padrao()]));
  if (campos !== m.campos) valores = { ...valores, filial: r ? filialDe(r) : sedeId() };
  dialogo((rid ? 'Editar · ' : 'Novo · ') + m.nome, campos, valores, o => {
    const novo = { ...(r || { id: novoId() }), ...o };
    const v = m.validar?.(novo, r);
    if (typeof v === 'string') {
      if (store.perfil !== 'pastor') { alert(v); return false; }
      if (!confirm(v + '\n\nComo pastor, você pode autorizar esta exceção. Salvar mesmo assim?')) return false;
    } else if (v?.texto) {
      alert(v.texto);
      return false;
    } else if (v?.aviso && !confirm(v.aviso + '\n\nSalvar mesmo assim?')) {
      return false;
    }
    m.aoSalvar?.(novo, r);
    if (r) Object.assign(r, novo);
    else tabela(m.id).push(novo);
  });
}

export function excluir(mid, rid) {
  const alvo = tabela(mid).find(r => r.id === rid);
  const bloqueio = store.MOD[mid]?.antesExcluir?.(alvo);
  if (bloqueio) return alert(bloqueio);
  if (!confirm('Excluir este registro? Esta ação não pode ser desfeita.')) return;
  store.MOD[mid]?.aoExcluir?.(alvo);
  store.db[mid] = tabela(mid).filter(r => r.id !== rid);
  salvar();
  store.montarMenu();
  store.rota();
}

export function exportarCSV(mid) {
  const m = store.MOD[mid];
  const rows = linhasFiltradas(m).filter(r => !m.oculta?.(r));
  const cab = m.campos.map(c => c.l);
  const lin = rows.map(r => m.campos.map(c => `"${textoCampo(c, r[c.k]).replace(/"/g, '""')}"`).join(';'));
  const blob = new Blob(['\uFEFF' + [cab.join(';'), ...lin].join('\n')], { type: 'text/csv;charset=utf-8' });
  baixarBlob(blob, `conectar-${mid}-${hojeISO()}.csv`);
}

registrarAcoes({
  editar: el => editar(el.dataset.mod, el.dataset.id || undefined),
  excluir: el => excluir(el.dataset.mod, el.dataset.id),
  'exportar-csv': el => exportarCSV(el.dataset.mod),
  'fechar-dlg': el => document.getElementById(el.dataset.alvo)?.close()
});

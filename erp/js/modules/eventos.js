/* Inscrições em eventos, presença, cópia para WhatsApp e aviso. */
import { novoId, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, brl, dataBR } from '../../../assets/js/shared/utils.js';
import { copiarTexto } from '../../../assets/js/shared/dialog.js';
import { $, store, tabela, salvar, nomeDe, pessoa, registrarAcoes } from '../core/state.js';
import { editar } from '../core/ui.js';
import { imprimir, cabecalho } from '../core/imprimir.js';

export const inscritosDe = eid => tabela('inscricoes').filter(i => i.evento === eid);
export const nomeInscrito = r => (r.pessoa ? nomeDe('pessoas', r.pessoa) : (r.nome || ''));
export const foneInscrito = r => r.telefone || pessoa(r.pessoa)?.telefone || '';

export function validarInscricao(n, a) {
  if (!n.pessoa && !n.nome) return { texto: 'Escolha a pessoa cadastrada ou digite o nome.' };
  if (n.pessoa && tabela('inscricoes').some(i => i.id !== n.id && i.evento === n.evento && i.pessoa === n.pessoa)) {
    return { texto: `${nomeDe('pessoas', n.pessoa)} já está inscrito(a) neste evento.` };
  }
  const ev = tabela('eventos').find(e => e.id === n.evento) || {};
  if (ev.status === 'Cancelado') return { aviso: 'Este evento está cancelado.' };
  if (!a || a.evento !== n.evento) {
    const ocup = inscritosDe(n.evento).length;
    if (ev.vagas && ocup >= +ev.vagas) return { aviso: `O evento está lotado (${ocup} de ${ev.vagas} vagas).` };
  }
}

export function lancarInscricaoFin(n) {
  const ev = tabela('eventos').find(e => e.id === n.evento) || {};
  if (n.pago === 'Pago' && +ev.valor > 0 && !n.lancamento) {
    const f = {
      id: novoId(), data: hojeISO(), situacao: 'Realizado', tipo: 'Entrada', categoria: 'Inscrição de evento', valor: ev.valor,
      forma: n.forma || 'PIX', pessoa: n.pessoa || '', descricao: `Inscrição – ${ev.titulo} – ${nomeInscrito(n)}`
    };
    tabela('financeiro').push(f);
    n.lancamento = f.id;
  } else if (n.pago !== 'Pago' && n.lancamento) {
    store.db.financeiro = tabela('financeiro').filter(f => f.id !== n.lancamento);
    delete n.lancamento;
  }
}

export function marcarChegada(id) {
  const ins = tabela('inscricoes').find(i => i.id === id);
  if (!ins) return;
  ins.presente = 'Chegou';
  salvar();
  store.rota();
}

export function verInscritos(eid) {
  store.estado.inscricoes = { busca: '', filtro: eid };
  location.hash = 'inscricoes';
}

export function novaInscricao(eid) {
  editar('inscricoes');
  const form = $('#dlg-form');
  if (form && form.evento) form.evento.value = eid;
}

export function renderTopoInscricoes(el) {
  const eid = store.estado.inscricoes?.filtro;
  const ev = tabela('eventos').find(e => e.id === eid);
  if (!ev) {
    el.innerHTML = '<div class="alerta">Escolha um evento no filtro abaixo (ou use 👥 Inscritos na tela de Eventos) para ver vagas, pagamentos e a lista de presença.</div>';
    return;
  }
  const l = inscritosDe(eid);
  const pagos = l.filter(i => i.pago === 'Pago').length;
  el.innerHTML = `<div class="kpis">
      <div class="kpi dest"><small>${esc(ev.titulo)}</small><b>${l.length}${ev.vagas ? `<span class="cap">/${ev.vagas}</span>` : ''}</b></div>
      ${+ev.valor ? `<div class="kpi"><small>Pagos</small><b style="color:var(--verde)">${pagos}</b></div>
      <div class="kpi"><small>Pagamento pendente</small><b style="color:var(--vermelho)">${l.filter(i => (i.pago || 'Pendente') === 'Pendente').length}</b></div>
      <div class="kpi"><small>Arrecadado</small><b>${brl(pagos * +ev.valor)}</b></div>` : ''}
      <div class="kpi"><small>Chegaram</small><b>${l.filter(i => i.presente === 'Chegou').length}</b></div></div>
    <div class="ferramentas"><button type="button" class="btn" data-acao="nova-inscricao" data-id="${esc(eid)}">+ Inscrever neste evento</button>
      <button type="button" class="btn sec" data-acao="lista-presenca-evento" data-id="${esc(eid)}">🖨 Lista de presença</button>
      <button type="button" class="btn sec" data-acao="copiar-inscritos" data-id="${esc(eid)}">📋 Copiar lista para WhatsApp</button></div>`;
}

export function listaPresencaEvento(eid) {
  const ev = tabela('eventos').find(e => e.id === eid);
  if (!ev) return;
  const l = inscritosDe(eid).toSorted((a, b) => nomeInscrito(a).localeCompare(nomeInscrito(b)));
  imprimir('Lista ' + ev.titulo, cabecalho(ev.titulo, `${dataBR(ev.data)}${ev.local ? ' · ' + ev.local : ''}`) + `
    <table><thead><tr><th>Nº</th><th>Nome</th><th>WhatsApp</th>${+ev.valor ? '<th>Pagamento</th>' : ''}<th>Observações</th><th style="width:20%">Assinatura</th></tr></thead><tbody>
    ${l.map((i, n) => `<tr><td>${n + 1}</td><td>${esc(nomeInscrito(i))}</td><td>${esc(foneInscrito(i))}</td>${+ev.valor ? `<td>${esc(i.pago || 'Pendente')}</td>` : ''}<td>${esc(i.obs || '')}</td><td></td></tr>`).join('')}</tbody></table>
    <p class="sub">${l.length} inscrito(s)</p>`);
}

export async function copiarInscritos(eid) {
  const ev = tabela('eventos').find(e => e.id === eid);
  if (!ev) return;
  const l = inscritosDe(eid).toSorted((a, b) => nomeInscrito(a).localeCompare(nomeInscrito(b)));
  const txt = `*${ev.titulo}* · ${dataBR(ev.data)}\nInscritos (${l.length}${ev.vagas ? '/' + ev.vagas : ''}):\n\n${l.map((i, n) => `${n + 1}. ${nomeInscrito(i)}${+ev.valor && i.pago === 'Pago' ? ' ✅' : ''}`).join('\n')}\n\n_Igreja Conectar com Deus_`;
  const ok = await copiarTexto(txt);
  alert(ok ? 'Lista copiada! Cole no grupo do evento.' : 'Não foi possível copiar automaticamente.');
}

export async function copiarAviso(id) {
  const a = tabela('avisos').find(x => x.id === id);
  if (!a) return;
  const ok = await copiarTexto(`*${a.titulo}*\n\n${a.texto || ''}\n\n_Igreja Conectar com Deus_`);
  alert(ok ? 'Aviso copiado! Cole no WhatsApp.' : 'Não foi possível copiar automaticamente.');
}

registrarAcoes({
  'ver-inscritos': el => verInscritos(el.dataset.id),
  'marcar-chegada': el => marcarChegada(el.dataset.id),
  'nova-inscricao': el => novaInscricao(el.dataset.id),
  'lista-presenca-evento': el => listaPresencaEvento(el.dataset.id),
  'copiar-inscritos': el => copiarInscritos(el.dataset.id),
  'copiar-aviso': el => copiarAviso(el.dataset.id)
});

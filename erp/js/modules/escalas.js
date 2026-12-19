/* Módulo Escalas: indisponibilidade, conflitos, pedido de confirmação e cópia para WhatsApp. */
import { hojeISO } from '../../../assets/js/shared/dados.js';
import { dataBR } from '../../../assets/js/shared/utils.js';
import { $, tabela, nomeDe, pessoa, registrarAcoes } from '../core/state.js';

export function problemasEscala(r) {
  const out = [];
  const b = tabela('bloqueios').find(x => x.pessoa === r.pessoa && x.de <= r.data && r.data <= (x.ate || x.de));
  if (b) out.push(`Indisponível: ${nomeDe('pessoas', r.pessoa)} avisou que não pode de ${dataBR(b.de)} a ${dataBR(b.ate || b.de)}${b.motivo ? ' (' + b.motivo + ')' : ''}.`);
  const outra = tabela('escalas').filter(x => x.id !== r.id && x.pessoa === r.pessoa && x.data === r.data && x.confirmado !== 'Não pode');
  outra.forEach(x => out.push(`Conflito: ${nomeDe('pessoas', r.pessoa)} já está escalado(a) nesse dia em ${nomeDe('ministerios', x.ministerio) || 'outro ministério'}${x.funcao ? ' (' + x.funcao + ')' : ''}${x.culto ? ' · ' + x.culto : ''}.`));
  return out;
}

export function validarEscala(n, antigo) {
  if (antigo && antigo.pessoa === n.pessoa && antigo.data === n.data) return;
  const p = problemasEscala(n);
  return p.length ? { aviso: p.join('\n') } : null;
}

export function botaoConfirmarEscala(r) {
  const p = pessoa(r.pessoa);
  if (!p?.telefone || r.confirmado === 'Confirmado') return '';
  const txt = `Olá, ${p.nome.split(' ')[0]}! 😊 Você está na escala de ${nomeDe('ministerios', r.ministerio) || 'serviço'}${r.funcao ? ' (' + r.funcao + ')' : ''} no ${r.culto || 'culto'} de ${dataBR(r.data)}. Pode confirmar? Se não puder, avise para organizarmos a troca. Deus abençoe! – Igreja Conectar`;
  return `<a class="btn peq sec" target="_blank" rel="noopener" title="Pedir confirmação pelo WhatsApp" href="https://wa.me/55${p.telefone.replace(/\D/g, '')}?text=${encodeURIComponent(txt)}">💬 Confirmar</a>`;
}

export function renderTopoEscalas(el) {
  const datas = [...new Set(tabela('escalas').map(e => e.data).filter(d => d >= hojeISO()))].sort();
  const pend = tabela('escalas').filter(e => e.data >= hojeISO() && (e.confirmado || 'Pendente') === 'Pendente').length;
  const probs = tabela('escalas').filter(e => e.data >= hojeISO() && problemasEscala(e).length).length;
  el.innerHTML = `<div class="ferramentas escala-topo">
    ${datas.length ? `<select id="dia-escala">${datas.map(d => `<option value="${d}">${dataBR(d)}</option>`).join('')}</select>
      <button type="button" class="btn sec" data-acao="copiar-escala">📋 Copiar escala do dia para o WhatsApp</button>` : '<span class="desc-mod" style="margin:0">Nenhuma escala futura.</span>'}
    <a class="btn sec" href="#bloqueios">🚫 Indisponibilidades</a></div>
    ${pend || probs ? `<div class="alerta">${pend ? `<b>${pend}</b> escala(s) futura(s) aguardando confirmação. Use 💬 Confirmar para pedir pelo WhatsApp.` : ''}${pend && probs ? '<br>' : ''}${probs ? `⚠ <b>${probs}</b> escala(s) com conflito ou voluntário indisponível.` : ''}</div>` : ''}`;
}

export function copiarEscala() {
  const d = $('#dia-escala').value;
  const es = tabela('escalas').filter(e => e.data === d && e.confirmado !== 'Não pode');
  const porMin = Object.groupBy(es, e => nomeDe('ministerios', e.ministerio) || 'Outros');
  const txt = `*Escala · ${dataBR(d)}*${es[0]?.culto ? '\n' + es[0].culto : ''}\n\n`
    + Object.entries(porMin).sort().map(([m, l]) =>
      `*${m}*\n` + l.map(e => `• ${e.funcao ? e.funcao + ': ' : ''}${nomeDe('pessoas', e.pessoa)}${e.confirmado === 'Confirmado' ? ' ✅' : ''}`).join('\n')).join('\n\n')
    + '\n\n_Igreja Conectar com Deus_';
  navigator.clipboard.writeText(txt).then(() => alert('Escala copiada! Cole no grupo de WhatsApp dos voluntários.')).catch(() => alert('Não foi possível copiar a escala.'));
}

registrarAcoes({
  'copiar-escala': () => copiarEscala()
});

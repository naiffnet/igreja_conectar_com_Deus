/* Trilha de Discipulado e Ficha Completa da Pessoa. */
import { MODULOS_ESCOLA, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, dataBR, diasEntre } from '../../../assets/js/shared/utils.js';
import { $, store, tabela, pode, nomeDe, pessoa, linkZap, registrarAcoes } from '../core/state.js';
import { corTag, abrirFicha, editar } from '../core/ui.js';
import { membrosDa } from './familias.js';

export function matriculasDe(pid) {
  return tabela('matriculas')
    .filter(m => m.aluno === pid)
    .map(m => ({ ...m, modulo: tabela('turmas').find(t => t.id === m.turma)?.modulo }));
}

export const moduloConcluido = (pid, mod) => matriculasDe(pid).some(m => m.modulo === mod && m.situacao === 'Concluído');

const modPasso = i => ({
  k: 'm' + (i + 1),
  l: `Módulo ${i + 1}`,
  titulo: MODULOS_ESCOLA[i],
  ok: p => (moduloConcluido(p.id, MODULOS_ESCOLA[i]) ? 1 : matriculasDe(p.id).some(m => m.modulo === MODULOS_ESCOLA[i] && m.situacao === 'Cursando') ? 0.5 : 0)
});

export const PASSOS = [
  { k: 'gc', l: 'Em um GC', titulo: 'Participa de um Grupo de Conexão', ok: p => (p.gc ? 1 : 0) },
  modPasso(0),
  { k: 'batismo', l: 'Batismo', titulo: 'Batizado nas águas', ok: p => (p.batizado === 'Sim' ? 1 : 0) },
  { k: 'membro', l: 'Membro', titulo: 'Membro da igreja', ok: p => (p.tipo === 'Membro' ? 1 : 0) },
  { k: 'servindo', l: 'Servindo', titulo: 'Serve em um ministério', ok: p => ((p.ministerios || []).length ? 1 : 0) },
  modPasso(1), modPasso(2), modPasso(3), modPasso(4)
];

export const naTrilha = () => tabela('pessoas').filter(p => p.status === 'Ativo' && p.tipo !== 'Criança');
export const proximoPasso = p => PASSOS.find(s => s.ok(p) < 1);

export function tagProximoPasso(p) {
  if (p.tipo === 'Criança' || p.status !== 'Ativo') return '<span style="color:#b5c1c3">—</span>';
  const s = proximoPasso(p);
  return s ? `<span class="tag azul" title="${esc(s.titulo)}">${s.l}</span>` : '<span class="tag verde">Trilha completa</span>';
}

export function validarMatricula(n, antigo) {
  if (antigo && antigo.turma === n.turma && antigo.aluno === n.aluno) return;
  if (tabela('matriculas').some(x => x.id !== n.id && x.aluno === n.aluno && x.turma === n.turma)) return 'Esta pessoa já está matriculada nesta turma.';
  const t = tabela('turmas').find(x => x.id === n.turma);
  const i = MODULOS_ESCOLA.indexOf(t?.modulo);
  if (i > 0 && !moduloConcluido(n.aluno, MODULOS_ESCOLA[i - 1])) {
    return `Pré-requisito: para cursar o Módulo ${i + 1}, ${nomeDe('pessoas', n.aluno)} precisa ter concluído o Módulo ${i} (${MODULOS_ESCOLA[i - 1].split(' –')[0]}).`;
  }
}

export function renderTrilha() {
  const st = store.estado.trilha = store.estado.trilha || { busca: '', passo: '' };
  const ps = naTrilha();
  $('#conteudo').innerHTML = `
    <p class="desc-mod">Em que ponto da caminhada está cada pessoa: Visite → GC → Escola → Batismo → Sirva. O sistema calcula sozinho a partir do cadastro, dos GCs e da Escola, sem digitar nada a mais.</p>
    <div class="funil">${PASSOS.map(s => `<div title="${esc(s.titulo)}"><b>${ps.filter(p => s.ok(p) === 1).length}</b><small>${s.l}</small></div>`).join('')}</div>
    <div class="ferramentas">
      <input id="busca" placeholder="Buscar pessoa..." value="${esc(st.busca)}">
      <select id="f-passo"><option value="">Próximo passo: todos</option>${PASSOS.map(s => `<option value="${s.k}" ${s.k === st.passo ? 'selected' : ''}>${s.l}</option>`).join('')}<option value="fim" ${st.passo === 'fim' ? 'selected' : ''}>Trilha completa</option></select>
    </div>
    <div class="caixa"><div class="tabela-wrap" id="tab" tabindex="0" role="region" aria-label="Trilha de discipulado"></div></div>`;

  const desenhar = () => {
    const b = st.busca.toLowerCase();
    const rows = ps
      .filter(p => (!b || p.nome.toLowerCase().includes(b)) && (!st.passo || (proximoPasso(p)?.k || 'fim') === st.passo))
      .toSorted((a, b) => a.nome.localeCompare(b.nome));
    $('#tab').innerHTML = rows.length
      ? `<table class="trilha"><thead><tr><th>Pessoa</th>${PASSOS.map(s => `<th title="${esc(s.titulo)}">${s.l}</th>`).join('')}<th>Próximo passo</th><th></th></tr></thead><tbody>
        ${rows.map(p => `<tr><td>${esc(p.nome)}</td>${PASSOS.map(s => { const v = s.ok(p); return `<td class="passo">${v === 1 ? '<i class="ok">✓</i>' : v ? '<i class="meio" title="Cursando">◐</i>' : '<i>·</i>'}</td>`; }).join('')}
          <td>${tagProximoPasso(p)}</td><td class="acoes"><button type="button" class="btn peq sec" data-acao="ficha" data-id="${esc(p.id)}">Ficha</button></td></tr>`).join('')}
        </tbody></table><div class="rodape-tab">${rows.length} pessoa(s) · ✓ concluído · ◐ cursando</div>`
      : '<div class="vazio">Nenhuma pessoa encontrada. A trilha mostra as pessoas ativas de Membros e Pessoas.</div>';
  };
  $('#busca').oninput = e => { st.busca = e.target.value; desenhar(); };
  $('#f-passo').onchange = e => { st.passo = e.target.value; desenhar(); };
  desenhar();
}

export function ficha(pid) {
  const p = pessoa(pid);
  if (!p) return;
  const fam = tabela('familias').find(f => f.id === p.familia);
  const outros = fam ? membrosDa(fam.id).filter(x => x.id !== p.id) : [];
  const g = tabela('gcs').find(x => x.id === p.gc);
  const rel = g ? tabela('relatoriosGc').filter(r => r.gc === g.id && r.presencas?.length).toSorted((a, b) => (b.data || '').localeCompare(a.data || '')).slice(0, 8) : [];
  const veio = rel.filter(r => r.presencas.includes(p.id)).length;
  const prox = proximoPasso(p);
  const idade = p.nascimento ? Math.floor(diasEntre(p.nascimento, hojeISO()) / 365.25) : null;

  abrirFicha(`
    <div class="ficha-topo"><div class="avatar">${esc(p.nome.split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join(''))}</div>
      <div><h3>${esc(p.nome)}</h3><span class="tag ${corTag(p.tipo)}">${esc(p.tipo || '')}</span> <span class="tag ${corTag(p.status)}">${esc(p.status || '')}</span>
      <p class="desc-mod" style="margin:.3rem 0 0">${[idade != null ? idade + ' anos' : '', p.bairro, p.telefone, p.dataConversao ? '✝️ Conversão: ' + dataBR(p.dataConversao) : ''].filter(Boolean).map(esc).join(' · ')}${linkZap(p.telefone)}</p></div></div>
    <h4>🧭 Trilha de discipulado</h4>
    <div class="passos-ficha">${PASSOS.map(s => { const v = s.ok(p); return `<span class="${v === 1 ? 'ok' : v ? 'meio' : ''} ${prox === s ? 'prox' : ''}" title="${esc(s.titulo)}">${v === 1 ? '✓' : v ? '◐' : '○'} ${s.l}</span>`; }).join('')}</div>
    <p class="desc-mod">${prox ? `Próximo passo: <b>${prox.titulo}</b>.` : 'Trilha completa! 🎉'}</p>
    <div class="ficha-grade">
      <div><h4>👨‍👩‍👧 Família</h4>${fam ? `<p><button type="button" class="link" data-acao="ver-familia" data-id="${esc(fam.id)}">${esc(fam.nome)}</button>${p.parentesco ? ' · ' + esc(p.parentesco) : ''}</p>
        ${outros.length ? `<ul class="lista-p">${outros.map(o => `<li><span>${esc(o.nome)}</span><small>${esc(o.kids ? 'Criança (Kids)' : o.parentesco || o.tipo || '')}</small></li>`).join('')}</ul>` : ''}` : '<p class="desc-mod">Sem família vinculada.</p>'}</div>
      <div><h4>🏠 Grupo de Conexão</h4>${g ? `<p><b>${esc(g.nome)}</b></p>${rel.length ? `<p class="desc-mod" style="margin:0">Esteve em <b>${veio} de ${rel.length}</b> encontros lançados</p>
        <div class="bolinhas">${rel.toReversed().map(r => `<i class="${r.presencas.includes(p.id) ? 'sim' : ''}" title="${dataBR(r.data)}"></i>`).join('')}</div>` : '<p class="desc-mod">Nenhum encontro com lista de presença ainda.</p>'}` : '<p class="desc-mod">Ainda não participa de um GC.</p>'}</div>
      <div><h4>🎓 Escola</h4>${matriculasDe(p.id).length ? `<ul class="lista-p">${matriculasDe(p.id).map(m => `<li><span>${esc((m.modulo || '').split(' –')[0])}</span><span class="tag ${corTag(m.situacao)}">${esc(m.situacao || '')}</span></li>`).join('')}</ul>` : '<p class="desc-mod">Nenhuma matrícula.</p>'}</div>
      <div><h4>🎯 Serve em</h4>${(p.ministerios || []).length ? p.ministerios.map(id => `<span class="tag">${esc(nomeDe('ministerios', id))}</span>`).join(' ') : '<p class="desc-mod">Ainda não serve em um ministério.</p>'}</div>
    </div>
    ${pode('pessoas') ? `<p style="margin-top:1rem"><button type="button" class="btn" data-acao="editar-da-ficha" data-id="${esc(p.id)}">Editar cadastro</button></p>` : ''}`);
}

registrarAcoes({
  ficha: el => ficha(el.dataset.id),
  'editar-da-ficha': el => { $('#ficha').close(); editar('pessoas', el.dataset.id); }
});

/* Módulo GCs: presença nominal e alertas de cuidado pastoral. */
import { novoId, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, dataBR, diasEntre } from '../../../assets/js/shared/utils.js';
import { store, tabela, registrarAcoes } from '../core/state.js';
import { dialogo } from '../core/ui.js';

export const itemPessoa = (p, extra = '') =>
  `<li><span><button type="button" class="link" data-acao="ficha" data-id="${esc(p.id)}">${esc(p.nome)}</button>${extra}</span>${p.telefone ? `<a class="btn peq sec" target="_blank" rel="noopener" href="https://wa.me/55${p.telefone.replace(/\D/g, '')}">💬</a>` : ''}</li>`;

export function alertasGc() {
  const hoje = hojeISO();
  const rel = tabela('relatoriosGc');
  const ausentes = [];
  const parados = [];
  tabela('gcs').filter(g => g.status !== 'Inativo').forEach(g => {
    const rs = rel.filter(r => r.gc === g.id).toSorted((a, b) => (b.data || '').localeCompare(a.data || ''));
    if (!rs[0] || diasEntre(rs[0].data, hoje) > 14) parados.push({ g, ult: rs[0]?.data });
    const ult3 = rs.filter(r => r.presencas?.length).slice(0, 3);
    if (ult3.length === 3) {
      tabela('pessoas').filter(p => p.gc === g.id && p.status === 'Ativo')
        .forEach(p => { if (ult3.every(r => !r.presencas.includes(p.id))) ausentes.push({ p, g }); });
    }
  });
  const semGc = tabela('pessoas').filter(p => p.status === 'Ativo' && ['Membro', 'Congregado'].includes(p.tipo) && !p.gc);
  return { ausentes, parados, semGc };
}

export function lancarPresenca(gid) {
  const g = tabela('gcs').find(x => x.id === gid);
  if (!g) return;
  const membros = tabela('pessoas').filter(p => p.gc === gid && p.status === 'Ativo').toSorted((a, b) => a.nome.localeCompare(b.nome));
  const campos = [
    { k: 'data', l: 'Data do encontro', t: 'date', req: 1 },
    { k: 'presencas', l: 'Quem veio', t: 'multi', largo: 1, op: membros.map(p => ({ v: p.id, t: p.nome })) },
    { k: 'visitantes', l: 'Visitantes', t: 'number' },
    { k: 'decisoes', l: 'Decisões por Cristo', t: 'number' },
    { k: 'oferta', l: 'Oferta (R$)', t: 'money' },
    { k: 'obs', l: 'Como foi / pedidos', t: 'textarea', largo: 1 }
  ];
  const aviso = membros.length
    ? `Marque quem esteve no encontro do <b>${esc(g.nome)}</b>. Quem faltar a 3 encontros seguidos aparece nos alertas para o líder e o pastor.`
    : `<span class="alerta" style="display:block;margin:0">Nenhuma pessoa está vinculada ao ${esc(g.nome)}. Abra o cadastro das pessoas e escolha este GC no campo "Grupo de Conexão".</span>`;
  dialogo('Presença · ' + g.nome, campos, { data: hojeISO() }, o => {
    tabela('relatoriosGc').push({ id: novoId(), gc: gid, ...o, presentes: String(o.presencas.length + (+o.visitantes || 0)) });
  }, aviso);
}

export function renderAlertasGc(el) {
  const { ausentes, parados, semGc } = alertasGc();
  el.innerHTML = `<div class="paineis alertas">
    <div class="painel ${ausentes.length ? 'atencao' : ''}"><h3>🔔 Faltaram aos 3 últimos encontros</h3>
      ${ausentes.length ? `<ul class="lista-p">${ausentes.map(a => itemPessoa(a.p, `<small style="color:var(--muted)"> · ${esc(a.g.nome)}</small>`)).join('')}</ul>` : '<p class="desc-mod">Ninguém sumiu. 🙌 (O alerta usa os encontros lançados com ✓ Presença.)</p>'}</div>
    <div class="painel"><h3>🏠 Membros e congregados sem GC (${semGc.length})</h3>
      ${semGc.length ? `<ul class="lista-p">${semGc.slice(0, 6).map(p => itemPessoa(p, p.bairro ? `<small style="color:var(--muted)"> · ${esc(p.bairro)}</small>` : '')).join('')}</ul>${semGc.length > 6 ? `<p class="desc-mod">e mais ${semGc.length - 6}…</p>` : ''}` : '<p class="desc-mod">Todos estão em um GC.</p>'}</div>
    <div class="painel"><h3>⏸ GCs sem encontro registrado há 14 dias</h3>
      ${parados.length ? `<ul class="lista-p">${parados.map(x => `<li><span>${esc(x.g.nome)}</span><small>${x.ult ? 'último: ' + dataBR(x.ult) : 'nunca lançado'}</small></li>`).join('')}</ul>` : '<p class="desc-mod">Todos os GCs estão em dia.</p>'}</div>
  </div>`;
}

store.contadorExtras.gcs = () => alertasGc().ausentes.length;

registrarAcoes({
  'lancar-presenca': el => lancarPresenca(el.dataset.id)
});

/* Módulo Financeiro: resumo, a pagar e a receber, baixa e relatórios oficiais. */
import { hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, brl, dataBR, mesAtual, addDias } from '../../../assets/js/shared/utils.js';
import { $, store, tabela, salvar, pessoa, realizado, somaTipo, saldoConta, registrarAcoes } from '../core/state.js';
import { ehRede, variasFiliais } from '../core/filiais-state.js';
import { imprimir, cabecalho } from '../core/imprimir.js';
import { dialogo } from '../core/ui.js';

export function renderResumoFin(el) {
  const ano = hojeISO().slice(0, 4);
  const f = tabela('financeiro').filter(realizado);
  const hoje = hojeISO();
  const mes = f.filter(x => (x.data || '').startsWith(mesAtual()));
  const doAno = f.filter(x => (x.data || '').startsWith(ano));
  const saldo = tabela('contas').length
    ? tabela('contas').reduce((s, c) => s + saldoConta(c.id), 0) + (somaTipo(f.filter(x => !x.conta), 'Entrada') - somaTipo(f.filter(x => !x.conta), 'Saída'))
    : somaTipo(f, 'Entrada') - somaTipo(f, 'Saída');
  const pend = tabela('financeiro').filter(x => !realizado(x)).toSorted((a, b) => a.data.localeCompare(b.data));
  const em30 = pend.filter(x => x.data <= addDias(hoje, 30));

  el.innerHTML = `<div class="kpis">
    <div class="kpi dest"><small>Saldo atual</small><b>${brl(saldo)}</b></div>
    <div class="kpi"><small>Entradas do mês</small><b style="color:var(--verde)">${brl(somaTipo(mes, 'Entrada'))}</b></div>
    <div class="kpi"><small>Saídas do mês</small><b style="color:var(--vermelho)">${brl(somaTipo(mes, 'Saída'))}</b></div>
    <div class="kpi"><small>Entradas em ${ano}</small><b>${brl(somaTipo(doAno, 'Entrada'))}</b></div></div>
    <div class="paineis alertas">
      <div class="painel ${pend.some(x => x.data < hoje) ? 'atencao' : ''}"><h3>⏳ A pagar e a receber (próximos 30 dias)</h3>
        ${em30.length ? `<ul class="lista-p">${em30.map(x => `<li><span>${dataBR(x.data)} · ${esc(x.descricao || x.categoria || '')}${x.data < hoje ? ' <span class="tag vermelho">vencido</span>' : ''}</span>
          <span><b style="color:${x.tipo === 'Saída' ? 'var(--vermelho)' : 'var(--verde)'}">${x.tipo === 'Saída' ? '−' : '+'}${brl(x.valor)}</b> <button type="button" class="btn peq" data-acao="dar-baixa" data-id="${esc(x.id)}">✓ Baixa</button></span></li>`).join('')}</ul>
          <p class="desc-mod" style="margin:.5rem 0 0">A pagar: <b>${brl(somaTipo(em30, 'Saída'))}</b> · A receber: <b>${brl(somaTipo(em30, 'Entrada'))}</b></p>`
          : '<p class="desc-mod">Nada pendente nos próximos 30 dias.</p>'}</div>
      <div class="painel"><h3>🏦 Saldo por conta</h3>
        ${tabela('contas').length ? `<ul class="lista-p">${tabela('contas').map(c => `<li><span>${esc(c.nome)}</span><b>${brl(saldoConta(c.id))}</b></li>`).join('')}</ul>`
          : '<p class="desc-mod">Cadastre o caixa e as contas em <a href="#contas">Contas e Caixa</a> para ver o saldo de cada uma.</p>'}</div>
      <div class="painel"><h3>📄 Relatórios</h3>
        <p><button type="button" class="btn" data-acao="prestacao-contas">Prestação de contas do mês</button></p>
        <p><button type="button" class="btn sec" data-acao="extrato-contribuinte">Declaração de contribuições (por pessoa)</button></p>
        <p class="desc-mod" style="margin:0">Saem prontos para imprimir ou salvar em PDF, com espaço para as assinaturas.</p></div>
    </div>`;
}

export function renderPagarReceber() {
  const st = store.estado.pagarReceber ||= { ver: 'todos' };
  const hoje = hojeISO();
  const pend = tabela('financeiro').filter(x => !realizado(x)).toSorted((a, b) => a.data.localeCompare(b.data));
  const venc = pend.filter(x => x.data < hoje);
  const lista = pend.filter(x => st.ver === 'todos' || (st.ver === 'vencidos' ? x.data < hoje : x.tipo === st.ver));
  const filtro = (v, t) => `<button type="button" class="btn peq ${st.ver === v ? '' : 'sec'}" data-acao="filtro-pr" data-ver="${esc(v)}">${t}</button>`;
  $('#conteudo').innerHTML = `<p class="desc-mod">Contas que ainda vão ser pagas ou recebidas. Para lançar uma nova, use <b>+ Novo lançamento</b> com a situação "Pendente" e a data de vencimento. Quando acontecer, clique em ✓ Baixa.</p>
    <div class="kpis">
      <div class="kpi"><small>A pagar</small><b style="color:var(--vermelho)">${brl(somaTipo(pend, 'Saída'))}</b></div>
      <div class="kpi"><small>A receber</small><b style="color:var(--verde)">${brl(somaTipo(pend, 'Entrada'))}</b></div>
      <div class="kpi ${venc.length ? 'dest' : ''}"><small>Vencidos</small><b>${venc.length}</b></div></div>
    <div class="barra-acoes" style="display:flex;gap:.4rem;flex-wrap:wrap;margin:1rem 0">
      ${filtro('todos', 'Todos')}${filtro('Saída', 'A pagar')}${filtro('Entrada', 'A receber')}${filtro('vencidos', 'Vencidos')}
      <button type="button" class="btn peq" style="margin-left:auto" data-acao="editar" data-mod="financeiro">+ Novo lançamento</button></div>
    <div class="painel">${lista.length ? `<ul class="lista-p">${lista.map(x => `<li><span>${dataBR(x.data)} · ${esc(x.descricao || x.categoria || '')}
        ${x.data < hoje ? ' <span class="tag vermelho">vencido</span>' : ''} <small>${x.tipo === 'Saída' ? 'a pagar' : 'a receber'}</small></span>
        <span><b style="color:${x.tipo === 'Saída' ? 'var(--vermelho)' : 'var(--verde)'}">${x.tipo === 'Saída' ? '−' : '+'}${brl(x.valor)}</b>
        <button type="button" class="btn peq" data-acao="dar-baixa" data-id="${esc(x.id)}">✓ Baixa</button> <button type="button" class="btn peq sec" data-acao="editar" data-mod="financeiro" data-id="${esc(x.id)}">Editar</button></span></li>`).join('')}</ul>`
      : '<p class="desc-mod" style="margin:0">Nada pendente aqui.</p>'}</div>`;
}

export function renderRelatoriosFin() {
  const blocoRede = ehRede() && !store.visaoDe && variasFiliais()
    ? `<div class="painel"><h3>🏛️ Consolidado da rede</h3>
      <p class="desc-mod">Entradas, saídas e repasses de cada congregação no mês, lado a lado, com o total da rede (sem contar os repasses duas vezes).</p>
      <button type="button" class="btn" data-acao="prestacao-rede">Gerar consolidado</button></div>` : '';
  $('#conteudo').innerHTML = `<p class="desc-mod">Relatórios prontos para imprimir ou salvar em PDF, com espaço para as assinaturas.</p>
    <div class="paineis">
      <div class="painel"><h3>📊 Prestação de contas do mês</h3><p class="desc-mod">Saldo inicial e final, entradas e saídas por categoria, contas pendentes e todos os lançamentos do mês. Os dízimos aparecem somados, sem identificar quem deu.</p>
        <button type="button" class="btn" data-acao="prestacao-contas">Gerar prestação de contas</button></div>
      <div class="painel"><h3>🧾 Declaração de contribuições</h3><p class="desc-mod">Comprovante anual do que uma pessoa contribuiu, para quem pedir (por exemplo, para o imposto de renda).</p>
        <button type="button" class="btn" data-acao="extrato-contribuinte">Gerar declaração</button></div>
      ${blocoRede}
    </div>`;
}

export function darBaixa(id) {
  const f = tabela('financeiro').find(x => x.id === id);
  if (!f) return;
  const d = prompt(`Dar baixa em "${f.descricao || f.categoria}" (${brl(f.valor)}).\nData em que foi ${f.tipo === 'Saída' ? 'pago' : 'recebido'} (dd/mm/aaaa):`, dataBR(hojeISO()));
  if (d === null) return;
  const m = d.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return alert('Data inválida. Use o formato dd/mm/aaaa.');
  f.situacao = 'Realizado';
  f.vencimento = f.data;
  f.data = `${m[3]}-${m[2]}-${m[1]}`;
  salvar();
  store.rota();
}

export function prestacaoContas() {
  dialogo('Prestação de contas', [{ k: 'mes', l: 'Mês', t: 'month', req: 1 }], { mes: mesAtual() }, o => {
    const mes = o.mes;
    const ini = mes + '-01';
    const todos = tabela('financeiro').filter(realizado);
    const antes = todos.filter(f => f.data < ini);
    const doMes = todos.filter(f => (f.data || '').startsWith(mes));
    const saldoIni = tabela('contas').filter(c => !c.inicio || c.inicio < ini).reduce((s, c) => s + (+c.saldoInicial || 0), 0)
      + somaTipo(antes, 'Entrada') - somaTipo(antes, 'Saída');
    const ent = somaTipo(doMes, 'Entrada');
    const sai = somaTipo(doMes, 'Saída');
    const porCat = t => Object.entries(doMes.filter(f => f.tipo === t).reduce((a, f) => {
      const k = f.categoria || 'Outros';
      a[k] = (a[k] || 0) + +f.valor;
      return a;
    }, {})).toSorted((a, b) => b[1] - a[1]);
    const tab = (t, titulo) => {
      const l = porCat(t);
      return `<h2>${titulo}</h2><table><thead><tr><th>Categoria</th><th class="v">Valor</th></tr></thead><tbody>
        ${l.map(([c, v]) => `<tr><td>${esc(c)}</td><td class="v">${brl(v)}</td></tr>`).join('') || '<tr><td colspan="2">Nenhum lançamento.</td></tr>'}</tbody>
        <tfoot><tr><td>Total</td><td class="v">${brl(t === 'Entrada' ? ent : sai)}</td></tr></tfoot></table>`;
    };
    const pend = tabela('financeiro').filter(f => !realizado(f) && f.data <= addDias(mes + '-28', 10));
    const nomeMes = new Date(ini + 'T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    imprimir('Prestação de contas ' + mes, cabecalho('Prestação de contas', nomeMes) + `
      <table><tbody><tr><td>Saldo no início do mês</td><td class="v">${brl(saldoIni)}</td></tr>
        <tr><td>(+) Entradas</td><td class="v">${brl(ent)}</td></tr><tr><td>(−) Saídas</td><td class="v">${brl(sai)}</td></tr></tbody>
        <tfoot><tr><td>Saldo no fim do mês</td><td class="v">${brl(saldoIni + ent - sai)}</td></tr></tfoot></table>
      ${tab('Entrada', 'Entradas por categoria')}${tab('Saída', 'Saídas por categoria')}
      ${tabela('contas').length ? `<h2>Saldo atual por conta</h2><table><tbody>${tabela('contas').map(c => `<tr><td>${esc(c.nome)}</td><td class="v">${brl(saldoConta(c.id))}</td></tr>`).join('')}</tbody></table>` : ''}
      ${pend.length ? `<h2>Compromissos pendentes</h2><table><thead><tr><th>Vencimento</th><th>Descrição</th><th>Tipo</th><th class="v">Valor</th></tr></thead><tbody>
        ${pend.map(f => `<tr><td>${dataBR(f.data)}</td><td>${esc(f.descricao || f.categoria || '')}</td><td>${f.tipo === 'Saída' ? 'A pagar' : 'A receber'}</td><td class="v">${brl(f.valor)}</td></tr>`).join('')}</tbody></table>` : ''}
      <h2>Lançamentos do mês</h2><table><thead><tr><th>Data</th><th>Tipo</th><th>Categoria</th><th>Descrição</th><th class="v">Valor</th></tr></thead><tbody>
        ${doMes.toSorted((a, b) => a.data.localeCompare(b.data)).map(f => `<tr><td>${dataBR(f.data)}</td><td>${f.tipo}</td><td>${esc(f.categoria || '')}</td><td>${esc(f.descricao || '')}</td><td class="v">${f.tipo === 'Saída' ? '−' : ''}${brl(f.valor)}</td></tr>`).join('')}</tbody></table>
      <p class="sub" style="margin-top:14px">Os valores de dízimos aparecem somados por categoria, sem identificar contribuintes.</p>
      <div class="ass"><div>Tesoureiro(a)</div><div>Pastor Presidente</div><div>Conselho Fiscal</div></div>`);
  });
}

export function extratoContribuinte() {
  const anos = [0, 1, 2, 3].map(i => String(+hojeISO().slice(0, 4) - i));
  dialogo('Declaração de contribuições', [
    { k: 'pessoa', l: 'Contribuinte', t: 'select', ref: 'pessoas', req: 1, largo: 1 },
    { k: 'ano', l: 'Ano', t: 'select', op: anos }
  ], { ano: anos[0] }, o => {
    const p = pessoa(o.pessoa);
    const l = tabela('financeiro')
      .filter(f => f.pessoa === o.pessoa && f.tipo === 'Entrada' && realizado(f) && (f.data || '').startsWith(o.ano))
      .toSorted((a, b) => a.data.localeCompare(b.data));
    if (!l.length) { alert(`Nenhuma contribuição de ${p.nome} registrada em ${o.ano}.`); return false; }
    const total = l.reduce((s, f) => s + +f.valor, 0);
    imprimir('Declaração ' + p.nome, cabecalho('Declaração de contribuições', o.ano) + `
      <p>Declaramos, para os devidos fins, que <b>${esc(p.nome)}</b> contribuiu voluntariamente com a Igreja Conectar com Deus, no ano de <b>${o.ano}</b>, conforme os lançamentos abaixo, totalizando <b>${brl(total)}</b>.</p>
      <table><thead><tr><th>Data</th><th>Categoria</th><th>Forma</th><th class="v">Valor</th></tr></thead><tbody>
        ${l.map(f => `<tr><td>${dataBR(f.data)}</td><td>${esc(f.categoria || '')}</td><td>${esc(f.forma || '')}</td><td class="v">${brl(f.valor)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="3">Total em ${o.ano}</td><td class="v">${brl(total)}</td></tr></tfoot></table>
      <p>Eldorado do Sul, ${new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
      <div class="ass"><div>Tesoureiro(a)</div><div>Pastor Presidente</div></div>
      <p class="sub" style="margin-top:20px">"Cada um dê conforme determinou em seu coração, não com pesar ou por obrigação, pois Deus ama quem dá com alegria." (2 Co 9.7)</p>`);
  });
}

registrarAcoes({
  'dar-baixa': el => darBaixa(el.dataset.id),
  'prestacao-contas': () => prestacaoContas(),
  'extrato-contribuinte': () => extratoContribuinte(),
  'filtro-pr': el => { store.estado.pagarReceber.ver = el.dataset.ver; store.rota(); }
});

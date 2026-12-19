/* CRM de Vidas (Novos Conectados & Consolidação):
   - Pré-Conversão ("Pré-venda"): atração, 1ª visita, acolhimento 48h e relacionamento evangelístico.
   - Conversão ("Venda" / Marco central): decisão por Cristo ou reconciliação registrada.
   - Pós-Conversão ("Pós-venda"): consolidação, integração no GC, Escola, Batismo, Membresia e retenção. */
import { novoId, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, dataBR, mesAtual, addDias, diasEntre } from '../../../assets/js/shared/utils.js';
import {
  $, store, PERFIS, ETAPAS, ETAPAS_PRE, ETAPA_CONVERSAO, ETAPAS_POS, faseCrmDe,
  tabela, salvar, nomeDe, opsRef, pessoa, linkZap, registrarAcoes
} from '../core/state.js';
import { renderLista, dialogo, abrirFicha, corTag } from '../core/ui.js';
import { ficha } from './trilha.js';

export const prazoDe = v => v.prazo || addDias(v.data || hojeISO(), 2);

export function situacaoPrazo(v) {
  if (v.etapa === 'Membro' || v.semContato) return { s: 'fim' };
  const d = diasEntre(hojeISO(), prazoDe(v));
  return { s: d < 0 ? 'atrasado' : d === 0 ? 'hoje' : 'ok', d };
}

/* Alerta de retenção pós-conversão: novo convertido sem contato há > 14 dias ou parado antes do GC */
export function emRiscoPosConversao(v) {
  if (v.etapa === 'Membro' || v.semContato || faseCrmDe(v) !== 'pos') return false;
  const ref = v.ultimoContato || v.dataConversao || v.data || hojeISO();
  return diasEntre(ref, hojeISO()) > 14 || situacaoPrazo(v).s === 'atrasado';
}

export function tagPrazo(v) {
  const { s, d } = situacaoPrazo(v);
  if (s === 'fim') return `<span class="tag">${v.semContato ? 'não contatar' : 'integrado'}</span>`;
  if (s === 'atrasado') return `<span class="tag vermelho">⏰ atrasado ${-d} dia${d < -1 ? 's' : ''}</span>`;
  if (s === 'hoje') return '<span class="tag amarelo">contatar hoje</span>';
  return `<span class="tag azul">até ${dataBR(prazoDe(v)).slice(0, 5)}</span>`;
}

export function tagFaseCrm(v) {
  if (v.etapa === ETAPA_CONVERSAO) return '<span class="tag verde">✝️ Conversão</span>';
  return faseCrmDe(v) === 'pos'
    ? '<span class="tag verde">🔥 Pós-Conversão</span>'
    : '<span class="tag azul">🌱 Pré-Conversão</span>';
}

const CAMPOS_CONTATO = [
  { k: 'data', l: 'Data do contato', t: 'date', req: 1 },
  { k: 'canal', l: 'Canal', t: 'select', op: ['WhatsApp', 'Ligação', 'Visita pastoral', 'No culto', 'No GC', 'Café / Discipulado'] },
  { k: 'resultado', l: 'Resultado da interação', t: 'select', op: ['Conversamos', 'Confirmou presença no culto/GC', 'Aceitou Jesus / Reconciliou-se', 'Não respondeu', 'Pediu oração / apoio', 'Pediu para não ser contatado'] },
  { k: 'proximo', l: 'Próximo follow-up até', t: 'date' },
  { k: 'nota', l: 'Resumo da conversa / necessidade', t: 'textarea', largo: 1 }
];

const CAMPOS_CONVERSAO = [
  { k: 'dataConversao', l: 'Data da decisão por Cristo', t: 'date', req: 1 },
  { k: 'tipoConversao', l: 'Decisão', t: 'select', op: ['Conversão (entregou a vida a Jesus)', 'Reconciliação (voltou para Jesus)'] },
  { k: 'localConversao', l: 'Onde aconteceu', t: 'select', op: ['No Culto', 'No Grupo de Conexão (GC)', 'Transmissão Online / Live', 'Visita / Evangelismo pessoal', 'Evento / Retiro', 'Aconselhamento pastoral'] },
  { k: 'consolidador', l: 'Consolidador responsável (Pós-Conversão)', t: 'select', ref: 'pessoas', vazio: 1 },
  { k: 'prazo', l: '1º acompanhamento pós-conversão até', t: 'date', req: 1 },
  { k: 'nota', l: 'Testemunho / observações para a consolidação', t: 'textarea', largo: 1 }
];

export function registrarContato(id) {
  const v = tabela('visitantes').find(x => x.id === id);
  if (!v) return;
  const hist = v.contatos || [];
  const histHTML = hist.length
    ? `<b>Histórico de relacionamento (${hist.length})</b><ul class="lista-p hist">${hist.toReversed().map(c =>
      `<li><span>${dataBR(c.data)} · <b>${esc(c.canal)}</b> · ${esc(c.resultado)}${c.nota ? `<br><small>${esc(c.nota)}</small>` : ''}</span><small>${esc(c.por || '')}</small></li>`).join('')}</ul>`
    : '<p class="desc-mod" style="margin:0">Primeiro contato com esta pessoa.</p>';

  dialogo('Follow-up CRM · ' + v.nome, CAMPOS_CONTATO, { data: hojeISO(), proximo: addDias(hojeISO(), 7) }, o => {
    (v.contatos = v.contatos || []).push({ ...o, por: PERFIS[store.perfil].nome });
    v.ultimoContato = o.data;
    if (o.resultado === 'Pediu para não ser contatado') {
      v.semContato = 1;
      v.prazo = '';
    } else {
      v.semContato = 0;
      v.prazo = o.resultado === 'Não respondeu' && !o.proximo ? addDias(o.data, 2) : (o.proximo || addDias(o.data, 7));
    }
    if (o.resultado === 'Aceitou Jesus / Reconciliou-se') {
      v.convertido = 'Sim';
      v.dataConversao = v.dataConversao || o.data;
      v.localConversao = v.localConversao || o.canal;
      if (ETAPAS_PRE.includes(v.etapa || ETAPAS[0])) v.etapa = ETAPA_CONVERSAO;
    } else if ((v.etapa || ETAPAS[0]) === 'Novo contato' && o.resultado !== 'Não respondeu') {
      v.etapa = 'Contatado';
    }
  }, histHTML);
}

export function registrarConversao(id) {
  const v = tabela('visitantes').find(x => x.id === id);
  if (!v) return;
  dialogo(
    '✝️ Registrar Conversão · ' + v.nome,
    CAMPOS_CONVERSAO,
    {
      dataConversao: v.dataConversao || hojeISO(),
      tipoConversao: v.tipoConversao || 'Conversão (entregou a vida a Jesus)',
      localConversao: v.localConversao || 'No Culto',
      consolidador: v.consolidador || '',
      prazo: addDias(hojeISO(), 2)
    },
    o => {
      v.convertido = 'Sim';
      v.dataConversao = o.dataConversao;
      v.tipoConversao = o.tipoConversao;
      v.localConversao = o.localConversao;
      if (o.consolidador) v.consolidador = o.consolidador;
      v.prazo = o.prazo || addDias(hojeISO(), 2);
      v.semContato = 0;
      if (ETAPAS_PRE.includes(v.etapa || ETAPAS[0])) {
        v.etapa = ETAPA_CONVERSAO;
      }
      (v.contatos = v.contatos || []).push({
        data: o.dataConversao,
        canal: o.localConversao,
        resultado: `✝️ ${o.tipoConversao}`,
        nota: o.nota || 'Passou da Pré-Conversão para o Pós-Conversão (consolidação e discipulado).',
        por: PERFIS[store.perfil].nome
      });
      v.ultimoContato = hojeISO();
      if (v.pessoa && pessoa(v.pessoa)) {
        const p = pessoa(v.pessoa);
        p.dataConversao = v.dataConversao;
      }
    },
    '<p class="desc-mod" style="margin:0">Este é o marco central do CRM: a pessoa conclui a fase de <b>Pré-Conversão (Evangelismo)</b> e entra no <b>Pós-Conversão (Consolidação, GC, Escola e Batismo)</b>.</p>'
  );
}

export function verTimelineCrm(id) {
  const v = tabela('visitantes').find(x => x.id === id);
  if (!v) return;
  const fase = faseCrmDe(v);
  const hist = (v.contatos || []).toReversed();
  const diasJornada = v.data ? diasEntre(v.data, hojeISO()) : 0;
  const etapaAtual = v.etapa || ETAPAS[0];
  const idx = ETAPAS.indexOf(etapaAtual);

  abrirFicha(`
    <div class="ficha-topo">
      <div class="avatar">${esc((v.nome || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join(''))}</div>
      <div>
        <h3>${esc(v.nome)}</h3>
        ${tagFaseCrm(v)} <span class="tag ${corTag(etapaAtual)}">${esc(etapaAtual)}</span> ${tagPrazo(v)}
        <p class="desc-mod" style="margin:.3rem 0 0">
          ${[v.telefone, v.bairro || v.cidade, v.origem ? 'Origem: ' + v.origem : '', diasJornada >= 0 ? diasJornada + ' dia(s) na jornada' : ''].filter(Boolean).map(esc).join(' · ')}
          ${linkZap(v.telefone)}
        </p>
      </div>
    </div>

    <h4>🎯 Jornada CRM (Pré-Conversão → Conversão → Pós-Conversão)</h4>
    <div class="passos-ficha">
      ${ETAPAS.map((e, i) => `<span class="${i < idx ? 'ok' : i === idx ? 'prox' : ''}">${i < idx ? '✓' : i === idx ? '●' : '○'} ${esc(e)}</span>`).join('')}
    </div>

    <div class="ficha-grade" style="margin-top:.8rem">
      <div>
        <h4>🌱 Pré-Conversão (Atração e Chegada)</h4>
        <ul class="lista-p">
          <li><span>1ª visita / entrada</span><b>${dataBR(v.data) || '—'}</b></li>
          <li><span>Canal de origem</span><b>${esc(v.origem || '—')}</b></li>
          <li><span>Interesse inicial</span><b>${esc(v.interesse || '—')}</b></li>
          <li><span>Momento ao chegar</span><b>${esc(v.momento || '—')}</b></li>
          <li><span>Melhor horário</span><b>${esc(v.horario || 'Qualquer')}</b></li>
        </ul>
      </div>
      <div>
        <h4>✝️ Marco da Conversão & Pós-Conversão</h4>
        ${fase === 'pos' ? `<ul class="lista-p">
          <li><span>Decisão por Cristo</span><b style="color:var(--verde)">${esc(v.tipoConversao || 'Sim')}</b></li>
          <li><span>Data da conversão</span><b>${dataBR(v.dataConversao || v.data) || '—'}</b></li>
          <li><span>Local / contexto</span><b>${esc(v.localConversao || v.origem || '—')}</b></li>
          <li><span>Consolidador</span><b>${esc(nomeDe('pessoas', v.consolidador) || 'Não definido')}</b></li>
          <li><span>Saúde Pós-Conversão</span><b>${emRiscoPosConversao(v) ? '<span class="tag vermelho">⚠ Precisa de contato</span>' : '<span class="tag verde">Acompanhamento ativo</span>'}</b></li>
        </ul>` : `<p class="desc-mod">Esta pessoa ainda está na fase de <b>Pré-Conversão</b> (relacionamento e evangelismo).</p>
        <p><button type="button" class="btn peq" data-acao="crm-registrar-conversao-ficha" data-id="${esc(v.id)}">✝️ Registrar Decisão por Cristo</button></p>`}
      </div>
    </div>

    ${v.obs ? `<h4>📝 Observações</h4><p class="desc-mod">${esc(v.obs)}</p>` : ''}

    <h4>📞 Linha do tempo de interações (${hist.length})</h4>
    ${hist.length ? `<ul class="lista-p hist" style="max-height:220px">${hist.map(c =>
      `<li><span><b>${dataBR(c.data)}</b> · ${esc(c.canal)} · <b>${esc(c.resultado)}</b>${c.nota ? `<br><small>${esc(c.nota)}</small>` : ''}</span><small>${esc(c.por || '')}</small></li>`).join('')}</ul>`
      : '<p class="desc-mod">Nenhuma interação registrada ainda.</p>'}

    <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:1rem">
      <button type="button" class="btn" data-acao="crm-contato-ficha" data-id="${esc(v.id)}">📞 Registrar Follow-up</button>
      ${fase === 'pre' ? `<button type="button" class="btn sec" data-acao="crm-registrar-conversao-ficha" data-id="${esc(v.id)}">✝️ Registrar Conversão</button>` : ''}
      <button type="button" class="btn sec" data-acao="crm-integrar-ficha" data-id="${esc(v.id)}">${v.pessoa ? '🪪 Abrir ficha de Membro' : '➕ Integrar em Membros e Pessoas'}</button>
    </div>
  `);
}

export function moverEtapa(id, para) {
  const v = tabela('visitantes').find(x => x.id === id);
  if (!v) return;
  const i = typeof para === 'number' ? ETAPAS.indexOf(v.etapa || ETAPAS[0]) + para : ETAPAS.indexOf(para);
  if (i < 0 || i >= ETAPAS.length) return;
  const novaEtapa = ETAPAS[i];
  const eraPre = faseCrmDe(v) === 'pre';
  v.etapa = novaEtapa;
  if (ETAPAS_POS.includes(novaEtapa) && eraPre) {
    v.convertido = 'Sim';
    v.dataConversao = v.dataConversao || hojeISO();
  }
  salvar();
  store.montarMenu();
  store.rota();
}

export function cadastrarComoPessoa(id) {
  const v = tabela('visitantes').find(x => x.id === id);
  if (!v) return;
  if (v.pessoa && pessoa(v.pessoa)) return ficha(v.pessoa);
  if (!confirm(`Integrar ${v.nome} ao cadastro de Membros e Pessoas? Ele(a) entrará na Trilha de Discipulado mantendo o histórico de conversão.`)) return;
  const p = {
    id: novoId(),
    nome: v.nome,
    telefone: v.telefone,
    bairro: v.bairro,
    tipo: v.etapa === 'Membro' ? 'Membro' : 'Congregado',
    batizado: ['Batizado', 'Membro'].includes(v.etapa) ? 'Sim' : 'Não',
    status: 'Ativo',
    dataConversao: v.dataConversao || '',
    obs: [
      `Integrado pelo CRM (1ª visita em ${dataBR(v.data)}${v.origem ? ', origem: ' + v.origem : ''}).`,
      v.dataConversao ? `Decisão por Cristo em ${dataBR(v.dataConversao)}${v.localConversao ? ' (' + v.localConversao + ')' : ''}.` : ''
    ].filter(Boolean).join(' ')
  };
  tabela('pessoas').push(p);
  v.pessoa = p.id;
  salvar();
  store.rota();
  ficha(p.id);
}

export function lerFicha(txt) {
  const o = {};
  txt.split(/\r?\n/).forEach(l => {
    const m = l.match(/^\s*\*([^*:]+):\*\s*(.*)$/);
    if (m) o[m[1].trim().toLowerCase()] = m[2].trim();
  });
  o._sigiloso = /PEDIDO SIGILOSO/i.test(txt);
  return o;
}

export function colarFicha() {
  dialogo('Colar ficha do site', [{ k: 'txt', l: 'Mensagem recebida no WhatsApp', t: 'textarea', req: 1, largo: 1 }], {}, o => {
    const f = lerFicha(o.txt);
    if (!f.nome && !f.pedido) {
      alert('Não encontrei os dados da ficha. Copie a mensagem inteira, do jeito que chegou no WhatsApp.');
      return false;
    }
    const criados = [];
    if (f.nome && f.whatsapp) {
      const fone = f.whatsapp.replace(/\D/g, '');
      const ja = tabela('visitantes').find(v => (v.telefone || '').replace(/\D/g, '') === fone);
      if (ja && !confirm(`${ja.nome} já está no CRM com este WhatsApp. Cadastrar de novo mesmo assim?`)) return false;
      const passos = f['próximos passos'] || '';
      const mom = f.momento || '';
      const min = f['ministério'] || '';
      const converteu = /Entreguei|voltando/i.test(mom);
      const interesse = /Entreguei/.test(mom) ? 'Aceitei Jesus e quero acompanhamento'
        : /voltando/i.test(mom) ? 'Reconciliação'
        : min ? 'Quero servir em um ministério'
        : /batizar/i.test(passos) ? 'Quero me batizar'
        : /GC/.test(passos) ? 'Quero participar de um GC'
        : 'Quero visitar um culto';
      tabela('visitantes').push({
        id: novoId(), nome: f.nome, telefone: f.whatsapp, bairro: f.bairro || '', cidade: f.cidade || '',
        data: hojeISO(), origem: 'Site', interesse, participa: f.participa || '', momento: mom, horario: f['melhor horário'] || '',
        etapa: converteu ? ETAPA_CONVERSAO : 'Novo contato',
        convertido: converteu ? 'Sim' : 'Não',
        dataConversao: converteu ? hojeISO() : '',
        prazo: addDias(hojeISO(), 2),
        obs: [passos && `Próximos passos que marcou no site: ${passos}.`, min && `Quer servir no ministério: ${min}.`].filter(Boolean).join(' ')
      });
      criados.push(`${f.nome} no CRM (${converteu ? 'Pós-Conversão' : 'Pré-Conversão'}, contato até ${dataBR(addDias(hojeISO(), 2))})`);
    }
    if (f.pedido) {
      tabela('oracao').push({
        id: novoId(), nome: f.nome || 'Anônimo', telefone: f.whatsapp || '', pedido: f.pedido, data: hojeISO(), status: 'Aberto',
        sigiloso: f._sigiloso ? 'Sim' : 'Não', origem: 'Site'
      });
      criados.push(`pedido de oração${f._sigiloso ? ' sigiloso (só o pastor vê)' : ''}`);
    }
    alert('Cadastrado: ' + criados.join(' e ') + '.');
  }, '<p class="desc-mod" style="margin:0">No WhatsApp, toque e segure a mensagem que veio do site, escolha <b>Copiar</b> e cole abaixo. Funciona com o cadastro "Conecte-se" e com o pedido de oração.</p>');
}

export function resumoCrm() {
  const v = tabela('visitantes');
  const mes = mesAtual();
  const pre = v.filter(x => faseCrmDe(x) === 'pre');
  const pos = v.filter(x => faseCrmDe(x) === 'pos');
  const convMes = pos.filter(x => (x.dataConversao || x.data || '').startsWith(mes)).length;
  const integrados = pos.filter(x => x.etapa === 'Membro').length;
  const emPosAtivo = pos.filter(x => x.etapa !== 'Membro').length;
  const risco = pos.filter(emRiscoPosConversao).length;
  const taxa = v.length ? Math.round((pos.length / v.length) * 100) : 0;
  return { total: v.length, pre: pre.length, pos: pos.length, convMes, integrados, emPosAtivo, risco, taxa };
}

export function renderTopoVisitantes(el) {
  const st = store.estado.visitantes = store.estado.visitantes || { busca: '', filtro: '', modo: 'quadro', fase: 'todas' };
  const v = tabela('visitantes');
  const crm = resumoCrm();
  const atr = v.filter(x => situacaoPrazo(x).s === 'atrasado').length;
  const hoje = v.filter(x => situacaoPrazo(x).s === 'hoje').length;
  const doSite = v.filter(x => x.origem === 'Site' && x.data >= addDias(hojeISO(), -2) && (x.etapa || ETAPAS[0]) === ETAPAS[0]).length;

  el.innerHTML = `
    <div class="kpis">
      <div class="kpi"><small>🌱 Pré-Conversão (Visitantes)</small><b style="color:var(--azul)">${crm.pre}</b></div>
      <div class="kpi dest"><small>✝️ Conversões (Taxa ${crm.taxa}%)</small><b>${crm.pos}${crm.convMes ? ` <span class="cap">+${crm.convMes} mês</span>` : ''}</b></div>
      <div class="kpi"><small>🔥 Pós-Conversão (Em discipulado)</small><b style="color:var(--teal-d)">${crm.emPosAtivo}</b></div>
      <div class="kpi"><small>🏛️ Integrados (Membros)</small><b style="color:var(--verde)">${crm.integrados}</b></div>
      <div class="kpi"><small>🛡️ Retenção Pós-Conversão</small><b style="color:${crm.risco ? 'var(--vermelho)' : 'var(--verde)'}">${crm.risco ? `${crm.risco} em risco` : '100% em dia'}</b></div>
    </div>
    <div class="modos">
      <button type="button" class="${st.modo !== 'lista' ? 'ativo' : ''}" data-acao="modo-visitantes" data-modo="quadro">▦ Funil Kanban</button>
      <button type="button" class="${st.modo === 'lista' ? 'ativo' : ''}" data-acao="modo-visitantes" data-modo="lista">☰ Lista CRM</button>
      <button type="button" class="colar" data-acao="colar-ficha" title="Use quando um cadastro vier direto pelo WhatsApp.">📥 Colar ficha do WhatsApp</button>
    </div>
    <div class="crm-fases" role="group" aria-label="Filtrar por fase do CRM">
      <button type="button" class="crm-fase-btn ${(!st.fase || st.fase === 'todas') ? 'ativo' : ''}" data-acao="crm-filtrar-fase" data-fase="todas">Jornada completa (${crm.total})</button>
      <button type="button" class="crm-fase-btn ${st.fase === 'pre' ? 'ativo' : ''}" data-acao="crm-filtrar-fase" data-fase="pre">🌱 Pré-Conversão · Evangelismo (${crm.pre})</button>
      <button type="button" class="crm-fase-btn ${st.fase === 'conversao' ? 'ativo' : ''}" data-acao="crm-filtrar-fase" data-fase="conversao">✝️ Marco: Decisão por Cristo (${v.filter(x => x.etapa === ETAPA_CONVERSAO).length})</button>
      <button type="button" class="crm-fase-btn ${st.fase === 'pos' ? 'ativo' : ''}" data-acao="crm-filtrar-fase" data-fase="pos">🔥 Pós-Conversão · Consolidação (${crm.pos})</button>
      <button type="button" class="crm-fase-btn ${st.fase === 'risco' ? 'ativo' : ''}" data-acao="crm-filtrar-fase" data-fase="risco">⚠ Em risco / Sem contato (${crm.risco + atr})</button>
    </div>
    ${doSite ? `<div class="alerta" style="background:#e2f0fd;border-color:#bcd9f5">🌐 <b>${doSite}</b> novo(s) lead(s) vindo(s) do site nos últimos 2 dias aguardando o primeiro acolhimento.</div>` : ''}
    ${atr || hoje ? `<div class="alerta">⏰ SLA de Cuidado: ${atr ? `<b>${atr}</b> follow-up(s) atrasado(s)` : ''}${atr && hoje ? ' e ' : ''}${hoje ? `<b>${hoje}</b> para contatar hoje` : ''}. No pré e no pós-conversão, ninguém pode ficar esquecido.</div>` : ''}
    <div class="funil">${ETAPAS.map(e => `<div><b>${v.filter(x => (x.etapa || ETAPAS[0]) === e).length}</b><small>${esc(e)}</small></div>`).join('')}</div>`;
}

function etapasVisiveis(fase) {
  if (fase === 'pre') return ETAPAS_PRE;
  if (fase === 'conversao') return [ETAPA_CONVERSAO];
  if (fase === 'pos') return ETAPAS_POS;
  return ETAPAS;
}

function desenharQuadro() {
  const st = store.estado.visitantes;
  const b = (st.busca || '').toLowerCase();
  const faseFiltro = st.fase || 'todas';
  const vs = tabela('visitantes')
    .filter(v => (!b || (v.nome + ' ' + (v.bairro || '') + ' ' + (v.interesse || '')).toLowerCase().includes(b))
      && (!st.cons || v.consolidador === st.cons)
      && (!st.atrasados || situacaoPrazo(v).s === 'atrasado')
      && (faseFiltro !== 'risco' || emRiscoPosConversao(v) || situacaoPrazo(v).s === 'atrasado'))
    .toSorted((a, b) => prazoDe(a).localeCompare(prazoDe(b)));

  const quadro = $('#quadro');
  if (!quadro) return;
  const cols = etapasVisiveis(faseFiltro);

  quadro.innerHTML = cols.map(e => {
    const i = ETAPAS.indexOf(e);
    const cs = vs.filter(v => (v.etapa || ETAPAS[0]) === e);
    const ehConv = e === ETAPA_CONVERSAO;
    const ehPre = ETAPAS_PRE.includes(e);
    const clsCol = ehConv ? 'col-conv' : ehPre ? 'col-pre' : 'col-pos';
    const rotFase = ehConv ? '✝️ Marco da Conversão' : ehPre ? '🌱 Pré-Conversão' : '🔥 Pós-Conversão';

    return `<div class="coluna ${clsCol}" data-etapa="${esc(e)}">
      <p class="col-fase">${rotFase}</p>
      <h4>${esc(e)}<span>${cs.length}</span></h4>
      ${cs.map(v => {
        const s = situacaoPrazo(v).s;
        const u = (v.contatos || []).at(-1);
        const fase = faseCrmDe(v);
        const risco = emRiscoPosConversao(v);
        return `<div class="cartao ${s}" draggable="true" data-vid="${esc(v.id)}">
          <span class="crm-badge ${ehConv ? 'conv' : fase}">${ehConv ? '✝️ Novo Convertido' : fase === 'pos' ? '🔥 Pós-Conversão' : '🌱 Pré-Conversão'}</span>
          <button type="button" class="cartao-titulo-btn" data-acao="crm-timeline" data-id="${esc(v.id)}" title="Abrir linha do tempo CRM">${esc(v.nome)}</button>
          <small>${dataBR(v.data)}${v.origem ? ' · ' + esc(v.origem) : ''}${v.bairro ? ' · ' + esc(v.bairro) : ''}</small>
          ${v.dataConversao ? `<small style="color:var(--verde);font-weight:600">✝️ Decisão: ${dataBR(v.dataConversao)}${v.localConversao ? ' · ' + esc(v.localConversao) : ''}</small>` : ''}
          <small>👤 ${v.consolidador ? esc(nomeDe('pessoas', v.consolidador)) : '<i>sem consolidador</i>'}</small>
          ${u ? `<small>Último: ${dataBR(u.data).slice(0, 5)} · ${esc(u.canal)} · ${esc(u.resultado)}</small>` : ''}
          ${risco ? '<span class="tag vermelho">⚠ risco pós-conversão</span>' : ''}
          ${tagPrazo(v)}
          <div class="cartao-acoes">
            <button type="button" title="Etapa anterior" ${i === 0 ? 'disabled' : ''} data-acao="mover-etapa" data-id="${esc(v.id)}" data-dir="-1">◀</button>
            <button type="button" title="Registrar follow-up" data-acao="registrar-contato" data-id="${esc(v.id)}">📞</button>
            ${fase === 'pre' ? `<button type="button" class="btn-conv" title="Registrar Conversão (Decisão por Cristo)" data-acao="registrar-conversao" data-id="${esc(v.id)}">✝️</button>` : ''}
            ${v.telefone ? `<a title="WhatsApp" target="_blank" rel="noopener" href="https://wa.me/55${v.telefone.replace(/\D/g, '')}">💬</a>` : ''}
            <button type="button" title="${v.pessoa ? 'Abrir Ficha de Membro' : 'Integrar em Membros e Pessoas'}" data-acao="cadastrar-pessoa" data-id="${esc(v.id)}">${v.pessoa ? '🪪' : '➕'}</button>
            <button type="button" title="Editar" data-acao="editar" data-mod="visitantes" data-id="${esc(v.id)}">✎</button>
            <button type="button" title="Próxima etapa" ${i === ETAPAS.length - 1 ? 'disabled' : ''} data-acao="mover-etapa" data-id="${esc(v.id)}" data-dir="1">▶</button>
          </div></div>`;
      }).join('') || '<p class="coluna-vazia">—</p>'}
    </div>`;
  }).join('');

  quadro.ondragstart = e => {
    const c = e.target.closest('.cartao[data-vid]');
    if (c) e.dataTransfer.setData('text', c.dataset.vid);
  };
  quadro.ondragover = e => {
    const col = e.target.closest('.coluna[data-etapa]');
    if (!col) return;
    e.preventDefault();
    col.classList.add('alvo');
  };
  quadro.ondragleave = e => {
    const col = e.target.closest('.coluna[data-etapa]');
    if (col && !col.contains(e.relatedTarget)) col.classList.remove('alvo');
  };
  quadro.ondrop = e => {
    const col = e.target.closest('.coluna[data-etapa]');
    if (!col) return;
    e.preventDefault();
    col.classList.remove('alvo');
    moverEtapa(e.dataTransfer.getData('text'), col.dataset.etapa);
  };
}

export function renderVisitantes(m) {
  const st = store.estado[m.id] = store.estado[m.id] || { busca: '', filtro: '', modo: 'quadro', fase: 'todas' };
  if (st.modo === 'lista') return renderLista(m);
  const cons = opsRef('pessoas').filter(o => tabela('visitantes').some(v => v.consolidador === o.v));
  $('#conteudo').innerHTML = `
    <p class="desc-mod">${m.desc}</p>
    <div id="topo-mod"></div>
    <div class="ferramentas">
      <input id="busca" placeholder="Buscar por nome, bairro ou interesse..." value="${esc(st.busca)}">
      <select id="f-cons"><option value="">Consolidador: todos</option>${cons.map(o => `<option value="${esc(o.v)}" ${o.v === st.cons ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>
      <label class="chk"><input type="checkbox" id="f-atr" ${st.atrasados ? 'checked' : ''}> Só follow-up atrasado</label>
      <button type="button" class="btn" data-acao="editar" data-mod="visitantes">+ Novo lead / visitante</button>
    </div>
    <div class="quadro" id="quadro"></div>`;
  renderTopoVisitantes($('#topo-mod'));
  $('#busca').oninput = e => { st.busca = e.target.value; desenharQuadro(); };
  $('#f-cons').onchange = e => { st.cons = e.target.value; desenharQuadro(); };
  $('#f-atr').onchange = e => { st.atrasados = e.target.checked; desenharQuadro(); };
  desenharQuadro();
}

store.contadorExtras.visitantes = () => tabela('visitantes').filter(v => ['atrasado', 'hoje'].includes(situacaoPrazo(v).s) || emRiscoPosConversao(v)).length;

registrarAcoes({
  'modo-visitantes': el => { store.estado.visitantes.modo = el.dataset.modo; store.rota(); },
  'crm-filtrar-fase': el => {
    store.estado.visitantes = store.estado.visitantes || { busca: '', filtro: '', modo: 'quadro' };
    store.estado.visitantes.fase = el.dataset.fase;
    store.rota();
  },
  'colar-ficha': () => colarFicha(),
  'registrar-contato': el => registrarContato(el.dataset.id),
  'registrar-conversao': el => registrarConversao(el.dataset.id),
  'crm-timeline': el => verTimelineCrm(el.dataset.id),
  'crm-contato-ficha': el => { $('#ficha')?.close(); registrarContato(el.dataset.id); },
  'crm-registrar-conversao-ficha': el => { $('#ficha')?.close(); registrarConversao(el.dataset.id); },
  'crm-integrar-ficha': el => { $('#ficha')?.close(); cadastrarComoPessoa(el.dataset.id); },
  'mover-etapa': el => moverEtapa(el.dataset.id, Number(el.dataset.dir)),
  'cadastrar-pessoa': el => cadastrarComoPessoa(el.dataset.id)
});

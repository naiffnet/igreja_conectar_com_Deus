/* Módulo Novos Conectados (consolidação): prazos, contatos, quadro Kanban e colar ficha do WhatsApp. */
import { novoId, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, dataBR, addDias, diasEntre } from '../../../assets/js/shared/utils.js';
import { $, store, PERFIS, ETAPAS, tabela, salvar, nomeDe, opsRef, pessoa, registrarAcoes } from '../core/state.js';
import { renderLista, dialogo } from '../core/ui.js';
import { ficha } from './trilha.js';

export const prazoDe = v => v.prazo || addDias(v.data || hojeISO(), 2);

export function situacaoPrazo(v) {
  if (v.etapa === 'Membro' || v.semContato) return { s: 'fim' };
  const d = diasEntre(hojeISO(), prazoDe(v));
  return { s: d < 0 ? 'atrasado' : d === 0 ? 'hoje' : 'ok', d };
}

export function tagPrazo(v) {
  const { s, d } = situacaoPrazo(v);
  if (s === 'fim') return `<span class="tag">${v.semContato ? 'não contatar' : 'concluído'}</span>`;
  if (s === 'atrasado') return `<span class="tag vermelho">⏰ atrasado ${-d} dia${d < -1 ? 's' : ''}</span>`;
  if (s === 'hoje') return '<span class="tag amarelo">contatar hoje</span>';
  return `<span class="tag azul">até ${dataBR(prazoDe(v)).slice(0, 5)}</span>`;
}

const CAMPOS_CONTATO = [
  { k: 'data', l: 'Data do contato', t: 'date', req: 1 },
  { k: 'canal', l: 'Como foi', t: 'select', op: ['WhatsApp', 'Ligação', 'Visita', 'No culto', 'No GC'] },
  { k: 'resultado', l: 'Resultado', t: 'select', op: ['Conversamos', 'Não respondeu', 'Pediu para não ser contatado'] },
  { k: 'proximo', l: 'Próximo contato até', t: 'date' },
  { k: 'nota', l: 'Anotação', t: 'textarea', largo: 1 }
];

export function registrarContato(id) {
  const v = tabela('visitantes').find(x => x.id === id);
  if (!v) return;
  const hist = v.contatos || [];
  const histHTML = hist.length
    ? `<b>Contatos anteriores</b><ul class="lista-p hist">${hist.toReversed().map(c =>
      `<li><span>${dataBR(c.data)} · ${esc(c.canal)} · ${esc(c.resultado)}${c.nota ? `<br><small>${esc(c.nota)}</small>` : ''}</span><small>${esc(c.por || '')}</small></li>`).join('')}</ul>`
    : '<p class="desc-mod" style="margin:0">Primeiro contato com esta pessoa.</p>';
  dialogo('Registrar contato · ' + v.nome, CAMPOS_CONTATO, { data: hojeISO(), proximo: addDias(hojeISO(), 7) }, o => {
    (v.contatos = v.contatos || []).push({ ...o, por: PERFIS[store.perfil].nome });
    v.ultimoContato = o.data;
    if (o.resultado === 'Pediu para não ser contatado') { v.semContato = 1; v.prazo = ''; }
    else { v.semContato = 0; v.prazo = o.resultado === 'Não respondeu' && !o.proximo ? addDias(o.data, 2) : (o.proximo || addDias(o.data, 7)); }
    if (v.etapa === 'Novo contato' && o.resultado === 'Conversamos') v.etapa = 'Contatado';
  }, histHTML);
}

export function moverEtapa(id, para) {
  const v = tabela('visitantes').find(x => x.id === id);
  if (!v) return;
  const i = typeof para === 'number' ? ETAPAS.indexOf(v.etapa || ETAPAS[0]) + para : ETAPAS.indexOf(para);
  if (i < 0 || i >= ETAPAS.length) return;
  v.etapa = ETAPAS[i];
  salvar();
  store.montarMenu();
  store.rota();
}

export function cadastrarComoPessoa(id) {
  const v = tabela('visitantes').find(x => x.id === id);
  if (!v) return;
  if (v.pessoa && pessoa(v.pessoa)) return ficha(v.pessoa);
  if (!confirm(`Cadastrar ${v.nome} em Membros e Pessoas? Assim ele(a) entra na Trilha de Discipulado.`)) return;
  const p = { id: novoId(), nome: v.nome, telefone: v.telefone, bairro: v.bairro, tipo: 'Congregado', status: 'Ativo', obs: `Veio de Novos Conectados (1ª visita em ${dataBR(v.data)}).` };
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
      if (ja && !confirm(`${ja.nome} já está em Novos Conectados com este WhatsApp. Cadastrar de novo mesmo assim?`)) return false;
      const passos = f['próximos passos'] || '';
      const mom = f.momento || '';
      const min = f['ministério'] || '';
      const interesse = /Entreguei/.test(mom) ? 'Aceitei Jesus e quero acompanhamento'
        : /voltando/i.test(mom) ? 'Reconciliação'
        : min ? 'Quero servir em um ministério'
        : /batizar/i.test(passos) ? 'Quero me batizar'
        : /GC/.test(passos) ? 'Quero participar de um GC'
        : 'Quero visitar um culto';
      tabela('visitantes').push({
        id: novoId(), nome: f.nome, telefone: f.whatsapp, bairro: f.bairro || '', cidade: f.cidade || '',
        data: hojeISO(), origem: 'Site', interesse, participa: f.participa || '', momento: mom, horario: f['melhor horário'] || '',
        etapa: 'Novo contato', prazo: addDias(hojeISO(), 2),
        obs: [passos && `Próximos passos que marcou no site: ${passos}.`, min && `Quer servir no ministério: ${min}.`].filter(Boolean).join(' ')
      });
      criados.push(`${f.nome} em Novos Conectados (contato até ${dataBR(addDias(hojeISO(), 2))})${min ? `, querendo servir em ${min}` : ''}`);
    }
    if (f.pedido) {
      tabela('oracao').push({
        id: novoId(), nome: f.nome || 'Anônimo', pedido: f.pedido, data: hojeISO(), status: 'Aberto',
        sigiloso: f._sigiloso ? 'Sim' : 'Não', origem: 'Site'
      });
      criados.push(`pedido de oração${f._sigiloso ? ' sigiloso (só o pastor vê)' : ''}`);
    }
    alert('Cadastrado: ' + criados.join(' e ') + '.');
  }, '<p class="desc-mod" style="margin:0">No WhatsApp, toque e segure a mensagem que veio do site, escolha <b>Copiar</b> e cole abaixo. Funciona com o cadastro "Conecte-se" e com o pedido de oração.</p>');
}

export function renderTopoVisitantes(el) {
  const st = store.estado.visitantes;
  const v = tabela('visitantes');
  const atr = v.filter(x => situacaoPrazo(x).s === 'atrasado').length;
  const hoje = v.filter(x => situacaoPrazo(x).s === 'hoje').length;
  const doSite = v.filter(x => x.origem === 'Site' && x.data >= addDias(hojeISO(), -2) && (x.etapa || ETAPAS[0]) === ETAPAS[0]).length;
  el.innerHTML = `<div class="modos">
      <button type="button" class="${st.modo !== 'lista' ? 'ativo' : ''}" data-acao="modo-visitantes" data-modo="quadro">▦ Quadro</button>
      <button type="button" class="${st.modo === 'lista' ? 'ativo' : ''}" data-acao="modo-visitantes" data-modo="lista">☰ Lista</button>
      <button type="button" class="colar" data-acao="colar-ficha" title="Os cadastros do site chegam sozinhos. Use isto só quando um cadastro vier pelo WhatsApp (por exemplo, se o site estava sem conexão com o sistema).">📥 Colar ficha do WhatsApp</button>
    </div>
    ${doSite ? `<div class="alerta" style="background:#e2f0fd;border-color:#bcd9f5">🌐 <b>${doSite}</b> cadastro(s) novo(s) pelo site nos últimos 2 dias, esperando o primeiro contato.</div>` : ''}
    ${atr || hoje ? `<div class="alerta">⏰ ${atr ? `<b>${atr}</b> pessoa(s) com contato atrasado` : ''}${atr && hoje ? ' e ' : ''}${hoje ? `<b>${hoje}</b> para contatar hoje` : ''}. Quem chega precisa sentir que foi visto.</div>` : ''}
    <div class="funil">${ETAPAS.map(e => `<div><b>${v.filter(x => (x.etapa || ETAPAS[0]) === e).length}</b><small>${e}</small></div>`).join('')}</div>`;
}

function desenharQuadro() {
  const st = store.estado.visitantes;
  const b = (st.busca || '').toLowerCase();
  const vs = tabela('visitantes')
    .filter(v => (!b || (v.nome + ' ' + (v.bairro || '')).toLowerCase().includes(b))
      && (!st.cons || v.consolidador === st.cons)
      && (!st.atrasados || situacaoPrazo(v).s === 'atrasado'))
    .toSorted((a, b) => prazoDe(a).localeCompare(prazoDe(b)));

  const quadro = $('#quadro');
  if (!quadro) return;
  quadro.innerHTML = ETAPAS.map((e, i) => {
    const cs = vs.filter(v => (v.etapa || ETAPAS[0]) === e);
    return `<div class="coluna" data-etapa="${esc(e)}">
      <h4>${e}<span>${cs.length}</span></h4>
      ${cs.map(v => {
        const s = situacaoPrazo(v).s;
        const u = (v.contatos || []).at(-1);
        return `<div class="cartao ${s}" draggable="true" data-vid="${esc(v.id)}">
          <b>${esc(v.nome)}</b>
          <small>${dataBR(v.data)}${v.origem ? ' · ' + esc(v.origem) : ''}${v.bairro ? ' · ' + esc(v.bairro) : ''}</small>
          <small>👤 ${v.consolidador ? esc(nomeDe('pessoas', v.consolidador)) : '<i>sem consolidador</i>'}</small>
          ${u ? `<small>Último contato: ${dataBR(u.data).slice(0, 5)} · ${esc(u.canal)} · ${esc(u.resultado)}</small>` : ''}
          ${tagPrazo(v)}
          <div class="cartao-acoes">
            <button type="button" title="Etapa anterior" ${i === 0 ? 'disabled' : ''} data-acao="mover-etapa" data-id="${esc(v.id)}" data-dir="-1">◀</button>
            <button type="button" title="Registrar contato" data-acao="registrar-contato" data-id="${esc(v.id)}">📞</button>
            ${v.telefone ? `<a title="WhatsApp" target="_blank" rel="noopener" href="https://wa.me/55${v.telefone.replace(/\D/g, '')}">💬</a>` : ''}
            <button type="button" title="${v.pessoa ? 'Ver ficha' : 'Cadastrar em Pessoas'}" data-acao="cadastrar-pessoa" data-id="${esc(v.id)}">${v.pessoa ? '🪪' : '➕'}</button>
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
  const st = store.estado[m.id] = store.estado[m.id] || { busca: '', filtro: '', modo: 'quadro' };
  if (st.modo === 'lista') return renderLista(m);
  const cons = opsRef('pessoas').filter(o => tabela('visitantes').some(v => v.consolidador === o.v));
  $('#conteudo').innerHTML = `
    <p class="desc-mod">${m.desc}</p>
    <div id="topo-mod"></div>
    <div class="ferramentas">
      <input id="busca" placeholder="Buscar..." value="${esc(st.busca)}">
      <select id="f-cons"><option value="">Consolidador: todos</option>${cons.map(o => `<option value="${esc(o.v)}" ${o.v === st.cons ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>
      <label class="chk"><input type="checkbox" id="f-atr" ${st.atrasados ? 'checked' : ''}> Só atrasados</label>
      <button type="button" class="btn" data-acao="editar" data-mod="visitantes">+ Novo</button>
    </div>
    <div class="quadro" id="quadro"></div>`;
  renderTopoVisitantes($('#topo-mod'));
  $('#busca').oninput = e => { st.busca = e.target.value; desenharQuadro(); };
  $('#f-cons').onchange = e => { st.cons = e.target.value; desenharQuadro(); };
  $('#f-atr').onchange = e => { st.atrasados = e.target.checked; desenharQuadro(); };
  desenharQuadro();
}

store.contadorExtras.visitantes = () => tabela('visitantes').filter(v => ['atrasado', 'hoje'].includes(situacaoPrazo(v).s)).length;

registrarAcoes({
  'modo-visitantes': el => { store.estado.visitantes.modo = el.dataset.modo; store.rota(); },
  'colar-ficha': () => colarFicha(),
  'registrar-contato': el => registrarContato(el.dataset.id),
  'mover-etapa': el => moverEtapa(el.dataset.id, Number(el.dataset.dir)),
  'cadastrar-pessoa': el => cadastrarComoPessoa(el.dataset.id)
});

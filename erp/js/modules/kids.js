/* Módulo Kids: check-in / check-out com código por família, etiquetas e lista de papel. */
import { novoId, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, dataBR } from '../../../assets/js/shared/utils.js';
import { $, store, tabela, salvar, registrarAcoes } from '../core/state.js';
import { imprimir, cabecalho } from '../core/imprimir.js';
import { editar } from '../core/ui.js';
import { responsaveisDa } from './familias.js';

export const SALAS_KIDS = [
  { nome: 'Berçário (0–2)', cap: 6 },
  { nome: 'Maternal (3–5)', cap: 10 },
  { nome: 'Kids (6–8)', cap: 15 },
  { nome: 'Juniores (9–11)', cap: 15 }
];

export const CAMPOS_KID = [
  { k: 'nome', l: 'Nome da criança', req: 1, largo: 1 },
  { k: 'nascimento', l: 'Nascimento', t: 'date' },
  { k: 'sala', l: 'Sala', t: 'select', op: SALAS_KIDS.map(s => s.nome) },
  { k: 'familia', l: 'Família', t: 'select', ref: 'familias', vazio: 1 },
  { k: 'responsavel', l: 'Responsável (se a família não estiver cadastrada)' },
  { k: 'telefone', l: 'WhatsApp do responsável', t: 'tel' },
  { k: 'autorizados', l: 'Outros autorizados a buscar', largo: 1 },
  { k: 'alergias', l: 'Alergias / cuidados especiais', largo: 1 }
];

export function quemBusca(k) {
  const nomes = [...(k.familia ? responsaveisDa(k.familia).map(p => p.nome) : []), k.responsavel, ...(k.autorizados || '').split(/[,;]/)];
  return [...new Set(nomes.map(n => (n || '').trim()).filter(Boolean))];
}

const dentroHoje = () => tabela('checkins').filter(c => c.data === hojeISO() && !c.saida);
const presentesNaSala = sala => dentroHoje().filter(c => tabela('criancas').find(k => k.id === c.crianca)?.sala === sala).length;
const irmaosDe = k => (k.familia ? tabela('criancas').filter(x => x.familia === k.familia) : [k]);

function codigoDaFamilia(k) {
  const ids = new Set(irmaosDe(k).map(x => x.id));
  const ja = dentroHoje().find(c => ids.has(c.crianca));
  if (ja) return ja.codigo;
  const usados = tabela('checkins').filter(c => c.data === hojeISO()).map(c => c.codigo);
  let cod;
  do { cod = String(Math.floor(100 + Math.random() * 900)); } while (usados.includes(cod));
  return cod;
}

export function etiquetaKids(cids) {
  const cs = [].concat(cids).map(id => tabela('checkins').find(x => x.id === id)).filter(Boolean);
  if (!cs.length) return;
  const kid = c => tabela('criancas').find(x => x.id === c.crianca) || {};
  const c0 = cs[0];
  const nomes = cs.map(c => (kid(c).nome || '').split(' ')[0]);
  const juntos = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes.at(-1) : nomes[0];
  imprimir('Etiqueta Kids', cs.map(c => {
    const k = kid(c);
    return `<div class="etq"><div class="cod">${c.codigo}</div><b>${esc(k.nome)}</b><span>${esc(k.sala || '')} · ${dataBR(c.data)} ${c.entrada}</span>
      ${k.alergias ? `<span class="al">⚠ ${esc(k.alergias)}</span>` : ''}<small>Entregar só a quem apresentar o código ${c.codigo}</small></div>`;
  }).join('') + `
    <div class="etq resp"><div class="cod">${c0.codigo}</div><b>Responsável por ${esc(juntos)}</b><span>${dataBR(c0.data)}</span>
      <small>Apresente esta etiqueta para buscar ${cs.length > 1 ? 'as crianças' : 'a criança'}</small></div>`,
    `.etq{width:62mm;height:38mm;border:1px dashed #999;border-radius:6px;padding:3mm;margin:0 0 4mm;display:flex;flex-direction:column;gap:1mm;page-break-inside:avoid;box-sizing:border-box}
     .etq .cod{font-size:26px;font-weight:800;letter-spacing:3px} .etq b{font-size:14px} .etq span{font-size:11px}
     .etq .al{color:#c00;font-weight:700} .etq small{font-size:9px;color:#555;margin-top:auto} .etq.resp{border-style:solid}`);
}

function checkinDe(lista) {
  const porSala = {};
  lista.forEach(k => { const s = SALAS_KIDS.find(x => x.nome === k.sala); if (s) porSala[s.nome] = (porSala[s.nome] || 0) + 1; });
  for (const [sala, n] of Object.entries(porSala)) {
    const s = SALAS_KIDS.find(x => x.nome === sala);
    const atual = presentesNaSala(sala);
    if (atual + n > s.cap && !confirm(`A sala ${sala} vai passar do limite (${atual + n}/${s.cap}).\nSó faça o check-in se houver voluntários suficientes. Continuar?`)) return;
  }
  const cod = codigoDaFamilia(lista[0]);
  const hora = new Date().toTimeString().slice(0, 5);
  const novos = lista.map(k => ({ id: novoId(), crianca: k.id, data: hojeISO(), entrada: hora, codigo: cod }));
  tabela('checkins').push(...novos);
  salvar();
  store.rota();
  etiquetaKids(novos.map(c => c.id));
}

export function checkin(kid) {
  const k = tabela('criancas').find(x => x.id === kid);
  if (k) checkinDe([k]);
}

export function checkinFamilia(kid) {
  const k = tabela('criancas').find(x => x.id === kid);
  if (!k) return;
  const dentro = new Set(dentroHoje().map(c => c.crianca));
  checkinDe(irmaosDe(k).filter(x => !dentro.has(x.id)));
}

export function listaPapelKids() {
  const kids = tabela('criancas').toSorted((a, b) => (a.sala || '').localeCompare(b.sala || '') || a.nome.localeCompare(b.nome));
  imprimir('Kids – lista de papel', cabecalho('Kids – lista de check-in em papel', `Culto de ${dataBR(hojeISO())}`) + `
    <p class="sub">Plano B para quando faltar internet ou energia. Anote o código na etiqueta de papel da criança e no papel do responsável.</p>
    <table><thead><tr><th>Criança</th><th>Sala</th><th>Podem buscar</th><th>Alergias</th><th>Telefone</th><th>Código</th><th>Entrada</th><th>Saída / quem buscou</th></tr></thead><tbody>
    ${kids.map(k => `<tr><td>${esc(k.nome)}</td><td>${esc(k.sala || '')}</td><td>${esc(quemBusca(k).join(', '))}</td><td>${esc(k.alergias || '')}</td>
      <td>${esc(k.telefone || tabela('familias').find(f => f.id === k.familia)?.telefone || '')}</td><td></td><td></td><td style="width:22%"></td></tr>`).join('')}
    ${'<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>'.repeat(6)}</tbody></table>`);
}

export function checkout(id) {
  const c = tabela('checkins').find(x => x.id === id);
  if (!c) return;
  const k = tabela('criancas').find(x => x.id === c.crianca) || {};
  const cod = prompt(`Entrega de ${k.nome || 'criança'}.\nPodem buscar: ${quemBusca(k).join(', ') || 'não informado'}.\n\nDigite o código apresentado pelo responsável:`);
  if (cod === null) return;
  if (cod.trim() !== c.codigo) return alert('Código não confere. Não entregue a criança e chame a liderança.');
  const irmaos = dentroHoje().filter(x => x.id !== c.id && x.codigo === c.codigo);
  const juntos = irmaos.length && confirm(`Entregar também ${irmaos.map(x => tabela('criancas').find(y => y.id === x.crianca)?.nome || 'criança').join(', ')} (mesmo código)?`) ? irmaos : [];
  const quem = prompt('Quem buscou? (nome de quem está levando)', quemBusca(k)[0] || '');
  const hora = new Date().toTimeString().slice(0, 5);
  [c, ...juntos].forEach(x => { x.saida = hora; if (quem?.trim()) x.retirou = quem.trim().slice(0, 60); });
  salvar();
  store.rota();
}

export function renderKids() {
  const kids = tabela('criancas');
  const ck = tabela('checkins').filter(c => c.data === hojeISO());
  $('#conteudo').innerHTML = `
    <p class="desc-mod">Check-in das crianças no culto de hoje (${dataBR(hojeISO())}). Cada entrada gera um código; a criança só é entregue a quem apresentar o código. Irmãos recebem o mesmo código, e o responsável leva uma etiqueta só para buscar todos.</p>
    <div class="ferramentas"><input id="busca-k" placeholder="Buscar criança ou responsável...">
      <button type="button" class="btn sec" data-acao="kids-lista-papel" title="Para usar se faltar internet ou energia">🖨 Lista de papel</button>
      <button type="button" class="btn" data-acao="editar" data-mod="_kid">+ Cadastrar criança</button></div>
    <div class="kpis"><div class="kpi dest"><small>Crianças presentes agora</small><b>${ck.filter(c => !c.saida).length}</b></div>
      ${SALAS_KIDS.map(s => { const n = presentesNaSala(s.nome); return `<div class="kpi ${n >= s.cap ? 'cheia' : ''}"><small>${s.nome}</small><b>${n}<span class="cap">/${s.cap}</span></b></div>`; }).join('')}</div>
    <div class="kids-grid" id="kids"></div>`;

  const desenhar = b => {
    const lista = kids.filter(k => !b || (k.nome + quemBusca(k).join(' ')).toLowerCase().includes(b.toLowerCase()));
    $('#kids').innerHTML = lista.length ? lista.map(k => {
      const c = ck.find(x => x.crianca === k.id && !x.saida);
      const fam = tabela('familias').find(f => f.id === k.familia);
      const tel = k.telefone || fam?.telefone;
      return `<div class="kid ${c ? 'dentro' : ''}"><b>${esc(k.nome)}</b><small>${esc(k.sala || '')}${fam ? ' · ' + esc(fam.nome) : ''} ${tel ? '· ' + esc(tel) : ''}</small>
        <small>Podem buscar: <b>${esc(quemBusca(k).join(', ') || '— cadastre a família ou o responsável')}</b></small>
        ${k.alergias ? `<span class="alergia">⚠ ${esc(k.alergias)}</span>` : ''}
        ${c ? `<span class="cod">#${c.codigo}</span><small>Entrou às ${c.entrada}</small><div class="kid-acoes"><button type="button" class="btn sec" data-acao="kids-etiqueta" data-cod="${esc(c.codigo)}">🖨 Etiqueta</button><button type="button" class="btn" data-acao="kids-checkout" data-id="${esc(c.id)}">Check-out</button></div>`
          : `${(() => { const s = ck.filter(x => x.crianca === k.id && x.saida).at(-1); return s ? `<small>Saiu hoje às ${s.saida}${s.retirou ? ' com ' + esc(s.retirou) : ''} (código #${s.codigo})</small>` : ''; })()}
          <div class="kid-acoes"><button type="button" class="btn" data-acao="kids-checkin" data-id="${esc(k.id)}">Check-in</button>${(() => {
            const fora = irmaosDe(k).filter(x => !ck.some(y => y.crianca === x.id && !y.saida));
            return fora.length > 1 ? `<button type="button" class="btn sec" data-acao="kids-checkin-familia" data-id="${esc(k.id)}" title="${esc(fora.map(x => x.nome).join(', '))}">👨‍👩‍👧 Família (${fora.length})</button>` : '';
          })()}</div>`}
        <button type="button" class="link" style="text-align:left" data-acao="editar" data-mod="_kid" data-id="${esc(k.id)}">Editar cadastro</button></div>`;
    }).join('') : '<div class="vazio">Nenhuma criança cadastrada.</div>';
  };
  $('#busca-k').oninput = e => desenhar(e.target.value);
  desenhar('');
}

registrarAcoes({
  'kids-lista-papel': () => listaPapelKids(),
  'kids-checkin': el => checkin(el.dataset.id),
  'kids-checkin-familia': el => checkinFamilia(el.dataset.id),
  'kids-checkout': el => checkout(el.dataset.id),
  'kids-etiqueta': el => etiquetaKids(dentroHoje().filter(x => x.codigo === el.dataset.cod).map(x => x.id))
});

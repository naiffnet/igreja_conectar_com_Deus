/* Módulo Cultinho (Kids): cadastro de crianças, registro formal de ENTREGA (entrada) e BUSCA (saída),
   busca rápida por código de segurança, chamado aos pais via WhatsApp, etiquetas e histórico auditável. */
import { novoId, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, dataBR, baixarBlob } from '../../../assets/js/shared/utils.js';
import { $, store, PERFIS, tabela, salvar, idadeDe, registrarAcoes } from '../core/state.js';
import { imprimir, cabecalho } from '../core/imprimir.js';
import { editar, dialogo } from '../core/ui.js';
import { responsaveisDa } from './familias.js';

export const SALAS_KIDS = [
  { nome: 'Berçário (0–2)', cap: 6 },
  { nome: 'Maternal (3–5)', cap: 10 },
  { nome: 'Kids (6–8)', cap: 15 },
  { nome: 'Juniores (9–11)', cap: 15 }
];

export const CULTOS_KIDS = [
  'Culto Céus e Terra (domingo)',
  'Culto Aviva-nos (quarta)',
  'Santa Ceia',
  'Evento / Culto especial'
];

export const CAMPOS_KID = [
  { k: 'nome', l: 'Nome completo da criança', req: 1, largo: 1 },
  { k: 'nascimento', l: 'Data de nascimento', t: 'date' },
  { k: 'sala', l: 'Sala / Turma no Cultinho', t: 'select', op: SALAS_KIDS.map(s => s.nome) },
  { k: 'familia', l: 'Família cadastrada', t: 'select', ref: 'familias', vazio: 1 },
  { k: 'responsavel', l: 'Responsável principal (pai/mãe/tutor)' },
  { k: 'parentescoResp', l: 'Vínculo do responsável', t: 'select', op: ['Mãe', 'Pai', 'Avó / Avô', 'Tio(a)', 'Responsável legal'], vazio: 1 },
  { k: 'telefone', l: 'WhatsApp do responsável (emergência no culto)', t: 'tel' },
  { k: 'autorizados', l: 'Outras pessoas autorizadas a buscar (separe por vírgula)', largo: 1, ph: 'Ex.: Maria Souza (avó), João Souza (tio)' },
  { k: 'alergias', l: 'Alergias, restrições alimentares ou cuidados médicos', largo: 1, ph: 'Ex.: Alergia a amendoim / intolerância à lactose' },
  { k: 'autorizacao', l: 'Autorização dos responsáveis (LGPD)', t: 'select', op: ['Sim', 'Pendente'] },
  { k: 'imagem', l: 'Uso de imagem', t: 'select', op: ['Não autorizado', 'Autorizado'] },
  { k: 'obs', l: 'Observações gerais da criança', t: 'textarea', largo: 1 }
];

export function quemBusca(k) {
  const nomes = [
    ...(k.familia ? responsaveisDa(k.familia).map(p => p.nome) : []),
    k.responsavel,
    ...(k.autorizados || '').split(/[,;]/)
  ];
  return [...new Set(nomes.map(n => (n || '').trim()).filter(Boolean))];
}

export function foneResponsavel(k) {
  if (k?.telefone) return k.telefone;
  const fam = k?.familia ? tabela('familias').find(f => f.id === k.familia) : null;
  if (fam?.telefone) return fam.telefone;
  const resp = k?.familia ? responsaveisDa(k.familia).find(p => p.telefone) : null;
  return resp?.telefone || '';
}

const horaAgora = () => new Date().toTimeString().slice(0, 5);
const monitorAtual = () => store.usuario?.nome || PERFIS[store.perfil]?.nome || 'Equipe Kids';
const dentroHoje = () => tabela('checkins').filter(c => c.data === hojeISO() && !c.saida);
const presentesNaSala = sala => dentroHoje().filter(c => (c.sala || tabela('criancas').find(k => k.id === c.crianca)?.sala) === sala).length;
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

function zapComprovanteEntrega(cs) {
  const kid = c => tabela('criancas').find(x => x.id === c.crianca) || {};
  const c0 = cs[0];
  const fone = (c0.telefoneEntrega || foneResponsavel(kid(c0)) || '').replace(/\D/g, '');
  if (!fone) return '';
  const nomes = cs.map(c => `${kid(c).nome || 'Criança'} (${c.sala || kid(c).sala || 'Cultinho'})`).join(', ');
  const msg = [
    `🧸 *Comprovante de Entrega · Cultinho Conectar*`,
    `Data: ${dataBR(c0.data)} às ${c0.entrada}`,
    `Criança(s): *${nomes}*`,
    `Entregue por: ${c0.entreguePor || 'Responsável'}`,
    `🔐 *Código para Busca:* *#${c0.codigo}*`,
    '',
    'Apresente este código na saída do culto para buscar. Bom culto! 🙌'
  ].join('\n');
  return `https://wa.me/55${fone}?text=${encodeURIComponent(msg)}`;
}

function zapChamarPais(c, k) {
  const fone = (c.telefoneEntrega || foneResponsavel(k) || '').replace(/\D/g, '');
  if (!fone) return '';
  const sala = c.sala || k.sala || 'Cultinho';
  const msg = `Olá, ${c.entreguePor || 'responsável'}! Aqui é da equipe do Cultinho da Igreja Conectar. Precisamos da sua presença rapidinho na sala *${sala}* para atender *${k.nome}* (código *#${c.codigo}*).`;
  return `https://wa.me/55${fone}?text=${encodeURIComponent(msg)}`;
}

export function etiquetaKids(cids) {
  const cs = [].concat(cids).map(id => tabela('checkins').find(x => x.id === id)).filter(Boolean);
  if (!cs.length) return;
  const kid = c => tabela('criancas').find(x => x.id === c.crianca) || {};
  const c0 = cs[0];
  const nomes = cs.map(c => (kid(c).nome || '').split(' ')[0]);
  const juntos = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes.at(-1) : nomes[0];
  imprimir('Etiqueta Cultinho', cs.map(c => {
    const k = kid(c);
    const alerg = k.alergias || '';
    return `<div class="etq"><div class="cod">#${esc(c.codigo)}</div><b>${esc(k.nome)}</b>
      <span>${esc(c.sala || k.sala || '')} · ${dataBR(c.data)} ${esc(c.entrada)}</span>
      <span>Entregue por: ${esc(c.entreguePor || '—')}</span>
      ${c.pertences ? `<span>🎒 ${esc(c.pertences)}</span>` : ''}
      ${alerg ? `<span class="al">⚠ ${esc(alerg)}</span>` : ''}
      <small>Só entregar mediante código #${esc(c.codigo)}</small></div>`;
  }).join('') + `
    <div class="etq resp"><div class="cod">#${esc(c0.codigo)}</div><b>Comprovante de Busca · ${esc(juntos)}</b>
      <span>${dataBR(c0.data)} às ${esc(c0.entrada)} · Entregou: ${esc(c0.entreguePor || 'Responsável')}</span>
      <small>Apresente esta etiqueta na saída do Cultinho para buscar ${cs.length > 1 ? 'as crianças' : 'a criança'}.</small></div>`,
    `.etq{width:66mm;min-height:42mm;border:1px dashed #999;border-radius:6px;padding:3mm;margin:0 0 4mm;display:flex;flex-direction:column;gap:1mm;page-break-inside:avoid;box-sizing:border-box}
     .etq .cod{font-size:24px;font-weight:800;letter-spacing:2px} .etq b{font-size:13px} .etq span{font-size:10.5px}
     .etq .al{color:#c00;font-weight:700} .etq small{font-size:8.5px;color:#555;margin-top:auto} .etq.resp{border-style:solid}`);
}

/* Modal formal de ENTREGA (Entrada da criança no Cultinho) */
export function abrirModalEntrega(listaKids) {
  const lista = listaKids.filter(Boolean);
  if (!lista.length) return;
  const k0 = lista[0];
  const auts = [...new Set(lista.flatMap(quemBusca))];
  const fonePadrao = foneResponsavel(k0);
  const cultPadrao = new Date().getDay() === 3 ? 'Culto Aviva-nos (quarta)' : 'Culto Céus e Terra (domingo)';

  const campos = [
    { k: 'culto', l: 'Culto / Período', t: 'select', op: CULTOS_KIDS },
    ...(lista.length === 1 ? [{ k: 'sala', l: 'Sala no Cultinho', t: 'select', op: SALAS_KIDS.map(s => s.nome) }] : []),
    { k: 'entreguePor', l: 'Quem está entregando a criança agora *', req: 1, ph: 'Nome do pai, mãe ou responsável' },
    { k: 'telefoneEntrega', l: 'WhatsApp de plantão durante o culto', t: 'tel', ph: '(51) 9 9999-9999' },
    { k: 'autorizadosDia', l: 'Autorizados a buscar na saída', largo: 1, ph: 'Nomes de quem pode buscar hoje' },
    { k: 'pertences', l: 'Mochila / pertences / observação de hoje', largo: 1, ph: 'Ex.: mochila azul, garrafinha, mamadeira, tomou remédio às 18h' },
    { k: 'recebidoPor', l: 'Recebido na porta por (equipe Cultinho)', req: 1 },
    { k: 'imprimirEtq', l: 'Ao confirmar entrega', t: 'select', op: ['Imprimir etiqueta agora', 'Só registrar (sem impressão)'] }
  ];

  const valores = {
    culto: cultPadrao,
    sala: k0.sala || SALAS_KIDS[0].nome,
    entreguePor: auts[0] || k0.responsavel || '',
    telefoneEntrega: fonePadrao,
    autorizadosDia: auts.join(', '),
    pertences: '',
    recebidoPor: monitorAtual(),
    imprimirEtq: 'Imprimir etiqueta agora'
  };

  const avisosAlergia = lista.filter(k => k.alergias).map(k => `<p class="alerta" style="margin:0 0 .5rem">⚠ <b>${esc(k.nome)}:</b> ${esc(k.alergias)}</p>`).join('');
  const infoExtra = `${avisosAlergia}<p class="desc-mod" style="margin:0">Registrando entrega de: <b>${lista.map(k => esc(k.nome)).join(', ')}</b>.</p>`;

  dialogo(
    lista.length > 1 ? `📥 Entrega da Família (${lista.length} crianças)` : `📥 Entrega no Cultinho · ${k0.nome}`,
    campos,
    valores,
    o => {
      const porSala = {};
      lista.forEach(k => {
        const salaEscolhida = lista.length === 1 ? o.sala : (k.sala || SALAS_KIDS[0].nome);
        const s = SALAS_KIDS.find(x => x.nome === salaEscolhida);
        if (s) porSala[s.nome] = (porSala[s.nome] || 0) + 1;
      });
      for (const [sala, n] of Object.entries(porSala)) {
        const s = SALAS_KIDS.find(x => x.nome === sala);
        const atual = presentesNaSala(sala);
        if (atual + n > s.cap && !confirm(`A sala ${sala} vai passar da capacidade recomendada (${atual + n}/${s.cap}).\nConfirme apenas se houver voluntários suficientes na sala. Continuar?`)) {
          return false;
        }
      }

      const cod = codigoDaFamilia(k0);
      const hora = horaAgora();
      const novos = lista.map(k => {
        const salaFinal = lista.length === 1 ? o.sala : (k.sala || SALAS_KIDS[0].nome);
        if (lista.length === 1 && o.sala) k.sala = o.sala;
        if (!k.telefone && o.telefoneEntrega) k.telefone = o.telefoneEntrega;
        return {
          id: novoId(),
          crianca: k.id,
          data: hojeISO(),
          culto: o.culto,
          sala: salaFinal,
          entrada: hora,
          codigo: cod,
          entreguePor: o.entreguePor.trim(),
          telefoneEntrega: o.telefoneEntrega.trim(),
          autorizadosDia: o.autorizadosDia.trim(),
          pertences: o.pertences.trim(),
          recebidoPor: o.recebidoPor.trim()
        };
      });

      tabela('checkins').push(...novos);
      if (o.imprimirEtq === 'Imprimir etiqueta agora') {
        setTimeout(() => etiquetaKids(novos.map(c => c.id)), 80);
      }
    },
    infoExtra
  );
}

export function checkin(kid) {
  const k = tabela('criancas').find(x => x.id === kid);
  if (k) abrirModalEntrega([k]);
}

export function checkinFamilia(kid) {
  const k = tabela('criancas').find(x => x.id === kid);
  if (!k) return;
  const dentro = new Set(dentroHoje().map(c => c.crianca));
  abrirModalEntrega(irmaosDe(k).filter(x => !dentro.has(x.id)));
}

/* Modal formal de BUSCA (Retirada / Saída segura da criança do Cultinho) */
export function checkout(id, codigoPreDigitado = '') {
  const c = tabela('checkins').find(x => x.id === id);
  if (!c || c.saida) return;
  const k = tabela('criancas').find(x => x.id === c.crianca) || {};
  const irmaos = dentroHoje().filter(x => x.id !== c.id && x.codigo === c.codigo);
  const nomesAut = c.autorizadosDia
    ? [...new Set([...c.autorizadosDia.split(/[,;]/).map(s => s.trim()), ...quemBusca(k)].filter(Boolean))]
    : quemBusca(k);

  const campos = [
    { k: 'codigoInformado', l: 'Código apresentado pelo responsável (#3 dígitos)', ph: 'Ex.: 482' },
    { k: 'retirou', l: 'Quem está buscando (nome completo) *', req: 1, ph: nomesAut[0] || 'Nome de quem está retirando' },
    { k: 'vinculoBusca', l: 'Vínculo / Parentesco', t: 'select', op: ['Mãe', 'Pai', 'Avó / Avô', 'Tio(a) / Irmão(ã) maior', 'Outro autorizado'] },
    { k: 'docBusca', l: 'Documento conferido (opcional; obrigatório se perdeu o código)', ph: 'RG / CPF' },
    ...(irmaos.length ? [{
      k: 'levarIrmaos',
      l: `Entregar junto os irmãos com o mesmo código #${c.codigo} (${irmaos.map(x => tabela('criancas').find(y => y.id === x.crianca)?.nome || 'criança').join(', ')})?`,
      t: 'select',
      op: ['Sim, entregar todos juntos', 'Não, entregar apenas esta criança']
    }] : []),
    { k: 'semCodigo', l: 'Exceção (caso tenha perdido a etiqueta)', t: 'select', op: ['Apresentou o código normalmente', 'Perdeu a etiqueta: identidade conferida pela liderança'] },
    { k: 'entregueSaidaPor', l: 'Entregue na saída por (equipe Cultinho)', req: 1 },
    { k: 'obsSaida', l: 'Observação da saída (opcional)', largo: 1 }
  ];

  const resumoHTML = `
    <div class="alerta" style="background:#eef7f6;border-color:#b8dfd9;color:#124e4a;margin:0 0 .5rem">
      <b>🧒 Criança:</b> ${esc(k.nome || '—')} (${esc(c.sala || k.sala || 'Cultinho')})<br>
      <b>📥 Entregue às ${esc(c.entrada)} por:</b> ${esc(c.entreguePor || 'Não informado')}<br>
      <b>✅ Autorizados a buscar:</b> ${esc(nomesAut.join(', ') || 'Não cadastrado — conferir documento com a liderança!')}<br>
      ${c.pertences ? `<b>🎒 Pertences para devolver:</b> ${esc(c.pertences)}<br>` : ''}
      ${k.alergias ? `<b style="color:#b00">⚠ Alergia/Cuidado:</b> ${esc(k.alergias)}` : ''}
    </div>`;

  dialogo(
    `📤 Registrar Busca (Saída) · ${k.nome || 'Criança'}`,
    campos,
    {
      codigoInformado: codigoPreDigitado,
      retirou: c.entreguePor || nomesAut[0] || '',
      vinculoBusca: 'Mãe',
      docBusca: '',
      levarIrmaos: 'Sim, entregar todos juntos',
      semCodigo: 'Apresentou o código normalmente',
      entregueSaidaPor: monitorAtual(),
      obsSaida: ''
    },
    o => {
      const excecao = o.semCodigo.startsWith('Perdeu');
      if (!excecao) {
        if ((o.codigoInformado || '').replace(/\D/g, '') !== c.codigo) {
          alert('⛔ Código de segurança NÃO confere!\nNão entregue a criança. Confira o comprovante ou chame a liderança do Cultinho.');
          return false;
        }
      } else if ((o.docBusca || '').trim().length < 4) {
        alert('Para liberação excepcional sem etiqueta/código, informe obrigatoriamente o documento conferido (RG/CPF) pela liderança.');
        return false;
      }

      const juntos = irmaos.length && o.levarIrmaos?.startsWith('Sim') ? irmaos : [];
      const hora = horaAgora();
      [c, ...juntos].forEach(x => {
        x.saida = hora;
        x.retirou = o.retirou.trim().slice(0, 80);
        x.vinculoBusca = o.vinculoBusca;
        x.docBusca = (o.docBusca || '').trim().slice(0, 30);
        x.semCodigo = excecao ? 'Sim' : 'Não';
        x.entregueSaidaPor = o.entregueSaidaPor.trim().slice(0, 60);
        if (o.obsSaida?.trim()) x.obsSaida = o.obsSaida.trim().slice(0, 200);
      });
    },
    resumoHTML
  );
}

export function buscarPorCodigoRapido() {
  const inp = $('#cod-rapido-k');
  const cod = (inp?.value || '').replace(/\D/g, '');
  if (!cod) return alert('Digite o código de 3 dígitos apresentado pelo responsável.');
  const achados = dentroHoje().filter(c => c.codigo === cod);
  if (!achados.length) {
    const jaSaiu = tabela('checkins').find(c => c.data === hojeISO() && c.codigo === cod && c.saida);
    if (jaSaiu) {
      const k = tabela('criancas').find(x => x.id === jaSaiu.crianca);
      return alert(`O código #${cod} (${k?.nome || 'criança'}) já teve a busca registrada hoje às ${jaSaiu.saida} por ${jaSaiu.retirou || 'responsável'}.`);
    }
    return alert(`Nenhuma criança presente no Cultinho agora com o código #${cod}.`);
  }
  checkout(achados[0].id, cod);
}

export function listaPapelKids() {
  const kids = tabela('criancas').toSorted((a, b) => (a.sala || '').localeCompare(b.sala || '') || a.nome.localeCompare(b.nome));
  imprimir('Cultinho – folha de entrega e busca', cabecalho('Cultinho – Controle de Entrega e Busca em Papel', `Culto de ${dataBR(hojeISO())}`) + `
    <p class="sub">Plano de contingência caso falte energia ou internet. Anote o mesmo código na etiqueta da criança e no comprovante entregue ao responsável.</p>
    <table><thead><tr><th>Criança</th><th>Sala</th><th>Autorizados a buscar</th><th>Alergias / Cuidados</th><th>WhatsApp</th><th>Cód.</th><th>Hora / Quem entregou</th><th>Hora / Quem buscou</th></tr></thead><tbody>
    ${kids.map(k => `<tr><td>${esc(k.nome)}</td><td>${esc(k.sala || '')}</td><td>${esc(quemBusca(k).join(', '))}</td><td>${esc(k.alergias || '')}</td>
      <td>${esc(foneResponsavel(k))}</td><td></td><td style="width:16%"></td><td style="width:16%"></td></tr>`).join('')}
    ${'<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>'.repeat(6)}</tbody></table>`);
}

export function imprimirRelatorioCultinho(dataFiltro) {
  const lista = tabela('checkins')
    .filter(c => !dataFiltro || c.data === dataFiltro)
    .toSorted((a, b) => (b.data + (b.entrada || '')).localeCompare(a.data + (a.entrada || '')));
  imprimir('Relatório do Cultinho', cabecalho('Relatório de Entrega e Busca – Cultinho', dataFiltro ? `Data: ${dataBR(dataFiltro)}` : 'Histórico geral') + `
    <table><thead><tr><th>Data</th><th>Cód.</th><th>Criança</th><th>Sala</th><th>Entrega (Entrada)</th><th>Pertences / Obs</th><th>Busca (Saída)</th></tr></thead><tbody>
    ${lista.map(c => {
      const k = tabela('criancas').find(x => x.id === c.crianca) || {};
      return `<tr>
        <td>${dataBR(c.data)}<br><small>${esc(c.culto || '')}</small></td>
        <td><b>#${esc(c.codigo)}</b></td>
        <td><b>${esc(k.nome || '—')}</b>${k.alergias ? `<br><small style="color:#b00">⚠ ${esc(k.alergias)}</small>` : ''}</td>
        <td>${esc(c.sala || k.sala || '')}</td>
        <td>${esc(c.entrada || '')} · ${esc(c.entreguePor || '—')}<br><small>Rec.: ${esc(c.recebidoPor || '—')}</small></td>
        <td>${esc(c.pertences || '—')}</td>
        <td>${c.saida ? `${esc(c.saida)} · ${esc(c.retirou || '—')}${c.semCodigo === 'Sim' ? ' (doc: ' + esc(c.docBusca || '') + ')' : ''}<br><small>Ent.: ${esc(c.entregueSaidaPor || '—')}</small>` : 'Em sala'}</td>
      </tr>`;
    }).join('')}</tbody></table>
    <p class="sub">${lista.length} registro(s) de presença e segurança infantil.</p>`);
}

export function exportarCsvCultinho(dataFiltro) {
  const lista = tabela('checkins')
    .filter(c => !dataFiltro || c.data === dataFiltro)
    .toSorted((a, b) => (b.data + (b.entrada || '')).localeCompare(a.data + (a.entrada || '')));
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const cab = ['Data', 'Culto', 'Codigo', 'Crianca', 'Sala', 'Hora Entrega', 'Quem Entregou', 'WhatsApp', 'Recebido Por', 'Pertences', 'Hora Busca', 'Quem Buscou', 'Vinculo', 'Entregue Saida Por', 'Excecao Sem Etiqueta'];
  const lin = lista.map(c => {
    const k = tabela('criancas').find(x => x.id === c.crianca) || {};
    return [
      dataBR(c.data), c.culto || '', '#' + c.codigo, k.nome || '', c.sala || k.sala || '',
      c.entrada || '', c.entreguePor || '', c.telefoneEntrega || foneResponsavel(k), c.recebidoPor || '',
      c.pertences || '', c.saida || '', c.retirou || '', c.vinculoBusca || '', c.entregueSaidaPor || '', c.semCodigo || 'Não'
    ].map(q).join(';');
  });
  baixarBlob(new Blob(['\uFEFF' + [cab.join(';'), ...lin].join('\n')], { type: 'text/csv;charset=utf-8' }), `conectar-cultinho-${dataFiltro || hojeISO()}.csv`);
}

export function renderKids() {
  const st = store.estado.kids = store.estado.kids || { aba: 'hoje', busca: '', sala: '', dataHist: hojeISO() };
  const kids = tabela('criancas');
  const ckHoje = tabela('checkins').filter(c => c.data === hojeISO());
  const presentesAgora = ckHoje.filter(c => !c.saida);
  const retiradasHoje = ckHoje.filter(c => c.saida);

  const abasHTML = `<div class="modos" style="margin-bottom:.8rem">
    <button type="button" class="${st.aba === 'hoje' ? 'ativo' : ''}" data-acao="kids-aba" data-aba="hoje">🟢 Cultinho Hoje · Entrega e Busca (${presentesAgora.length})</button>
    <button type="button" class="${st.aba === 'cadastro' ? 'ativo' : ''}" data-acao="kids-aba" data-aba="cadastro">👶 Cadastro de Crianças (${kids.length})</button>
    <button type="button" class="${st.aba === 'historico' ? 'ativo' : ''}" data-acao="kids-aba" data-aba="historico">📋 Histórico de Entregas e Buscas</button>
  </div>`;

  if (st.aba === 'cadastro') {
    $('#conteudo').innerHTML = `
      <p class="desc-mod">Cadastro completo das crianças do Cultinho (0 a 11 anos), responsáveis que entregam, pessoas autorizadas a buscar e alertas de alergia/saúde.</p>
      ${abasHTML}
      <div class="ferramentas">
        <input id="busca-k-cad" placeholder="Buscar por criança, responsável ou autorizado..." value="${esc(st.busca)}">
        <select id="sala-k-cad"><option value="">Todas as salas</option>${SALAS_KIDS.map(s => `<option value="${esc(s.nome)}" ${st.sala === s.nome ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select>
        <button type="button" class="btn sec" data-acao="kids-lista-papel">🖨 Folha em papel</button>
        <button type="button" class="btn" data-acao="editar" data-mod="_kid">+ Cadastrar criança</button>
      </div>
      <div class="caixa"><div class="tabela-wrap" id="tab-kids-cad" tabindex="0" role="region" aria-label="Cadastro de crianças"></div></div>`;

    const desenharCad = () => {
      const b = (st.busca || '').toLowerCase();
      const l = kids
        .filter(k => (!st.sala || k.sala === st.sala) && (!b || (k.nome + ' ' + quemBusca(k).join(' ') + ' ' + (k.alergias || '')).toLowerCase().includes(b)))
        .toSorted((a, b2) => a.nome.localeCompare(b2.nome));
      $('#tab-kids-cad').innerHTML = l.length ? `<table><thead><tr><th>Criança</th><th>Idade</th><th>Sala</th><th>Autorizados a entregar / buscar</th><th>WhatsApp</th><th>Alergias / Cuidados</th><th></th></tr></thead><tbody>
        ${l.map(k => {
          const id = idadeDe(k.nascimento);
          const dentro = presentesAgora.some(c => c.crianca === k.id);
          return `<tr>
            <td><b>${esc(k.nome)}</b>${k.origem === 'Site' ? ' <span class="tag azul">Pré-cadastro site</span>' : ''}</td>
            <td>${id != null ? id + ' anos' : '—'}</td>
            <td>${esc(k.sala || '—')}</td>
            <td class="quebra">${esc(quemBusca(k).join(', ') || '—')}</td>
            <td>${esc(foneResponsavel(k) || '—')}</td>
            <td class="quebra">${k.alergias ? `<span class="tag vermelho">⚠ ${esc(k.alergias)}</span>` : '—'}</td>
            <td class="acoes">
              ${dentro ? '<span class="tag verde">Em sala</span>' : `<button type="button" class="btn peq" data-acao="kids-checkin" data-id="${esc(k.id)}">📥 Entrega</button>`}
              <button type="button" class="btn peq sec" data-acao="editar" data-mod="_kid" data-id="${esc(k.id)}">Editar</button>
              <button type="button" class="btn peq perigo" data-acao="excluir" data-mod="criancas" data-id="${esc(k.id)}" aria-label="Excluir">✕</button>
            </td>
          </tr>`;
        }).join('')}</tbody></table><div class="rodape-tab">${l.length} criança(s) cadastrada(s)</div>`
        : '<div class="vazio">Nenhuma criança encontrada. Clique em <b>+ Cadastrar criança</b>.</div>';
    };
    $('#busca-k-cad').oninput = e => { st.busca = e.target.value; desenharCad(); };
    $('#sala-k-cad').onchange = e => { st.sala = e.target.value; desenharCad(); };
    desenharCad();
    return;
  }

  if (st.aba === 'historico') {
    $('#conteudo').innerHTML = `
      <p class="desc-mod">Registro auditável de todas as entregas (entrada) e buscas (saída) das crianças no Cultinho, com horários, códigos, responsáveis e monitores.</p>
      ${abasHTML}
      <div class="ferramentas">
        <input type="date" id="hist-k-data" value="${esc(st.dataHist || '')}">
        <button type="button" class="btn peq sec" data-acao="kids-hist-todas">Ver todas as datas</button>
        <input id="hist-k-busca" placeholder="Buscar criança, código ou responsável..." value="${esc(st.busca)}">
        <button type="button" class="btn sec" data-acao="kids-relatorio-imp">🖨 Imprimir relatório</button>
        <button type="button" class="btn sec" data-acao="kids-relatorio-csv">⬇ Exportar CSV</button>
      </div>
      <div class="caixa"><div class="tabela-wrap" id="tab-kids-hist" tabindex="0" role="region" aria-label="Histórico de entregas e buscas"></div></div>`;

    const desenharHist = () => {
      const b = (st.busca || '').toLowerCase();
      const l = tabela('checkins')
        .filter(c => (!st.dataHist || c.data === st.dataHist))
        .filter(c => {
          if (!b) return true;
          const k = tabela('criancas').find(x => x.id === c.crianca) || {};
          return [k.nome, c.codigo, c.entreguePor, c.retirou, c.sala].join(' ').toLowerCase().includes(b);
        })
        .toSorted((a, b2) => (b2.data + (b2.entrada || '')).localeCompare(a.data + (a.entrada || '')));

      $('#tab-kids-hist').innerHTML = l.length ? `<table><thead><tr><th>Data / Culto</th><th>Código</th><th>Criança / Sala</th><th>📥 Entrega (Entrada)</th><th>🎒 Pertences</th><th>📤 Busca (Saída)</th><th>Situação</th></tr></thead><tbody>
        ${l.map(c => {
          const k = tabela('criancas').find(x => x.id === c.crianca) || {};
          return `<tr>
            <td>${dataBR(c.data)}<br><small style="color:var(--muted)">${esc(c.culto || '')}</small></td>
            <td><b>#${esc(c.codigo)}</b></td>
            <td><b>${esc(k.nome || 'Criança removida')}</b><br><small style="color:var(--muted)">${esc(c.sala || k.sala || '')}</small></td>
            <td><b>${esc(c.entrada || '')}</b> · ${esc(c.entreguePor || '—')}<br><small style="color:var(--muted)">Recebeu: ${esc(c.recebidoPor || '—')}</small></td>
            <td class="quebra">${esc(c.pertences || '—')}</td>
            <td>${c.saida ? `<b>${esc(c.saida)}</b> · ${esc(c.retirou || '—')}${c.vinculoBusca ? ' (' + esc(c.vinculoBusca) + ')' : ''}<br><small style="color:var(--muted)">Entregou: ${esc(c.entregueSaidaPor || '—')}</small>` : '—'}</td>
            <td>${!c.saida
              ? `<button type="button" class="btn peq" data-acao="kids-checkout" data-id="${esc(c.id)}">📤 Registrar Busca</button>`
              : c.semCodigo === 'Sim' ? '<span class="tag amarelo" title="Identidade conferida sem etiqueta">Doc. conferido</span>' : '<span class="tag verde">✓ Retirada</span>'}</td>
          </tr>`;
        }).join('')}</tbody></table><div class="rodape-tab">${l.length} registro(s)</div>`
        : '<div class="vazio">Nenhum registro de entrega/busca para este filtro.</div>';
    };
    $('#hist-k-data').onchange = e => { st.dataHist = e.target.value; desenharHist(); };
    $('#hist-k-busca').oninput = e => { st.busca = e.target.value; desenharHist(); };
    desenharHist();
    return;
  }

  // Aba padrão: Cultinho Hoje (Entrega e Busca)
  $('#conteudo').innerHTML = `
    <p class="desc-mod">Controle de <b>Entrega (entrada)</b> e <b>Busca (retirada)</b> das crianças no Cultinho de hoje (${dataBR(hojeISO())}). Cada entrega registra quem deixou a criança, pertences e gera um código de 3 dígitos; na saída, a criança só é entregue mediante conferência do código e registro de quem buscou.</p>
    ${abasHTML}
    <div class="ferramentas">
      <input id="busca-k" placeholder="Buscar criança, responsável ou sala..." value="${esc(st.busca)}">
      <form class="kids-cod-box" id="form-cod-k">
        <input id="cod-rapido-k" inputmode="numeric" maxlength="4" placeholder="Código #123" aria-label="Código para busca rápida">
        <button type="submit" class="btn">📤 Buscar pelo código</button>
      </form>
      <button type="button" class="btn sec" data-acao="kids-lista-papel" title="Plano B se faltar energia/internet">🖨 Folha de papel</button>
      <button type="button" class="btn" data-acao="editar" data-mod="_kid">+ Cadastrar criança</button>
    </div>
    <div class="kpis">
      <div class="kpi dest"><small>Em sala agora</small><b>${presentesAgora.length}</b></div>
      <div class="kpi"><small>Já retiradas hoje</small><b style="color:var(--verde)">${retiradasHoje.length}</b></div>
      ${SALAS_KIDS.map(s => {
        const n = presentesNaSala(s.nome);
        return `<div class="kpi ${n >= s.cap ? 'cheia' : ''}"><small>${esc(s.nome)}</small><b>${n}<span class="cap">/${s.cap}</span></b></div>`;
      }).join('')}
    </div>
    <div class="kids-grid" id="kids"></div>`;

  const desenharHoje = b => {
    const filtro = (b || '').toLowerCase();
    const lista = kids
      .filter(k => !filtro || (k.nome + ' ' + (k.sala || '') + ' ' + quemBusca(k).join(' ')).toLowerCase().includes(filtro))
      .toSorted((a, b2) => {
        const aDentro = presentesAgora.some(x => x.crianca === a.id) ? 0 : 1;
        const bDentro = presentesAgora.some(x => x.crianca === b2.id) ? 0 : 1;
        return aDentro - bDentro || a.nome.localeCompare(b2.nome);
      });

    $('#kids').innerHTML = lista.length ? lista.map(k => {
      const c = presentesAgora.find(x => x.crianca === k.id);
      const fam = tabela('familias').find(f => f.id === k.familia);
      const tel = c?.telefoneEntrega || foneResponsavel(k);
      const auts = c?.autorizadosDia || quemBusca(k).join(', ');
      const id = idadeDe(k.nascimento);

      if (c) {
        const grupoCod = presentesAgora.filter(x => x.codigo === c.codigo);
        const linkComprov = zapComprovanteEntrega(grupoCod);
        const linkChamar = zapChamarPais(c, k);
        return `<div class="kid dentro">
          <div style="display:flex;justify-content:space-between;align-items:start;gap:.4rem">
            <b>${esc(k.nome)}</b>
            <span class="cod">#${esc(c.codigo)}</span>
          </div>
          <small>${esc(c.sala || k.sala || '')}${id != null ? ` · ${id} anos` : ''}${fam ? ' · ' + esc(fam.nome) : ''}</small>
          <small>📥 <b>Entregue às ${esc(c.entrada)}</b> por <b>${esc(c.entreguePor || 'Responsável')}</b></small>
          <small>✅ Podem buscar: <b>${esc(auts || '—')}</b></small>
          ${c.pertences ? `<small>🎒 Pertences: ${esc(c.pertences)}</small>` : ''}
          ${k.alergias ? `<span class="alergia">⚠ ${esc(k.alergias)}</span>` : ''}
          <div class="kid-acoes" style="margin-top:.3rem">
            <button type="button" class="btn" data-acao="kids-checkout" data-id="${esc(c.id)}">📤 Registrar Busca</button>
            <button type="button" class="btn sec" data-acao="kids-etiqueta" data-cod="${esc(c.codigo)}" title="Imprimir etiqueta">🖨</button>
          </div>
          <div class="kid-acoes">
            ${linkComprov ? `<a class="btn peq sec" href="${linkComprov}" target="_blank" rel="noopener" title="Enviar código de busca para o WhatsApp do responsável">📲 Enviar código</a>` : ''}
            ${linkChamar ? `<a class="btn peq sec" href="${linkChamar}" target="_blank" rel="noopener" title="Chamar os pais na sala durante o culto">📣 Chamar pais</a>` : ''}
          </div>
        </div>`;
      }

      const ultimaSaida = retiradasHoje.filter(x => x.crianca === k.id).at(-1);
      const irmaosFora = irmaosDe(k).filter(x => !presentesAgora.some(y => y.crianca === x.id));

      return `<div class="kid">
        <b>${esc(k.nome)}</b>
        <small>${esc(k.sala || 'Sala a definir')}${id != null ? ` · ${id} anos` : ''}${fam ? ' · ' + esc(fam.nome) : ''}${tel ? ' · ' + esc(tel) : ''}</small>
        <small>✅ Autorizados: <b>${esc(quemBusca(k).join(', ') || '— cadastre o responsável')}</b></small>
        ${k.alergias ? `<span class="alergia">⚠ ${esc(k.alergias)}</span>` : ''}
        ${ultimaSaida ? `<small style="color:var(--verde)">✓ Retirada hoje às ${esc(ultimaSaida.saida)} por <b>${esc(ultimaSaida.retirou || 'responsável')}</b> (#${esc(ultimaSaida.codigo)})</small>` : ''}
        <div class="kid-acoes" style="margin-top:auto;padding-top:.3rem">
          <button type="button" class="btn" data-acao="kids-checkin" data-id="${esc(k.id)}">📥 Registrar Entrega</button>
          ${irmaosFora.length > 1 ? `<button type="button" class="btn sec" data-acao="kids-checkin-familia" data-id="${esc(k.id)}" title="${esc(irmaosFora.map(x => x.nome).join(', '))}">👨‍👩‍👧 Família (${irmaosFora.length})</button>` : ''}
        </div>
        <button type="button" class="link" style="text-align:left" data-acao="editar" data-mod="_kid" data-id="${esc(k.id)}">Editar cadastro</button>
      </div>`;
    }).join('') : '<div class="vazio">Nenhuma criança cadastrada ainda. Clique em <b>+ Cadastrar criança</b> para começar.</div>';
  };

  $('#busca-k').oninput = e => { st.busca = e.target.value; desenharHoje(st.busca); };
  $('#form-cod-k')?.addEventListener('submit', e => {
    e.preventDefault();
    buscarPorCodigoRapido();
  });
  desenharHoje(st.busca);
}

registrarAcoes({
  'kids-aba': el => {
    store.estado.kids = store.estado.kids || { busca: '', sala: '', dataHist: hojeISO() };
    store.estado.kids.aba = el.dataset.aba;
    store.rota();
  },
  'kids-hist-todas': () => {
    store.estado.kids = store.estado.kids || { aba: 'historico', busca: '' };
    store.estado.kids.dataHist = '';
    store.rota();
  },
  'kids-relatorio-imp': () => imprimirRelatorioCultinho(store.estado.kids?.dataHist || ''),
  'kids-relatorio-csv': () => exportarCsvCultinho(store.estado.kids?.dataHist || ''),
  'kids-busca-codigo': () => buscarPorCodigoRapido(),
  'kids-lista-papel': () => listaPapelKids(),
  'kids-checkin': el => checkin(el.dataset.id),
  'kids-checkin-familia': el => checkinFamilia(el.dataset.id),
  'kids-checkout': el => checkout(el.dataset.id),
  'kids-etiqueta': el => etiquetaKids(dentroHoje().filter(x => x.codigo === el.dataset.cod).map(x => x.id))
});

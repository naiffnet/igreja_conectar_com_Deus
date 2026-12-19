/* Módulo Secretaria: documentos oficiais, carteirinhas, rol de membros, atas e editais. */
import { novoId, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, dataBR, diasEntre } from '../../../assets/js/shared/utils.js';
import { $, tabela, salvar, nomeDe, pessoa, membrosAtivos, porExtenso, gen, rolDe, direitoVoto, registrarAcoes } from '../core/state.js';
import { imprimir, cabecalho, logoURL, assinaturas, CSS_CERT, CSS_CARTA } from '../core/imprimir.js';
import { dialogo } from '../core/ui.js';

function numeroDoc() {
  const ano = hojeISO().slice(0, 4);
  const n = tabela('documentos').filter(d => (d.numero || '').startsWith(ano)).length + 1;
  return `${ano}/${String(n).padStart(3, '0')}`;
}

function registrarDoc(tipo, pessoaId, dados = {}) {
  const d = { id: novoId(), numero: numeroDoc(), data: hojeISO(), tipo, pessoa: pessoaId, dados };
  tabela('documentos').push(d);
  salvar();
  return d;
}

function htmlDocumento(d) {
  const p = pessoa(d.pessoa) || { nome: d.dados.nome || '' };
  const g = gen(p);
  const x = d.dados;
  const desde = p.membroDesde ? ` desde ${porExtenso(p.membroDesde)}` : '';
  const bat = p.dataBatismo ? `, tendo sido ${g.batizado} nas águas em ${porExtenso(p.dataBatismo)}` : '';
  const local = `<p style="text-align:right">Eldorado do Sul (RS), ${porExtenso(d.data)}.</p>`;
  const carta = (titulo, corpo) => ({
    titulo, css: CSS_CARTA,
    corpo: cabecalho(titulo) + `<div class="carta"><p class="num">Documento nº ${d.numero}</p>${corpo}${local}${assinaturas('Pastor Presidente', 'Secretário(a)')}</div>`
  });

  switch (d.tipo) {
    case 'Carta de transferência':
      return carta('Carta de transferência', `
        <p>${x.destino ? `À <b>${esc(x.destino)}</b>.` : 'À igreja de destino.'}<br>Graça e paz da parte de nosso Senhor Jesus Cristo!</p>
        <p>Declaramos que ${g.irmao} <b>${esc(p.nome)}</b> é membro da Igreja Conectar com Deus${desde}${bat}, e que, até a presente data, encontra-se em plena comunhão conosco.</p>
        <p>A pedido ${g.proprio}, concedemos esta carta de transferência e ${g.o} recomendamos ao vosso cuidado pastoral, rogando que ${g.o} recebam no amor de Cristo. A partir da sua admissão nessa igreja, ${g.ele} deixa de fazer parte do nosso rol de membros.</p>
        ${x.obs ? `<p>${esc(x.obs)}</p>` : ''}<p>Esta carta é válida por 90 dias a partir da data de emissão.</p>`);
    case 'Carta de recomendação':
      return carta('Carta de recomendação', `
        <p>A quem possa interessar.<br>Graça e paz!</p>
        <p>Apresentamos ${g.irmao} <b>${esc(p.nome)}</b>, membro da Igreja Conectar com Deus${desde}, em plena comunhão conosco${x.destino ? `, que estará em <b>${esc(x.destino)}</b>` : ''}.</p>
        <p>Pedimos que ${g.o} recebam no Senhor, como convém aos santos (Romanos 16.2).</p>${x.obs ? `<p>${esc(x.obs)}</p>` : ''}`);
    case 'Declaração de membro':
      return carta('Declaração', `
        <p>Declaramos, ${x.destino ? `para fins de <b>${esc(x.destino)}</b>` : 'para os devidos fins'}, que <b>${esc(p.nome)}</b> é membro da Igreja Conectar com Deus${desde}, com sede na Av. Alvício Heller, 265, Bairro Itaí, Eldorado do Sul (RS)${p.status === 'Ativo' ? ', e está em atividade' : ''}.</p>${x.obs ? `<p>${esc(x.obs)}</p>` : ''}`);
    case 'Certificado de batismo':
      return {
        titulo: d.tipo, css: CSS_CERT,
        corpo: `<div class="cert"><img src="${logoURL()}" alt="">
          <h1>CERTIFICADO DE BATISMO</h1><p>Certificamos que</p><div class="nome">${esc(p.nome)}</div>
          <p>foi ${g.batizado} nas águas em nome do Pai, do Filho e do Espírito Santo, em ${porExtenso(p.dataBatismo)}, na Igreja Conectar com Deus, em Eldorado do Sul (RS), confessando Jesus Cristo como Senhor e Salvador.</p>
          <p><i>"Quem crer e for batizado será salvo." (Marcos 16.16)</i></p>${assinaturas('Pastor Presidente', 'Secretário(a)')}<small>Nº ${d.numero}</small></div>`
      };
    case 'Certificado de membro':
      return {
        titulo: d.tipo, css: CSS_CERT,
        corpo: `<div class="cert"><img src="${logoURL()}" alt="">
          <h1>CERTIFICADO DE MEMBRO</h1><p>Certificamos que</p><div class="nome">${esc(p.nome)}</div>
          <p>foi ${g.admitido} como membro da Igreja Conectar com Deus${p.admissao ? ` por ${esc(p.admissao.toLowerCase())}` : ''}${p.membroDesde ? ` em ${porExtenso(p.membroDesde)}` : ''}, sob o número ${rolDe(p)} do rol de membros.</p>
          <p><i>"Assim, em Cristo, nós, que somos muitos, formamos um só corpo." (Romanos 12.5)</i></p>${assinaturas('Pastor Presidente', 'Secretário(a)')}<small>Nº ${d.numero}</small></div>`
      };
    case 'Certificado da Escola':
      return {
        titulo: d.tipo, css: CSS_CERT,
        corpo: `<div class="cert"><img src="${logoURL()}" alt="">
          <h1>CERTIFICADO</h1><p>Certificamos que</p><div class="nome">${esc(p.nome)}</div>
          <p>concluiu o <b>${esc(x.modulo || '')}</b> da Escola Fundamentados no Propósito, da Igreja Conectar com Deus${x.inicio ? `, iniciado em ${dataBR(x.inicio)}` : ''}${x.frequencia ? `, com ${esc(x.frequencia)}% de frequência` : ''}.</p>
          ${assinaturas('Pastor Presidente', x.professor ? esc(x.professor) + '<br>Professor(a)' : 'Professor(a)')}<small>Nº ${d.numero}</small></div>`
      };
  }
}

function carteirinhas(lista) {
  const ano = +hojeISO().slice(0, 4);
  imprimir('Carteiras de membro', `<div class="grade-cart">${lista.map(p => `<div class="cart">
      <div class="topo"><img src="${logoURL()}" alt=""><div><b>IGREJA CONECTAR COM DEUS</b><span>Eldorado do Sul – RS</span></div></div>
      <div class="corpo"><div class="foto">foto<br>3×4</div><div><small>CARTEIRA DE MEMBRO</small><b class="nm">${esc(p.nome)}</b>
        <span>Rol nº <b>${rolDe(p)}</b>${p.membroDesde ? ` · Membro desde ${dataBR(p.membroDesde)}` : ''}</span>
        ${p.dataBatismo ? `<span>Batismo: ${dataBR(p.dataBatismo)}</span>` : ''}<span>Válida até 31/12/${ano + 1}</span></div></div>
      <div class="pe">Pastor Presidente</div></div>`).join('')}</div>`,
    `.grade-cart{display:grid;grid-template-columns:repeat(2,86mm);gap:6mm}
     .cart{width:86mm;height:54mm;border:1px solid #9cc;border-radius:3mm;padding:3mm;box-sizing:border-box;display:flex;flex-direction:column;page-break-inside:avoid;font-size:9px;background:linear-gradient(135deg,#fff 60%,#e3f4f3)}
     .cart .topo{display:flex;gap:2mm;align-items:center;border-bottom:1.5px solid #18a39b;padding-bottom:1.5mm} .cart .topo img{height:9mm}
     .cart .topo b{display:block;font-size:10px;color:#127c76} .cart .corpo{display:flex;gap:3mm;margin-top:2mm;flex:1}
     .cart .foto{width:19mm;height:24mm;border:1px dashed #999;display:grid;place-items:center;text-align:center;color:#999;flex:none}
     .cart .corpo span{display:block} .cart .nm{display:block;font-size:12px;margin:.5mm 0 1mm} .cart small{color:#127c76;font-weight:700;letter-spacing:1px}
     .cart .pe{border-top:1px solid #333;width:40mm;margin-left:auto;text-align:center;font-size:7px}`);
}

export function renderDocumentos() {
  const docs = tabela('documentos').toReversed();
  const mem = membrosAtivos().length;
  $('#conteudo').innerHTML = `<p class="desc-mod">Documentos oficiais da Secretaria, prontos para imprimir ou salvar em PDF. Cada documento recebe um número e fica registrado aqui (Estatuto, art. 27 § 3º: o Secretário mantém o rol de membros, os livros e a correspondência oficial).</p>
    <div class="paineis docs">
      <div class="painel"><h3>🪪 Carteira de membro</h3><p class="desc-mod">Tamanho de cartão (8,6 × 5,4 cm), com espaço para foto 3×4.</p>
        <p><button type="button" class="btn" data-acao="emitir" data-qual="carteira">Uma pessoa</button> <button type="button" class="btn sec" data-acao="emitir" data-qual="carteiras">Todos os membros (${mem})</button></p></div>
      <div class="painel"><h3>🎓 Certificados</h3><p class="desc-mod">Batismo, membro e conclusão de módulo da Escola.</p>
        <p><button type="button" class="btn" data-acao="emitir" data-qual="certificado">Emitir certificado</button></p></div>
      <div class="painel"><h3>✉️ Cartas e declarações</h3><p class="desc-mod">Transferência, recomendação e declaração de membro.</p>
        <p><button type="button" class="btn" data-acao="emitir" data-qual="carta">Emitir carta</button></p></div>
      <div class="painel"><h3>📒 Rol de membros</h3><p class="desc-mod">Livro com todos os membros ativos, número, admissão e batismo.</p>
        <p><button type="button" class="btn sec" data-acao="imprimir-rol">Imprimir rol</button></p></div>
    </div>
    <div class="caixa" style="margin-top:1rem"><div class="tabela-wrap" tabindex="0" role="region" aria-label="Documentos emitidos">${docs.length ? `<table><thead><tr><th>Nº</th><th>Data</th><th>Documento</th><th>Pessoa</th><th></th></tr></thead><tbody>
      ${docs.map(d => `<tr><td>${d.numero}</td><td>${dataBR(d.data)}</td><td>${esc(d.tipo)}${d.dados.destino ? ` <small style="color:var(--muted)">· ${esc(d.dados.destino)}</small>` : ''}</td><td>${esc(nomeDe('pessoas', d.pessoa))}</td>
        <td class="acoes"><button type="button" class="btn peq sec" data-acao="reimprimir" data-id="${esc(d.id)}">🖨 Reimprimir</button></td></tr>`).join('')}</tbody></table>
      <div class="rodape-tab">${docs.length} documento(s) emitido(s)</div>` : '<div class="vazio">Nenhum documento emitido ainda.</div>'}</div></div>`;
}

function reimprimir(id) {
  const doc = tabela('documentos').find(d => d.id === id);
  if (!doc) return;
  const h = htmlDocumento(doc);
  imprimir(h.titulo, h.corpo, h.css);
}

function emitir(qual) {
  const campoMembro = {
    k: 'pessoa', l: 'Membro', t: 'select', req: 1, largo: 1,
    op: () => membrosAtivos().toSorted((a, b) => a.nome.localeCompare(b.nome)).map(p => ({ v: p.id, t: p.nome }))
  };
  const semMembros = () => { if (!membrosAtivos().length) { alert('Nenhum membro ativo cadastrado (tipo Membro, status Ativo).'); return true; } };
  if (qual === 'carteiras') { if (!semMembros()) carteirinhas(membrosAtivos().toSorted((a, b) => a.nome.localeCompare(b.nome))); return; }
  if (qual === 'carteira') {
    if (semMembros()) return;
    return dialogo('Carteira de membro', [campoMembro], {}, o => { carteirinhas([pessoa(o.pessoa)]); });
  }
  if (qual === 'carta') {
    if (semMembros()) return;
    return dialogo('Carta ou declaração', [
      { k: 'tipo', l: 'Documento', t: 'select', op: ['Carta de transferência', 'Carta de recomendação', 'Declaração de membro'], largo: 1 }, campoMembro,
      { k: 'destino', l: 'Igreja de destino / lugar / finalidade', largo: 1, ph: 'ex.: Igreja Batista Central de Canoas' },
      { k: 'obs', l: 'Texto adicional (opcional)', t: 'textarea', largo: 1 },
      { k: 'transferir', l: 'Na carta de transferência: marcar a pessoa como Transferida', t: 'select', op: ['Não', 'Sim'], largo: 1 }
    ], {}, o => {
      const p = pessoa(o.pessoa);
      const d = registrarDoc(o.tipo, o.pessoa, { destino: o.destino, obs: o.obs });
      if (o.tipo === 'Carta de transferência' && o.transferir === 'Sim') {
        p.status = 'Transferido';
        p.obs = `${p.obs ? p.obs + '\n' : ''}Transferido(a) para ${o.destino || 'outra igreja'} em ${dataBR(hojeISO())} (carta nº ${d.numero}).`;
      }
      reimprimir(d.id);
    }, '<p class="desc-mod" style="margin:0">Confira os dados do cadastro (sexo, membro desde, batismo): eles entram no texto da carta.</p>');
  }
  if (qual === 'certificado') {
    const concl = tabela('matriculas').filter(m => m.situacao === 'Concluído');
    return dialogo('Certificado', [
      { k: 'tipo', l: 'Certificado', t: 'select', op: ['Certificado de batismo', 'Certificado de membro', 'Certificado da Escola'], largo: 1 },
      { k: 'pessoa', l: 'Pessoa (batismo ou membro)', t: 'select', ref: 'pessoas', vazio: 1, largo: 1 },
      { k: 'matricula', l: 'Aluno e módulo concluído (Escola)', t: 'select', vazio: 1, largo: 1,
        op: () => concl.map(m => ({ v: m.id, t: `${nomeDe('pessoas', m.aluno)} – ${(tabela('turmas').find(t => t.id === m.turma)?.modulo || '').split(' –')[0]}` })) }
    ], {}, o => {
      let d;
      if (o.tipo === 'Certificado da Escola') {
        const m = concl.find(x => x.id === o.matricula);
        if (!m) { alert('Escolha o aluno e o módulo concluído. Só aparecem matrículas com situação "Concluído".'); return false; }
        const t = tabela('turmas').find(x => x.id === m.turma) || {};
        d = registrarDoc(o.tipo, m.aluno, { modulo: t.modulo, inicio: t.inicio, frequencia: m.frequencia, professor: nomeDe('pessoas', t.professor) });
      } else {
        const p = pessoa(o.pessoa);
        if (!p) { alert('Escolha a pessoa.'); return false; }
        if (o.tipo === 'Certificado de batismo' && !p.dataBatismo) { alert(`Preencha a data do batismo no cadastro de ${p.nome} antes de emitir o certificado.`); return false; }
        if (o.tipo === 'Certificado de membro' && p.tipo !== 'Membro') { alert(`${p.nome} não está cadastrado(a) como Membro.`); return false; }
        d = registrarDoc(o.tipo, p.id);
      }
      reimprimir(d.id);
    });
  }
}

function imprimirRol() {
  const ms = membrosAtivos();
  ms.filter(p => !p.rol).toSorted((a, b) => (a.membroDesde || '9').localeCompare(b.membroDesde || '9')).forEach(rolDe);
  const dv = direitoVoto();
  imprimir('Rol de membros', cabecalho('Rol de membros', `posição em ${dataBR(hojeISO())}`) + `
    <table><thead><tr><th>Nº</th><th>Nome</th><th>Nascimento</th><th>Membro desde</th><th>Admissão</th><th>Batismo</th><th>Vota?</th></tr></thead><tbody>
    ${ms.toSorted((a, b) => a.rol - b.rol).map(p => `<tr><td>${p.rol}</td><td>${esc(p.nome)}</td><td>${dataBR(p.nascimento)}</td><td>${dataBR(p.membroDesde)}</td>
      <td>${esc(p.admissao || '')}</td><td>${dataBR(p.dataBatismo)}</td><td>${dv.aptos.includes(p) ? 'Sim' : dv.semDados.includes(p) ? '?' : 'Não'}</td></tr>`).join('')}</tbody></table>
    <p class="sub">Total: ${ms.length} membro(s) ativo(s). "Vota?" segue o art. 11 do Estatuto (18 anos e 6 meses como membro); "?" = falta data de nascimento ou de admissão.</p>
    ${assinaturas('Secretário(a)', 'Pastor Presidente')}`);
}

export function renderTopoAtas(el) {
  const dv = direitoVoto();
  el.innerHTML = `<div class="paineis alertas"><div class="painel"><h3>🗳️ Quórum hoje (Estatuto, arts. 11 e 23)</h3>
    <ul class="lista-p"><li><span>Membros com direito a voto</span><b>${dv.aptos.length}</b></li>
      <li><span>Maioria absoluta (1ª chamada)</span><b>${dv.aptos.length ? dv.maioria : '—'}</b></li>
      <li><span>2ª chamada (30 min depois)</span><b>qualquer número</b></li></ul>
    ${dv.semDados.length ? `<p class="desc-mod" style="margin:.5rem 0 0">⚠ ${dv.semDados.length} membro(s) sem data de nascimento ou "membro desde": ${dv.semDados.slice(0, 5).map(p => `<button type="button" class="link" data-acao="ficha" data-id="${esc(p.id)}">${esc(p.nome)}</button>`).join(', ')}${dv.semDados.length > 5 ? '…' : ''}. Complete o cadastro para o quórum ficar certo.</p>` : ''}
    <p class="desc-mod" style="margin:.5rem 0 0">Reforma do estatuto, Declaração de Fé, imóveis e dissolução têm quórum especial (arts. 7, 41, 45 e 46).</p></div></div>`;
}

export function validarAta(n) {
  if (!n.tipo?.startsWith('Assembleia')) return;
  const av = [];
  const dv = direitoVoto(n.data);
  if (!n.convocadaEm) av.push('Falta a data em que o edital foi publicado.');
  else if (diasEntre(n.convocadaEm, n.data) < 10) av.push(`O edital foi publicado só ${diasEntre(n.convocadaEm, n.data)} dia(s) antes. O Estatuto pede pelo menos 10 dias (art. 23 § 1º).`);
  if (n.chamada === '1ª chamada' && n.presentes && +n.presentes < dv.maioria) {
    av.push(`Em 1ª chamada são necessários ${dv.maioria} membros com direito a voto (maioria absoluta de ${dv.aptos.length}); com ${n.presentes} presentes a Assembleia só se instala em 2ª chamada.`);
  }
  return av.length ? { aviso: av.join('\n') } : null;
}

const itensPauta = t => (t || '').split('\n').map(s => s.replace(/^\s*\d+[.)-]?\s*/, '').trim()).filter(Boolean);

function imprimirAta(id) {
  const a = tabela('atas').find(x => x.id === id);
  if (!a) return;
  const ano = (a.data || '').slice(0, 4);
  const sec = nomeDe('pessoas', a.secretario);
  imprimir(`Ata ${a.numero}/${ano}`, `<div style="text-align:center"><img src="${logoURL()}" style="height:50px" alt=""><h1>ATA Nº ${esc(a.numero || '___')}/${ano} – ${esc((a.tipo || '').toUpperCase())}</h1>
    <p class="sub">IGREJA CONECTAR COM DEUS · Eldorado do Sul – RS</p></div>
    <p style="text-align:justify;line-height:1.9;font-size:14px">Aos ${porExtenso(a.data)}${a.hora ? `, às ${a.hora.replace(':', 'h')}` : ''}, ${a.local ? `na ${esc(a.local)}` : 'na sede da Igreja'},
    reuniram-se${a.chamada ? ` em ${a.chamada}` : ''}${a.presentes ? ` ${esc(a.presentes)} membros` : ''} da Igreja Conectar com Deus${a.tipo?.startsWith('Assembleia') ? `, convocados por edital publicado em ${dataBR(a.convocadaEm) || '___/___/____'}` : ''},
    sob a presidência de ${esc(nomeDe('pessoas', a.presidente)) || '______________________'}, secretariada por ${esc(sec) || '______________________'}.
    ${itensPauta(a.pauta).length ? `A pauta foi a seguinte: ${itensPauta(a.pauta).map((p, i) => `${i + 1}) ${esc(p)}`).join('; ')}.` : ''}
    ${a.deliberacoes ? esc(a.deliberacoes).replace(/\n/g, ' ') : ''}
    Nada mais havendo a tratar, eu, ${esc(sec) || '______________________'}, que secretariei a reunião, lavrei a presente ata, que, lida e aprovada, vai assinada por mim e pelo presidente.</p>
    ${assinaturas('Presidente', 'Secretário(a)')}${a.tipo?.startsWith('Assembleia') ? '<p class="sub" style="margin-top:20px">Anexo: lista de presença assinada pelos membros.</p>' : ''}`,
    'h1{font-size:16px;margin-top:6px}');
}

function imprimirEdital(id) {
  const a = tabela('atas').find(x => x.id === id);
  if (!a) return;
  const pauta = itensPauta(a.pauta);
  if (!a.hora) return alert('Preencha a hora da 1ª chamada antes de imprimir o edital.');
  if (/estatuto|declara(ção|cao) de f[ée]|im[óo]ve|dissolu/i.test(a.pauta || '')
      && !confirm('A pauta tem assunto com quórum especial (estatuto, Declaração de Fé, imóveis ou dissolução). Confira os arts. 7, 41, 45 e 46: o horário da 2ª chamada e o quórum podem ser outros. Imprimir assim mesmo?')) return;
  const [h, m] = a.hora.split(':').map(Number);
  const seg = new Date(2000, 0, 1, h, m + 30).toTimeString().slice(0, 5);
  imprimir('Edital de convocação', cabecalho('Edital de convocação') + `
    <h2 style="text-align:center;font-size:16px">${esc((a.tipo || '').toUpperCase())}</h2>
    <p style="text-align:justify;line-height:1.9;font-size:14px">O Pastor Presidente da Igreja Conectar com Deus, com base no Estatuto (arts. 22 e 23), convoca os membros com direito a voto para a <b>${esc(a.tipo)}</b>,
    a realizar-se em <b>${porExtenso(a.data)}</b>, ${a.local ? `na ${esc(a.local)}` : 'na sede da Igreja'}, às <b>${a.hora.replace(':', 'h')}</b> em primeira chamada, com a presença da maioria absoluta dos membros com direito a voto,
    ou às <b>${seg.replace(':', 'h')}</b> em segunda chamada, com qualquer número, para tratar da seguinte pauta:</p>
    <ol style="font-size:14px;line-height:1.8">${pauta.map(p => `<li>${esc(p)}</li>`).join('') || '<li>__________________________</li>'}</ol>
    <p style="font-size:13px">Têm direito a voto os membros efetivos com 18 anos ou mais e pelo menos 6 meses como membro (art. 11).</p>
    <p style="text-align:right">Eldorado do Sul (RS), ${porExtenso(a.convocadaEm || hojeISO())}.</p>${assinaturas('Pastor Presidente')}`);
}

function listaAssembleia(id) {
  const a = tabela('atas').find(x => x.id === id);
  if (!a) return;
  const dv = direitoVoto(a.data);
  imprimir('Lista de presença', cabecalho('Lista de presença', `${a.tipo} · ${dataBR(a.data)}`) + `
    <p class="sub">${dv.aptos.length} membros com direito a voto · maioria absoluta para a 1ª chamada: <b>${dv.maioria}</b></p>
    <table><thead><tr><th style="width:5%">Nº</th><th>Nome</th><th style="width:45%">Assinatura</th></tr></thead><tbody>
    ${dv.aptos.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.nome)}</td><td style="height:26px"></td></tr>`).join('')}
    ${dv.semDados.map(p => `<tr><td>?</td><td>${esc(p.nome)} <small>(conferir direito a voto)</small></td><td style="height:26px"></td></tr>`).join('')}</tbody></table>
    ${assinaturas('Secretário(a)')}`);
}

registrarAcoes({
  emitir: el => emitir(el.dataset.qual),
  reimprimir: el => reimprimir(el.dataset.id),
  'imprimir-rol': () => imprimirRol(),
  'imprimir-ata': el => imprimirAta(el.dataset.id),
  'imprimir-edital': el => imprimirEdital(el.dataset.id),
  'lista-assembleia': el => listaAssembleia(el.dataset.id)
});

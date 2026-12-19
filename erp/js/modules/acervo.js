/* Acervo de Ensino: biblioteca universal de materiais da Conectar. */
import { MINISTERIOS_BASE, MODULOS_ESCOLA, novoId } from '../../../assets/js/shared/dados.js';
import { esc, seguroUrl, sanitizarJson } from '../../../assets/js/shared/utils.js';
import { Nuvem } from '../core/nuvem.js';
import { $, store, PERFIS, tabela, salvar, registrarAcoes } from '../core/state.js';
import { abrirFicha } from '../core/ui.js';
import { imprimir, cabecalho } from '../core/imprimir.js';
import { acervoDocumentosBase } from './acervo-base.js';

export const ACERVO_TIPOS = ['Propósito e processo', 'Manual do líder', 'Manual do professor', 'Apostila do aluno',
  'Lição / aula', 'Roteiro de GC', 'Plano de encontros', 'Treinamento', 'Procedimento',
  'Cuidado e segurança', 'Funções e escalas', 'Modelo / formulário', 'Outro'];
export const ACERVO_PUBLICOS = ['Líderes', 'Professores', 'Alunos', 'Toda a liderança'];

export const ACERVO_AREAS = [
  {
    k: 'escola', nome: 'Escola Fundamentados no Propósito', icone: '🎓',
    desc: 'Os cinco módulos do seminário: ementa, apostila, manual do professor e aulas.',
    colecoes: MODULOS_ESCOLA.map((m, i) => `Módulo ${i + 1} – ${m.split(' –')[0]}`),
    esperados: ['Propósito e processo', 'Manual do professor', 'Apostila do aluno', 'Lição / aula']
  },
  {
    k: 'faixas', nome: 'Faixas etárias e movimentos', icone: '🌱',
    desc: 'O que ensinar e como conduzir cada idade, do Berçário à Melhor idade.',
    colecoes: ['Berçário', 'Maternal', 'Kids', 'Juniores', 'Expedição 2:52', 'Adolescentes', 'Jovens', 'Adultos e famílias', 'Casais', 'Melhor idade'],
    esperados: ['Propósito e processo', 'Manual do líder', 'Plano de encontros', 'Cuidado e segurança']
  },
  {
    k: 'ministerios', nome: 'Ministérios', icone: '🎯',
    desc: 'Propósito, funções, treinamento de voluntários e manual de cada ministério.',
    colecoes: MINISTERIOS_BASE.map(m => m.nome),
    esperados: ['Propósito e processo', 'Manual do líder', 'Treinamento', 'Funções e escalas']
  },
  {
    k: 'gcs', nome: "GC's – Grupos de Conexão", icone: '🏠',
    desc: 'Visão dos GCs, o ano completo de encontros (Família, Adolescentes e Jovens, Adultos) e formação de líderes.',
    colecoes: ['Visão dos GCs', 'GC com Família – Ano 1', 'GC Adolescentes e Jovens – Ano 1', 'GC Adultos – Ano 1', 'Roteiros de estudo', 'Formação de líderes de GC', 'Multiplicação'],
    esperados: ['Propósito e processo', 'Roteiro de GC', 'Manual do líder']
  },
  {
    k: 'processos', nome: 'Processos da igreja', icone: '🔁',
    desc: 'Como e por que fazemos cada ação da igreja, passo a passo. Lista inicial para a liderança ajustar.',
    colecoes: ['Acolhimento e consolidação', 'Cultos', 'Batismo', 'Santa Ceia', 'Apresentação de crianças',
      'Casamento', 'Membresia e transferência', 'Aconselhamento e visitas', 'Assembleias'],
    esperados: ['Propósito e processo', 'Procedimento', 'Modelo / formulário']
  },
  {
    k: 'lideranca', nome: 'Visão e formação de líderes', icone: '🧭',
    desc: 'Visão, credo e valores da Conectar, formação e cuidado de quem lidera.',
    colecoes: ['Visão, missão e valores', 'Credo e doutrina', 'Formação de líderes', 'Ética, cuidado e proteção'],
    esperados: ['Propósito e processo', 'Treinamento']
  }
];
const ACERVO_AREA = Object.fromEntries(ACERVO_AREAS.map(a => [a.k, a]));
const ACERVO_STATUS_COR = { 'Rascunho': 'azul', 'Em revisão': 'amarelo', 'Aprovado': 'verde', 'Arquivado': 'vermelho' };
const ACERVO_CAMPOS = ['area', 'colecao', 'tipo', 'titulo', 'resumo', 'proposito', 'base_biblica', 'processo', 'conteudo', 'publico', 'ordem', 'status', 'nota_revisao'];
const ACERVO_MAX_MB = 50;

const acervoEscritor = () => ['pastor', 'secretaria', 'lider', 'gc'].includes(store.perfil);
const acervoPastor = () => store.perfil === 'pastor';
const acervoEu = () => store.usuario?.user_id || 'demo-' + store.perfil;
const acervoPodeVer = i => acervoPastor() || i.status === 'Aprovado' || i.autor === acervoEu();
const acervoPodeEditar = i => acervoPastor() || (acervoEscritor() && i.autor === acervoEu() && ['Rascunho', 'Em revisão'].includes(i.status));

const AcervoDados = {
  async listar() {
    if (!Nuvem.ativa) return tabela('acervo').filter(acervoPodeVer);
    const { data, error } = await Nuvem.sb.from('acervo_itens').select('*');
    if (error) throw error;
    return data;
  },
  async gravar(item) {
    const campos = Object.fromEntries(ACERVO_CAMPOS.filter(k => k in item).map(k => [k, item[k]]));
    if (!Nuvem.ativa) {
      const agora = new Date().toISOString();
      let r = item.id && tabela('acervo').find(x => x.id === item.id);
      if (campos.status === 'Aprovado' && !acervoPastor()) throw new Error('Só o pastor pode aprovar materiais do acervo.');
      if (r) {
        const mudou = ['titulo', 'resumo', 'proposito', 'base_biblica', 'processo', 'conteudo'].some(k => k in campos && campos[k] !== r[k]);
        if (r.status === 'Aprovado' && mudou) r.versao = (r.versao || 1) + 1;
        if (campos.status === 'Aprovado' && r.status !== 'Aprovado') r.aprovado_em = agora;
        Object.assign(r, campos, { atualizado_em: agora });
      } else {
        r = {
          id: novoId(), versao: 1, autor: acervoEu(), autor_nome: PERFIS[store.perfil].nome, criado_em: agora, atualizado_em: agora,
          nota_revisao: '', ...campos, ...(campos.status === 'Aprovado' ? { aprovado_em: agora } : {})
        };
        tabela('acervo').push(r);
      }
      salvar();
      return r;
    }
    const q = item.id
      ? Nuvem.sb.from('acervo_itens').update(campos).eq('id', item.id)
      : Nuvem.sb.from('acervo_itens').insert(campos);
    const { data, error } = await q.select().single();
    if (error) throw error;
    return data;
  },
  async gravarVarios(lista) {
    if (!Nuvem.ativa) {
      const agora = new Date().toISOString();
      lista.forEach(c => tabela('acervo').push({
        id: novoId(), versao: 1, autor: acervoEu(), autor_nome: PERFIS[store.perfil].nome,
        criado_em: agora, atualizado_em: agora, nota_revisao: '', ...c
      }));
      salvar();
      return;
    }
    const { error } = await Nuvem.sb.from('acervo_itens').insert(lista);
    if (error) throw error;
  },
  async importar(pacote) {
    const limpos = pacote.itens.map(i => Object.fromEntries(ACERVO_CAMPOS.filter(k => k in i).map(k => [k, i[k]])));
    if (!Nuvem.ativa) {
      store.db.acervo = tabela('acervo').filter(i => !pacote.substituir.some(s => s.area === i.area && s.colecao === i.colecao));
      return this.gravarVarios(limpos);
    }
    for (const s of pacote.substituir) {
      const { error } = await Nuvem.sb.from('acervo_itens').delete().eq('area', s.area).eq('colecao', s.colecao);
      if (error) throw error;
    }
    for (let i = 0; i < limpos.length; i += 40) {
      const { error } = await Nuvem.sb.from('acervo_itens').insert(limpos.slice(i, i + 40));
      if (error) throw error;
    }
  },
  async excluir(id) {
    if (!Nuvem.ativa) {
      store.db.acervo = tabela('acervo').filter(x => x.id !== id);
      store.db.acervoAnexos = tabela('acervoAnexos').filter(a => a.item !== id);
      salvar();
      return;
    }
    const arqs = (await this.anexos(id)).filter(a => a.tipo === 'arquivo').map(a => a.caminho);
    if (arqs.length) await Nuvem.sb.storage.from('acervo').remove(arqs);
    const { error } = await Nuvem.sb.from('acervo_itens').delete().eq('id', id);
    if (error) throw error;
  },
  async anexos(id) {
    if (!Nuvem.ativa) return tabela('acervoAnexos').filter(a => a.item === id);
    const { data, error } = await Nuvem.sb.from('acervo_anexos').select('*').eq('item', id).order('criado_em');
    if (error) throw error;
    return data;
  },
  async link(id, nome, url) {
    if (!Nuvem.ativa) { tabela('acervoAnexos').push({ id: novoId(), item: id, nome, tipo: 'link', url }); salvar(); return; }
    const { error } = await Nuvem.sb.from('acervo_anexos').insert({ item: id, nome, tipo: 'link', url });
    if (error) throw error;
  },
  async arquivo(id, f) {
    if (!Nuvem.ativa) throw new Error('No modo demonstração só é possível anexar links.');
    const limpo = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').slice(-80);
    const caminho = `${id}/${Date.now().toString(36)}-${limpo}`;
    const up = await Nuvem.sb.storage.from('acervo').upload(caminho, f, { contentType: f.type || undefined });
    if (up.error) throw up.error;
    const { error } = await Nuvem.sb.from('acervo_anexos').insert({ item: id, nome: f.name, tipo: 'arquivo', caminho, tamanho: f.size });
    if (error) { await Nuvem.sb.storage.from('acervo').remove([caminho]); throw error; }
  },
  async abrir(a) {
    if (a.tipo === 'link') {
      const urlSegura = seguroUrl(a.url);
      if (!urlSegura) throw new Error('Link inválido ou não permitido.');
      return window.open(urlSegura, '_blank', 'noopener,noreferrer');
    }
    const janela = window.open('', '_blank');
    const { data, error } = await Nuvem.sb.storage.from('acervo').createSignedUrl(a.caminho, 600);
    if (error) { janela?.close(); throw error; }
    if (janela) { janela.opener = null; janela.location = data.signedUrl; } else location.href = data.signedUrl;
  },
  async removerAnexo(a) {
    if (!Nuvem.ativa) { store.db.acervoAnexos = tabela('acervoAnexos').filter(x => x.id !== a.id); salvar(); return; }
    if (a.tipo === 'arquivo') { const r = await Nuvem.sb.storage.from('acervo').remove([a.caminho]); if (r.error) throw r.error; }
    const { error } = await Nuvem.sb.from('acervo_anexos').delete().eq('id', a.id);
    if (error) throw error;
  },
  async versoes(id) {
    if (!Nuvem.ativa) return [];
    const { data, error } = await Nuvem.sb.from('acervo_versoes').select('versao,quando,dados').eq('item', id).order('versao', { ascending: false });
    if (error) throw error;
    return data;
  }
};

function acervoErro(e) {
  console.error(e);
  const t = (e?.message || '') + ' ' + (e?.code || '');
  if (/acervo_itens|relation .* does not exist|PGRST205|42P01/i.test(t)) {
    return 'O banco do Acervo ainda não foi criado. O pastor precisa rodar o arquivo supabase/acervo.sql no Supabase (SQL Editor).';
  }
  if (/row-level security|permission|42501|PGRST116|Só o pastor/i.test(t)) {
    return 'Seu perfil não tem permissão para esta ação no acervo.' + (/Só o pastor/.test(t) ? ' Só o pastor aprova materiais.' : '');
  }
  if (/exceeded|too large|413/i.test(t)) return `Arquivo grande demais. O limite é ${ACERVO_MAX_MB} MB por arquivo.`;
  return 'Não foi possível concluir: ' + (e?.message || e);
}

function acervoFormatar(txt) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\W)_(.+?)_(?=\W|$)/g, '$1<i>$2</i>');
  const out = [];
  let lista = null;
  let par = [];
  const fechaPar = () => { if (par.length) { out.push(`<p>${par.map(inline).join('<br>')}</p>`); par = []; } };
  const fechaLista = () => { if (lista) { out.push(`<${lista.t}>${lista.itens.map(i => `<li>${inline(i)}</li>`).join('')}</${lista.t}>`); lista = null; } };
  for (const bruta of String(txt || '').split(/\r?\n/)) {
    const l = bruta.trimEnd();
    let m;
    if (!l.trim()) { fechaPar(); fechaLista(); continue; }
    if ((m = l.match(/^(#{1,3})\s+(.*)/))) { fechaPar(); fechaLista(); out.push(`<h${m[1].length + 3}>${inline(m[2])}</h${m[1].length + 3}>`); continue; }
    if ((m = l.match(/^\s*>\s?(.*)/))) { fechaPar(); fechaLista(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); continue; }
    if ((m = l.match(/^\s*[-*•]\s+(.*)/)) || (m = l.match(/^\s*\d+[.)]\s+(.*)/))) {
      const t = /^\s*\d/.test(l) ? 'ol' : 'ul';
      fechaPar();
      if (lista && lista.t !== t) fechaLista();
      (lista = lista || { t, itens: [] }).itens.push(m[1]);
      continue;
    }
    fechaLista();
    par.push(l);
  }
  fechaPar();
  fechaLista();
  return out.join('');
}

const ac = store.ac;
const acTexto = i => [i.titulo, i.resumo, i.colecao, i.tipo, i.proposito, i.base_biblica, i.processo, i.conteudo].join(' ').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const acOrdenar = l => l.toSorted((a, b) => (a.ordem || 0) - (b.ordem || 0) || ACERVO_TIPOS.indexOf(a.tipo) - ACERVO_TIPOS.indexOf(b.tipo) || a.titulo.localeCompare(b.titulo));
const acTag = s => `<span class="tag ${ACERVO_STATUS_COR[s] || ''}">${esc(s)}</span>`;
const acVisiveis = () => ac.itens.filter(i => i.status !== 'Arquivado' || acervoPastor());
function acColecoes(area) {
  const a = ACERVO_AREA[area];
  const extras = [...new Set(ac.itens.filter(i => i.area === area).map(i => i.colecao))].filter(c => !a.colecoes.includes(c));
  return [...a.colecoes, ...extras.toSorted()];
}

export async function renderAcervo() {
  $('#conteudo').innerHTML = '<p class="desc-mod">Carregando o acervo…</p>';
  $('#conteudo').onclick = acClique;
  try { ac.itens = await AcervoDados.listar(); ac.erro = ''; }
  catch (e) { ac.itens = []; ac.erro = acervoErro(e); }
  acDesenhar();
}

export function abrirAcervo(area, col) {
  Object.assign(ac, { v: col ? 'colecao' : 'area', area, col: col || null });
  location.hash = 'acervo';
}

async function acRecarregar() {
  try { ac.itens = await AcervoDados.listar(); } catch (e) { alert(acervoErro(e)); }
  acDesenhar();
}

function acIr(v, o = {}) {
  Object.assign(ac, { v }, o);
  acDesenhar();
  window.scrollTo(0, 0);
}

function acDesenhar() {
  if (location.hash.slice(1) !== 'acervo') return;
  const el = $('#conteudo');
  if (ac.erro) { el.innerHTML = `<div class="painel atencao"><h3>Acervo indisponível</h3><p>${esc(ac.erro)}</p></div>`; return; }
  el.innerHTML = ({ inicio: acInicio, area: acArea, colecao: acColecao, item: acItem, editar: acEditor })[ac.v]?.() || acInicio();
  if (ac.v === 'inicio' && $('#ac-importar')) $('#ac-importar').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) acImportar(f); };
  if (ac.v === 'inicio') { const b = $('#ac-busca'); b.oninput = () => { ac.busca = b.value; $('#ac-result').innerHTML = acResultados(); }; }
  if (ac.v === 'item') acCarregarAnexos();
  if (ac.v === 'editar') acPrepararEditor();
}

const acTrilha = partes => `<nav class="ac-trilha"><button type="button" class="link" data-ac="inicio">📘 Acervo</button>${partes.map(p => ` <span>›</span> ${p}`).join('')}</nav>`;

function acInicio() {
  const vis = acVisiveis();
  const aprov = vis.filter(i => i.status === 'Aprovado');
  const revisar = acervoPastor() ? vis.filter(i => i.status === 'Em revisão') : [];
  const meus = vis.filter(i => i.autor === acervoEu() && i.status !== 'Aprovado');
  const linhaItem = i => `<li><button type="button" class="link" data-ac="item" data-id="${i.id}">${esc(i.titulo)}</button>
      <small>${esc(ACERVO_AREA[i.area]?.nome || '')} · ${esc(i.colecao)}</small> ${acTag(i.status)}</li>`;
  return `
    <p class="desc-mod">Biblioteca de ensino da Conectar: o propósito, o processo e o material de cada coisa que fazemos.
      Serve a sede e todas as congregações. ${acervoEscritor() ? 'Você pode escrever materiais; o pastor revisa e publica.' : ''}</p>
    <div class="ferramentas">
      <input id="ac-busca" placeholder="Buscar em todo o acervo (título, assunto, texto)..." value="${esc(ac.busca)}">
      ${acervoEscritor() ? '<button type="button" class="btn" data-ac="novo">+ Novo material</button>' : ''}
    </div>
    <div id="ac-result">${acResultados()}</div>
    ${acBlocoBase()}${acBlocoImportar()}
    ${revisar.length ? `<div class="painel atencao ac-bloco"><h3>📝 Para revisar (${revisar.length})</h3><ul class="lista-p ac-lista">${revisar.map(linhaItem).join('')}</ul></div>` : ''}
    ${meus.length ? `<div class="painel ac-bloco"><h3>✏️ Meus materiais em andamento (${meus.length})</h3><ul class="lista-p ac-lista">${meus.map(linhaItem).join('')}</ul></div>` : ''}
    <div class="ac-areas">
      ${ACERVO_AREAS.map(a => {
        const n = aprov.filter(i => i.area === a.k).length;
        const cols = acColecoes(a.k).length;
        return `<button type="button" class="ac-area" data-ac="area" data-area="${a.k}"><span class="ac-ic">${a.icone}</span>
          <b>${esc(a.nome)}</b><small>${esc(a.desc)}</small>
          <em>${cols} coleções · ${n} material(is) publicado(s)</em></button>`;
      }).join('')}
    </div>`;
}

const acBaseFaltando = () => acervoDocumentosBase(ACERVO_AREAS).filter(d => !ac.itens.some(i => i.area === d.area && i.colecao === d.colecao && i.tipo === d.tipo));

function acBlocoBase() {
  if (!acervoPastor()) return '';
  const n = acBaseFaltando().length;
  if (!n) return '';
  return `<div class="painel ac-bloco ac-base"><h3>🧱 Documentos-base</h3>
    <p class="desc-mod">Cria um rascunho de <b>Propósito e processo</b> para cada setor que ainda não tem (${n}), com o propósito, a base bíblica,
      o passo a passo e o roteiro do manual para completar. Tudo fica como <b>Rascunho</b>: só vai para os líderes depois que você revisar e aprovar.</p>
    <button type="button" class="btn" data-ac="criarbase">Criar ${n} documentos-base</button></div>`;
}

function acBlocoImportar() {
  if (!acervoPastor()) return '';
  return `<p class="ac-importar"><label class="btn sec peq">⬆ Importar materiais (arquivo .json)<input type="file" id="ac-importar" accept=".json,application/json" hidden></label>
    <small class="ac-mut">Para pacotes prontos, como o ano de GC. Substitui as coleções que o pacote indicar.</small></p>`;
}

async function acImportar(f) {
  if (f.size > 10 * 1048576) return alert('Arquivo grande demais (máximo 10 MB).');
  let p;
  try { p = sanitizarJson(JSON.parse(await f.text())); } catch { return alert('Arquivo inválido: não é um JSON.'); }
  const areas = ACERVO_AREAS.map(a => a.k);
  const ok = p && p.formato === 'acervo-v1' && Array.isArray(p.itens) && p.itens.length && Array.isArray(p.substituir || [])
    && p.itens.every(i => areas.includes(i.area) && i.colecao && i.titulo && i.tipo)
    && (p.substituir || []).every(s => areas.includes(s.area) && s.colecao);
  if (!ok) return alert('Este arquivo não é um pacote de materiais do Acervo. Nada foi alterado.');
  p.substituir = p.substituir || [];
  const atuais = ac.itens.filter(i => p.substituir.some(s => s.area === i.area && s.colecao === i.colecao)).length;
  const cols = [...new Set(p.itens.map(i => i.colecao))];
  if (!confirm(`Importar ${p.itens.length} materiais${p.descricao ? `:\n${p.descricao}` : ''}\n\nColeções: ${cols.join(', ')}` +
    (atuais ? `\n\nOs ${atuais} materiais que já existem nessas coleções serão substituídos.` : ''))) return;
  $('#conteudo').insertAdjacentHTML('afterbegin', '<div class="aviso" id="ac-importando">Importando… não feche esta página.</div>');
  try { await AcervoDados.importar(p); }
  catch (e) { $('#ac-importando')?.remove(); return alert(acervoErro(e)); }
  await acRecarregar();
  alert(`${p.itens.length} materiais importados.`);
}

function acResultados() {
  const b = ac.busca.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!b) return '';
  const r = acVisiveis().filter(i => acTexto(i).includes(b));
  if (!r.length) return '<div class="caixa ac-bloco"><div class="vazio">Nada encontrado para essa busca.</div></div>';
  return `<div class="painel ac-bloco"><h3>${r.length} resultado(s)</h3><ul class="lista-p ac-lista">${acOrdenar(r).map(i =>
    `<li><button type="button" class="link" data-ac="item" data-id="${i.id}">${esc(i.titulo)}</button>
     <small>${esc(ACERVO_AREA[i.area]?.nome || '')} · ${esc(i.colecao)} · ${esc(i.tipo)}</small> ${acTag(i.status)}</li>`).join('')}</ul></div>`;
}

function acArea() {
  const a = ACERVO_AREA[ac.area];
  const vis = acVisiveis();
  return acTrilha([esc(a.nome)]) + `
    <p class="desc-mod">${esc(a.desc)}</p>
    <div class="ac-cols">${acColecoes(a.k).map(c => {
      const itens = vis.filter(i => i.area === a.k && i.colecao === c);
      const feitos = a.esperados.filter(t => itens.some(i => i.tipo === t && i.status === 'Aprovado')).length;
      const pct = Math.round(feitos / a.esperados.length * 100);
      return `<button type="button" class="ac-col" data-ac="colecao" data-col="${esc(c)}">
        <b>${esc(c)}</b><small>${itens.filter(i => i.status === 'Aprovado').length} publicado(s)${itens.some(i => i.status !== 'Aprovado') ? ` · ${itens.filter(i => i.status !== 'Aprovado').length} em andamento` : ''}</small>
        <span class="ac-barra" title="${feitos} de ${a.esperados.length} documentos básicos publicados"><i style="width:${pct}%"></i></span>
        <em>${feitos} de ${a.esperados.length} documentos básicos</em></button>`;
    }).join('')}</div>
    ${acervoEscritor() ? `<p><button type="button" class="btn sec" data-ac="novo" data-area="${a.k}">+ Material em nova coleção</button></p>` : ''}`;
}

function acColecao() {
  const a = ACERVO_AREA[ac.area];
  const itens = acOrdenar(acVisiveis().filter(i => i.area === a.k && i.colecao === ac.col));
  const faltam = a.esperados.filter(t => !itens.some(i => i.tipo === t));
  return acTrilha([`<button type="button" class="link" data-ac="area" data-area="${a.k}">${esc(a.nome)}</button>`, esc(ac.col)]) + `
    <div class="ferramentas"><h3 class="ac-h">${esc(ac.col)}</h3>
      ${acervoEscritor() ? `<button type="button" class="btn" data-ac="novo" data-area="${a.k}" data-col="${esc(ac.col)}">+ Novo material</button>` : ''}</div>
    ${itens.length ? `<div class="caixa"><div class="tabela-wrap" tabindex="0" role="region" aria-label="Materiais da coleção"><table><thead><tr><th>Material</th><th>Tipo</th><th>Para</th><th>Situação</th><th>Versão</th></tr></thead><tbody>
      ${itens.map(i => `<tr><td class="quebra"><button type="button" class="link" data-ac="item" data-id="${i.id}">${esc(i.titulo)}</button>${i.resumo ? `<br><small class="ac-mut">${esc(i.resumo.slice(0, 120))}</small>` : ''}</td>
        <td>${esc(i.tipo)}</td><td>${esc(i.publico)}</td><td>${acTag(i.status)}</td><td>v${i.versao || 1}</td></tr>`).join('')}
      </tbody></table></div></div>` : '<div class="caixa"><div class="vazio">Nenhum material nesta coleção ainda.</div></div>'}
    ${faltam.length ? `<div class="painel ac-bloco"><h3>Documentos básicos que ainda faltam</h3>
      <p class="desc-mod">Toda coleção deve ter, no mínimo, estes documentos. O primeiro, <b>Propósito e processo</b>, responde por que fazemos isso, qual a base bíblica e como fazemos, passo a passo.</p>
      <div class="ac-faltam">${faltam.map(t => (acervoEscritor()
        ? `<button type="button" class="ac-falta" data-ac="novo" data-area="${a.k}" data-col="${esc(ac.col)}" data-tipo="${esc(t)}">+ ${esc(t)}</button>`
        : `<span class="ac-falta">${esc(t)}</span>`)).join('')}</div></div>` : ''}`;
}

function acItem() {
  const i = ac.itens.find(x => x.id === ac.id);
  if (!i) return acInicio();
  const a = ACERVO_AREA[i.area];
  const podeEd = acervoPodeEditar(i);
  const secao = (t, txt, cls = '') => (txt?.trim() ? `<section class="ac-sec ${cls}"><h3>${t}</h3>${acervoFormatar(txt)}</section>` : '');
  const acoes = ['<button type="button" class="btn sec" data-ac="imprimir">🖨 Imprimir</button>'];
  if (podeEd) acoes.push('<button type="button" class="btn sec" data-ac="editar">✏️ Editar</button>');
  if (!acervoPastor() && podeEd && i.status === 'Rascunho') acoes.push('<button type="button" class="btn" data-ac="status" data-s="Em revisão">Enviar para revisão</button>');
  if (acervoPastor()) {
    if (i.status !== 'Aprovado') acoes.push('<button type="button" class="btn" data-ac="status" data-s="Aprovado">✓ Aprovar e publicar</button>');
    if (i.status === 'Em revisão') acoes.push('<button type="button" class="btn sec" data-ac="devolver">↩ Devolver ao autor</button>');
    if (i.status !== 'Arquivado') acoes.push('<button type="button" class="btn sec" data-ac="status" data-s="Arquivado">Arquivar</button>');
    acoes.push('<button type="button" class="btn sec" data-ac="versoes">Versões anteriores</button>');
  }
  if (acervoPastor() || (podeEd && i.status === 'Rascunho')) acoes.push('<button type="button" class="btn perigo" data-ac="excluir">Excluir</button>');
  return acTrilha([`<button type="button" class="link" data-ac="area" data-area="${a.k}">${esc(a.nome)}</button>`,
      `<button type="button" class="link" data-ac="colecao" data-area="${a.k}" data-col="${esc(i.colecao)}">${esc(i.colecao)}</button>`]) + `
    <article class="ac-doc">
      <header><small>${esc(i.tipo)} · para ${esc(i.publico)}</small><h2>${esc(i.titulo)}</h2>
        <p class="ac-meta">${acTag(i.status)} versão ${i.versao || 1}${i.autor_nome ? ` · por ${esc(i.autor_nome)}` : ''}${i.aprovado_em ? ` · publicado em ${new Date(i.aprovado_em).toLocaleDateString('pt-BR')}` : ''}</p>
        ${i.resumo ? `<p class="ac-resumo">${esc(i.resumo)}</p>` : ''}</header>
      ${i.nota_revisao && i.status !== 'Aprovado' ? `<div class="aviso"><b>Recado do pastor:</b> ${esc(i.nota_revisao)}</div>` : ''}
      ${secao('🎯 Propósito: por que fazemos', i.proposito, 'ac-prop')}
      ${secao('📖 Base bíblica', i.base_biblica)}
      ${secao('🔁 Processo: como fazemos', i.processo)}
      ${secao('📄 Conteúdo', i.conteudo)}
      ${![i.proposito, i.base_biblica, i.processo, i.conteudo].some(t => t?.trim()) ? '<div class="vazio">Este material ainda não tem texto.</div>' : ''}
      <section class="ac-sec"><h3>📎 Anexos</h3><div id="ac-anexos">Carregando…</div></section>
    </article>
    <div class="ac-acoes">${acoes.join('')}</div>`;
}

async function acCarregarAnexos() {
  const i = ac.itens.find(x => x.id === ac.id);
  const el = $('#ac-anexos');
  if (!i || !el) return;
  let lista = [];
  try { lista = await AcervoDados.anexos(i.id); } catch (e) { el.textContent = acervoErro(e); return; }
  ac.anexos = lista;
  const podeEd = acervoPodeEditar(i);
  el.innerHTML = (lista.length ? `<ul class="lista-p">${lista.map((a, n) => `<li><span>${a.tipo === 'link' ? '🔗' : '📄'}
      <button type="button" class="link" data-ac="abrir" data-n="${n}">${esc(a.nome)}</button>${a.tamanho ? ` <small class="ac-mut">${(a.tamanho / 1048576).toFixed(1)} MB</small>` : ''}</span>
      ${podeEd ? `<button type="button" class="btn peq perigo" data-ac="tiraranexo" data-n="${n}" aria-label="Remover anexo">✕</button>` : ''}</li>`).join('')}</ul>`
    : '<p class="ac-mut">Nenhum anexo.</p>') +
    (podeEd ? `<p class="ac-anexar">${Nuvem.ativa ? '<label class="btn peq sec">⬆ Enviar arquivo<input type="file" id="ac-arquivo" hidden></label>' : ''}
      <button type="button" class="btn peq sec" data-ac="addlink">🔗 Adicionar link</button>
      <small class="ac-mut">PDF, slides, áudio ou link de vídeo. Até ${ACERVO_MAX_MB} MB por arquivo.</small></p>` : '');
  const inp = $('#ac-arquivo');
  if (inp) inp.onchange = async () => {
    const f = inp.files[0];
    inp.value = '';
    if (!f) return;
    if (f.size > ACERVO_MAX_MB * 1048576) return alert(`Arquivo grande demais (${(f.size / 1048576).toFixed(1)} MB). O limite é ${ACERVO_MAX_MB} MB.`);
    el.insertAdjacentHTML('beforeend', '<p class="ac-mut">Enviando…</p>');
    try { await AcervoDados.arquivo(i.id, f); } catch (e) { alert(acervoErro(e)); }
    acCarregarAnexos();
  };
}

function acEditor() {
  const i = ac.rascunho;
  const a = ACERVO_AREA[i.area] || ACERVO_AREAS[0];
  const opt = (lista, v) => lista.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('');
  const area = ACERVO_AREAS.map(x => `<option value="${x.k}" ${x.k === i.area ? 'selected' : ''}>${x.icone} ${esc(x.nome)}</option>`).join('');
  const ajuda = 'Formatação: <code># Título</code> · <code>- item</code> · <code>1. passo</code> · <code>&gt; versículo</code> · <code>**negrito**</code>';
  return acTrilha([i.id ? `<button type="button" class="link" data-ac="item" data-id="${i.id}">${esc(i.titulo)}</button>` : 'Novo material', 'Editar']) + `
    <form id="ac-form" class="caixa ac-form">
      <div class="campos">
        <label class="largo">Título *<input name="titulo" required value="${esc(i.titulo || '')}" placeholder="Ex.: Propósito e processo do Ministério de Louvor"></label>
        <label>Área *<select name="area" id="ac-f-area">${area}</select></label>
        <label>Coleção *<input name="colecao" id="ac-f-col" list="ac-cols" required value="${esc(i.colecao || '')}" placeholder="Escolha ou digite uma nova"><datalist id="ac-cols">${acColecoes(a.k).map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
        <label>Tipo de documento<select name="tipo">${opt(ACERVO_TIPOS, i.tipo || 'Propósito e processo')}</select></label>
        <label>Para quem<select name="publico">${opt(ACERVO_PUBLICOS, i.publico || 'Líderes')}</select></label>
        <label class="largo">Resumo (uma ou duas frases)<input name="resumo" value="${esc(i.resumo || '')}"></label>
        <label class="largo">🎯 Propósito: por que fazemos isso?<textarea name="proposito" rows="4">${esc(i.proposito || '')}</textarea></label>
        <label class="largo">📖 Base bíblica<textarea name="base_biblica" rows="3" placeholder="> Mateus 28.19-20 ...">${esc(i.base_biblica || '')}</textarea></label>
        <label class="largo">🔁 Processo: como fazemos, passo a passo<textarea name="processo" rows="6" placeholder="1. ...&#10;2. ...">${esc(i.processo || '')}</textarea></label>
        <label class="largo">📄 Conteúdo (o material completo: lição, manual, roteiro...)<textarea name="conteudo" rows="16">${esc(i.conteudo || '')}</textarea></label>
        <label>Ordem na coleção<input name="ordem" type="number" value="${+i.ordem || 0}"></label>
        ${acervoPastor() && i.status !== 'Aprovado' ? `<label>Recado ao autor (se devolver)<input name="nota_revisao" value="${esc(i.nota_revisao || '')}"></label>` : ''}
        <p class="largo ac-mut ac-ajuda">${ajuda}. Os anexos (PDF, slides, vídeo) entram depois de salvar, na página do material.</p>
      </div>
      ${i.status === 'Aprovado' ? '<div class="aviso">Este material já está publicado. Ao salvar, a versão anterior fica guardada e o número da versão sobe.</div>' : ''}
      <div class="ac-acoes">
        <button type="button" class="btn sec" data-ac="${i.id ? 'item' : (ac.col ? 'colecao' : 'inicio')}" ${i.id ? `data-id="${i.id}"` : ''}>Cancelar</button>
        ${acervoPastor()
          ? `<button class="btn sec" value="manter">Salvar${i.status && i.status !== 'Rascunho' ? '' : ' rascunho'}</button><button class="btn" value="Aprovado">Salvar e publicar</button>`
          : '<button class="btn sec" value="Rascunho">Salvar rascunho</button><button class="btn" value="Em revisão">Salvar e enviar para revisão</button>'}
      </div>
    </form>`;
}

function acPrepararEditor() {
  const f = $('#ac-form');
  $('#ac-f-area').onchange = e => {
    $('#ac-cols').innerHTML = acColecoes(e.target.value).map(c => `<option value="${esc(c)}">`).join('');
    $('#ac-f-col').value = '';
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const acao = e.submitter?.value || 'Rascunho';
    const fd = new FormData(f);
    const base = ac.rascunho;
    const o = { ...(base.id ? { id: base.id } : {}) };
    for (const k of ['titulo', 'area', 'colecao', 'tipo', 'publico', 'resumo', 'proposito', 'base_biblica', 'processo', 'conteudo']) {
      o[k] = (fd.get(k) ?? '').toString().trim();
    }
    o.ordem = parseInt(fd.get('ordem'), 10) || 0;
    if (fd.has('nota_revisao')) o.nota_revisao = fd.get('nota_revisao').toString().trim();
    o.status = acao === 'manter' ? (base.status || 'Rascunho') : acao;
    if (o.status === 'Aprovado') o.nota_revisao = '';
    if (e.submitter) e.submitter.disabled = true;
    try {
      const r = await AcervoDados.gravar(o);
      await acRecarregar();
      acIr('item', { id: r.id, area: r.area, col: r.colecao });
    } catch (err) {
      alert(acervoErro(err));
      if (e.submitter) e.submitter.disabled = false;
    }
  };
}

function acImprimir() {
  const i = ac.itens.find(x => x.id === ac.id);
  const sec = (t, x) => (x?.trim() ? `<h2>${t}</h2>${acervoFormatar(x)}` : '');
  imprimir(i.titulo, cabecalho(i.titulo, `${ACERVO_AREA[i.area]?.nome} · ${i.colecao} · ${i.tipo} · versão ${i.versao || 1}`) +
    (i.resumo ? `<p><i>${esc(i.resumo)}</i></p>` : '') +
    sec('Propósito: por que fazemos', i.proposito) + sec('Base bíblica', i.base_biblica) +
    sec('Processo: como fazemos', i.processo) + sec('Conteúdo', i.conteudo) +
    (i.status !== 'Aprovado' ? `<p style="color:#b00"><b>${esc(i.status)}:</b> material ainda não aprovado pelo pastor.</p>` : ''),
    'h2{font-size:15px;margin:18px 0 6px;color:#0f7f78} blockquote{margin:6px 0;padding:4px 10px;border-left:3px solid #18a39b;color:#333} p,li{line-height:1.6}');
}

async function acClique(e) {
  const b = e.target.closest('[data-ac]');
  if (!b || !$('#conteudo').contains(b)) return;
  const d = b.dataset;
  const i = ac.itens.find(x => x.id === ac.id);
  try {
    switch (d.ac) {
      case 'inicio': return acIr('inicio');
      case 'area': return acIr('area', { area: d.area });
      case 'colecao': return acIr('colecao', { area: d.area || ac.area, col: d.col ?? ac.col });
      case 'item': return acIr('item', { id: d.id || ac.id });
      case 'novo': {
        const area = d.area || ac.area || ACERVO_AREAS[0].k;
        ac.rascunho = {
          area, colecao: d.col || '', tipo: d.tipo || 'Propósito e processo',
          titulo: d.tipo && d.col ? `${d.tipo} – ${d.col}` : '', publico: 'Líderes', status: 'Rascunho'
        };
        return acIr('editar', { area, col: d.col || null });
      }
      case 'editar': ac.rascunho = { ...i }; return acIr('editar');
      case 'criarbase': {
        const lista = acBaseFaltando();
        if (!lista.length || !confirm(`Criar ${lista.length} documentos-base como rascunho?`)) return;
        b.disabled = true;
        b.textContent = 'Criando…';
        await AcervoDados.gravarVarios(lista);
        await acRecarregar();
        return alert(`${lista.length} documentos-base criados como rascunho. Abra cada setor para revisar, completar e aprovar.`);
      }
      case 'imprimir': return acImprimir();
      case 'status': {
        const s = d.s;
        if (s === 'Arquivado' && !confirm('Arquivar este material? Ele some do acervo dos líderes, mas continua guardado.')) return;
        if (s === 'Aprovado' && !confirm('Aprovar e publicar este material para todos os líderes?')) return;
        await AcervoDados.gravar({ id: i.id, status: s, ...(s === 'Aprovado' ? { nota_revisao: '' } : {}) });
        return acRecarregar();
      }
      case 'devolver': {
        const nota = prompt('Recado ao autor: o que precisa ser ajustado?', i.nota_revisao || '');
        if (nota === null) return;
        await AcervoDados.gravar({ id: i.id, status: 'Rascunho', nota_revisao: nota.trim() });
        return acRecarregar();
      }
      case 'excluir':
        if (!confirm(`Excluir "${i.titulo}" e os seus anexos? Esta ação não pode ser desfeita.${i.status === 'Aprovado' ? '\n\nDica: para tirar do ar sem perder, use Arquivar.' : ''}`)) return;
        await AcervoDados.excluir(i.id);
        await acRecarregar();
        return acIr('colecao', { area: i.area, col: i.colecao });
      case 'versoes': {
        const vs = await AcervoDados.versoes(i.id);
        return abrirFicha(`<h3>Versões anteriores · ${esc(i.titulo)}</h3>` + (vs.length
          ? vs.map(v => `<details class="ac-versao"><summary>Versão ${v.versao} · substituída em ${new Date(v.quando).toLocaleString('pt-BR')}</summary>
              ${['proposito', 'base_biblica', 'processo', 'conteudo'].map(k => (v.dados[k] ? acervoFormatar(v.dados[k]) : '')).join('<hr>')}</details>`).join('')
          : '<p class="ac-mut">Nenhuma versão anterior: o material não mudou desde que foi publicado.</p>'));
      }
      case 'addlink': {
        const url = prompt('Endereço do link (YouTube, Google Drive...):', 'https://');
        if (!url || !/^https?:\/\/\S+\.\S+/.test(url.trim())) return url && alert('Link inválido: comece com https://');
        const nome = prompt('Nome do anexo:', 'Vídeo da aula');
        if (!nome) return;
        await AcervoDados.link(i.id, nome.trim(), url.trim());
        return acCarregarAnexos();
      }
      case 'abrir': return await AcervoDados.abrir(ac.anexos[+d.n]);
      case 'tiraranexo': {
        const a = ac.anexos[+d.n];
        if (!confirm(`Remover o anexo "${a.nome}"?`)) return;
        await AcervoDados.removerAnexo(a);
        return acCarregarAnexos();
      }
    }
  } catch (err) {
    alert(acervoErro(err));
  }
}

registrarAcoes({
  'abrir-acervo': el => abrirAcervo(el.dataset.area, el.dataset.col || undefined)
});

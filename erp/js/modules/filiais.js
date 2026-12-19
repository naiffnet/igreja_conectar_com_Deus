/* Congregações (filiais): cadastro, painel da rede, consolidado financeiro, transferência, histórico e página no site. */
import { MINISTERIOS_BASE, novoId, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, brl, dataBR, mesAtual, addDias, slug, seguroUrl } from '../../../assets/js/shared/utils.js';
import { lerCultosDetalhado, redesDe } from '../../../assets/js/shared/redes.js';
import { copiarTexto } from '../../../assets/js/shared/dialog.js';
import { Nuvem } from '../core/nuvem.js';
import { $, store, FILIAL_PADRAO, GLOBAIS, tabela, salvar, pode, textoCampo, realizado, somaTipo, registrarAcoes } from '../core/state.js';
import {
  listaFiliais, filialPorId, filialDe, nomeFilial, variasFiliais, minhaFilial, ehRede,
  aplicarVisao, trocarFilial, filialDaPagina
} from '../core/filiais-state.js';
import { corTag, dialogo, abrirFicha } from '../core/ui.js';
import { imprimir, cabecalho } from '../core/imprimir.js';
import { CAMPOS_SECAO_SITE, urlFoto, fotosDisponiveis } from './paginas.js';

export const SECOES_PAGINA = ['Agenda', 'Ministérios', 'GCs', 'Mensagens', 'Avisos'];
export const REPASSES = ['Repasse à sede', 'Repasse de congregação'];

const raizSite = () => location.origin + location.pathname.replace(/erp\/[^/]*$/, '');
const urlPagina = fid => (/github\.io$/.test(location.hostname) ? raizSite() + fid : raizSite() + 'cidade.html?c=' + encodeURIComponent(fid));

function slugUnico(base) {
  let s = slug(base) || 'congregacao';
  let n = 2;
  const usados = new Set(listaFiliais().map(f => f.id));
  while (usados.has(s)) s = slug(base) + n++;
  return s;
}

export function validarFilial(n, antigo) {
  if (!ehRede()) {
    if (!antigo) return { texto: 'Só o pastor presidente cadastra congregações.' };
    if (antigo.id !== minhaFilial()) return { texto: 'Você só pode alterar os dados da sua congregação.' };
    if (n.sede !== antigo.sede || n.status !== antigo.status || n.financas !== antigo.financas) {
      return { texto: 'Situação, sede e finanças são definidas pelo pastor presidente.' };
    }
  }
  if (n.sede === 'Sim' && listaFiliais().some(f => f.sede === 'Sim' && f.id !== antigo?.id)) {
    return { texto: 'Já existe uma congregação marcada como sede. Desmarque a outra primeiro.' };
  }
  if (antigo?.sede === 'Sim' && n.sede !== 'Sim') {
    return { texto: 'A rede precisa de uma sede. Marque outra congregação como sede no lugar desta.' };
  }
  const { ruins } = lerCultosDetalhado(n.cultos);
  if (ruins.length) {
    return { aviso: `Estas linhas dos cultos não foram entendidas e não vão aparecer na agenda:\n• ${ruins.join('\n• ')}\n\nUse o formato: Domingo 19:00 Culto Céus e Terra` };
  }
}

export function aoSalvarFilial(n, antigo) {
  if (antigo) return;
  n.id = slugUnico(n.cidade || n.nome);
  const mins = (store.dbTodo.ministerios = store.dbTodo.ministerios || []);
  MINISTERIOS_BASE.forEach(b => mins.push({ id: novoId(), nome: b.nome, icone: b.icone, desc: b.desc, status: 'Em formação', filial: n.id }));
  if (store.db !== store.dbTodo && store.db.ministerios && store.db.ministerios !== mins) {
    store.db.ministerios = mins.filter(r => filialDe(r) === store.visaoDe);
  }
}

export function bloqueioExcluirFilial(f) {
  if (!f) return '';
  if (!ehRede()) return 'Só o pastor presidente exclui congregações.';
  if (f.sede === 'Sim') return 'A sede não pode ser excluída.';
  const n = Object.entries(store.dbTodo)
    .filter(([k, v]) => Array.isArray(v) && !GLOBAIS.includes(k) && k !== 'ministerios')
    .reduce((s, [, v]) => s + v.filter(r => filialDe(r) === f.id).length, 0);
  if (n) return `Esta congregação tem ${n} cadastro(s). Para encerrar, mude a situação para "Inativa": nada se perde.`;
  return '';
}

export function aoExcluirFilial(f) {
  store.dbTodo.ministerios = (store.dbTodo.ministerios || []).filter(m => filialDe(m) !== f.id);
  if (store.db !== store.dbTodo && store.db.ministerios) {
    store.db.ministerios = store.db.ministerios.filter(m => filialDe(m) !== f.id);
  }
}

export const acoesFilial = r => (ehRede() && variasFiliais() && r.id !== store.visaoDe
  ? `<button type="button" class="btn peq" data-acao="trocar-filial" data-id="${esc(r.id)}">Ver</button>`
  : '');

export function painelRede() {
  if (!ehRede() || store.visaoDe || !variasFiliais()) return '';
  const mes = mesAtual();
  const de = (k, fid) => (store.dbTodo[k] || []).filter(r => filialDe(r) === fid);
  const linhas = listaFiliais().map(f => {
    const pes = de('pessoas', f.id);
    const cultos = de('cultos', f.id).filter(c => c.adultos || c.criancas).toSorted((a, b) => a.data.localeCompare(b.data)).slice(-8);
    const fin = de('financeiro', f.id).filter(x => (x.data || '').startsWith(mes) && realizado(x));
    return {
      f,
      membros: pes.filter(p => p.tipo === 'Membro' && p.status === 'Ativo').length,
      pessoas: pes.length,
      gcs: de('gcs', f.id).filter(g => g.status !== 'Inativo').length,
      novos: de('visitantes', f.id).filter(v => (v.data || '').startsWith(mes)).length,
      media: cultos.length ? Math.round(cultos.reduce((s, c) => s + (+c.adultos || 0) + (+c.criancas || 0), 0) / cultos.length) : 0,
      saldo: somaTipo(fin, 'Entrada') - somaTipo(fin, 'Saída')
    };
  });
  const soma = k => linhas.reduce((s, l) => s + l[k], 0);
  const saldoCel = l => (l.f.financas === 'Pela sede'
    ? '<small style="color:var(--muted)">pela sede</small>'
    : `<b style="color:${l.saldo >= 0 ? 'var(--verde)' : 'var(--vermelho)'}">${brl(l.saldo)}</b>`);
  return `<div class="painel rede"><h3>🏛️ Rede de congregações</h3>
    <div class="tabela-wrap" tabindex="0" role="region" aria-label="Rede de congregações"><table><thead><tr><th>Congregação</th><th>Situação</th><th>Membros ativos</th><th>Pessoas</th><th>GCs</th><th>Novos no mês</th><th>Média por culto</th><th>Saldo do mês</th><th></th></tr></thead><tbody>
    ${linhas.map(l => `<tr><td><b>${esc(nomeFilial(l.f.id))}</b>${l.f.sede === 'Sim' ? ' <span class="tag azul">Sede</span>' : ''}</td>
      <td><span class="tag ${corTag(l.f.status === 'Ativa' ? 'Ativo' : l.f.status === 'Inativa' ? 'Inativo' : 'Em formação')}">${esc(l.f.status || '')}</span></td>
      <td>${l.membros}</td><td>${l.pessoas}</td><td>${l.gcs}</td><td>${l.novos}</td><td>${l.media}</td><td>${saldoCel(l)}</td>
      <td class="acoes"><button type="button" class="btn peq" data-acao="trocar-filial" data-id="${esc(l.f.id)}">Ver</button></td></tr>`).join('')}
    <tr class="total"><td><b>Total da rede</b></td><td></td><td><b>${soma('membros')}</b></td><td><b>${soma('pessoas')}</b></td><td><b>${soma('gcs')}</b></td><td><b>${soma('novos')}</b></td><td></td><td></td><td></td></tr>
    </tbody></table></div></div>`;
}

export function prestacaoRede() {
  dialogo('Consolidado da rede', [{ k: 'mes', l: 'Mês', t: 'month', req: 1 }], { mes: mesAtual() }, o => {
    const mes = o.mes;
    const todos = (store.dbTodo.financeiro || []).filter(f => realizado(f) && (f.data || '').startsWith(mes));
    const linhas = listaFiliais().map(f => {
      const l = todos.filter(x => filialDe(x) === f.id);
      const sem = l.filter(x => !REPASSES.includes(x.categoria));
      const cat = c => l.filter(x => x.categoria === c).reduce((s, x) => s + (+x.valor || 0), 0);
      return {
        f, ent: somaTipo(l, 'Entrada'), sai: somaTipo(l, 'Saída'), entR: somaTipo(sem, 'Entrada'), saiR: somaTipo(sem, 'Saída'),
        diz: cat('Dízimo'), ofe: l.filter(x => x.tipo === 'Entrada' && /^Oferta/.test(x.categoria || '')).reduce((s, x) => s + (+x.valor || 0), 0),
        envia: cat('Repasse à sede'), recebe: cat('Repasse de congregação')
      };
    });
    const t = k => linhas.reduce((s, l) => s + l[k], 0);
    const nomeMes = new Date(mes + '-01T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    imprimir('Consolidado da rede ' + mes, cabecalho('Consolidado financeiro da rede', nomeMes) + `
      <table><thead><tr><th>Congregação</th><th>Finanças</th><th class="v">Dízimos</th><th class="v">Ofertas</th><th class="v">Entradas</th><th class="v">Saídas</th><th class="v">Repasse enviado</th><th class="v">Repasse recebido</th><th class="v">Resultado do mês</th></tr></thead><tbody>
      ${linhas.map(l => `<tr><td>${esc(nomeFilial(l.f.id))}</td><td>${esc(l.f.financas || 'Próprias')}</td><td class="v">${brl(l.diz)}</td><td class="v">${brl(l.ofe)}</td>
        <td class="v">${brl(l.ent)}</td><td class="v">${brl(l.sai)}</td><td class="v">${brl(l.envia)}</td><td class="v">${brl(l.recebe)}</td><td class="v">${brl(l.ent - l.sai)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="2">Total da rede (sem repasses)</td><td class="v">${brl(t('diz'))}</td><td class="v">${brl(t('ofe'))}</td><td class="v">${brl(t('entR'))}</td><td class="v">${brl(t('saiR'))}</td><td></td><td></td><td class="v">${brl(t('entR') - t('saiR'))}</td></tr></tfoot></table>
      ${Math.abs(t('envia') - t('recebe')) > 0.004 ? `<p class="sub" style="color:#b00">Atenção: os repasses enviados (${brl(t('envia'))}) e recebidos (${brl(t('recebe'))}) não batem. Confira se cada repasse foi lançado nos dois caixas.</p>` : ''}
      <p class="sub" style="margin-top:14px">Congregações com finanças "Pela sede" lançam tudo no caixa da sede. Os dízimos aparecem somados, sem identificar contribuintes.</p>
      <div class="ass"><div>Tesoureiro(a)</div><div>Pastor Presidente</div><div>Conselho Fiscal</div></div>`);
  });
}

export const botaoTransferir = r => (ehRede() && variasFiliais()
  ? `<button type="button" class="btn peq sec" data-acao="transferir-pessoa" data-id="${esc(r.id)}">↪ Transferir</button>`
  : '');

export function transferirPessoa(pid) {
  const p = (store.dbTodo.pessoas || []).find(x => x.id === pid);
  if (!p) return;
  const origem = filialDe(p);
  const fam = p.familia && (store.dbTodo.familias || []).find(f => f.id === p.familia);
  const campos = [
    {
      k: 'destino', l: 'Para a congregação', t: 'select', req: 1,
      op: () => listaFiliais().filter(f => f.id !== origem && f.status !== 'Inativa').map(f => ({ v: f.id, t: nomeFilial(f.id) }))
    },
    ...(fam ? [{ k: 'familia', l: `Levar a família junto (${fam.nome})?`, t: 'select', op: ['Sim', 'Não'] }] : []),
    { k: 'motivo', l: 'Observação (opcional)', t: 'textarea', largo: 1 }
  ];
  dialogo('Transferir · ' + p.nome, campos, { familia: 'Sim' }, o => {
    if (!o.destino) { alert('Escolha a congregação de destino.'); return false; }
    const nota = `Transferido(a) de ${nomeFilial(origem)} para ${nomeFilial(o.destino)} em ${dataBR(hojeISO())}.${o.motivo ? ' ' + o.motivo : ''}`;
    const juntos = fam && o.familia === 'Sim';
    const pessoas = juntos ? (store.dbTodo.pessoas || []).filter(x => x.familia === fam.id) : [p];
    const kids = juntos ? (store.dbTodo.criancas || []).filter(x => x.familia === fam.id) : [];
    pessoas.forEach(x => { x.filial = o.destino; x.gc = ''; x.ministerios = []; x.obs = [x.obs, nota].filter(Boolean).join('\n'); });
    kids.forEach(x => { x.filial = o.destino; x.obs = [x.obs, nota].filter(Boolean).join('\n'); });
    if (juntos) fam.filial = o.destino;
    setTimeout(() => {
      aplicarVisao();
      store.rota();
      alert(`${pessoas.length + kids.length} cadastro(s) transferido(s) para ${nomeFilial(o.destino)}. Lá, o pastor local escolhe o GC e os ministérios.`);
    });
  }, '<p class="desc-mod" style="margin:0">A ficha vai para a outra congregação com todo o histórico. O GC e os ministérios ficam em branco, porque são da congregação de origem.</p>');
}

export async function renderHistorico() {
  const st = store.estado.historico = store.estado.historico || { tabela: '', acao: '' };
  const mods = store.MODULOS.filter(m => m.id && m.campos).toSorted((a, b) => a.nome.localeCompare(b.nome));
  $('#conteudo').innerHTML = `<p class="desc-mod">Toda criação, alteração e exclusão fica registrada pelo banco, com quem fez e quando. Ninguém consegue apagar este histórico.</p>
    ${Nuvem.ativa ? `<div class="ferramentas">
      <select id="h-tab"><option value="">Módulo: todos</option>${mods.map(m => `<option value="${m.id}" ${st.tabela === m.id ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}<option value="filiais" ${st.tabela === 'filiais' ? 'selected' : ''}>Congregações</option></select>
      <select id="h-acao"><option value="">Ação: todas</option>${['criou', 'alterou', 'excluiu'].map(a => `<option ${st.acao === a ? 'selected' : ''}>${a}</option>`).join('')}</select>
    </div><div class="caixa"><div class="tabela-wrap" id="tab" tabindex="0" role="region" aria-label="Histórico de alterações">Carregando…</div></div>`
    : '<div class="caixa"><div class="vazio">No modo demonstração não há histórico: ele é gravado pelo banco quando o sistema está na nuvem.</div></div>'}`;
  if (!Nuvem.ativa) return;
  $('#h-tab').onchange = e => { st.tabela = e.target.value; renderHistorico(); };
  $('#h-acao').onchange = e => { st.acao = e.target.value; renderHistorico(); };
  let q = Nuvem.sb.from('erp_auditoria').select('n,quando,quem,acao,tabela,id,antes,depois').order('n', { ascending: false }).limit(300);
  if (st.tabela) q = q.eq('tabela', st.tabela);
  if (st.acao) q = q.eq('acao', st.acao);
  const [{ data, error }, us] = await Promise.all([q, Nuvem.sb.from('erp_usuarios').select('user_id,nome,email')]);
  const el = $('#tab');
  if (!el) return;
  if (error) { el.textContent = 'Não foi possível ler o histórico: ' + error.message; return; }
  const quem = Object.fromEntries((us.data || []).map(u => [u.user_id, u.nome || u.email]));
  store.historico = (data || []).filter(h => (h.tabela === '_meta' ? false : !store.visaoDe || h.tabela === 'filiais' || filialDe(h.depois || h.antes) === store.visaoDe));
  if (!store.historico.length) { el.innerHTML = '<div class="vazio">Nenhuma alteração encontrada.</div>'; return; }
  const cor = { criou: 'verde', alterou: 'azul', excluiu: 'vermelho' };
  el.innerHTML = `<table><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Módulo</th><th>Registro</th>${!store.visaoDe && variasFiliais() ? '<th>Congregação</th>' : ''}<th></th></tr></thead><tbody>
    ${store.historico.map((h, i) => `<tr><td>${new Date(h.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td>
      <td>${esc(quem[h.quem] || (h.quem ? 'usuário removido' : (h.depois || h.antes)?.origem === 'Site' ? '🌐 visitante do site' : 'sistema'))}</td>
      <td><span class="tag ${cor[h.acao] || ''}">${esc(h.acao)}</span></td>
      <td>${esc(store.MOD[h.tabela]?.nome || (h.tabela === 'filiais' ? 'Congregações' : h.tabela))}</td>
      <td class="quebra">${esc(rotuloRegistro(h.tabela, h.depois || h.antes))}</td>
      ${!store.visaoDe && variasFiliais() ? `<td>${esc(h.tabela === 'filiais' ? '' : nomeFilial(filialDe(h.depois || h.antes)))}</td>` : ''}
      <td class="acoes"><button type="button" class="btn peq sec" data-acao="ver-alteracao" data-idx="${i}">Ver</button></td></tr>`).join('')}
    </tbody></table><div class="rodape-tab">Últimas ${store.historico.length} alterações</div>`;
}

export function rotuloRegistro(t, d) {
  if (!d) return '';
  if (t === 'oracao' && d.sigiloso === 'Sim') return '🔒 Pedido sigiloso';
  return String(d.nome || d.titulo || d.descricao || d.tema || d.modulo || (d.data ? dataBR(d.data) : '') || d.id || '').slice(0, 80);
}

export function verAlteracao(i) {
  const h = store.historico[i];
  if (!h) return;
  const a = h.antes || {};
  const d = h.depois || {};
  const campos = store.MOD[h.tabela]?.campos || [];
  const rot = k => campos.find(c => c.k === k)?.l || (k === 'filial' ? 'Congregação' : k);
  const txt = (k, v) => {
    const c = campos.find(x => x.k === k);
    const s = c ? textoCampo(c, v) : (typeof v === 'object' && v ? JSON.stringify(v) : String(v ?? ''));
    return k === 'filial' ? nomeFilial(v) : s.length > 200 ? s.slice(0, 200) + '…' : s;
  };
  const chaves = [...new Set([...Object.keys(a), ...Object.keys(d)])].filter(k => k !== 'id' && JSON.stringify(a[k]) !== JSON.stringify(d[k]));
  abrirFicha(`<h3>${esc(h.acao[0].toUpperCase() + h.acao.slice(1))} · ${esc(store.MOD[h.tabela]?.nome || h.tabela)}</h3>
    <p class="desc-mod">${new Date(h.quando).toLocaleString('pt-BR')} · ${esc(rotuloRegistro(h.tabela, d.id ? d : a))}</p>
    ${chaves.length ? `<div class="tabela-wrap" tabindex="0" role="region" aria-label="Campos alterados"><table><thead><tr><th>Campo</th><th>Antes</th><th>Depois</th></tr></thead><tbody>
      ${chaves.map(k => `<tr><td>${esc(rot(k))}</td><td class="quebra">${esc(txt(k, a[k])) || '—'}</td><td class="quebra">${esc(txt(k, d[k])) || '—'}</td></tr>`).join('')}
    </tbody></table></div>` : '<p class="desc-mod">Nenhum campo mudou.</p>'}`);
}

export function dadosPublicos(fid) {
  const f = filialPorId(fid) || FILIAL_PADRAO;
  const hoje = hojeISO();
  const limite = addDias(hoje, -60);
  const de = k => (store.dbTodo[k] || []).filter(r => filialDe(r) === fid);
  const limpo = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)));
  const pick = (r, ks) => limpo(Object.fromEntries(ks.map(k => [k, r[k]])));
  const pessoas = de('pessoas');
  const nome1 = id => { const p = pessoas.find(x => x.id === id); return p ? String(p.nome || '').split(' ')[0] : ''; };
  return {
    filial: { id: fid, ...pick(f, ['nome', 'cidade', 'uf', 'endereco', 'bairro', 'whatsapp', 'email', 'instagram', 'youtube', 'facebook', 'tiktok', 'outraRede', 'outraRedeNome', 'transmissao', 'linkLive', 'pix', 'cultos', 'ceia', 'pastorNome', 'sede', 'boasVindas', 'sobre', 'capa', 'mostrar']) },
    eventos: de('eventos').filter(e => e.site === 'Sim' && e.status !== 'Cancelado' && (e.data || '9999') >= hoje)
      .toSorted((a, b) => (a.data || '').localeCompare(b.data || '')).slice(0, 30)
      .map(e => limpo({
        ...pick(e, ['id', 'titulo', 'data', 'hora', 'local', 'desc', 'valor', 'vagas', 'status', 'foto', 'inscSite', 'inscAte', 'perguntas']),
        inscritos: (store.dbTodo.inscricoes || []).filter(i => i.evento === e.id).length
      })),
    secoes: de('secoes').filter(s => !s.fim || s.fim >= hoje).map(s => pick(s, CAMPOS_SECAO_SITE)),
    ministerios: de('ministerios').filter(m => m.status === 'Ativo').toSorted((a, b) => (a.nome || '').localeCompare(b.nome || ''))
      .map(m => limpo({ ...pick(m, ['nome', 'icone', 'desc', 'reuniao']), lider: nome1(m.lider) })),
    gcs: de('gcs').filter(g => (g.status || 'Ativo') !== 'Inativo').toSorted((a, b) => (a.bairro || '').localeCompare(b.bairro || '') || (a.nome || '').localeCompare(b.nome || ''))
      .map(g => limpo({ ...pick(g, ['id', 'nome', 'publico', 'bairro', 'dia', 'horario']), lider: nome1(g.lider) })),
    mensagens: de('cultos').filter(c => c.video).toSorted((a, b) => (b.data || '').localeCompare(a.data || '')).slice(0, 6)
      .map(c => pick(c, ['data', 'tipo', 'tema', 'pregador', 'video'])),
    avisos: de('avisos').filter(a => a.site === 'Sim' && (a.data || '') <= hoje && (a.data || '') >= limite)
      .toSorted((a, b) => (b.data || '').localeCompare(a.data || '')).slice(0, 10).map(a => pick(a, ['titulo', 'texto', 'data']))
  };
}

/* Gerenciamento único de janelas de prévia para evitar vazamento de listeners */
const previasAbertas = new Map();
let listenerPreviaAtivo = false;

export function previaPagina(fid) {
  const w = window.open(`../cidade.html?c=${encodeURIComponent(fid)}&previa=1`, '_blank');
  if (!w) return alert('O navegador bloqueou a janela da prévia. Permita pop-ups para este site.');
  previasAbertas.set(w, fid);
  if (!listenerPreviaAtivo) {
    listenerPreviaAtivo = true;
    window.addEventListener('message', e => {
      if (e.origin !== location.origin || e.data?.tipo !== 'cidade-pronta') return;
      const targetFid = previasAbertas.get(e.source);
      if (targetFid) e.source.postMessage({ tipo: 'previa-cidade', dados: dadosPublicos(targetFid) }, location.origin);
      for (const win of previasAbertas.keys()) {
        if (win.closed) previasAbertas.delete(win);
      }
    });
  }
}

export function painelRedes(fid = filialDaPagina()) {
  const f = fid && filialPorId(fid);
  if (!f) return '';
  const rs = redesDe(f);
  const semLive = f.transmissao === 'Não transmite';
  return `<div class="painel"><h3>📣 Redes da Conectar ${esc(nomeFilial(fid))}</h3>
    ${rs.length ? `<div class="redes-atalhos">${rs.map(r => `<a class="rede-at" style="--c:${r.cor}" href="${esc(r.url)}" target="_blank" rel="noopener">
      <i aria-hidden="true">${r.ic}</i>${esc(r.nome)}${r.live && !semLive ? '<small>ao vivo</small>' : ''}</a>`).join('')}
      ${seguroUrl(f.linkLive) && !semLive ? `<a class="rede-at" style="--c:#c62828" href="${esc(seguroUrl(f.linkLive))}" target="_blank" rel="noopener"><i aria-hidden="true">●</i>Link da live</a>` : ''}</div>`
      : '<p class="desc-mod">Nenhuma rede cadastrada ainda.</p>'}
    <p class="desc-mod" style="margin:.6rem 0 0">Aparecem na página do site, em "Assista aos cultos" e no Contato.${pode('filiais') ? ' Para mudar, edite a congregação em <a href="#filiais">Congregações</a>.' : ''}</p></div>`;
}

export function renderPaginaFilial() {
  const fid = filialDaPagina();
  const el = $('#conteudo');
  if (!fid) {
    el.innerHTML = `<p class="desc-mod">Cada congregação tem a sua página no site, montada com os dados do ERP. Escolha qual quer ver ou editar.</p>
      <div class="caixa"><div class="tabela-wrap" tabindex="0" role="region" aria-label="Páginas das congregações"><table><thead><tr><th>Congregação</th><th>Página</th><th>Endereço</th><th></th></tr></thead><tbody>
      ${listaFiliais().map(f => `<tr><td><b>${esc(nomeFilial(f.id))}</b></td>
        <td><span class="tag ${f.pagina === 'Publicada' ? 'verde' : 'amarelo'}">${f.pagina === 'Publicada' ? '🌐 Publicada' : 'Rascunho'}</span></td>
        <td><small>${esc(urlPagina(f.id))}</small></td>
        <td class="acoes"><button type="button" class="btn peq" data-acao="trocar-filial" data-id="${esc(f.id)}">Abrir</button></td></tr>`).join('')}
      </tbody></table></div></div>`;
    return;
  }
  const f = filialPorId(fid);
  if (!f) {
    el.innerHTML = '<div class="caixa"><div class="vazio">Esta congregação ainda não tem cadastro. Peça ao pastor presidente para cadastrá-la em Congregações.</div></div>';
    return;
  }
  const D = dadosPublicos(fid);
  const pub = f.pagina === 'Publicada';
  const url = urlPagina(fid);
  const mostrar = Array.isArray(f.mostrar) && f.mostrar.length ? f.mostrar : SECOES_PAGINA;
  const nCultos = lerCultosDetalhado(f.cultos).ok.length;
  const faltas = [
    !f.endereco && 'Endereço do templo (para o "Como chegar")',
    !f.whatsapp && 'WhatsApp da congregação (sem ele, os botões vão para o WhatsApp da sede)',
    !nCultos && 'Cultos fixos (dia, hora e nome)',
    !redesDe(f).length && 'Redes sociais e canal da transmissão ao vivo',
    !f.boasVindas && 'Texto de boas-vindas (sem ele, entra um texto padrão)'
  ].filter(Boolean);
  const linha = (ic, txt, n, link, secao) => `<li><span>${ic} ${txt}${secao && !mostrar.includes(secao) ? ' <small style="color:var(--muted)">(escondido)</small>' : ''}</span>
    <span><b>${n}</b>${link && pode(link) ? ` · <a href="#${link}">ver</a>` : ''}</span></li>`;
  el.innerHTML = `
    <p class="desc-mod">A página da congregação no site é montada sozinha com os dados do ERP. Só aparece o que for público: endereço do templo, cultos, eventos e avisos marcados "Mostrar no site", ministérios e GCs ativos (com o primeiro nome do líder) e mensagens com vídeo. Endereço das casas dos GCs e dados das pessoas nunca vão para o site.</p>
    <div class="paineis">
      <div class="painel ${pub ? '' : 'atencao'}"><h3>🌐 ${esc(nomeFilial(fid))}</h3>
        <p><span class="tag ${pub ? 'verde' : 'amarelo'}">${pub ? 'Publicada' : 'Rascunho: ainda não aparece no site'}</span>${pub && f.publicadaEm ? ` <small style="color:var(--muted)">desde ${dataBR(f.publicadaEm)}</small>` : ''}</p>
        <p class="desc-mod pg-url">Endereço no site:<br><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url.replace(/^https?:\/\//, ''))}</a></p>
        <p style="display:flex;gap:.5rem;flex-wrap:wrap">
          <button type="button" class="btn sec" data-acao="previa-pagina" data-id="${esc(fid)}">👁 Pré-visualizar</button>
          ${pub ? `<a class="btn sec" href="${esc(url)}" target="_blank" rel="noopener">Abrir no site</a>
            <button type="button" class="btn sec" data-acao="copiar-url-pagina" data-url="${esc(url)}">Copiar link</button>
            <button type="button" class="btn perigo" data-acao="publicar-pagina" data-sim="0">Tirar do ar</button>`
          : '<button type="button" class="btn" data-acao="publicar-pagina" data-sim="1">Publicar</button>'}
        </p></div>
      <div class="painel"><h3>O que vai aparecer</h3><ul class="lista-p">
        ${linha('⛪', 'Cultos fixos', nCultos, 'filiais')}
        ${linha('🎉', 'Eventos marcados para o site', D.eventos.length, 'eventos', 'Agenda')}
        ${linha('🎯', 'Ministérios ativos', D.ministerios.length, 'ministerios', 'Ministérios')}
        ${linha('🏠', 'GCs ativos', D.gcs.length, 'gcs', 'GCs')}
        ${linha('▶', 'Mensagens com vídeo (as 6 últimas)', D.mensagens.length, 'cultos', 'Mensagens')}
        ${linha('📢', 'Avisos marcados para o site (últimos 60 dias)', D.avisos.length, 'avisos', 'Avisos')}
        ${linha('🧩', 'Seções próprias no ar', D.secoes.filter(s => s.status === 'Publicada' && (!s.inicio || s.inicio <= hojeISO())).length, 'secoes')}
        ${linha('📷', 'Fotos da congregação', tabela('fotosSite').filter(x => filialDe(x) === fid).length, 'fotosSite')}
      </ul>
      <p style="display:flex;gap:.5rem;flex-wrap:wrap;margin:.7rem 0 0"><a class="btn peq" href="#secoes">🧩 Criar uma seção</a><a class="btn peq sec" href="#fotosSite">📷 Enviar fotos</a></p></div>
      ${painelRedes(fid)}
      ${faltas.length ? `<div class="painel atencao"><h3>Falta preencher</h3><ul class="lista-p">${faltas.map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ul>
        <p class="desc-mod" style="margin:.6rem 0 0">Endereço, contatos e cultos ficam em <a href="#filiais">Congregações</a>.</p></div>` : ''}
    </div>
    <form id="pg-form" class="caixa pg-form">
      <h3>Textos e aparência</h3>
      <label>Boas-vindas (frase de abertura, no topo)<textarea name="boasVindas" rows="2" maxlength="220" placeholder="Uma igreja para você se conectar com Deus e com uma família, em ${esc(f.cidade || '')}.">${esc(f.boasVindas || '')}</textarea></label>
      <label>Sobre a congregação (história, jeito de ser, quem cuida)<textarea name="sobre" rows="5" placeholder="Opcional. Deixe uma linha em branco entre os parágrafos.">${esc(f.sobre || '')}</textarea></label>
      <fieldset><legend>Foto de capa</legend><div class="pg-capas">
        ${fotosDisponiveis().map(o => o.v).map(x => `<label class="pg-capa"><input type="radio" name="capa" value="${esc(x)}" ${(f.capa || 'hero.jpg') === x ? 'checked' : ''}><img src="${esc(urlFoto(x))}" alt="" loading="lazy"></label>`).join('')}
      </div><small class="desc-mod">As primeiras são as <a href="#fotosSite">fotos da congregação</a> (envie lá, com a autorização por escrito de quem aparece); depois vêm as fotos do site.</small></fieldset>
      <fieldset><legend>Seções da página</legend><div class="multi">
        ${SECOES_PAGINA.map(s => `<label><input type="checkbox" name="mostrar" value="${s}" ${mostrar.includes(s) ? 'checked' : ''}>${s}</label>`).join('')}
      </div><small class="desc-mod">Cultos e contato sempre aparecem. Uma seção marcada mas sem nada para mostrar fica escondida.</small></fieldset>
      <p><button class="btn" type="submit">Salvar</button></p>
    </form>`;
  $('#pg-form').onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    Object.assign(f, { boasVindas: fd.get('boasVindas').trim(), sobre: fd.get('sobre').trim(), capa: fd.get('capa') || 'hero.jpg', mostrar: fd.getAll('mostrar') });
    salvar();
    store.rota();
    alert(pub ? 'Salvo! A página no site já mostra as mudanças.' : 'Salvo! Use Pré-visualizar para ver como ficou.');
  };
}

export function publicarPagina(sim) {
  const f = filialPorId(filialDaPagina());
  if (!f) return;
  if (sim) {
    if (!lerCultosDetalhado(f.cultos).ok.length && !f.endereco) {
      return alert('Antes de publicar, preencha em Congregações pelo menos os cultos fixos e o endereço do templo.');
    }
    if (!confirm(`Publicar a página de ${nomeFilial(f.id)}? Ela fica aberta para qualquer pessoa em:\n${urlPagina(f.id)}`)) return;
    f.pagina = 'Publicada';
    f.publicadaEm = hojeISO();
  } else {
    if (!confirm('Tirar a página do ar? Quem abrir o endereço verá "Página não encontrada" até ela ser publicada de novo.')) return;
    f.pagina = 'Rascunho';
  }
  salvar();
  store.rota();
}

registrarAcoes({
  'trocar-filial': el => trocarFilial(el.dataset.id),
  'prestacao-rede': () => prestacaoRede(),
  'transferir-pessoa': el => transferirPessoa(el.dataset.id),
  'ver-alteracao': el => verAlteracao(+el.dataset.idx),
  'previa-pagina': el => previaPagina(el.dataset.id),
  'publicar-pagina': el => publicarPagina(el.dataset.sim === '1'),
  'copiar-url-pagina': async el => {
    const ok = await copiarTexto(el.dataset.url);
    if (ok) alert('Link copiado!');
  }
});

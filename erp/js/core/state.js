/* Estado centralizado, perfis de acesso (RBAC), referências e utilitários de domínio do ERP. */
import { dbLer, dbSalvar, hojeISO, SEDE_PADRAO } from '../../../assets/js/shared/dados.js';
import { dataBR, diasEntre, addDias } from '../../../assets/js/shared/utils.js';
import { DIAS_SEMANA } from '../../../assets/js/shared/redes.js';
import { Nuvem } from './nuvem.js';

export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];

export const FILIAL_PADRAO = SEDE_PADRAO;
export const GLOBAIS = ['filiais', 'acervo', 'acervoAnexos'];
export const DIAS = DIAS_SEMANA;
export const ETAPAS_PRE = ['Novo contato', 'Contatado', 'Voltou ao culto'];
export const ETAPA_CONVERSAO = 'Decisão por Cristo';
export const ETAPAS_POS = ['Decisão por Cristo', 'No GC', 'Na Escola', 'Batizado', 'Membro'];
export const ETAPAS = [...ETAPAS_PRE, ...ETAPAS_POS];

export function faseCrmDe(v) {
  if (!v) return 'pre';
  if (v.convertido === 'Sim' || v.dataConversao || ETAPAS_POS.includes(v.etapa)) return 'pos';
  if (/Aceitei Jesus|Reconciliação/i.test(v.interesse || '') || /Entreguei|voltando/i.test(v.momento || '')) return 'pos';
  return 'pre';
}
export const PARENTESCO = ['Responsável', 'Cônjuge', 'Filho(a)', 'Outro'];

export const PERFIS = {
  pastor: { nome: 'Pastor / Administrador', icone: '👑', desc: 'Acesso total, inclusive gabinete pastoral', mods: '*' },
  secretaria: {
    nome: 'Secretaria', icone: '🗂️', desc: 'Pessoas, cultos, eventos, escola, comunicação',
    mods: ['painel', 'calendario', 'compromissos', 'acervo', 'pessoas', 'familias', 'visitantes', 'ministerios', 'bloqueios', 'gcs', 'relatoriosGc', 'cultos', 'eventos', 'inscricoes', 'escalas', 'kids', 'expedicionarios', 'expEquipes', 'expEncontros', 'expPontos', 'trilha', 'turmas', 'matriculas', 'oracao', 'avisos', 'patrimonio', 'documentos', 'atas', 'listas']
  },
  tesouraria: {
    nome: 'Tesouraria', icone: '💰', desc: 'Financeiro, missões e patrimônio',
    mods: ['painel', 'calendario', 'compromissos', 'acervo', 'financeiro', 'contas', 'missoes', 'patrimonio', 'eventos', 'inscricoes']
  },
  lider: {
    nome: 'Líder de Ministério', icone: '🎯', desc: 'Ministérios, escalas, eventos, kids',
    mods: ['painel', 'calendario', 'compromissos', 'acervo', 'ministerios', 'escalas', 'bloqueios', 'eventos', 'inscricoes', 'kids', 'expedicionarios', 'expEquipes', 'expEncontros', 'expPontos', 'avisos', 'oracao']
  },
  gc: {
    nome: 'Líder de GC', icone: '🏠', desc: 'Seu Grupo de Conexão e relatórios',
    mods: ['painel', 'calendario', 'compromissos', 'acervo', 'gcs', 'relatoriosGc', 'visitantes', 'trilha', 'oracao']
  }
};

export const PODE_COMO = { pagarReceber: 'financeiro', relatoriosFin: 'financeiro' };

const inicialDb = Nuvem.ativa ? {} : dbLer();

export const store = {
  dbTodo: inicialDb,
  db: inicialDb,
  perfil: Nuvem.ativa ? null : sessionStorage.getItem('conectar_perfil'),
  usuario: null,
  visaoDe: '',
  verFilial: sessionStorage.getItem('conectar_ver_filial') || '',
  estado: {},
  menuFechadas: new Set(),
  historico: [],
  ac: { v: 'inicio', area: null, col: null, id: null, busca: '', itens: [], erro: '', anexos: [], rascunho: null },
  MODULOS: [],
  MOD: {},
  MENU: [],
  RELACIONADOS: {},
  EXPEDICAO: null,
  ACERVO_ROTULO: {},
  // Hooks conectados na inicialização para evitar dependências circulares
  fundir: () => {},
  montarMenu: () => {},
  rota: () => {},
  iniciar: () => {},
  campoFotoHTML: () => '',
  contadorExtras: {}
};

export const actions = new Map();
export function registrarAcoes(mapa) {
  for (const [k, fn] of Object.entries(mapa)) actions.set(k, fn);
}

export const tabela = k => (store.db[k] = store.db[k] || []);

export function salvar() {
  store.fundir();
  return Nuvem.ativa ? Nuvem.salvar(store.dbTodo) : dbSalvar(store.dbTodo);
}

export function pode(m) {
  const alvo = PODE_COMO[m] || m;
  return !!store.perfil && (PERFIS[store.perfil].mods === '*' || PERFIS[store.perfil].mods.includes(alvo));
}

export function visivel(m) {
  return pode(m.id) && (!m.so || m.so === store.perfil);
}

/* Vínculos entre cadastros por ID */
export const REF = {
  pessoas: { rot: p => p.nome, ativo: p => p.status !== 'Inativo' },
  gcs: { rot: g => g.nome },
  familias: { rot: f => f.nome },
  contas: { rot: c => c.nome },
  eventos: { rot: e => `${e.titulo}${e.data ? ' · ' + dataBR(e.data) : ''}` },
  ministerios: { rot: m => m.nome },
  expEquipes: { rot: e => e.nome, ativo: e => e.status !== 'Inativo' },
  expedicionarios: { rot: x => x.nome, ativo: x => x.status !== 'Inativo' },
  turmas: { rot: t => `${(t.modulo || '').split(' –')[0]} · ${nomeDe('pessoas', t.professor) || 's/ prof.'} · ${dataBR(t.inicio)}` }
};

export function nomeDe(ref, id) {
  if (!id) return '';
  const r = tabela(ref).find(x => x.id === id);
  return r ? REF[ref].rot(r) : id;
}

export const opsRef = ref => tabela(ref)
  .filter(REF[ref].ativo || (() => true))
  .map(r => ({ v: r.id, t: REF[ref].rot(r) }))
  .toSorted((a, b) => a.t.localeCompare(b.t));

export function opsDe(c) {
  if (c.ref) return opsRef(c.ref);
  const ops = typeof c.op === 'function' ? c.op() : (c.op || []);
  return ops.map(o => (typeof o === 'object' ? o : { v: o, t: o }));
}

export function textoCampo(c, v) {
  if (v == null) return '';
  if (c?.ref) return Array.isArray(v) ? v.map(x => nomeDe(c.ref, x)).join(', ') : nomeDe(c.ref, v);
  return Array.isArray(v) ? v.join(', ') : String(v);
}

/* Utilitários de domínio compartilhados entre módulos */
export const diaSemana = iso => new Date(iso + 'T12:00').getDay();
export const linkZap = tel => (tel ? ` <a class="btn peq sec" target="_blank" rel="noopener" href="https://wa.me/55${String(tel).replace(/\D/g, '')}">WhatsApp</a>` : '');
export const zapCom = (tel, txt) => `https://wa.me/55${String(tel).replace(/\D/g, '')}?text=${encodeURIComponent(txt)}`;
export const pessoa = id => tabela('pessoas').find(p => p.id === id);
export const membrosAtivos = () => tabela('pessoas').filter(p => p.tipo === 'Membro' && p.status === 'Ativo');
export const idadeDe = nasc => (nasc ? Math.floor(diasEntre(nasc, hojeISO()) / 365.25) : null);
export const idadeEm = (p, iso) => (p.nascimento ? Math.floor(diasEntre(p.nascimento, iso) / 365.25) : null);
export const porExtenso = iso => (iso ? new Date(iso + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : '____ de __________ de ______');

export function gen(p) {
  if (p?.sexo === 'Masculino') return { o: 'o', irmao: 'o irmão', ele: 'ele', batizado: 'batizado', proprio: 'do próprio', admitido: 'admitido' };
  if (p?.sexo === 'Feminino') return { o: 'a', irmao: 'a irmã', ele: 'ela', batizado: 'batizada', proprio: 'da própria', admitido: 'admitida' };
  return { o: 'o(a)', irmao: 'o(a) irmão(ã)', ele: 'ele(a)', batizado: 'batizado(a)', proprio: 'do(a) próprio(a)', admitido: 'admitido(a)' };
}

export function rolDe(p) {
  if (!p.rol) {
    p.rol = Math.max(0, ...tabela('pessoas').map(x => +x.rol || 0)) + 1;
    salvar();
  }
  return p.rol;
}

export function direitoVoto(iso = hojeISO()) {
  const aptos = [];
  const semDados = [];
  membrosAtivos().forEach(p => {
    const id = idadeEm(p, iso);
    if (id == null || !p.membroDesde) { semDados.push(p); return; }
    if (id >= 18 && p.membroDesde <= addDias(iso, -182)) aptos.push(p);
  });
  const ordem = (a, b) => a.nome.localeCompare(b.nome);
  return { aptos: aptos.toSorted(ordem), semDados: semDados.toSorted(ordem), maioria: Math.floor(aptos.length / 2) + 1 };
}

export const realizado = f => f.situacao !== 'Pendente';
export const somaTipo = (arr, t) => arr.filter(x => x.tipo === t).reduce((s, x) => s + (+x.valor || 0), 0);

export function saldoConta(cid) {
  const c = tabela('contas').find(x => x.id === cid) || {};
  const l = tabela('financeiro').filter(f => f.conta === cid && realizado(f) && (!c.inicio || f.data >= c.inicio));
  return (+c.saldoInicial || 0) + somaTipo(l, 'Entrada') - somaTipo(l, 'Saída');
}

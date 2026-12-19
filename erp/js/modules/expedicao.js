/* Módulo Expedição 2:52: níveis, frequência, insígnias e ranking de equipes. */
import { hojeISO } from '../../../assets/js/shared/dados.js';
import { esc } from '../../../assets/js/shared/utils.js';
import { store, tabela, salvar, idadeDe, registrarAcoes } from '../core/state.js';

export const EXP_AREAS = [
  { k: 'Sabedoria', c: 'Sab' },
  { k: 'Estatura', c: 'Est' },
  { k: 'Graça com Deus', c: 'Deus' },
  { k: 'Graça com os outros', c: 'Outros' }
];
export const EXP_NIVEIS = ['Bússola', 'Mapa', 'Trilha', 'Guia'];
export const EXP_ESP = {
  'Sabedoria': ['Panorama da Bíblia', 'Detetive da Bíblia', 'Perguntas difíceis', 'Doutrinas da fé', 'Heróis da fé', 'Missões e povos'],
  'Estatura': ['Primeiros socorros', 'Cozinha', 'Dinheiro com sabedoria', 'Seguro na internet', 'Orientação e trilha', 'Mãos à obra'],
  'Graça com Deus': ['Oração', 'Devocional', 'Memória da Palavra', 'Adoração', 'Jejum digital', 'Meu testemunho'],
  'Graça com os outros': ['Falar em público', 'Mídia com propósito', 'Servir a cidade', 'Amizade e conflitos', 'Família', 'Liderança']
};
export const EXP_ESP_OPS = Object.entries(EXP_ESP).flatMap(([a, l]) => l.map(n => `${a} · ${n}`));
export const EXP_PRESENCA_MIN = 75;

export function expAreasFaltando(x) {
  const precisa = EXP_NIVEIS.indexOf(x.nivel || EXP_NIVEIS[0]) + 1;
  const conta = a => (x.insignias || []).filter(i => i.split(' · ')[0] === a).length;
  return EXP_AREAS.filter(a => conta(a.k) < precisa);
}

export function expFrequencia(x) {
  const desde = x.nivelDesde || x.entrada || '';
  const encs = tabela('expEncontros').filter(e => e.data >= desde && e.data <= hojeISO());
  if (!encs.length) return null;
  return Math.round(100 * encs.filter(e => (e.presencas || []).includes(x.id)).length / encs.length);
}

export function expProntoSubir(x) {
  if (x.status === 'Inativo' || (x.nivel || EXP_NIVEIS[0]) === EXP_NIVEIS.at(-1)) return false;
  const f = expFrequencia(x);
  return !expAreasFaltando(x).length && x.servico === 'Sim' && f != null && f >= EXP_PRESENCA_MIN;
}

export function tagSubirNivel(x) {
  const nivel = x.nivel || EXP_NIVEIS[0];
  if (nivel === EXP_NIVEIS.at(-1)) return '<span class="tag azul">Guia: nível final</span>';
  if (expProntoSubir(x)) return `<span class="tag verde">pronto para ${EXP_NIVEIS[EXP_NIVEIS.indexOf(nivel) + 1]}</span>`;
  const falta = expAreasFaltando(x).map(a => a.c);
  const f = expFrequencia(x);
  const itens = [
    ...(falta.length ? ['falta ' + falta.join(', ')] : []),
    ...(x.servico !== 'Sim' ? ['serviço'] : []),
    ...(f == null ? ['sem encontros'] : f < EXP_PRESENCA_MIN ? ['presença'] : [])
  ];
  return `<small style="color:var(--muted)">${esc(itens.join(' · ') || 'sem encontros lançados')}</small>`;
}

export function subirNivel(id) {
  const x = tabela('expedicionarios').find(r => r.id === id);
  if (!x) return;
  const atual = x.nivel || EXP_NIVEIS[0];
  const prox = EXP_NIVEIS[EXP_NIVEIS.indexOf(atual) + 1];
  if (!prox || !confirm(`${x.nome} sobe de ${atual} para ${prox}. Confirmar? (Celebre no culto, com a família!)`)) return;
  x.nivel = prox;
  x.nivelDesde = hojeISO();
  x.servico = 'Não';
  salvar();
  store.rota();
}

export function validarExpedicionario(n) {
  const i = idadeDe(n.nascimento);
  if (i != null && (i < 9 || i > 14)) return { aviso: `${n.nome} tem ${i} anos. A Expedição 2:52 é para 10 a 13 anos.` };
  if (n.autorizacao !== 'Entregue') return { aviso: 'A autorização escrita dos pais ainda não foi entregue. Sem ela, o expedicionário não deve participar de atividades nem de saídas.' };
  return null;
}

export const pontosEquipe = eid => tabela('expPontos').filter(p => p.equipe === eid).reduce((s, p) => s + (+p.pontos || 0), 0);

export function renderTopoExpedicao(el) {
  const xs = tabela('expedicionarios').filter(x => x.status !== 'Inativo');
  const porNivel = EXP_NIVEIS.map(n => xs.filter(x => (x.nivel || EXP_NIVEIS[0]) === n).length);
  const prontos = xs.filter(expProntoSubir);
  const semAut = xs.filter(x => x.autorizacao !== 'Entregue');
  el.innerHTML = `<div class="kpis">${EXP_NIVEIS.map((n, i) => `<div class="kpi"><small>${n}</small><b>${porNivel[i]}</b></div>`).join('')}
    <div class="kpi dest"><small>Prontos para subir</small><b>${prontos.length}</b></div>
    <div class="kpi ${semAut.length ? 'cheia' : ''}"><small>Sem autorização dos pais</small><b>${semAut.length}</b></div></div>`;
}

export function renderRankingExp(el) {
  const eqs = tabela('expEquipes')
    .filter(e => e.status !== 'Inativo')
    .map(e => ({ e, p: pontosEquipe(e.id) }))
    .toSorted((a, b) => b.p - a.p);
  const semDois = tabela('expEquipes').filter(e => e.status !== 'Inativo' && !(e.conselheiro && e.conselheiro2));
  el.innerHTML = `<div class="paineis alertas">
    <div class="painel"><h3>🏆 Ranking das equipes</h3>${eqs.length ? `<ul class="lista-p">${eqs.map((x, i) => `<li><span>${i + 1}º ${esc(x.e.nome)}</span><small>${x.p} pontos</small></li>`).join('')}</ul>` : '<p class="desc-mod">Nenhuma equipe cadastrada.</p>'}</div>
    <div class="painel ${semDois.length ? 'atencao' : ''}"><h3>🛡️ Equipes sem dois adultos</h3>${semDois.length ? `<ul class="lista-p">${semDois.map(e => `<li><span>${esc(e.nome)}</span></li>`).join('')}</ul>` : '<p class="desc-mod">Todas as equipes têm dois adultos responsáveis.</p>'}</div>
  </div>`;
}

registrarAcoes({
  'subir-nivel': el => subirNivel(el.dataset.id)
});

/* Semente inicial do ERP e migração v1 → v2 (vínculos por ID). */
import { MINISTERIOS_BASE, novoId } from '../../../assets/js/shared/dados.js';
import { dataBR } from '../../../assets/js/shared/utils.js';
import { Nuvem } from './nuvem.js';
import { store, tabela, salvar, REF } from './state.js';

export function semear() {
  if (store.db._semeado) return;
  if (Nuvem.ativa && !['pastor', 'secretaria'].includes(store.perfil)) return;
  store.db.ministerios = MINISTERIOS_BASE.map(m => ({
    id: novoId(), nome: m.nome, icone: m.icone, desc: m.desc, status: m.apoio ? 'Em formação' : 'Ativo'
  }));
  const idMin = n => store.db.ministerios.find(m => m.nome === n).id;
  const pastor = {
    id: novoId(), nome: 'William R. Bica Naiff', tipo: 'Membro', status: 'Ativo', sexo: 'Masculino',
    nascimento: '', batizado: 'Sim', ministerios: [idMin('Apostólico'), idMin('Pastoral')],
    obs: 'Pastor. Preencher a data de nascimento.'
  };
  store.db.pessoas = [pastor];
  store.db.ministerios.find(m => m.nome === 'Pastoral').lider = pastor.id;
  store.db._v = 2;
  store.db.cultos = [
    { id: novoId(), data: '2021-12-19', tipo: 'Céus e Terra (domingo)', tema: 'Culto Céus e Terra', video: 'https://www.youtube.com/watch?v=aDeq7v4HBFU' },
    { id: novoId(), data: '2021-12-15', tipo: 'Aviva-nos (quarta)', tema: 'Culto Aviva-nos', video: 'https://www.youtube.com/watch?v=ay1419DnGZk' },
    { id: novoId(), data: '2021-12-05', tipo: 'Santa Ceia', tema: 'Santa Ceia', video: 'https://www.youtube.com/watch?v=fbizY_X9giE' }
  ];
  store.db._semeado = 1;
  salvar();
}

export function migrar() {
  if (!store.db._semeado || store.db._v >= 2) return;
  if (Nuvem.ativa && !['pastor', 'secretaria'].includes(store.perfil)) return;
  const porNome = ref => Object.fromEntries(tabela(ref).map(r => [REF[ref].rot(r), r.id]));
  const turmasAntigas = Object.fromEntries(tabela('turmas').map(t => [
    `${(t.modulo || '').split(' –')[0]} · ${t.professor || 's/ prof.'} · ${dataBR(t.inicio)}`, t.id
  ]));
  const mapas = { pessoas: porNome('pessoas'), gcs: porNome('gcs'), ministerios: porNome('ministerios'), turmas: turmasAntigas };
  const ids = ref => new Set(tabela(ref).map(r => r.id));
  for (const m of store.MODULOS) {
    if (!m.campos) continue;
    for (const c of m.campos.filter(x => x.ref)) {
      const ok = ids(c.ref);
      const conv = v => (!v || ok.has(v) ? v : (mapas[c.ref][v] || v));
      tabela(m.id).forEach(r => {
        if (r[c.k] != null) r[c.k] = Array.isArray(r[c.k]) ? r[c.k].map(conv) : conv(r[c.k]);
      });
    }
  }
  store.db._v = 2;
  salvar();
}

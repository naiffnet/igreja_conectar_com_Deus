/* Persistência em nuvem do ERP via Supabase.
   Ao salvar, apenas o diff em relação ao espelho é enviado ao banco. */
import { getNuvemConfig } from '../../../assets/js/shared/config.js';
import { novoId } from '../../../assets/js/shared/dados.js';

const cfg = getNuvemConfig();
const ativa = !!(cfg.url && cfg.chave && window.supabase);
const sb = ativa
  ? window.supabase.createClient(cfg.url, cfg.chave, {
      auth: { persistSession: true, storage: window.sessionStorage }
    })
  : null;

let espelho = new Map();
let fila = Promise.resolve();
let pendentes = 0;
let carregadoEm = 0;
const SEP = '\u0001';

function linhas(db) {
  const m = new Map();
  for (const [k, v] of Object.entries(db)) {
    if (Array.isArray(v)) {
      for (const r of v) {
        if (!r || typeof r !== 'object') continue;
        if (!r.id) r.id = novoId();
        m.set(k + SEP + r.id, { tabela: k, id: String(r.id), dados: r });
      }
    } else if (k.startsWith('_')) {
      m.set('_meta' + SEP + k, { tabela: '_meta', id: k, dados: { v } });
    }
  }
  return m;
}

function status(t, cor) {
  const el = document.getElementById('nuvem-status');
  if (el) {
    el.textContent = t;
    el.style.color = cor || '';
  }
}

async function carregar() {
  const db = {};
  const novo = new Map();
  const PAG = 1000;
  for (let de = 0; ; de += PAG) {
    const { data, error } = await sb.from('erp_registros').select('tabela,id,dados')
      .order('tabela').order('id').range(de, de + PAG - 1);
    if (error) throw error;
    for (const r of data) {
      if (r.tabela === '_meta') db[r.id] = r.dados?.v;
      else (db[r.tabela] = db[r.tabela] || []).push(r.dados);
      novo.set(r.tabela + SEP + r.id, JSON.stringify(r.dados));
    }
    if (data.length < PAG) break;
  }
  espelho = novo;
  carregadoEm = Date.now();
  status('✓ Salvo na nuvem', 'var(--verde)');
  return db;
}

function salvar(db) {
  const atual = linhas(db);
  const up = [];
  const del = {};
  for (const [k, l] of atual) {
    const j = JSON.stringify(l.dados);
    if (espelho.get(k) !== j) up.push({ ...l, j, k });
  }
  for (const k of espelho.keys()) {
    if (!atual.has(k)) {
      const [t, id] = k.split(SEP);
      (del[t] = del[t] || []).push(id);
    }
  }
  if (!up.length && !Object.keys(del).length) return fila;
  pendentes++;
  status('Salvando…', 'var(--muted)');
  fila = fila.then(async () => {
    for (let i = 0; i < up.length; i += 300) {
      const lote = up.slice(i, i + 300);
      const { error } = await sb.from('erp_registros')
        .upsert(lote.map(({ tabela, id, dados }) => ({ tabela, id, dados })), { onConflict: 'tabela,id' });
      if (error) throw error;
      lote.forEach(l => espelho.set(l.k, l.j));
    }
    for (const [t, ids] of Object.entries(del)) {
      for (let i = 0; i < ids.length; i += 200) {
        const parte = ids.slice(i, i + 200);
        const { error } = await sb.from('erp_registros').delete().eq('tabela', t).in('id', parte);
        if (error) throw error;
        parte.forEach(id => espelho.delete(t + SEP + id));
      }
    }
  }).then(() => {
    if (--pendentes === 0) status('✓ Salvo na nuvem', 'var(--verde)');
  }).catch(e => {
    pendentes = Math.max(0, pendentes - 1);
    console.error(e);
    status('⚠ Não salvou', 'var(--vermelho)');
    const semPermissao = /row-level security|permission|42501/i.test((e.message || '') + (e.code || ''));
    alert(semPermissao
      ? 'Seu perfil não tem permissão para gravar este registro. A alteração não foi salva.'
      : 'Não foi possível salvar na nuvem (verifique a internet). A tela será recarregada com os dados do banco.');
    window.dispatchEvent(new Event('nuvem-recarregar'));
  });
  return fila;
}

window.addEventListener('beforeunload', e => {
  if (pendentes > 0) {
    e.preventDefault();
    e.returnValue = '';
  }
});

export const Nuvem = {
  ativa,
  sb,
  carregar,
  salvar,
  ocupada: () => pendentes > 0,
  idadeMin: () => (Date.now() - carregadoEm) / 60000
};

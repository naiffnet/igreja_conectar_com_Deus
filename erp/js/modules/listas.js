/* Listas segmentadas e envio individual via WhatsApp (respeita LGPD). */
import { hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, dataBR, mesAtual, baixarBlob } from '../../../assets/js/shared/utils.js';
import { copiarTexto } from '../../../assets/js/shared/dialog.js';
import { $, store, tabela, nomeDe, opsRef, idadeEm, direitoVoto, registrarAcoes } from '../core/state.js';
import { responsaveisDa } from './familias.js';

export const PRESETS_LISTA = {
  'Aniversariantes do mês': { niver: true },
  'Membros e congregados sem GC': { tipos: ['Membro', 'Congregado'], gc: '_sem' },
  'Pais e responsáveis do Kids': { kids: true, tipos: [] },
  'Membros com direito a voto': { voto: true, tipos: ['Membro'] }
};

export function filtroListaPadrao() {
  return {
    tipos: ['Membro', 'Congregado'], gc: '', min: '', ministerio: '', bairro: '', sexo: '', idMin: '', idMax: '', niver: false, kids: false, voto: false,
    msg: 'Olá, {nome}! 😊 Aqui é da Igreja Conectar com Deus. '
  };
}

export function resultadoLista(f) {
  const mm = mesAtual().slice(5);
  const hoje = hojeISO();
  let ps = tabela('pessoas').filter(p => p.status === 'Ativo' || !p.status);
  if (f.kids) {
    const ids = new Set();
    tabela('criancas').forEach(k => { if (k.familia) responsaveisDa(k.familia).forEach(p => ids.add(p.id)); });
    ps = ps.filter(p => ids.has(p.id));
  } else if (f.voto) {
    ps = direitoVoto().aptos;
  } else if (f.tipos.length) {
    ps = ps.filter(p => f.tipos.includes(p.tipo));
  }
  if (f.gc === '_sem') ps = ps.filter(p => !p.gc);
  else if (f.gc) ps = ps.filter(p => p.gc === f.gc);
  if (f.ministerio) ps = ps.filter(p => (p.ministerios || []).includes(f.ministerio));
  if (f.bairro) ps = ps.filter(p => (p.bairro || '').toLowerCase().includes(f.bairro.toLowerCase()));
  if (f.sexo) ps = ps.filter(p => p.sexo === f.sexo);
  if (f.idMin !== '' || f.idMax !== '') {
    ps = ps.filter(p => {
      const i = idadeEm(p, hoje);
      return i != null && (f.idMin === '' || i >= +f.idMin) && (f.idMax === '' || i <= +f.idMax);
    });
  }
  if (f.niver) {
    ps = ps.filter(p => (p.nascimento || '').slice(5, 7) === mm).toSorted((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));
  } else {
    ps = ps.toSorted((a, b) => a.nome.localeCompare(b.nome));
  }
  return {
    todos: ps,
    comFone: ps.filter(p => p.telefone && p.aceitaMsg !== 'Não'),
    naoAceita: ps.filter(p => p.aceitaMsg === 'Não'),
    semFone: ps.filter(p => !p.telefone && p.aceitaMsg !== 'Não')
  };
}

export const msgPara = (msg, p) => msg.replace(/\{nome\}/g, p.nome.split(' ')[0]);

export function renderListas() {
  const f = store.estado.listas ||= filtroListaPadrao();
  const sel = (id, ops, v, todos) => `<select id="${id}"><option value="">${todos}</option>${ops.map(o => `<option value="${esc(o.v)}" ${o.v === v ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;
  $('#conteudo').innerHTML = `<p class="desc-mod">Monte uma lista de pessoas e fale com cada uma pelo WhatsApp. O envio é um clique por pessoa, pelo seu próprio WhatsApp: nada de disparo em massa, que pode bloquear o número. Quem marcou que não aceita mensagens fica de fora (LGPD, Estatuto art. 43).</p>
    <div class="modos">${Object.keys(PRESETS_LISTA).map(n => `<button type="button" class="btn peq sec" data-acao="preset-lista" data-preset="${esc(n)}">${esc(n)}</button>`).join('')}<button type="button" class="btn peq sec" data-acao="limpar-lista">Limpar</button></div>
    <div class="caixa filtros-lista">
      <div class="chks">${['Membro', 'Congregado', 'Visitante'].map(t => `<label class="chk"><input type="checkbox" data-tipo="${t}" ${f.tipos.includes(t) ? 'checked' : ''}>${t}</label>`).join('')}
        <label class="chk"><input type="checkbox" id="l-niver" ${f.niver ? 'checked' : ''}>Aniversariantes do mês</label></div>
      <div class="ferramentas">
        <select id="l-gc"><option value="">GC: todos</option><option value="_sem" ${f.gc === '_sem' ? 'selected' : ''}>Sem GC</option>${opsRef('gcs').map(o => `<option value="${o.v}" ${o.v === f.gc ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>
        ${sel('l-min', opsRef('ministerios'), f.ministerio, 'Ministério: todos')}
        ${sel('l-sexo', [{ v: 'Feminino', t: 'Mulheres' }, { v: 'Masculino', t: 'Homens' }], f.sexo, 'Homens e mulheres')}
        <input id="l-bairro" placeholder="Bairro" value="${esc(f.bairro)}">
        <input id="l-idmin" type="number" min="0" placeholder="Idade de" value="${esc(f.idMin)}"><input id="l-idmax" type="number" min="0" placeholder="até" value="${esc(f.idMax)}">
      </div>
      ${f.kids || f.voto ? `<p class="desc-mod" style="margin:.4rem 0 0">Lista especial: <b>${f.kids ? 'pais e responsáveis do Kids' : 'membros com direito a voto'}</b>. Os outros filtros refinam essa lista.</p>` : ''}
      <label class="largo">Mensagem (use {nome} para o primeiro nome)<textarea id="l-msg" rows="2">${esc(f.msg)}</textarea></label>
    </div><div id="l-res"></div>`;
  const ler = () => {
    f.tipos = [...document.querySelectorAll('[data-tipo]:checked')].map(i => i.dataset.tipo);
    Object.assign(f, {
      niver: $('#l-niver').checked, gc: $('#l-gc').value, ministerio: $('#l-min').value, sexo: $('#l-sexo').value,
      bairro: $('#l-bairro').value, idMin: $('#l-idmin').value, idMax: $('#l-idmax').value, msg: $('#l-msg').value
    });
    desenharLista();
  };
  document.querySelectorAll('.filtros-lista input, .filtros-lista select, .filtros-lista textarea').forEach(e => { e.oninput = ler; });
  desenharLista();
}

export function presetLista(n) {
  store.estado.listas = { ...filtroListaPadrao(), ...PRESETS_LISTA[n] };
  renderListas();
}

export function desenharLista() {
  const f = store.estado.listas;
  const r = resultadoLista(f);
  const zap = p => `https://wa.me/55${p.telefone.replace(/\D/g, '')}?text=${encodeURIComponent(msgPara(f.msg, p))}`;
  $('#l-res').innerHTML = `<div class="ferramentas" style="margin-top:1rem"><b>${r.comFone.length} pessoa(s) com WhatsApp</b>
      <span class="desc-mod" style="margin:0">${r.semFone.length ? `· ${r.semFone.length} sem telefone` : ''}${r.naoAceita.length ? ` · ${r.naoAceita.length} não aceita(m) mensagens` : ''}</span>
      <span style="flex:1"></span>
      <button type="button" class="btn sec" data-acao="copiar-lista" data-modo="nomes">📋 Copiar nomes</button>
      <button type="button" class="btn sec" data-acao="copiar-lista" data-modo="fones">📋 Copiar telefones</button>
      <button type="button" class="btn sec" data-acao="csv-lista">⬇ Planilha</button></div>
    <div class="caixa"><div class="tabela-wrap" tabindex="0" role="region" aria-label="Lista de pessoas">${r.todos.length ? `<table><thead><tr><th>Nome</th><th>Tipo</th><th>WhatsApp</th><th>GC</th>${f.niver ? '<th>Aniversário</th>' : ''}<th></th></tr></thead><tbody>
      ${r.todos.map(p => `<tr class="${r.comFone.includes(p) ? '' : 'apagada'}"><td>${esc(p.nome)}</td><td>${esc(p.tipo || '')}</td><td>${esc(p.telefone || '—')}</td><td>${esc(nomeDe('gcs', p.gc)) || '—'}</td>
        ${f.niver ? `<td>${dataBR(p.nascimento).slice(0, 5)}</td>` : ''}
        <td class="acoes">${r.comFone.includes(p) ? `<a class="btn peq" target="_blank" rel="noopener" href="${zap(p)}" data-marcar-enviado>💬 Enviar</a>` : p.aceitaMsg === 'Não' ? '<small>não aceita</small>' : '<small>sem telefone</small>'}</td></tr>`).join('')}</tbody></table>`
      : '<div class="vazio">Ninguém nesta lista.</div>'}</div></div>`;
}

export async function copiarLista(o) {
  const r = resultadoLista(store.estado.listas);
  const t = o === 'nomes' ? r.todos.map(p => p.nome).join('\n') : r.comFone.map(p => p.telefone).join('\n');
  const ok = await copiarTexto(t);
  if (ok) alert(`${o === 'nomes' ? r.todos.length + ' nome(s)' : r.comFone.length + ' telefone(s)'} copiado(s).`);
}

export function csvLista() {
  const r = resultadoLista(store.estado.listas);
  const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const lin = r.todos.map(p => [p.nome, p.tipo, p.telefone, p.email, p.bairro, nomeDe('gcs', p.gc), dataBR(p.nascimento)].map(q).join(';'));
  baixarBlob(new Blob(['\ufeff' + ['Nome;Tipo;WhatsApp;E-mail;Bairro;GC;Nascimento', ...lin].join('\n')], { type: 'text/csv;charset=utf-8' }), `conectar-lista-${hojeISO()}.csv`);
}

registrarAcoes({
  'preset-lista': el => presetLista(el.dataset.preset),
  'limpar-lista': () => { store.estado.listas = filtroListaPadrao(); renderListas(); },
  'copiar-lista': el => copiarLista(el.dataset.modo),
  'csv-lista': () => csvLista()
});

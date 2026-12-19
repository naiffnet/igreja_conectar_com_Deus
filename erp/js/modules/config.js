/* Configurações do ERP: perfis, usuários na nuvem, backup/restauração e zerar dados. */
import { DB_KEY, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, baixarBlob, sanitizarJson } from '../../../assets/js/shared/utils.js';
import { Nuvem } from '../core/nuvem.js';
import { $, store, PERFIS, tabela, salvar, registrarAcoes } from '../core/state.js';
import { ehRede, variasFiliais, listaFiliais, nomeFilial, sedeId, minhaFilial, fundir, definirDados, migrarFiliais } from '../core/filiais-state.js';
import { semear, migrar } from '../core/seed.js';

export function renderConfig() {
  $('#conteudo').innerHTML = `
    <div class="paineis">
      <div class="painel"><h3>Perfis de acesso</h3><ul class="lista-p">
        ${Object.values(PERFIS).map(p => `<li><span>${p.icone} <b>${p.nome}</b><br><small style="color:var(--muted)">${p.desc}</small></span></li>`).join('')}</ul></div>
      ${Nuvem.ativa ? `<div class="painel" style="grid-column:1/-1"><h3>👤 Usuários do sistema</h3>
        <p class="desc-mod">Cada líder cria a própria conta em "Primeiro acesso" na tela de entrada. Depois, escolha aqui o perfil dele. Sem perfil, a pessoa não vê nada.</p>
        <div id="usuarios">Carregando…</div></div>` : ''}
      <div class="painel"><h3>Backup dos dados</h3>
        <p class="desc-mod">${Nuvem.ativa ? 'Os dados ficam no banco da igreja (Supabase, São Paulo). O plano gratuito não faz backup automático: baixe uma cópia toda semana e guarde no Drive da igreja.'
          : 'No protótipo os dados ficam só neste navegador. Faça backup com frequência.'}</p>
        <p><button type="button" class="btn" data-acao="backup">⬇ Baixar backup (JSON)</button></p>
        ${ehRede() ? `<p><label class="btn sec" style="display:inline-block">⬆ ${Nuvem.ativa ? 'Importar backup para a nuvem' : 'Restaurar backup'}<input type="file" id="cfg-restaurar" accept=".json" hidden></label></p>
        <p><button type="button" class="btn perigo" data-acao="zerar">Apagar todos os dados</button></p>` : '<p class="desc-mod">Restaurar backup e apagar dados ficam com o pastor presidente, porque valem para a rede inteira.</p>'}</div>
      <div class="painel"><h3>📱 QR Code para as lives</h3>
        <p class="desc-mod">QR Codes e faixas prontas para colocar na transmissão: quem assiste de casa abre o cadastro ou o pedido de oração direto no celular.</p>
        <p><a class="btn" href="../qr-live.html" target="_blank" rel="noopener">Abrir QR Codes</a></p></div>
    </div>`;
  const inp = $('#cfg-restaurar');
  if (inp) inp.onchange = () => restaurar(inp);
  if (Nuvem.ativa) listarUsuarios();
}

export async function listarUsuarios() {
  const { data, error } = await Nuvem.sb.from('erp_usuarios').select('*').order('criado_em');
  const el = $('#usuarios');
  if (!el) return;
  if (error) { el.textContent = 'Erro ao ler usuários: ' + error.message; return; }
  const gcs = tabela('gcs').toSorted((a, b) => a.nome.localeCompare(b.nome));
  const rede = ehRede();
  const colF = rede ? variasFiliais() || data.some(u => u.filial) : true;
  const opsF = u => (rede
    ? `<option value="" ${!u.filial ? 'selected' : ''}>${u.papel === 'pastor' ? '🏛️ Toda a rede (presidente)' : '⛪ ' + esc(nomeFilial(sedeId())) + ' (sede)'}</option>`
      + listaFiliais().map(f => `<option value="${esc(f.id)}" ${u.filial === f.id ? 'selected' : ''}>⛪ ${esc(nomeFilial(f.id))}</option>`).join('')
    : `<option value="${esc(minhaFilial())}">⛪ ${esc(nomeFilial(minhaFilial()))}</option>`);
  el.innerHTML = `${rede && colF ? '<p class="desc-mod">Um usuário com perfil <b>Pastor</b> e congregação "Toda a rede" é pastor presidente: vê e altera todas as congregações. Com uma congregação escolhida, é o pastor local dela.</p>' : ''}
    <div class="tabela-wrap" tabindex="0" role="region" aria-label="Usuários do sistema"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th>${colF ? '<th>Congregação</th>' : ''}<th>GC (só líder de GC)</th><th></th></tr></thead><tbody>
    ${data.map(u => `<tr data-u="${u.user_id}">
      <td><input class="u-nome" value="${esc(u.nome || '')}" placeholder="Nome"></td>
      <td>${esc(u.email || '')}</td>
      <td><select class="u-papel"><option value="">⛔ Sem acesso</option>${Object.entries(PERFIS).filter(([k]) => rede || k !== 'pastor' || u.papel === 'pastor').map(([k, p]) => `<option value="${k}" ${u.papel === k ? 'selected' : ''}>${p.icone} ${p.nome}</option>`).join('')}</select></td>
      ${colF ? `<td><select class="u-filial" ${rede ? '' : 'disabled'}>${opsF(u)}</select></td>` : ''}
      <td><select class="u-gc"><option value="">—</option>${gcs.map(g => `<option value="${g.id}" ${u.gc === g.id ? 'selected' : ''}>${esc(g.nome)}</option>`).join('')}</select></td>
      <td style="white-space:nowrap"><button type="button" class="btn peq" data-acao="salvar-usuario" data-id="${esc(u.user_id)}">Salvar</button>
        ${u.user_id === store.usuario.user_id ? '' : `<button type="button" class="btn peq perigo" data-acao="remover-usuario" data-id="${esc(u.user_id)}">Remover</button>`}</td></tr>`).join('')}
    </tbody></table></div>`;
}

export async function salvarUsuario(id) {
  const tr = document.querySelector(`tr[data-u="${id}"]`);
  const papel = tr.querySelector('.u-papel').value || null;
  const gc = tr.querySelector('.u-gc').value || null;
  if (papel === 'gc' && !gc) return alert('Escolha o GC que este líder vai acompanhar.');
  const filial = ehRede() ? (tr.querySelector('.u-filial')?.value || null) : minhaFilial();
  if (!ehRede() && papel === 'pastor' && id !== store.usuario.user_id) return alert('Só o pastor presidente define quem é pastor de uma congregação.');
  if (id === store.usuario.user_id && ehRede() && filial) return alert('Você é o pastor presidente: a sua conta precisa continuar em "Toda a rede".');
  const { error } = await Nuvem.sb.from('erp_usuarios').update({ nome: tr.querySelector('.u-nome').value.trim(), papel, gc: papel === 'gc' ? gc : null, filial }).eq('user_id', id);
  if (error) return alert('Não foi possível salvar: ' + error.message);
  alert('Usuário atualizado. A mudança vale a partir do próximo login dele.');
  listarUsuarios();
}

export async function removerUsuario(id) {
  if (!confirm('Remover o acesso desta pessoa ao sistema? A conta de login continua existindo, mas sem perfil.')) return;
  const { error } = await Nuvem.sb.from('erp_usuarios').update({ papel: null, gc: null, ...(ehRede() ? {} : { filial: minhaFilial() }) }).eq('user_id', id);
  if (error) return alert('Não foi possível remover: ' + error.message);
  listarUsuarios();
}

export function backup() {
  fundir();
  baixarBlob(new Blob([JSON.stringify(store.dbTodo, null, 2)], { type: 'application/json' }), `conectar-backup-${hojeISO()}.json`);
}

export function restaurar(inp) {
  const f = inp.files[0];
  if (!f) return;
  if (f.size > 10 * 1048576) { inp.value = ''; return alert('Arquivo grande demais (máximo 10 MB).'); }
  f.text().then(t => {
    let novo;
    try { novo = sanitizarJson(JSON.parse(t)); } catch { return alert('Arquivo inválido: não é um JSON.'); }
    const tabelas = ['pessoas', 'ministerios', 'visitantes', 'financeiro', 'gcs', 'cultos'];
    if (!novo || typeof novo !== 'object' || Array.isArray(novo) || !tabelas.some(k => Array.isArray(novo[k]))
        || Object.entries(novo).some(([k, v]) => !k.startsWith('_') && !Array.isArray(v))) {
      return alert('Este arquivo não é um backup do sistema da Conectar. Nada foi alterado.');
    }
    if (!confirm('Substituir TODOS os dados atuais por este backup?')) return;
    definirDados(novo);
    salvar();
    migrar();
    migrarFiliais();
    alert('Backup restaurado.');
    store.montarMenu();
    store.rota();
  });
  inp.value = '';
}

export function zerar() {
  if (Nuvem.ativa) {
    if (prompt('Isto apaga TODOS os dados da igreja no banco, para todos os usuários. Baixe um backup antes.\nPara confirmar, digite APAGAR:') !== 'APAGAR') return;
    definirDados({});
    semear();
    migrarFiliais();
    salvar();
    store.montarMenu();
    store.rota();
    return;
  }
  if (!confirm('Apagar TODOS os dados do sistema neste navegador? Faça um backup antes. Esta ação não pode ser desfeita.')) return;
  localStorage.removeItem(DB_KEY);
  definirDados({});
  semear();
  migrarFiliais();
  salvar();
  store.montarMenu();
  store.rota();
}

registrarAcoes({
  'backup': () => backup(),
  'zerar': () => zerar(),
  'salvar-usuario': el => salvarUsuario(el.dataset.id),
  'remover-usuario': el => removerUsuario(el.dataset.id)
});

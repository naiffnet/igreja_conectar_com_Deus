/* =========================================================
   LGPD no ERP
   • Pedidos do titular: achar tudo o que a igreja guarda de uma pessoa, entregar uma cópia
     (art. 18, II) e anonimizar quando ela pedir para apagar (art. 18, IV e VI).
   • Sessão: no modo nuvem, o login encerra sozinho depois de 30 minutos sem uso.
   ========================================================= */

const LGPD_PESSOAIS = ['nome', 'telefone', 'whatsapp', 'email', 'bairro', 'cidade', 'endereco', 'nascimento', 'sexo', 'estadoCivil',
  'obs', 'pedido', 'alergias', 'saude', 'autorizados', 'autorizacao', 'responsavel', 'igrejaAnterior', 'foto', 'momento', 'interesse'];
// tabelas que não são de pessoas (o titular só aparece nelas citado por id)
const LGPD_FORA = ['filiais', 'acervo', 'acervoAnexos', 'secoes', 'fotosSite'];
const soDig = s => String(s || '').replace(/\D/g, '');
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/* Tudo o que cita a pessoa: pelo nome igual, pelo telefone (8 últimos dígitos) ou pelo id de um cadastro dela */
function lgpdBuscar(termo) {
  const t = semAcento(termo), d = soDig(termo).slice(-8);
  if (t.length < 3 && d.length < 8) return [];
  const proprios = [];   // registros em que a pessoa é o titular
  for (const [tab, lista] of Object.entries(db)) {
    if (!Array.isArray(lista) || LGPD_FORA.includes(tab)) continue;
    lista.forEach(r => {
      if (!r || typeof r !== 'object') return;
      const nomeOk = t.length >= 3 && semAcento(r.nome) === t;
      const foneOk = d.length === 8 && ['telefone', 'whatsapp'].some(k => soDig(r[k]).slice(-8) === d);
      if (nomeOk || foneOk) proprios.push({ tab, r, titular: true });
    });
  }
  const ids = new Set(proprios.map(x => x.r.id));
  const citados = [];
  for (const [tab, lista] of Object.entries(db)) {
    if (!Array.isArray(lista)) continue;
    lista.forEach(r => {
      if (!r || typeof r !== 'object' || ids.has(r.id)) return;
      const cita = Object.entries(r).some(([k, v]) => k !== 'id' && (Array.isArray(v) ? v.some(x => ids.has(x)) : ids.has(v)));
      if (cita) citados.push({ tab, r, titular: false });
    });
  }
  return proprios.concat(citados);
}

function nomeTabela(tab) { return MOD[tab]?.nome || ({ kids: 'Kids', relatoriosGc: 'Relatórios de GC' })[tab] || tab; }

function renderLgpd() {
  $('#conteudo').innerHTML = `
    <p class="desc-mod">Quando alguém pedir para <b>ver</b>, <b>receber uma cópia</b> ou <b>apagar</b> os seus dados (LGPD, art. 18), procure aqui pelo nome completo ou pelo WhatsApp.
      A busca olha todos os módulos ${visaoDe ? 'desta congregação' : 'de todas as congregações'}. Responda ao pedido em até 15 dias.</p>
    <div class="painel">
      <form id="lgpd-busca" class="lgpd-busca"><input name="q" placeholder="Nome completo ou WhatsApp" autocomplete="off" required>
        <button class="btn">Procurar</button></form>
      <div id="lgpd-res"></div>
    </div>
    <div class="painel"><h3>Regras que o sistema já segue</h3><ul class="lista-p lgpd-regras">
      <li><span>Login pessoal por e-mail; cada pessoa vê só a sua congregação e o que a sua função permite.</span></li>
      <li><span>O login dura até fechar o navegador e encerra sozinho após 30 minutos sem uso.</span></li>
      <li><span>Toda alteração fica no Histórico de alterações, com quem fez e quando.</span></li>
      <li><span>O site só grava cadastro, pedido de oração e inscrição com a autorização marcada, e registra quando ela foi dada.</span></li>
      <li><span>Pedidos de oração sigilosos ficam só com o pastor. Dados de crianças só com autorização dos responsáveis.</span></li>
      <li><span>Nada de dados pessoais em planilhas soltas, grupos de WhatsApp ou fotos de tela: use o sistema.</span></li>
    </ul></div>`;
  $('#lgpd-busca').onsubmit = ev => { ev.preventDefault(); lgpdMostrar(ev.target.q.value); };
}

let lgpdAchados = [], lgpdTermo = '';
function lgpdMostrar(termo) {
  lgpdTermo = termo.trim(); lgpdAchados = lgpdBuscar(lgpdTermo);
  const box = $('#lgpd-res');
  if (!lgpdAchados.length) { box.innerHTML = '<p class="desc-mod">Nada encontrado. Confira o nome completo, como está no cadastro, ou o WhatsApp com DDD.</p>'; return; }
  const tit = lgpdAchados.filter(x => x.titular), cit = lgpdAchados.filter(x => !x.titular);
  const linha = x => `<li><span><b>${esc(nomeTabela(x.tab))}</b> · ${esc(x.r.nome || x.r.titulo || x.r.descricao || x.r.tema || x.r.modulo || x.r.tipo || (x.r.data ? 'registro de ' + dataBR(x.r.data) : 'registro'))}</span><small>${esc(x.r.data ? dataBR(x.r.data) : '')}</small></li>`;
  box.innerHTML = `
    <h4>Cadastros da pessoa (${tit.length})</h4><ul class="lista-p">${tit.map(linha).join('') || '<li><span>Nenhum</span></li>'}</ul>
    ${cit.length ? `<h4>Onde ela é citada (${cit.length})</h4><ul class="lista-p">${cit.map(linha).join('')}</ul>` : ''}
    <p class="lgpd-acoes"><button class="btn" onclick="lgpdExportar()">⬇ Baixar cópia dos dados</button>
      ${tit.length ? `<button class="btn perigo" onclick="lgpdAnonimizar()">Anonimizar (apagar dados pessoais)</button>` : ''}</p>
    <p class="desc-mod">Anonimizar troca o nome por "Anonimizado (LGPD)" e apaga contato, endereço, nascimento, anotações e pedidos dos cadastros acima.
      Presenças, contribuições e números continuam, sem identificar a pessoa. Não dá para desfazer.</p>`;
}

function lgpdExportar() {
  const dados = { geradoEm: new Date().toLocaleString('pt-BR'), igreja: 'Igreja Conectar com Deus', busca: lgpdTermo,
    cadastros: lgpdAchados.filter(x => x.titular).map(x => ({ modulo: nomeTabela(x.tab), dados: x.r })),
    citacoes: lgpdAchados.filter(x => !x.titular).map(x => ({ modulo: nomeTabela(x.tab), registro: x.r.nome || x.r.titulo || x.r.descricao || x.r.id, data: x.r.data || '' })) };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }));
  a.download = `dados-${semAcento(lgpdTermo).replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'titular'}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function lgpdAnonimizar() {
  const tit = lgpdAchados.filter(x => x.titular);
  if (!confirm(`Anonimizar ${tit.length} cadastro(s) de "${lgpdTermo}"?\n\nOs dados pessoais serão apagados e isso não pode ser desfeito. Baixe a cópia antes, se a pessoa pediu.`)) return;
  if (prompt('Para confirmar, digite ANONIMIZAR') !== 'ANONIMIZAR') return alert('Nada foi alterado.');
  const quando = dataBR(hojeISO());
  tit.forEach(({ r }) => {
    LGPD_PESSOAIS.forEach(k => { if (k in r) delete r[k]; });
    r.nome = 'Anonimizado (LGPD)';
    r.lgpd = `Anonimizado em ${quando} a pedido do titular`;
  });
  salvar(); alert('Pronto. Os dados pessoais foram apagados.'); lgpdMostrar(lgpdTermo || 'Anonimizado (LGPD)');
}

/* Sessão: encerra o login depois de 30 minutos sem uso (só no modo nuvem, com dados reais) */
(function () {
  if (!Nuvem.ativa) return;
  const LIMITE = 30 * 60 * 1000;
  let ultimo = Date.now();
  ['click', 'keydown', 'pointermove', 'scroll', 'touchstart'].forEach(e => addEventListener(e, () => { ultimo = Date.now(); }, { passive: true, capture: true }));
  setInterval(async () => {
    if (!usuario || Date.now() - ultimo < LIMITE) return;
    ultimo = Date.now();
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    await sair();
    alert('Por segurança, a sessão foi encerrada depois de 30 minutos sem uso. Entre de novo para continuar.');
  }, 60 * 1000);
})();

/* O menu principal fica em assets/menu.js */

/* Ministérios
   O card mostra "Desejo participar". O clique abre um pop-up com foto, como pensamos,
   onde o ministério atua na igreja e o versículo; de lá a pessoa segue para o cadastro
   (#servir-...) já com o ministério escolhido. Cada ministério também tem link próprio:
   #ministerio-louvor, #ministerio-missoes... (bom para divulgar). */
const listaMin = document.getElementById('lista-ministerios');
// "Louvor" → "louvor", "GC's – Grupos de Conexão" → "gcs-grupos-de-conexao"
function slugMin(nome) { return nome.normalize('NFD').replace(/[̀-ͯ']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
const MINS = MINISTERIOS_BASE.filter(m => !m.apoio);
const MIN_SERVIR = MINS.map(m => m.nome);
listaMin.innerHTML = MINS.map(m => `
  <article class="min" data-min="${slugMin(m.nome)}">
    <span class="min-ic" aria-hidden="true">${m.icone}</span><h3>${m.nome}</h3><p>${m.desc}</p>
    ${m.pensamos ? `<a class="min-btn" href="#ministerio-${slugMin(m.nome)}" aria-label="Desejo participar: ${esc(m.nome)}">Desejo participar <span aria-hidden="true">→</span></a>` : ''}
  </article>`).join('');
// o card inteiro é clicável; o link do botão é que leva o foco/teclado
listaMin.addEventListener('click', e => {
  const c = e.target.closest('.min'); if (!c || e.target.closest('a')) return;
  const a = c.querySelector('.min-btn'); if (a) location.hash = a.getAttribute('href');
});

const minDlg = document.getElementById('min-dlg');
function abrirMinisterio(slug) {
  const m = MINS.find(x => slugMin(x.nome) === slug); if (!m || !minDlg) return;
  minDlg.querySelector('.min-dlg-corpo').innerHTML = `
    <figure class="min-foto">
      <img src="${m.foto || 'assets/fotos/servir.jpg'}" alt="" width="1000" height="600">
      <figcaption><span aria-hidden="true">${m.icone}</span> Ministério</figcaption>
    </figure>
    <div class="min-dlg-txt">
      <h2 id="min-dlg-titulo" tabindex="-1">${esc(m.nome)}</h2>
      <p class="min-dlg-desc">${esc(m.desc)}</p>
      <section><h3>Como pensamos</h3><p>${esc(m.pensamos)}</p></section>
      <section><h3>Onde atua na igreja</h3><p>${esc(m.atua || '')}</p></section>
      <blockquote class="min-dlg-verso"><p>“${esc(m.verso)}”</p><cite>${esc(m.ref)}</cite></blockquote>
      <div class="min-dlg-acoes">
        <a class="btn" href="#servir-${slug}">🤲 Quero participar deste ministério</a>
        <button type="button" class="btn btn-volta" data-fechar-min>Voltar</button>
      </div>
    </div>`;
  if (!minDlg.open) minDlg.showModal();
  minDlg.scrollTop = 0;
  setTimeout(() => minDlg.querySelector('h2').focus({ preventScroll: true }), 30);
}
function rotaMin() { if (location.hash.startsWith('#ministerio-')) abrirMinisterio(location.hash.slice(12)); }
if (minDlg) {
  window.addEventListener('hashchange', rotaMin);
  minDlg.addEventListener('close', () => { if (location.hash.startsWith('#ministerio-')) history.replaceState(null, '', location.pathname + location.search); });
  minDlg.addEventListener('click', e => {
    if (e.target === minDlg || e.target.closest('[data-fechar-min]')) return minDlg.close();
    if (e.target.closest('a[href^="#servir-"]')) minDlg.close(); // segue para o cadastro
  });
  rotaMin();
}

/* "Encontre uma Conectar": congregações com página publicada no ERP (função site_filiais).
   A sede (Eldorado do Sul) já vem escrita no HTML e continua lá mesmo sem conexão. */
(async function () {
  const cfg = window.CONECTAR_NUVEM || {}, el = document.getElementById('lista-congregacoes');
  if (!el || !cfg.url || !cfg.chave) return;
  let lista = [];
  try {
    const r = await fetch(cfg.url + '/rest/v1/rpc/site_filiais', { method: 'POST',
      headers: { apikey: cfg.chave, 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) return;
    lista = await r.json();
  } catch { return; }
  if (!lista.length) return;
  const DIAS = { domingo: 'Dom', segunda: 'Seg', terca: 'Ter', 'terça': 'Ter', quarta: 'Qua', quinta: 'Qui', sexta: 'Sex', sabado: 'Sáb', 'sábado': 'Sáb' };
  const cultos = t => String(t || '').split('\n').map(l => l.match(/^\s*(\S+?)(?:-feira)?\s+(\d{1,2})\s*[:h]\s*(\d{2})?/i)).filter(m => m && DIAS[m[1].toLowerCase()])
    .map(m => `${DIAS[m[1].toLowerCase()]} ${+m[2]}h${m[3] && m[3] !== '00' ? m[3] : ''}`).join(' · ');
  if (!lista.some(c => c.sede === 'Sim')) lista.unshift(null);   // mantém o cartão fixo da sede
  const fixo = el.firstElementChild?.outerHTML || '';
  el.innerHTML = lista.map(c => !c ? fixo : `<a class="ev-card" href="${esc(c.id)}"><span class="ev-data"><b>⛪</b></span>
    <span class="ev-txt"><b>${esc(c.cidade || c.nome)}${c.uf ? ' – ' + esc(c.uf) : ''}${c.sede === 'Sim' ? ' <span class="tag-sede">Sede</span>' : ''}</b>
      <small>${esc([[c.endereco, c.bairro].filter(Boolean).join(' – '), cultos(c.cultos)].filter(Boolean).join(' · '))}</small></span>
    <span class="ev-mais" aria-hidden="true">→</span></a>`).join('');
  const n = el.children.length, nb = document.getElementById('n-congregacoes');
  if (nb) { nb.textContent = n; document.getElementById('n-congregacoes-rot').textContent = n > 1 ? 'congregações' : 'congregação'; }
})();

/* GCs vindos do ERP (Supabase). O banco só entrega nome, público, bairro, dia,
   horário e o primeiro nome do líder: o endereço da casa não vai para o site. */
(async function () {
  const cfg = window.CONECTAR_NUVEM || {}, el = document.getElementById('lista-gcs');
  if (!el || !cfg.url || !cfg.chave) return;
  let gcs = [];
  try {
    const r = await fetch(cfg.url + '/rest/v1/rpc/site_gcs', { method: 'POST',
      headers: { apikey: cfg.chave, 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) return;
    gcs = await r.json();
  } catch { return; }
  if (!gcs.length) return;

  const ORDEM = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  gcs.sort((a, b) => (a.bairro || '~').localeCompare(b.bairro || '~') || ORDEM.indexOf(a.dia) - ORDEM.indexOf(b.dia));
  const zap = g => 'https://wa.me/5551986110176?text=' + encodeURIComponent(`Olá! Quero participar do GC ${g.nome}${g.bairro ? ' (' + g.bairro + ')' : ''}.`);
  const hora = h => h ? h.replace(/^(\d{2}):(\d{2}).*/, (_, H, M) => +H + 'h' + (M !== '00' ? M : '')) : '';
  const card = g => `
    <article class="gc-card">
      <div class="gc-card-topo">
        <span class="gc-dia"><small>${esc((g.dia || 'A combinar').slice(0, 3))}</small><b>${esc(hora(g.horario) || '—')}</b></span>
        ${g.publico ? `<span class="gc-pub">${esc(g.publico)}</span>` : ''}
      </div>
      <h4>${esc(g.nome)}</h4>
      <p>📍 ${esc(g.bairro || 'Bairro a combinar')}</p>
      <p>🗓️ ${esc(g.dia ? (['Domingo', 'Sábado'].includes(g.dia) ? 'Todo ' : 'Toda ') + g.dia.toLowerCase() : 'Dia a combinar')}${g.horario ? ', às ' + esc(hora(g.horario)) : ''}</p>
      ${g.lider ? `<p>👤 Líder: ${esc(g.lider)}</p>` : ''}
      <a class="btn btn-sm" href="${zap(g)}" target="_blank" rel="noopener">Quero participar</a>
    </article>`;

  const bairros = [...new Set(gcs.map(g => g.bairro).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const filtros = document.getElementById('gc-filtros');
  const desenhar = b => {
    const lista = b ? gcs.filter(g => g.bairro === b) : gcs;
    el.innerHTML = lista.map(card).join('');
    filtros.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.b === (b || ''))));
  };
  if (bairros.length > 1) {
    filtros.innerHTML = `<button type="button" data-b="">Todos</button>` + bairros.map(b => `<button type="button" data-b="${esc(b)}">${esc(b)}</button>`).join('');
    filtros.hidden = false;
    filtros.onclick = e => { const x = e.target.closest('button'); if (x) desenhar(x.dataset.b); };
  }
  document.getElementById('gc-resumo').textContent =
    `${gcs.length} ${gcs.length > 1 ? 'grupos se reúnem' : 'grupo se reúne'} durante a semana${bairros.length ? ' em ' + bairros.length + (bairros.length > 1 ? ' bairros' : ' bairro') : ''}. Escolha um e fale com a gente.`;
  desenhar('');
})();

/* =====================================================================
   ASSISTA
   - Status da transmissão ("ao vivo agora" / "próxima transmissão") pelos horários abaixo.
   - Mensagens: as mais recentes cadastradas no ERP (Cultos e Presença → Link do YouTube).
     Sem nenhuma no ERP, ficam os vídeos escritos no index.html.
   ===================================================================== */
const CANAL_YT = 'https://www.youtube.com/@igrejaconectarcomdeus-eldo3079';
const FACEBOOK = 'https://www.facebook.com/conectar.oficial';
// dia: 0 = domingo ... 6 = sábado · hora vazia = "a confirmar" (mesmo dado da seção Cultos) · duracao em minutos
const TRANSMISSOES = [
  { dia: 0, hora: '19:00', nome: 'Culto Céus e Terra', duracao: 120 },
  { dia: 3, hora: '20:00', nome: 'Culto Aviva-nos', duracao: 120 }
];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

function statusAoVivo(agora = new Date()) {
  const quando = (t, dias) => {
    const [h, m] = t.hora.split(':').map(Number), d = new Date(agora);
    d.setDate(d.getDate() + dias); d.setHours(h, m, 0, 0); return d;
  };
  // ao vivo agora?
  for (const t of TRANSMISSOES) if (t.hora && t.dia === agora.getDay()) {
    const ini = quando(t, 0), fim = new Date(ini.getTime() + t.duracao * 60000);
    if (agora >= new Date(ini.getTime() - 10 * 60000) && agora < fim) return { aoVivo: true, t, comecou: agora >= ini };
  }
  // próxima nos próximos 7 dias
  for (let i = 0; i < 8; i++) {
    const dia = (agora.getDay() + i) % 7;
    const t = TRANSMISSOES.find(x => x.dia === dia && (!x.hora || i > 0 || quando(x, 0) > agora));
    if (t) return { aoVivo: false, t, emDias: i, data: t.hora ? quando(t, i) : null };
  }
  return null;
}
function desenharAoVivo() {
  const el = document.getElementById('ao-vivo'); if (!el) return;
  const s = statusAoVivo(); if (!s) { el.hidden = true; return; }
  const botoes = `<a class="btn" href="${CANAL_YT}/live" target="_blank" rel="noopener">▶ Assistir no YouTube</a>
    <a class="btn btn-ghost" href="${FACEBOOK}" target="_blank" rel="noopener">Facebook</a>`;
  if (s.aoVivo) {
    el.className = 'ao-vivo agora';
    el.innerHTML = `<span class="pulso" aria-hidden="true"></span>
      <div><b>${s.comecou ? 'Ao vivo agora' : 'Começa em instantes'}</b><span>${s.t.nome}: entre e assista com a gente.</span></div>
      <div class="ao-vivo-acoes">${botoes}</div>`;
    return;
  }
  const rel = s.emDias === 0 ? 'hoje' : s.emDias === 1 ? 'amanhã' : DIAS[s.t.dia];
  const hora = s.t.hora ? `às ${s.t.hora.replace(':00', 'h').replace(':', 'h')}` : '(horário a confirmar)';
  el.className = 'ao-vivo';
  el.innerHTML = `<span class="relogio" aria-hidden="true">📡</span>
    <div><b>Próxima transmissão: ${rel} ${hora}</b><span>${s.t.nome} · ative o lembrete no canal para ser avisado.</span></div>
    <div class="ao-vivo-acoes">${botoes.replace('▶ Assistir no YouTube', '🔔 Ir para o canal').replace(`${CANAL_YT}/live`, CANAL_YT)}</div>`;
}
desenharAoVivo();
setInterval(desenharAoVivo, 60000);

// aceita youtube.com/watch?v=ID, youtu.be/ID, /live/ID, /shorts/ID, /embed/ID ou só o ID
function idYoutube(url) {
  const s = String(url || '').trim();
  const m = s.match(/(?:v=|youtu\.be\/|\/live\/|\/shorts\/|\/embed\/)([\w-]{11})/) || s.match(/^([\w-]{11})$/);
  return m ? m[1] : '';
}
const dataLonga = iso => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }); };

(function () {
  const box = document.getElementById('videos'); if (!box) return;
  const doErp = (dbLer().cultos || []).filter(c => idYoutube(c.video))
    .map(c => ({ id: idYoutube(c.video), titulo: c.tema || c.tipo || 'Culto', data: c.data || '', pregador: c.pregador || '' }));
  const padrao = [...box.querySelectorAll('.video')].map(v => ({ id: v.dataset.id, titulo: v.dataset.titulo, data: v.dataset.data || '', pregador: '' }));
  // os do ERP primeiro; se forem menos de 3, completa com os padrão (sem repetir vídeo)
  const lista = [...doErp, ...padrao].filter((v, i, a) => a.findIndex(x => x.id === v.id) === i)
    .sort((a, b) => b.data.localeCompare(a.data)).slice(0, 4);
  if (!lista.length) return;
  box.classList.toggle('so-um', lista.length === 1);
  const info = v => `${v.data ? `<time datetime="${v.data}">${dataLonga(v.data)}</time>` : ''}${v.pregador ? ` · ${esc(v.pregador)}` : ''}`;
  const [dest, ...outros] = lista;
  box.innerHTML = `
    <article class="video-dest" data-id="${dest.id}" data-titulo="${esc(dest.titulo)}">
      <button class="capa" style="background-image:url(https://i.ytimg.com/vi/${dest.id}/hqdefault.jpg)" aria-label="Assistir ${esc(dest.titulo)}"><i aria-hidden="true">▶</i></button>
      <div class="video-txt"><span class="selo">Mensagem mais recente</span><h3>${esc(dest.titulo)}</h3><p>${info(dest)}</p></div>
    </article>
    ${outros.length ? `<div class="video-lista"><h3>Mensagens anteriores</h3>${outros.map(v => `
      <button class="video-item" data-id="${v.id}" data-titulo="${esc(v.titulo)}">
        <span class="mini" style="background-image:url(https://i.ytimg.com/vi/${v.id}/mqdefault.jpg)"><i aria-hidden="true">▶</i></span>
        <span><b>${esc(v.titulo)}</b><small>${info(v)}</small></span>
      </button>`).join('')}
      <a class="video-mais" href="${CANAL_YT}/videos" target="_blank" rel="noopener">Ver todas no YouTube →</a></div>` : ''}`;

  // o player só carrega no clique (página mais leve); um item da lista passa a ser o destaque
  const tocar = (id, titulo, data, extra) => {
    const d = box.querySelector('.video-dest');
    d.dataset.id = id;
    d.querySelector('.capa, iframe').outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1" title="${titulo}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    if (extra) { d.querySelector('h3').textContent = extra.titulo; d.querySelector('.video-txt p').innerHTML = extra.info; d.querySelector('.selo').textContent = 'Assistindo agora'; }
  };
  box.querySelector('.capa').onclick = () => tocar(dest.id, esc(dest.titulo));
  box.querySelectorAll('.video-item').forEach(b => b.onclick = () => {
    const v = outros.find(x => x.id === b.dataset.id);
    box.querySelectorAll('.video-item').forEach(x => x.classList.toggle('atual', x === b));
    tocar(v.id, esc(v.titulo), v.data, { titulo: v.titulo, info: info(v) });
    if (matchMedia('(max-width:900px)').matches) box.querySelector('.video-dest').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
})();

/* =====================================================================
   CONECTE-SE (pop-up)
   Abre por link direto, inclusive pelo QR Code das lives (qr-live.html):
     #conecte          → escolha: pedir oração ou se conectar
     #conecte-online   → idem, já marcado "assistindo online"
     #pedir-oracao     → direto no pedido de oração (1 tela)
     #conecte-gc       → direto no cadastro, com "GC" marcado
   Enquanto o sistema não está online (Fase 2), tudo vai pelo WhatsApp da igreja
   no formato "*Campo:* valor", que o botão "Colar ficha do site" do sistema lê.
   Nada fica salvo no aparelho do visitante.
   ===================================================================== */
const ZAP_IGREJA = '5551986110176';
const linkZap = txt => `https://wa.me/${ZAP_IGREJA}?text=${encodeURIComponent(txt)}`;
const avisoZap = url => `Abrimos o WhatsApp da igreja com a sua mensagem pronta: <b>é só tocar em enviar</b>.
  Não abriu? <a href="${url}" target="_blank" rel="noopener">Clique aqui</a>.`;

const ONDE = { templo: ['⛪', 'No templo'], online: ['📱', 'Online (live)'], gc: ['🏠', 'Em um GC'], ainda: ['🗓️', 'Ainda não vim'] };
const ONDE_TEXTO = { templo: 'No templo, em Eldorado do Sul', online: 'Online, pelo YouTube ou Facebook', gc: 'Em um GC, numa casa', ainda: 'Ainda não vim, quero conhecer' };
const MOMENTOS = [['🌱', 'É a minha primeira vez'], ['🙌', 'Entreguei minha vida a Jesus'], ['🔄', 'Estou voltando para Deus'],
                  ['🤝', 'Já venho há algum tempo'], ['✈️', 'Sou de outra igreja, estou visitando']];
const PROXIMOS = [['⛪', 'Vir a um culto'], ['🏠', 'Participar de um GC perto de casa'], ['📖', 'Fazer a Escola (Conhecendo a Cristo)'],
                  ['💧', 'Me batizar nas águas'], ['🤲', 'Servir em um ministério'], ['📰', 'Só receber notícias']];
/* Cada etapa diz por que pergunta o que pergunta */
const ETAPAS_CX = [
  { rot: 'Você', titulo: () => 'Quem é você?',
    sentido: 'Na Conectar ninguém é só mais um: queremos te chamar pelo nome.', verso: ['Chamei você pelo seu nome; você é meu.', 'Isaías 43.1'] },
  { rot: 'Caminhada', titulo: n => `${n}, como está a sua caminhada?`,
    sentido: 'Cada história é única. Não existe resposta certa: vamos caminhar com você a partir daqui.', verso: ['A vereda do justo é como a luz da aurora, que vai brilhando mais e mais.', 'Provérbios 4.18'] },
  { rot: 'Oração', titulo: n => `Podemos orar por você, ${n}?`,
    sentido: 'Ninguém precisa carregar o peso sozinho. Se quiser, conte; se não, é só enviar.', verso: ['Lancem sobre ele toda a sua ansiedade, porque ele tem cuidado de vocês.', '1 Pedro 5.7'] }
];
let cx;
function cxNovo(onde = '') {
  cx = { tela: 'inicio', passo: 0, nome: '', telefone: '', onde, local: '', momento: '', passos: [], ministerio: '', pedido: '', sigiloso: false, horario: '', lgpd: false };
}
const SERVIR = 'Servir em um ministério';
const querServir = () => cx.passos.includes(SERVIR);
const campoMinisterio = () => `<label class="cx-campo" id="cx-min" ${querServir() ? '' : 'hidden'}><span>Em qual ministério? <small>(pode mudar)</small></span>
  <select name="ministerio"><option value="">Ainda não sei, quero conhecer</option>${MIN_SERVIR.map(n => `<option ${cx.ministerio === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
const primeiroNome = () => (cx.nome.trim().split(/\s+/)[0] || '');
const dlg = () => document.getElementById('cx-dlg');
const corpo = () => document.getElementById('cx-corpo');

function abrirConecte(tela = 'inicio', onde = '', passo, ministerio = '') {
  cxNovo(onde);
  cx.tela = tela;
  if (passo) cx.passos = [passo];
  cx.ministerio = ministerio;
  desenharCx();
  if (!dlg().open) dlg().showModal();
  focarCx();
}
function fecharConecte() { dlg().close(); }
function focarCx() {
  const alvo = corpo().querySelector('[autofocus]') || corpo().querySelector('h2');
  setTimeout(() => alvo?.focus({ preventScroll: true }), 30);
  corpo().scrollTop = 0;
}

function chips(nome, lista, multi, cols) {
  return `<div class="cx-ops ${cols || ''}" role="${multi ? 'group' : 'radiogroup'}">${lista.map(([ic, t, v = t]) => {
    const on = multi ? cx[nome].includes(v) : cx[nome] === v;
    return `<label class="cx-op${on ? ' marcado' : ''}"><input type="${multi ? 'checkbox' : 'radio'}" name="${nome}" value="${esc(v)}" ${on ? 'checked' : ''}>
      <span class="cx-ic" aria-hidden="true">${ic}</span><span>${esc(t)}</span></label>`; }).join('')}</div>`;
}
const verso = ([t, ref]) => `<p class="cx-verso">“${t}” <cite>${ref}</cite></p>`;
const campoLocal = () => `<label class="cx-campo" id="cx-local" data-onde="${cx.onde}"><span>${cx.onde === 'online' ? 'De qual cidade você assiste?' : 'Bairro'} <small>(opcional)</small></span>
  <input name="local" value="${esc(cx.local)}" maxlength="60" placeholder="${cx.onde === 'online' ? 'ex.: Guaíba' : 'ex.: Centro'}"></label>`;

function desenharCx() {
  const n = esc(primeiroNome());
  let h = '';
  if (cx.tela === 'inicio') {
    h = `<div class="cx-topo"><img src="assets/logo-320.png" alt="" width="64" height="50">
        <h2 id="cx-titulo" tabindex="-1">${cx.onde === 'online' ? 'Que bom ter você com a gente na live! 📱' : 'Que bom ter você aqui!'}</h2>
        <p class="cx-sentido">Como podemos te ajudar hoje?</p></div>
      <div class="cx-caminhos">
        <button type="button" class="cx-caminho" data-tela="oracao"><span aria-hidden="true">🙏</span><b>Quero um pedido de oração</b><small>1 tela · menos de 1 minuto</small></button>
        <button type="button" class="cx-caminho" data-tela="conectar"><span aria-hidden="true">👋</span><b>Quero me conectar com a igreja</b><small>3 passos rápidos · pode incluir pedido de oração</small></button>
      </div>`;
  } else if (cx.tela === 'oracao') {
    h = `<form class="cx-form" novalidate>
        <h2 id="cx-titulo" tabindex="-1">🙏 Podemos orar por você</h2>
        <p class="cx-sentido">Ninguém precisa carregar o peso sozinho. Seu pedido chega à nossa equipe de intercessão.</p>
        <label class="cx-campo"><span>Seu pedido</span><textarea name="pedido" rows="4" maxlength="800" placeholder="Escreva com liberdade..." autofocus>${esc(cx.pedido)}</textarea></label>
        <label class="cx-campo"><span>Seu nome <small>(opcional)</small></span><input name="nome" value="${esc(cx.nome)}" maxlength="60" autocomplete="given-name"></label>
        <label class="cx-check"><input type="checkbox" name="sigiloso" ${cx.sigiloso ? 'checked' : ''}> Pedido sigiloso: peço que fique só com o pastor</label>
        <p class="cx-sentido" style="font-size:.82rem">O pedido fica guardado no sistema da igreja e só a equipe de intercessão vê (o sigiloso, só o pastor).</p>
        ${verso(['Lancem sobre ele toda a sua ansiedade, porque ele tem cuidado de vocês.', '1 Pedro 5.7'])}
        <p class="cx-erro" role="alert"></p>
        <div class="cx-nav"><button type="button" class="btn btn-volta" data-tela="inicio">← Voltar</button><button class="btn">Enviar pedido</button></div>
      </form>`;
  } else if (cx.tela === 'conectar') {
    const e = ETAPAS_CX[cx.passo];
    const campos = [
      () => `${cx.ministerio && querServir() ? `<p class="cx-festa cx-servir">🤲 Que bom que você quer servir! Ministério escolhido: <b>${esc(cx.ministerio)}</b>.</p>` : ''}
        <label class="cx-campo"><span>Seu nome</span><input name="nome" value="${esc(cx.nome)}" maxlength="60" autocomplete="name" autofocus></label>
        <label class="cx-campo"><span>Seu WhatsApp</span><input name="telefone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(cx.telefone)}" placeholder="(51) 9 9999-9999"></label>
        <div class="cx-campo"><span>De onde você participa?</span>${chips('onde', Object.entries(ONDE).map(([v, [ic, t]]) => [ic, t, v]), false, 'duas')}</div>
        ${campoLocal()}`,
      () => `<div class="cx-campo"><span>Em que momento você está?</span>${chips('momento', MOMENTOS)}</div>
        <p class="cx-festa" ${cx.momento === MOMENTOS[1][1] ? '' : 'hidden'}>🎉 Há alegria no céu por você! (Lucas 15.10)</p>
        <div class="cx-campo"><span>O que você gostaria de viver agora? <small>(marque quantos quiser)</small></span>${chips('passos', PROXIMOS, true, 'duas')}</div>
        ${campoMinisterio()}`,
      () => `<label class="cx-campo"><span>Pedido de oração <small>(opcional)</small></span><textarea name="pedido" rows="3" maxlength="800" placeholder="Escreva com liberdade...">${esc(cx.pedido)}</textarea></label>
        <label class="cx-check"><input type="checkbox" name="sigiloso" ${cx.sigiloso ? 'checked' : ''}> Pedido sigiloso: peço que fique só com o pastor</label>
        <label class="cx-campo"><span>Melhor horário para falarmos com você</span><select name="horario">${['Qualquer horário', 'Manhã', 'Tarde', 'Noite'].map(x => `<option ${cx.horario === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="cx-check"><input type="checkbox" name="lgpd" ${cx.lgpd ? 'checked' : ''}> Autorizo a Igreja Conectar a guardar estes dados e falar comigo. Posso pedir para apagá-los quando quiser (LGPD).</label>`
    ][cx.passo];
    h = `<ol class="cx-prog" aria-label="Etapas">${ETAPAS_CX.map((s, i) => `<li class="${i < cx.passo ? 'feito' : i === cx.passo ? 'atual' : ''}" ${i === cx.passo ? 'aria-current="step"' : ''}><i>${i < cx.passo ? '✓' : i + 1}</i><span>${s.rot}</span></li>`).join('')}</ol>
      <form class="cx-form" novalidate>
        <h2 id="cx-titulo" tabindex="-1">${esc(e.titulo(primeiroNome()))}</h2>
        <p class="cx-sentido">${e.sentido}</p>
        ${campos()}
        ${verso(e.verso)}
        <p class="cx-erro" role="alert"></p>
        <div class="cx-nav"><button type="button" class="btn btn-volta" data-voltar>← Voltar</button>
          <button class="btn">${cx.passo === 2 ? 'Enviar' : 'Continuar →'}</button></div>
      </form>`;
  } else if (cx.tela === 'fim') {
    const url = cx.url, oracao = cx.so;
    h = `<div class="cx-fim">
        <span class="cx-fim-ic" aria-hidden="true">${oracao ? '🙏' : '🎉'}</span>
        <h2 id="cx-titulo" tabindex="-1">${oracao ? `Estamos orando por você${n ? ', ' + n : ''}!` : `Boas-vindas à família, ${n}!`}</h2>
        <p class="ok">${cx.direto ? (oracao ? `Seu pedido chegou à nossa equipe de intercessão${cx.sigiloso ? ' (sigiloso: só o pastor vê)' : ''}.` : 'Seu cadastro chegou direto à equipe de Novos Conectados.')
          + ` Quer falar com a gente agora? <a href="${url}" target="_blank" rel="noopener">Abrir o WhatsApp da igreja</a>.` : avisoZap(url)}</p>
        ${oracao ? `<p>Quer que alguém da igreja caminhe com você?</p><button type="button" class="btn" data-tela="conectar">👋 Quero me conectar</button>`
          : `<p>${cx.onde === 'online' ? `Que alegria ter você com a gente${cx.local.trim() ? ' de ' + esc(cx.local.trim()) : ''}. A distância não diminui a comunhão.` : cx.onde === 'ainda' ? 'Vamos te esperar com um abraço na porta.' : 'Que alegria caminhar junto com você.'}
             Uma pessoa da equipe de Novos Conectados vai falar com você.</p>`}
        <button type="button" class="btn btn-volta" data-fechar>Fechar</button>
      </div>`;
  }
  corpo().innerHTML = h;
  const f = corpo().querySelector('form');
  if (f) {
    f.oninput = f.onchange = () => lerCx(f);
    f.onsubmit = ev => { ev.preventDefault(); avancarCx(f); };
  }
}
/* Um clique em qualquer botão de navegação do pop-up */
document.addEventListener('click', ev => {
  const b = ev.target.closest('#cx-dlg [data-tela], #cx-dlg [data-voltar], #cx-dlg [data-fechar]');
  if (!b) return;
  const f = corpo().querySelector('form'); if (f) lerCx(f);
  if (b.dataset.fechar !== undefined) return fecharConecte();
  if (b.dataset.voltar !== undefined) { if (cx.passo) cx.passo--; else cx.tela = 'inicio'; }
  else {
    if (cx.tela === 'fim') { cx.pedido = ''; cx.sigiloso = false; } // o pedido já foi enviado
    cx.tela = b.dataset.tela; cx.passo = 0;
  }
  desenharCx(); focarCx();
});
function lerCx(f) {
  const fd = new FormData(f);
  ['nome', 'telefone', 'onde', 'local', 'momento', 'ministerio', 'pedido', 'horario'].forEach(k => { if (f.elements[k]) cx[k] = (fd.get(k) || '').toString(); });
  if (f.elements.sigiloso) cx.sigiloso = f.elements.sigiloso.checked;
  if (f.elements.lgpd) cx.lgpd = f.elements.lgpd.checked;
  if (f.querySelector('input[name=passos]')) cx.passos = fd.getAll('passos');
  f.querySelectorAll('.cx-op').forEach(l => l.classList.toggle('marcado', l.querySelector('input').checked));
  const loc = f.querySelector('#cx-local');
  if (loc && loc.dataset.onde !== cx.onde) loc.outerHTML = campoLocal();
  const festa = f.querySelector('.cx-festa:not(.cx-servir)'); if (festa) festa.hidden = cx.momento !== MOMENTOS[1][1];
  const min = f.querySelector('#cx-min'); if (min) min.hidden = !querServir();
  f.querySelector('.cx-erro').textContent = '';
}
function avancarCx(f) {
  lerCx(f);
  const fone = cx.telefone.replace(/\D/g, '').length;
  let erro = '', foco = null;
  if (cx.tela === 'oracao') { if (cx.pedido.trim().length < 3) { erro = 'Escreva o seu pedido. 🙂'; foco = 'pedido'; } }
  else if (cx.passo === 0) {
    if (cx.nome.trim().length < 2) { erro = 'Conte pra gente o seu nome. 🙂'; foco = 'nome'; }
    else if (fone < 10) { erro = 'Confira o seu WhatsApp, com DDD.'; foco = 'telefone'; }
    else if (!cx.onde) erro = 'Conte de onde você participa.';
  } else if (cx.passo === 1) { if (!cx.momento) erro = 'Escolha a opção que mais combina com você agora.'; }
  else if (!cx.lgpd) { erro = 'Para falarmos com você, marque a autorização.'; foco = 'lgpd'; }
  if (erro) { f.querySelector('.cx-erro').textContent = erro; if (foco) f.elements[foco]?.focus(); return; }
  if (cx.tela === 'conectar' && cx.passo < 2) { cx.passo++; desenharCx(); focarCx(); return; }
  enviarCx();
}
function mensagemCx() {
  const l = [];
  const pedido = () => { if (cx.pedido.trim()) l.push('', cx.sigiloso ? '🔒 *PEDIDO SIGILOSO – para o pastor*' : '🙏 *Pedido de oração*', `*Pedido:* ${cx.pedido.trim()}`); };
  if (cx.tela === 'oracao') {
    l.push(cx.sigiloso ? '🔒 *PEDIDO SIGILOSO – para o pastor*' : '🙏 *Pedido de oração* (pelo site)', '');
    if (cx.nome.trim()) l.push(`*Nome:* ${cx.nome.trim()}`);
    if (cx.onde === 'online') l.push('*Participa:* Online, pela live');
    l.push(`*Pedido:* ${cx.pedido.trim()}`);
    return l.join('\n');
  }
  l.push('Olá! Fiz meu cadastro no site da Igreja Conectar. 😊', '', `*Nome:* ${cx.nome.trim()}`, `*Participa:* ${ONDE_TEXTO[cx.onde]}`);
  if (cx.local.trim()) l.push(cx.onde === 'online' ? `*Cidade:* ${cx.local.trim()}` : `*Bairro:* ${cx.local.trim()}`);
  l.push(`*Momento:* ${cx.momento}`);
  if (cx.passos.length) l.push(`*Próximos passos:* ${cx.passos.join('; ')}`);
  if (querServir()) l.push(`*Ministério:* ${cx.ministerio || 'Ainda não sabe, quer conhecer'}`);
  l.push(`*WhatsApp:* ${cx.telefone.trim()}`, `*Melhor horário:* ${cx.horario || 'Qualquer horário'}`);
  pedido();
  return l.join('\n');
}
/* Grava direto no ERP (Supabase, função site_enviar: o site só consegue criar, nunca ler).
   Se não der (sem internet, banco fora), cai no WhatsApp, como antes. */
async function gravarNoErp() {
  const cfg = window.CONECTAR_NUVEM || {};
  if (!cfg.url || !cfg.chave) return false;
  const conecte = cx.tela !== 'oracao', mom = cx.momento, passos = cx.passos.join('; '), min = querServir() ? (cx.ministerio || 'Ainda não sabe, quer conhecer') : '';
  const interesse = /Entreguei/.test(mom) ? 'Aceitei Jesus e quero acompanhamento' : /voltando/i.test(mom) ? 'Reconciliação'
    : min ? 'Quero servir em um ministério' : /batizar/i.test(passos) ? 'Quero me batizar' : /GC/.test(passos) ? 'Quero participar de um GC' : 'Quero visitar um culto';
  const corpo = conecte ? {
    tipo: 'conecte', nome: cx.nome.trim(), telefone: cx.telefone.trim(), participa: ONDE_TEXTO[cx.onde] || '',
    bairro: cx.onde === 'online' ? '' : cx.local.trim(), cidade: cx.onde === 'online' ? cx.local.trim() : '',
    momento: mom, horario: cx.horario || 'Qualquer horário', interesse,
    obs: [passos && `Próximos passos que marcou no site: ${passos}.`, min && `Quer servir no ministério: ${min}.`].filter(Boolean).join(' '),
    pedido: cx.pedido.trim(), sigiloso: cx.sigiloso
  } : { tipo: 'oracao', nome: cx.nome.trim(), pedido: cx.pedido.trim(), sigiloso: cx.sigiloso };
  if (window.CONECTAR_FILIAL) corpo.filial = window.CONECTAR_FILIAL;
  try {
    const r = await fetch(cfg.url + '/rest/v1/rpc/site_enviar', { method: 'POST',
      headers: { apikey: cfg.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ p: corpo }) });
    return r.ok;
  } catch { return false; }
}
async function enviarCx() {
  cx.url = linkZap(mensagemCx());
  cx.so = cx.tela === 'oracao';
  const b = corpo().querySelector('form button:not([type=button])');
  if (b) { b.disabled = true; b.textContent = 'Enviando…'; }
  cx.direto = await gravarNoErp();
  if (!cx.direto) window.open(cx.url, '_blank', 'noopener');
  cx.tela = 'fim';
  desenharCx(); focarCx();
}

/* Links diretos (inclusive o do QR Code das lives) */
const ROTAS_CX = { '#conecte': ['inicio'], '#conecte-online': ['inicio', 'online'], '#pedir-oracao': ['oracao'],
                   '#pedir-oracao-online': ['oracao', 'online'], '#conecte-gc': ['conectar', '', 'Participar de um GC perto de casa'],
                   '#servir': ['conectar', '', SERVIR] };
// #servir-louvor, #servir-missoes...: cadastro já com o ministério escolhido
const rotaServir = h => { const n = h.startsWith('#servir-') && MIN_SERVIR.find(n => '#servir-' + slugMin(n) === h); return n ? ['conectar', '', SERVIR, n] : null; };
const rotaDe = h => ROTAS_CX[h] || rotaServir(h);
function rotaCx() { const r = rotaDe(location.hash); if (r) abrirConecte(...r); }
window.addEventListener('hashchange', rotaCx);
if (dlg()) {
  dlg().addEventListener('close', () => { if (rotaDe(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
  // clicar fora da caixa fecha
  dlg().addEventListener('click', ev => { if (ev.target === dlg()) fecharConecte(); });
  rotaCx();
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

/* PIX: o botão Copiar aparece quando a chave real for colocada (sem data-confirmar) */
(function () {
  const chave = document.querySelector('.pix-chave'), b = document.querySelector('.pix-copiar');
  if (!chave || !b || chave.hasAttribute('data-confirmar')) return;
  b.hidden = false;
  b.addEventListener('click', () => navigator.clipboard.writeText(chave.textContent.trim()).then(() => { b.textContent = 'Copiada ✓'; setTimeout(() => b.textContent = 'Copiar chave', 2000); }));
})();

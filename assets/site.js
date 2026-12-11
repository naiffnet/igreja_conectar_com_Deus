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
  el.innerHTML = lista.map(c => !c ? fixo : `<a class="ev-card" href="${esc((window.urlCidade || (x => x))(c.id))}"><span class="ev-data"><b>⛪</b></span>
    <span class="ev-txt"><b>${esc(c.cidade || c.nome)}${c.uf ? ' – ' + esc(c.uf) : ''}${c.sede === 'Sim' ? ' <span class="tag-sede">Sede</span>' : ''}</b>
      <small>${esc([[c.endereco, c.bairro].filter(Boolean).join(' – '), cultos(c.cultos)].filter(Boolean).join(' · '))}</small></span>
    <span class="ev-mais" aria-hidden="true">→</span></a>`).join('');
  const n = el.children.length, nb = document.getElementById('n-congregacoes');
  if (nb) { nb.textContent = n; document.getElementById('n-congregacoes-rot').textContent = n > 1 ? 'congregações' : 'congregação'; }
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

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

/* PIX: o botão Copiar aparece quando a chave real for colocada (sem data-confirmar) */
(function () {
  const chave = document.querySelector('.pix-chave'), b = document.querySelector('.pix-copiar');
  if (!chave || !b || chave.hasAttribute('data-confirmar')) return;
  b.hidden = false;
  b.addEventListener('click', () => navigator.clipboard.writeText(chave.textContent.trim()).then(() => { b.textContent = 'Copiada ✓'; setTimeout(() => b.textContent = 'Copiar chave', 2000); }));
})();

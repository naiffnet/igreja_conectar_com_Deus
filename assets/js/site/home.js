/* Página inicial (index.html): ministérios, congregações, status ao vivo, vídeos e PIX. */
import { MINISTERIOS_BASE } from '../shared/dados.js';
import { esc, slugMin, dataLonga } from '../shared/utils.js';
import { CANAL_YT_SEDE, FACEBOOK_SEDE, TRANSMISSOES_SEDE, DIAS_SEMANA, formatarCultosResumo, statusAoVivo } from '../shared/redes.js';
import { ativarLightDismiss, copiarTexto } from '../shared/dialog.js';
import { rpcPublico } from '../shared/supabase-rpc.js';
import { urlCidade } from './escolha.js';

function initMinisterios() {
  const listaMin = document.getElementById('lista-ministerios');
  if (!listaMin) return;
  const mins = MINISTERIOS_BASE.filter(m => !m.apoio);

  listaMin.innerHTML = mins.map(m => {
    const s = slugMin(m.nome);
    return `<article class="min" data-min="${s}">
      <span class="min-ic" aria-hidden="true">${m.icone}</span><h3>${esc(m.nome)}</h3><p>${esc(m.desc)}</p>
      ${m.pensamos ? `<a class="min-btn" href="#ministerio-${s}" aria-label="Desejo participar: ${esc(m.nome)}">Desejo participar <span aria-hidden="true">→</span></a>` : ''}
    </article>`;
  }).join('');

  listaMin.addEventListener('click', e => {
    const c = e.target.closest('.min');
    if (!c || e.target.closest('a')) return;
    const a = c.querySelector('.min-btn');
    if (a) location.hash = a.getAttribute('href');
  });

  const minDlg = document.getElementById('min-dlg');
  if (!minDlg) return;
  ativarLightDismiss(minDlg);

  const abrirMinisterio = slug => {
    const m = mins.find(x => slugMin(x.nome) === slug);
    if (!m) return;
    minDlg.querySelector('.min-dlg-corpo').innerHTML = `
      <figure class="min-foto">
        <img src="${esc(m.foto || 'assets/fotos/servir.jpg')}" alt="" width="1000" height="600">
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
    setTimeout(() => minDlg.querySelector('h2')?.focus({ preventScroll: true }), 30);
  };

  const rotaMin = () => {
    if (location.hash.startsWith('#ministerio-')) abrirMinisterio(location.hash.slice(12));
  };

  window.addEventListener('hashchange', rotaMin);
  minDlg.addEventListener('close', () => {
    if (location.hash.startsWith('#ministerio-')) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });
  minDlg.addEventListener('click', e => {
    if (e.target.closest('[data-fechar-min]') || e.target.closest('a[href^="#servir-"]')) {
      minDlg.close();
    }
  });
  rotaMin();
}

async function initCongregacoes() {
  const el = document.getElementById('lista-congregacoes');
  if (!el) return;
  let lista = [];
  try {
    lista = await rpcPublico('site_filiais');
  } catch { return; }
  if (!Array.isArray(lista) || !lista.length) return;

  if (!lista.some(c => c.sede === 'Sim')) lista.unshift(null);
  const fixo = el.firstElementChild?.outerHTML || '';
  el.innerHTML = lista.map(c => (!c ? fixo : `<a class="ev-card" href="${esc(urlCidade(c.id))}"><span class="ev-data"><b>⛪</b></span>
    <span class="ev-txt"><b>${esc(c.cidade || c.nome)}${c.uf ? ' – ' + esc(c.uf) : ''}${c.sede === 'Sim' ? ' <span class="tag-sede">Sede</span>' : ''}</b>
      <small>${esc([[c.endereco, c.bairro].filter(Boolean).join(' – '), formatarCultosResumo(c.cultos)].filter(Boolean).join(' · '))}</small></span>
    <span class="ev-mais" aria-hidden="true">→</span></a>`)).join('');

  const n = el.children.length;
  const nb = document.getElementById('n-congregacoes');
  if (nb) {
    nb.textContent = String(n);
    const rot = document.getElementById('n-congregacoes-rot');
    if (rot) rot.textContent = n > 1 ? 'congregações' : 'congregação';
  }
}

function initAoVivo() {
  const el = document.getElementById('ao-vivo');
  if (!el) return;

  const desenhar = () => {
    const s = statusAoVivo(TRANSMISSOES_SEDE);
    if (!s) { el.hidden = true; return; }
    const botoes = `<a class="btn" href="${CANAL_YT_SEDE}/live" target="_blank" rel="noopener">▶ Assistir no YouTube</a>
      <a class="btn btn-ghost" href="${FACEBOOK_SEDE}" target="_blank" rel="noopener">Facebook</a>`;
    if (s.aoVivo) {
      el.className = 'ao-vivo agora';
      el.innerHTML = `<span class="pulso" aria-hidden="true"></span>
        <div><b>${s.comecou ? 'Ao vivo agora' : 'Começa em instantes'}</b><span>${esc(s.t.nome)}: entre e assista com a gente.</span></div>
        <div class="ao-vivo-acoes">${botoes}</div>`;
      return;
    }
    const rel = s.emDias === 0 ? 'hoje' : s.emDias === 1 ? 'amanhã' : DIAS_SEMANA[s.t.dia].toLowerCase();
    const hora = s.t.hora ? `às ${s.t.hora.replace(':00', 'h').replace(':', 'h')}` : '(horário a confirmar)';
    el.className = 'ao-vivo';
    el.innerHTML = `<span class="relogio" aria-hidden="true">📡</span>
      <div><b>Próxima transmissão: ${rel} ${hora}</b><span>${esc(s.t.nome)} · ative o lembrete no canal para ser avisado.</span></div>
      <div class="ao-vivo-acoes">${botoes.replace('▶ Assistir no YouTube', '🔔 Ir para o canal').replace(`${CANAL_YT_SEDE}/live`, CANAL_YT_SEDE)}</div>`;
  };

  desenhar();
  setInterval(() => { if (!document.hidden) desenhar(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) desenhar(); });
}

function initVideos() {
  const box = document.getElementById('videos');
  if (!box) return;
  const padrao = [...box.querySelectorAll('.video')].map(v => ({
    id: v.dataset.id,
    titulo: v.dataset.titulo,
    data: v.dataset.data || '',
    pregador: ''
  }));
  const lista = padrao
    .filter((v, i, a) => a.findIndex(x => x.id === v.id) === i)
    .toSorted((a, b) => b.data.localeCompare(a.data))
    .slice(0, 4);
  if (!lista.length) return;

  box.classList.toggle('so-um', lista.length === 1);
  const info = v => `${v.data ? `<time datetime="${esc(v.data)}">${esc(dataLonga(v.data))}</time>` : ''}${v.pregador ? ` · ${esc(v.pregador)}` : ''}`;
  const [dest, ...outros] = lista;

  box.innerHTML = `
    <article class="video-dest" data-id="${esc(dest.id)}" data-titulo="${esc(dest.titulo)}">
      <button type="button" class="capa" style="background-image:url(https://i.ytimg.com/vi/${esc(dest.id)}/hqdefault.jpg)" aria-label="Assistir ${esc(dest.titulo)}"><i aria-hidden="true">▶</i></button>
      <div class="video-txt"><span class="selo">Mensagem mais recente</span><h3>${esc(dest.titulo)}</h3><p>${info(dest)}</p></div>
    </article>
    ${outros.length ? `<div class="video-lista"><h3>Mensagens anteriores</h3>${outros.map(v => `
      <button type="button" class="video-item" data-id="${esc(v.id)}" data-titulo="${esc(v.titulo)}">
        <span class="mini" style="background-image:url(https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg)"><i aria-hidden="true">▶</i></span>
        <span><b>${esc(v.titulo)}</b><small>${info(v)}</small></span>
      </button>`).join('')}
      <a class="video-mais" href="${CANAL_YT_SEDE}/videos" target="_blank" rel="noopener">Ver todas no YouTube →</a></div>` : ''}`;

  const tocar = (id, titulo, extra) => {
    const d = box.querySelector('.video-dest');
    d.dataset.id = id;
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1`;
    iframe.title = titulo;
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
    iframe.allowFullscreen = true;
    d.querySelector('.capa, iframe').replaceWith(iframe);
    if (extra) {
      d.querySelector('h3').textContent = extra.titulo;
      d.querySelector('.video-txt p').innerHTML = extra.info;
      d.querySelector('.selo').textContent = 'Assistindo agora';
    }
  };

  box.querySelector('.capa').addEventListener('click', () => tocar(dest.id, dest.titulo));
  box.querySelectorAll('.video-item').forEach(b => b.addEventListener('click', () => {
    const v = outros.find(x => x.id === b.dataset.id);
    if (!v) return;
    box.querySelectorAll('.video-item').forEach(x => x.classList.toggle('atual', x === b));
    tocar(v.id, v.titulo, { titulo: v.titulo, info: info(v) });
    if (matchMedia('(max-width:900px)').matches) {
      box.querySelector('.video-dest').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }));
}

function initPix() {
  const chave = document.querySelector('.pix-chave');
  const b = document.querySelector('.pix-copiar');
  if (!chave || !b || chave.hasAttribute('data-confirmar')) return;
  b.hidden = false;
  b.addEventListener('click', () => copiarTexto(chave.textContent.trim(), b, { rotuloPadrao: 'Copiar chave' }));
}

initMinisterios();
initCongregacoes();
initAoVivo();
initVideos();
initPix();

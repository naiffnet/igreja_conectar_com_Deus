/* Bloco "Assista aos cultos" da página da congregação: status ao vivo e player sob clique. */
import { esc, horaCurta, dataLonga } from '../../shared/utils.js';
import { DIAS_SEMANA, statusAoVivo } from '../../shared/redes.js';

let timerLive = null;

export function montarAssista(cultos, live, rLive, vids) {
  if (timerLive) { clearInterval(timerLive); timerLive = null; }

  const av = document.getElementById('ao-vivo');
  if (av) {
    const nomeLive = rLive ? rLive.nome : 'transmissão';
    const pintar = () => {
      const s = statusAoVivo(cultos);
      if (!s) { av.hidden = true; return; }
      const canal = rLive ? rLive.url : live;
      if (s.aoVivo) {
        av.className = 'ao-vivo agora';
        av.innerHTML = `<span class="pulso" aria-hidden="true"></span>
          <div><b>${s.comecou ? 'Ao vivo agora' : 'Começa em instantes'}</b><span>${esc(s.t.nome)}: entre e assista com a gente.</span></div>
          <div class="ao-vivo-acoes"><a class="btn" href="${esc(live)}" target="_blank" rel="noopener">▶ Assistir ${rLive ? 'no ' + esc(nomeLive) : 'ao vivo'}</a></div>`;
        return;
      }
      const rel = s.emDias === 0 ? 'hoje' : s.emDias === 1 ? 'amanhã' : DIAS_SEMANA[s.t.dia].toLowerCase();
      av.className = 'ao-vivo';
      av.innerHTML = `<span class="relogio" aria-hidden="true">📡</span>
        <div><b>Próxima transmissão: ${rel} às ${horaCurta(s.t.hora)}</b><span>${esc(s.t.nome)}${rLive ? ` · no ${esc(nomeLive)}: siga o canal para ser avisado.` : ''}</span></div>
        <div class="ao-vivo-acoes"><a class="btn" href="${esc(canal)}" target="_blank" rel="noopener">🔔 Ir para o canal</a></div>`;
    };
    pintar();
    timerLive = setInterval(() => { if (!document.hidden) pintar(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pintar(); });
  }

  const box = document.getElementById('videos');
  if (!box || !vids.length) return;

  const tocar = v => {
    const d = box.querySelector('.video-dest');
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.yt)}?autoplay=1`;
    iframe.title = v.tema || 'Mensagem';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
    iframe.allowFullscreen = true;
    d.querySelector('.capa, iframe').replaceWith(iframe);
    d.querySelector('h3').textContent = v.tema || v.tipo || 'Culto';
    d.querySelector('.video-txt p').textContent = [v.data ? dataLonga(v.data, true) : '', v.pregador].filter(Boolean).join(' · ');
  };

  box.querySelector('.capa')?.addEventListener('click', () => tocar(vids[0]));
  box.querySelectorAll('.video-item').forEach(b => b.addEventListener('click', () => {
    box.querySelectorAll('.video-item').forEach(x => x.classList.toggle('atual', x === b));
    box.querySelector('.selo').textContent = 'Assistindo agora';
    tocar(vids[+b.dataset.i]);
    if (matchMedia('(max-width:900px)').matches) {
      box.querySelector('.video-dest').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }));
}

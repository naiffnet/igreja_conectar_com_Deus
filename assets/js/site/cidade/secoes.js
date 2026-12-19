/* Comportamentos interativos das seções livres: contagem regressiva, vídeo e galeria lightbox. */
import { ativarLightDismiss } from '../../shared/dialog.js';

let timerContagem = null;

export function montarSecoes() {
  if (timerContagem) { clearInterval(timerContagem); timerContagem = null; }

  const conts = [...document.querySelectorAll('.contagem[data-alvo]')];
  if (conts.length) {
    const pintar = () => conts.forEach(c => {
      const alvo = new Date(c.dataset.alvo);
      const ms = alvo - new Date();
      if (Number.isNaN(alvo.getTime())) { c.hidden = true; return; }
      if (ms <= 0) {
        const hoje = new Date().toDateString() === alvo.toDateString();
        c.innerHTML = hoje ? '<p class="contagem-hoje">É hoje! 🎉</p>' : '';
        c.hidden = !hoje;
        return;
      }
      const p = [
        [Math.floor(ms / 864e5), 'dias', 'dia'],
        [Math.floor(ms / 36e5) % 24, 'horas', 'hora'],
        [Math.floor(ms / 6e4) % 60, 'min', 'min'],
        [Math.floor(ms / 1e3) % 60, 'seg', 'seg']
      ];
      c.innerHTML = p.map(([n, pl, sg]) => `<span><b>${String(n).padStart(2, '0')}</b><small>${n === 1 ? sg : pl}</small></span>`).join('');
    });
    pintar();
    timerContagem = setInterval(() => { if (!document.hidden) pintar(); }, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pintar(); });
  }

  document.querySelectorAll('.cid-video-bloco .capa').forEach(b => {
    b.addEventListener('click', () => {
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.yt)}?autoplay=1`;
      iframe.title = 'Vídeo';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
      iframe.allowFullscreen = true;
      b.replaceWith(iframe);
    });
  });

  const gal = document.querySelectorAll('.cid-galeria');
  if (!gal.length) return;

  let dg = document.getElementById('gal-dlg');
  if (!dg) {
    dg = Object.assign(document.createElement('dialog'), { id: 'gal-dlg', className: 'gal-dlg' });
    dg.setAttribute('aria-label', 'Galeria de fotos');
    dg.innerHTML = '<button type="button" class="gal-x" aria-label="Fechar">✕</button><button type="button" class="gal-ant" aria-label="Foto anterior">‹</button><img alt=""><button type="button" class="gal-prox" aria-label="Próxima foto">›</button><p class="gal-n"></p>';
    document.body.appendChild(dg);
    ativarLightDismiss(dg);
  }

  let fotos = [];
  let i = 0;
  const mostrar = n => {
    i = (n + fotos.length) % fotos.length;
    dg.querySelector('img').src = fotos[i];
    dg.querySelector('.gal-n').textContent = `${i + 1} de ${fotos.length}`;
  };

  dg.onclick = e => {
    if (e.target.closest('.gal-x')) dg.close();
    else if (e.target.closest('.gal-ant')) mostrar(i - 1);
    else if (e.target.closest('.gal-prox')) mostrar(i + 1);
  };
  dg.onkeydown = e => {
    if (e.key === 'ArrowLeft') mostrar(i - 1);
    if (e.key === 'ArrowRight') mostrar(i + 1);
  };
  gal.forEach(g => g.querySelectorAll('.cid-gal-item').forEach(b => {
    b.addEventListener('click', () => {
      fotos = [...g.querySelectorAll('img')].map(x => x.src);
      dg.showModal();
      mostrar(+b.dataset.gal);
    });
  }));
}

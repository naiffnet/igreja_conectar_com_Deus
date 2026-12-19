/* Menu principal com submenus, mapa sob clique e pop-ups diretos de Oração e Cultinho (todas as páginas). */
import { initOracao } from './oracao.js';
import { initCultinho } from './cultinho.js';

export function initMenu() {
  initOracao();
  initCultinho();
  const nav = document.getElementById('nav');
  const btn = document.querySelector('.menu-btn');
  if (nav && btn) {
    const grupos = [...nav.querySelectorAll('.nav-grupo > button')];

    const fecharGrupos = exceto => {
      grupos.forEach(b => { if (b !== exceto) b.setAttribute('aria-expanded', 'false'); });
    };

    const abrirMenu = aberto => {
      nav.classList.toggle('aberto', aberto);
      btn.setAttribute('aria-expanded', String(aberto));
      btn.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
      document.body.classList.toggle('menu-aberto', aberto);
      if (!aberto) fecharGrupos();
    };

    btn.addEventListener('click', () => abrirMenu(!nav.classList.contains('aberto')));
    grupos.forEach(b => b.addEventListener('click', () => {
      const abrir = b.getAttribute('aria-expanded') !== 'true';
      fecharGrupos(b);
      b.setAttribute('aria-expanded', String(abrir));
    }));

    const comMouse = matchMedia('(hover: hover) and (min-width: 1021px)');
    grupos.forEach(b => b.parentElement.addEventListener('mouseenter', () => {
      if (comMouse.matches) fecharGrupos(b);
    }));
    nav.addEventListener('mouseleave', () => { if (comMouse.matches) fecharGrupos(); });

    nav.addEventListener('click', e => { if (e.target.closest('a')) abrirMenu(false); });
    document.addEventListener('click', e => { if (!e.target.closest('.nav-grupo')) fecharGrupos(); });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const aberto = grupos.find(b => b.getAttribute('aria-expanded') === 'true');
      if (aberto) { fecharGrupos(); aberto.focus(); }
      else if (nav.classList.contains('aberto')) { abrirMenu(false); btn.focus(); }
    });
    nav.addEventListener('focusout', e => {
      const g = e.target.closest('.nav-grupo');
      if (g && !g.contains(e.relatedTarget)) g.querySelector('button').setAttribute('aria-expanded', 'false');
    });
    matchMedia('(min-width: 1021px)').addEventListener('change', e => { if (e.matches) abrirMenu(false); });
  }

  // Mapa do Google só carrega quando a pessoa clica (Façade Pattern / LGPD)
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mapa]');
    if (!b) return;
    const f = document.createElement('iframe');
    f.className = 'mapa';
    f.title = b.title || 'Mapa';
    f.src = b.dataset.mapa;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    b.replaceWith(f);
  });

  document.addEventListener('click', e => {
    if (e.target.closest('[data-imprimir]')) window.print();
  });
}

initMenu();

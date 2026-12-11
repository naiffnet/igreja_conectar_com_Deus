/* Menu principal com submenus (todas as páginas)
   Computador: o submenu abre ao passar o mouse ou ao clicar; Esc fecha.
   Celular: o botão ☰ abre o menu e cada grupo abre como sanfona. */
(function () {
  const nav = document.getElementById('nav');
  const btn = document.querySelector('.menu-btn');
  if (!nav || !btn) return;
  const grupos = [...nav.querySelectorAll('.nav-grupo > button')];

  function fecharGrupos(exceto) {
    grupos.forEach(b => { if (b !== exceto) b.setAttribute('aria-expanded', 'false'); });
  }
  function abrirMenu(aberto) {
    nav.classList.toggle('aberto', aberto);
    btn.setAttribute('aria-expanded', aberto);
    btn.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
    document.body.classList.toggle('menu-aberto', aberto);
    if (!aberto) fecharGrupos();
  }

  btn.addEventListener('click', () => abrirMenu(!nav.classList.contains('aberto')));
  grupos.forEach(b => b.addEventListener('click', () => {
    const abrir = b.getAttribute('aria-expanded') !== 'true';
    fecharGrupos(b);
    b.setAttribute('aria-expanded', abrir);
  }));

  // computador: passar o mouse em outro grupo fecha o que estava aberto pelo clique (só um submenu por vez)
  const comMouse = matchMedia('(hover: hover) and (min-width: 1021px)');
  grupos.forEach(b => b.parentElement.addEventListener('mouseenter', () => {
    if (comMouse.matches) fecharGrupos(b);
  }));
  // ...e sair do menu com o mouse fecha o submenu aberto pelo clique
  nav.addEventListener('mouseleave', () => { if (comMouse.matches) fecharGrupos(); });

  // escolher um link fecha tudo
  nav.addEventListener('click', e => { if (e.target.closest('a')) abrirMenu(false); });
  // clicar fora fecha os submenus
  document.addEventListener('click', e => { if (!e.target.closest('.nav-grupo')) fecharGrupos(); });
  // Esc fecha e devolve o foco para o grupo
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const aberto = grupos.find(b => b.getAttribute('aria-expanded') === 'true');
    if (aberto) { fecharGrupos(); aberto.focus(); }
    else if (nav.classList.contains('aberto')) { abrirMenu(false); btn.focus(); }
  });
  // sair do submenu com Tab fecha
  nav.addEventListener('focusout', e => {
    const g = e.target.closest('.nav-grupo');
    if (g && !g.contains(e.relatedTarget)) g.querySelector('button').setAttribute('aria-expanded', 'false');
  });
  // voltar para tela grande com o menu aberto
  matchMedia('(min-width: 1021px)').addEventListener('change', e => { if (e.matches) abrirMenu(false); });
})();

// Mapa do Google só carrega quando a pessoa clica (LGPD: nada de terceiros sem a pessoa pedir)
document.addEventListener('click', e => {
  const b = e.target.closest('[data-mapa]'); if (!b) return;
  const f = document.createElement('iframe');
  f.className = 'mapa'; f.title = b.title || 'Mapa'; f.src = b.dataset.mapa;
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  b.replaceWith(f);
});

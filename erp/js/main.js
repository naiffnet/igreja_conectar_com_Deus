/* Entrypoint ES Module do ERP Conectar com Deus. */
import { ativarLightDismiss } from '../../assets/js/shared/dialog.js';
import { Nuvem } from './core/nuvem.js';
import { $, store, actions } from './core/state.js';
import { rota, iniciar } from './core/router.js';
import { montarLogin, entrarNuvem, initSessaoNuvem } from './core/auth.js';
import { initCampoFoto } from './modules/paginas.js';
import { initRegistry } from './modules/registry.js';

initRegistry();
initCampoFoto();

// Delegação única de eventos para ações declarativas (dispensa onclick inline e permite CSP estrita)
document.addEventListener('click', e => {
  const enviar = e.target.closest('[data-marcar-enviado]');
  if (enviar) enviar.classList.add('enviado');

  const btn = e.target.closest('[data-acao]');
  if (!btn) return;
  const fn = actions.get(btn.dataset.acao);
  if (fn) fn(btn, e);
});

// Light dismiss nativo (com fallback progressivo) na ficha modal
const fichaDlg = $('#ficha');
if (fichaDlg) ativarLightDismiss(fichaDlg);

// Menu lateral responsivo e navegação por hash
$('#btn-menu')?.addEventListener('click', () => $('#lateral')?.classList.toggle('aberta'));
window.addEventListener('hashchange', rota);

montarLogin();
initSessaoNuvem();

if (Nuvem.ativa) {
  Nuvem.sb.auth.getSession().then(({ data: { session } }) => {
    if (session) entrarNuvem();
  });
} else if (store.perfil && $('#login')) {
  iniciar();
}

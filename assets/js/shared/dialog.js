/* Helpers alinhados ao Modern Web Guidance:
   - <dialog closedby="any"> com fallback progressivo (pointerdown/pointerup + getBoundingClientRect)
   - Botão de cópia acessível com try/catch e anúncio via região role="status". */

const dialogsConfigurados = new WeakSet();

function foraDoDialog(e, dialog) {
  const r = dialog.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

/**
 * Habilita light-dismiss declarativo (<dialog closedby="any">) com fallback progressivo
 * para navegadores que ainda não suportam closedBy (ex.: Safari).
 */
export function ativarLightDismiss(dialog) {
  if (!dialog || dialogsConfigurados.has(dialog)) return;
  dialogsConfigurados.add(dialog);
  dialog.setAttribute('closedby', 'any');

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    let pressionouFora = false;
    dialog.addEventListener('pointerdown', e => {
      pressionouFora = foraDoDialog(e, dialog);
    });
    dialog.addEventListener('pointerup', e => {
      if (pressionouFora && foraDoDialog(e, dialog)) dialog.close();
      pressionouFora = false;
    });
  }
}

const copyTimers = new WeakMap();
let ultimaMensagemStatus = '';

function garantirRegiaoStatus() {
  let el = document.getElementById('conectar-live-status');
  if (!el) {
    el = document.createElement('span');
    el.id = 'conectar-live-status';
    el.className = 'sr-only';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  return el;
}

/**
 * Copia texto via Async Clipboard API com tratamento de erro e feedback acessível.
 */
export async function copiarTexto(texto, botao, { rotuloPadrao, rotuloOk = 'Copiada ✓', rotuloErro = 'Não foi possível copiar', duracaoMs = 2000 } = {}) {
  const original = rotuloPadrao ?? botao?.dataset.rotuloOriginal ?? botao?.textContent ?? 'Copiar';
  if (botao && !botao.dataset.rotuloOriginal) botao.dataset.rotuloOriginal = original;
  const status = garantirRegiaoStatus();
  let ok = false;
  try {
    await navigator.clipboard.writeText(texto);
    ok = true;
  } catch {
    ok = false;
  }
  const msg = ok ? rotuloOk : rotuloErro;
  if (botao) {
    clearTimeout(copyTimers.get(botao));
    botao.textContent = msg;
    copyTimers.set(botao, setTimeout(() => {
      botao.textContent = original;
    }, duracaoMs));
  }
  let anuncio = ok ? 'Texto copiado.' : 'Não foi possível copiar.';
  if (anuncio === ultimaMensagemStatus) anuncio += '\u00A0';
  ultimaMensagemStatus = anuncio;
  status.textContent = '';
  requestAnimationFrame(() => { status.textContent = anuncio; });
  return ok;
}

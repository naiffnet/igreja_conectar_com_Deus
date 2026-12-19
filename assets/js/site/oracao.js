/* Pop-up direto de Pedido de Oração (centralizado, sem encaminhar para seleção de congregações). */
import { getNuvemConfig } from '../shared/config.js';
import { dbLer, dbSalvar, novoId, hojeISO } from '../shared/dados.js';
import { esc } from '../shared/utils.js';
import { ZAP_SEDE } from '../shared/redes.js';
import { ativarLightDismiss } from '../shared/dialog.js';
import { rpcPublico } from '../shared/supabase-rpc.js';

let dlg = null;

function garantirDialogo() {
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'oracao-dlg';
  dlg.className = 'cx-dlg';
  dlg.setAttribute('closedby', 'any');
  dlg.setAttribute('aria-labelledby', 'oracao-dlg-titulo');
  document.body.appendChild(dlg);
  ativarLightDismiss(dlg);
  dlg.addEventListener('click', e => {
    if (e.target.closest('[data-fechar-oracao]')) dlg.close();
  });
  return dlg;
}

export function abrirPedidoOracao({ online = false } = {}) {
  const modal = garantirDialogo();
  const cfg = getNuvemConfig();

  const renderForm = () => {
    modal.innerHTML = `<button type="button" class="cx-x" data-fechar-oracao aria-label="Fechar">✕</button>
      <div class="cx-topo">
        <span class="esc-ic" aria-hidden="true">🙏</span>
        <h2 id="oracao-dlg-titulo" tabindex="-1">Pedido de oração</h2>
        <p class="cx-sentido">${online ? 'Que bom ter você com a gente na transmissão! ' : ''}Ninguém precisa carregar o peso sozinho. Conte o que está no seu coração: nossa equipe de intercessão vai orar por você.</p>
      </div>
      <form class="cx-form" novalidate>
        <label class="cx-campo"><span>Seu pedido de oração</span>
          <textarea name="pedido" rows="4" maxlength="800" placeholder="Escreva seu pedido com liberdade..." required></textarea>
        </label>
        <label class="cx-campo"><span>Seu nome <small>(opcional)</small></span>
          <input name="nome" maxlength="60" autocomplete="name" placeholder="Pode deixar em branco se preferir">
        </label>
        <label class="cx-campo"><span>Seu WhatsApp <small>(opcional — caso queira uma palavra pastoral)</small></span>
          <input name="telefone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(51) 9 9999-9999">
        </label>
        <label class="cx-check"><input type="checkbox" name="sigiloso"> Pedido sigiloso: peço que fique restrito somente ao pastor</label>
        <label class="cx-check"><input type="checkbox" name="lgpd"> Autorizo a Igreja Conectar a guardar este pedido para orar por mim. Posso pedir para apagá-lo quando quiser. <a href="privacidade.html" target="_blank" rel="noopener">Privacidade (LGPD)</a></label>
        <input class="sr-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <p class="cx-erro" role="alert"></p>
        <div class="cx-nav">
          <button class="btn" type="submit">🙏 Enviar pedido</button>
          <button type="button" class="btn btn-volta" data-fechar-oracao>Cancelar</button>
        </div>
      </form>`;

    const fm = modal.querySelector('form');
    fm.addEventListener('submit', async ev => {
      ev.preventDefault();
      const v = k => (fm.elements[k]?.value || '').trim();
      if (v('website')) return;
      const erro = fm.querySelector('.cx-erro');
      erro.textContent = '';

      const pedido = v('pedido');
      const nome = v('nome');
      const telefone = v('telefone');
      const sigiloso = !!fm.elements.sigiloso?.checked;

      if (pedido.length < 3) {
        erro.textContent = 'Escreva o seu pedido de oração. 🙂';
        fm.elements.pedido.focus();
        return;
      }
      if (telefone && telefone.replace(/\D/g, '').length < 10) {
        erro.textContent = 'Confira o número de WhatsApp com DDD, ou deixe em branco.';
        fm.elements.telefone.focus();
        return;
      }
      if (!fm.elements.lgpd.checked) {
        erro.textContent = 'Marque a autorização acima para enviarmos o seu pedido.';
        fm.elements.lgpd.focus();
        return;
      }

      const btn = fm.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Enviando…';

      let enviado = false;
      const payload = {
        tipo: 'oracao',
        nome,
        telefone,
        pedido,
        sigiloso,
        lgpd: true
      };

      if (cfg.url && cfg.chave) {
        try {
          await rpcPublico('site_enviar', { p: payload });
          enviado = true;
        } catch {
          enviado = false;
        }
      } else {
        // Modo demonstração local: grava direto no banco local para aparecer no ERP
        const db = dbLer();
        db.oracao = db.oracao || [];
        db.oracao.push({
          id: novoId(),
          nome: nome || 'Anônimo',
          telefone: telefone || '',
          pedido,
          data: hojeISO(),
          status: 'Aberto',
          sigiloso: sigiloso ? 'Sim' : 'Não',
          origem: online ? 'Live / Site' : 'Site'
        });
        dbSalvar(db);
        enviado = true;
      }

      const primeiroNome = nome.split(' ')[0];
      const msgZap = [
        sigiloso ? '🔒 *PEDIDO SIGILOSO – para o pastor*' : '🙏 *Pedido de oração (Site)*',
        '',
        nome ? `*Nome:* ${nome}` : '',
        telefone ? `*WhatsApp:* ${telefone}` : '',
        `*Pedido:* ${pedido}`
      ].filter(Boolean).join('\n');
      const urlZap = `https://wa.me/${ZAP_SEDE}?text=${encodeURIComponent(msgZap)}`;
      if (!enviado) window.open(urlZap, '_blank', 'noopener');

      modal.innerHTML = `<button type="button" class="cx-x" data-fechar-oracao aria-label="Fechar">✕</button>
        <div class="cx-fim" tabindex="-1">
          <span class="cx-fim-ic" aria-hidden="true">🙏</span>
          <h3>Estamos orando por você${primeiroNome ? ', ' + esc(primeiroNome) : ''}!</h3>
          <p class="ok">${enviado
            ? (sigiloso
              ? 'Seu pedido sigiloso foi registrado diretamente para o pastor.'
              : 'Seu pedido já foi recebido pela nossa equipe de intercessão.')
            : `Abrimos o WhatsApp com o seu pedido pronto para envio. Não abriu? <a href="${urlZap}" target="_blank" rel="noopener">Clique aqui</a>.`}</p>
          <div class="cx-nav" style="justify-content:center">
            <button type="button" class="btn" data-fechar-oracao>Fechar</button>
            <button type="button" class="btn btn-volta" data-outro-pedido>Enviar outro pedido</button>
          </div>
        </div>`;

      modal.querySelector('[data-outro-pedido]')?.addEventListener('click', renderForm);
      modal.querySelector('.cx-fim')?.focus({ preventScroll: true });
    });

    setTimeout(() => modal.querySelector('textarea')?.focus({ preventScroll: true }), 40);
  };

  renderForm();
  if (!modal.open) modal.showModal();
}

export function initOracao() {
  const verificarHash = () => {
    if (location.hash === '#pedir-oracao' || location.hash === '#pedir-oracao-online') {
      const online = location.hash === '#pedir-oracao-online';
      history.replaceState(null, '', location.pathname + location.search);
      abrirPedidoOracao({ online });
      return true;
    }
    return false;
  };

  document.addEventListener('click', e => {
    const gatilho = e.target.closest('[data-pedir-oracao], a[href="#pedir-oracao"], a[href="#pedir-oracao-online"], a[href$="#pedir-oracao"], a[href$="#pedir-oracao-online"]');
    if (!gatilho) return;
    e.preventDefault();
    const href = gatilho.getAttribute('href') || '';
    // Fecha menu mobile se estiver aberto
    document.getElementById('nav')?.classList.remove('aberto');
    document.querySelector('.menu-btn')?.setAttribute('aria-expanded', 'false');
    abrirPedidoOracao({ online: href.endsWith('-online') || gatilho.dataset.pedirOracao === 'online' });
  });

  window.addEventListener('hashchange', verificarHash);
  verificarHash();
}

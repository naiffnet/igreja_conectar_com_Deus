/* Modal de evento e formulário de inscrição online da congregação (site_inscrever). */
import { esc, parHTML, horaCurta, dataLonga, brl } from '../../shared/utils.js';
import { ativarLightDismiss, copiarTexto } from '../../shared/dialog.js';
import { rpcPublico } from '../../shared/supabase-rpc.js';
import { aqui, quero, fotoUrl, inscStatus, lerPerguntas } from './helpers.js';

export function montarEventos({ f, ender, zap, eventos, previa }) {
  const dlg = document.getElementById('ev-dlg');
  if (!dlg) return;
  ativarLightDismiss(dlg);

  const formInscricao = e => {
    const perg = lerPerguntas(e.perguntas);
    const valor = +e.valor || 0;
    const corpo = dlg.querySelector('.min-dlg-corpo');
    const campo = (rot, html, obrig) => `<label class="cx-campo"><span>${esc(rot)}${obrig ? '' : ' <small>(opcional)</small>'}</span>${html}</label>`;

    corpo.innerHTML = `<form class="min-dlg-txt cx-form ev-insc" novalidate>
      <p class="kicker">Inscrição · Conectar ${esc(f.cidade)}</p>
      <h2 tabindex="-1">${esc(e.titulo)}</h2>
      <p class="min-dlg-desc">${[e.data ? dataLonga(e.data, true) + (e.hora ? ', às ' + horaCurta(e.hora) : '') : '', valor ? 'Inscrição: ' + brl(valor) : 'Gratuito'].filter(Boolean).map(esc).join(' · ')}</p>
      ${campo('Nome completo', '<input name="nome" maxlength="60" autocomplete="name" required>', 1)}
      ${campo('WhatsApp', '<input name="telefone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(51) 9 9999-9999" required>', 1)}
      ${perg.map((p, i) => campo(p.rot, p.ops.length
        ? `<select name="p${i}" ${p.obrig ? 'required' : ''}><option value="">Escolha</option>${p.ops.map(o => `<option>${esc(o)}</option>`).join('')}</select>`
        : `<input name="p${i}" maxlength="120" ${p.obrig ? 'required' : ''}>`, p.obrig)).join('')}
      <label class="cx-check"><input type="checkbox" name="lgpd" required> Autorizo a Igreja Conectar a guardar estes dados para a inscrição e falar comigo sobre o evento. <a href="privacidade.html" target="_blank">Como cuidamos dos dados (LGPD)</a></label>
      <input class="sr-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="cx-erro" role="alert" hidden></p>
      <div class="min-dlg-acoes"><button class="btn" type="submit">Confirmar inscrição</button>
        <button type="button" class="btn btn-volta ev-voltar">Voltar</button></div>
    </form>`;

    const form = corpo.querySelector('form');
    const erro = form.querySelector('.cx-erro');
    form.querySelector('.ev-voltar').addEventListener('click', () => {
      location.hash = '#evento-' + encodeURIComponent(e.id);
      abrir();
    });
    setTimeout(() => form.querySelector('h2')?.focus({ preventScroll: true }), 30);

    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      if ((form.elements.website?.value || '').trim()) return;
      erro.hidden = true;
      const falta = [...form.querySelectorAll('[required]')].find(x => (x.type === 'checkbox' ? !x.checked : !x.value.trim()));
      const dig = form.telefone.value.replace(/\D/g, '');
      const msg = falta
        ? (falta.name === 'lgpd' ? 'Marque a autorização para continuar.' : 'Preencha os campos obrigatórios.')
        : dig.length < 10 ? 'Confira o número de WhatsApp, com DDD.' : '';
      if (msg) {
        erro.textContent = msg;
        erro.hidden = false;
        (falta || form.telefone).focus();
        return;
      }
      const respostas = perg.map((p, i) => {
        const v = form['p' + i].value.trim();
        return v ? `${p.rot}: ${v}` : '';
      }).filter(Boolean).join(' · ');
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      btn.textContent = 'Enviando…';

      let r;
      try {
        r = previa
          ? { ok: true, previa: true }
          : await rpcPublico('site_inscrever', { p: { evento: e.id, nome: form.nome.value.trim(), telefone: form.telefone.value.trim(), respostas, lgpd: true } });
      } catch (x) {
        btn.disabled = false;
        btn.textContent = 'Confirmar inscrição';
        erro.textContent = /Failed to fetch|NetworkError|HTTP 5|TimeoutError/.test(x.message + x.name)
          ? 'Sem conexão agora. Tente de novo em instantes.'
          : x.message;
        erro.hidden = false;
        return;
      }

      if (!r.repetida && !r.previa) e.inscritos = +(e.inscritos || 0) + 1;
      corpo.innerHTML = `<div class="min-dlg-txt ev-ok">
        <p class="ev-ok-ic" aria-hidden="true">🎉</p>
        <h2 tabindex="-1">${r.previa ? 'Prévia: a inscrição não foi enviada' : r.repetida ? 'Você já está inscrito(a)!' : 'Inscrição feita!'}</h2>
        <p>${r.repetida ? 'Encontramos a sua inscrição neste evento. Não precisa fazer de novo.' : `A equipe da Conectar ${esc(f.cidade)} recebeu a sua inscrição em <b>${esc(e.titulo)}</b>.`}</p>
        ${valor ? `<div class="cid-doar ev-pagar"><p><b>Valor: ${brl(valor)}</b>${f.pix ? '. Pague pelo PIX e envie o comprovante pelo WhatsApp:' : '. A equipe vai combinar o pagamento com você.'}</p>
          ${f.pix ? `<p class="pix"><code>${esc(f.pix)}</code> <button type="button" class="btn btn-sm" data-pix-ev="${esc(f.pix)}">Copiar chave</button></p>` : ''}
          <a class="btn btn-sm" href="${zap(`Olá! Fiz a inscrição em "${e.titulo}" pela página da Conectar ${f.cidade}. Segue o comprovante.`)}" target="_blank" rel="noopener">💬 Enviar comprovante</a></div>` : ''}
        <div class="min-dlg-acoes"><button type="button" class="btn" data-fechar>Fechar</button></div></div>`;

      const px = corpo.querySelector('[data-pix-ev]');
      if (px) px.addEventListener('click', () => copiarTexto(px.dataset.pixEv, px, { rotuloPadrao: 'Copiar chave' }));
      corpo.querySelector('h2')?.focus({ preventScroll: true });
    });
  };

  const abrir = () => {
    const m = location.hash.match(/^#(evento|inscricao)-(.+)$/);
    if (!m) { if (dlg.open) dlg.close(); return; }
    const e = eventos.find(x => x.id === decodeURIComponent(m[2]));
    if (!e) return;
    if (m[1] === 'inscricao' && inscStatus(e) === 'aberta') {
      formInscricao(e);
      if (!dlg.open) dlg.showModal();
      return;
    }
    const st = inscStatus(e);
    const resta = +e.vagas ? Math.max(0, +e.vagas - +(e.inscritos || 0)) : 0;
    const gratis = !+e.valor;
    const cal = e.data ? 'https://calendar.google.com/calendar/render?action=TEMPLATE&ctz=America/Sao_Paulo&text=' + encodeURIComponent(e.titulo)
      + '&dates=' + (e.hora
        ? `${e.data.replace(/-/g, '')}T${e.hora.replace(':', '').slice(0, 4)}00/${e.data.replace(/-/g, '')}T${String(Math.min(23, +e.hora.slice(0, 2) + 2)).padStart(2, '0')}${e.hora.slice(3, 5)}00`
        : `${e.data.replace(/-/g, '')}/${e.data.replace(/-/g, '')}`)
      + '&location=' + encodeURIComponent(e.local || ender) : '';

    dlg.querySelector('.min-dlg-corpo').innerHTML = `${e.foto ? `<img class="ev-foto" src="${esc(fotoUrl(e.foto))}" alt="">` : ''}<div class="min-dlg-txt">
      <p class="kicker">Evento · Conectar ${esc(f.cidade)}</p>
      <h2 tabindex="-1">${esc(e.titulo)}</h2>
      <ul class="culto-info">
        ${e.data ? `<li>🗓️ ${esc(dataLonga(e.data, true))}${e.hora ? ', às ' + esc(horaCurta(e.hora)) : ''}</li>` : '<li>🗓️ Data a definir</li>'}
        ${e.local || ender ? `<li>📍 ${esc(e.local || ender)}</li>` : ''}
        <li>🎟️ ${gratis ? 'Gratuito' : 'Inscrição: ' + brl(e.valor)}${+e.vagas ? (st === 'aberta' ? ` · ${resta} ${resta === 1 ? 'vaga restante' : 'vagas restantes'}` : ` · ${esc(e.vagas)} vagas`) : ''}</li>
        ${st === 'encerrada' ? '<li>🔒 Inscrições pelo site encerradas</li>' : st === 'lotada' ? '<li>🔒 Vagas esgotadas</li>' : ''}
      </ul>
      ${e.desc ? `<section>${parHTML(e.desc)}</section>` : ''}
      <div class="min-dlg-acoes">
        ${st === 'aberta'
          ? '<button type="button" class="btn" data-inscrever>🎟️ Fazer minha inscrição</button>'
          : `<a class="btn" href="${quero(`Participar do evento ${e.titulo}${e.data ? ' (' + e.data.split('-').reverse().join('/') + ')' : ''}`)}" data-fechar>${st ? 'Falar com a equipe' : 'Quero participar'}</a>`}
        ${cal ? `<a class="btn btn-volta" href="${cal}" target="_blank" rel="noopener">Salvar na agenda</a>` : ''}
        <button type="button" class="btn btn-volta" data-fechar>Voltar</button>
      </div></div>`;

    dlg.querySelector('[data-inscrever]')?.addEventListener('click', () => formInscricao(e));
    if (!dlg.open) dlg.showModal();
    setTimeout(() => dlg.querySelector('h2')?.focus({ preventScroll: true }), 30);
  };

  dlg.onclick = e => { if (e.target.closest('[data-fechar]')) dlg.close(); };
  dlg.onclose = () => {
    if (/^#(evento|inscricao)-/.test(location.hash)) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  };
  window.addEventListener('hashchange', abrir);
  abrir();
}

/* Pop-up público de Cadastro de Criança para Entrega e Busca no Cultinho (integra direto ao ERP). */
import { getNuvemConfig } from '../shared/config.js';
import { dbLer, dbSalvar, novoId, hojeISO } from '../shared/dados.js';
import { esc } from '../shared/utils.js';
import { ZAP_SEDE } from '../shared/redes.js';
import { ativarLightDismiss } from '../shared/dialog.js';
import { rpcPublico } from '../shared/supabase-rpc.js';

const SALAS = [
  'Berçário (0–2)',
  'Maternal (3–5)',
  'Kids (6–8)',
  'Juniores (9–11)'
];

let dlg = null;

function garantirDialogo() {
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'cultinho-dlg';
  dlg.className = 'cx-dlg';
  dlg.setAttribute('closedby', 'any');
  dlg.setAttribute('aria-labelledby', 'cultinho-dlg-titulo');
  document.body.appendChild(dlg);
  ativarLightDismiss(dlg);
  dlg.addEventListener('click', e => {
    if (e.target.closest('[data-fechar-cultinho]')) dlg.close();
  });
  return dlg;
}

export function abrirCadastroCultinho(salaInicial = '') {
  const modal = garantirDialogo();
  const cfg = getNuvemConfig();

  const renderForm = () => {
    modal.innerHTML = `<button type="button" class="cx-x" data-fechar-cultinho aria-label="Fechar">✕</button>
      <div class="cx-topo">
        <span class="esc-ic" aria-hidden="true">🧸</span>
        <h2 id="cultinho-dlg-titulo" tabindex="-1">Cadastro · Entrega e Busca no Cultinho</h2>
        <p class="cx-sentido">Cadastre sua criança antes do culto para agilizar a entrada. Na porta do Cultinho, nossa equipe confirma quem está entregando, gera o <b>código de segurança de 3 dígitos</b> e só entrega a criança na saída para as pessoas autorizadas mediante o código.</p>
      </div>
      <form class="cx-form" novalidate>
        <label class="cx-campo"><span>Nome completo da criança *</span>
          <input name="nome" maxlength="60" required placeholder="Ex.: Lucas Souza">
        </label>
        <div class="grid g2" style="gap:.6rem">
          <label class="cx-campo"><span>Data de nascimento *</span>
            <input name="nascimento" type="date" required>
          </label>
          <label class="cx-campo"><span>Sala / faixa etária *</span>
            <select name="sala" required>
              ${SALAS.map(s => `<option ${salaInicial && s.startsWith(salaInicial) ? 'selected' : ''}>${esc(s)}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="grid g2" style="gap:.6rem">
          <label class="cx-campo"><span>Responsável que entrega *</span>
            <input name="responsavel" maxlength="60" autocomplete="name" required placeholder="Nome da mãe, pai ou tutor">
          </label>
          <label class="cx-campo"><span>Vínculo</span>
            <select name="parentescoResp">
              ${['Mãe', 'Pai', 'Avó / Avô', 'Tio(a)', 'Responsável legal'].map(v => `<option>${v}</option>`).join('')}
            </select>
          </label>
        </div>
        <label class="cx-campo"><span>WhatsApp do responsável (plantão durante o culto) *</span>
          <input name="telefone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="(51) 9 9999-9999">
        </label>
        <label class="cx-campo"><span>Outras pessoas autorizadas a buscar a criança <small>(opcional)</small></span>
          <input name="autorizados" maxlength="160" placeholder="Ex.: João Souza (pai), Maria (avó) — separe por vírgula">
        </label>
        <label class="cx-campo"><span>Alergias, restrições alimentares ou cuidados especiais <small>(opcional)</small></span>
          <textarea name="alergias" rows="2" maxlength="300" placeholder="Ex.: alergia a corante, intolerância à lactose, uso de medicação..."></textarea>
        </label>
        <label class="cx-check"><input type="checkbox" name="lgpd"> Na qualidade de pai/mãe ou responsável legal, autorizo o cadastro da criança para controle de segurança (entrega e busca) no Cultinho da Igreja Conectar (LGPD, art. 14). <a href="privacidade.html" target="_blank" rel="noopener">Privacidade</a></label>
        <input class="sr-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <p class="cx-erro" role="alert"></p>
        <div class="cx-nav">
          <button class="btn" type="submit">🧸 Salvar cadastro do Cultinho</button>
          <button type="button" class="btn btn-volta" data-fechar-cultinho>Cancelar</button>
        </div>
      </form>`;

    const fm = modal.querySelector('form');
    fm.addEventListener('submit', async ev => {
      ev.preventDefault();
      const v = k => (fm.elements[k]?.value || '').trim();
      if (v('website')) return;
      const erro = fm.querySelector('.cx-erro');
      erro.textContent = '';

      const nome = v('nome');
      const nascimento = v('nascimento');
      const sala = v('sala');
      const responsavel = v('responsavel');
      const parentescoResp = v('parentescoResp');
      const telefone = v('telefone');
      const autorizados = v('autorizados');
      const alergias = v('alergias');

      if (nome.length < 2) { erro.textContent = 'Informe o nome completo da criança.'; fm.elements.nome.focus(); return; }
      if (!nascimento) { erro.textContent = 'Informe a data de nascimento da criança.'; fm.elements.nascimento.focus(); return; }
      if (responsavel.length < 2) { erro.textContent = 'Informe o nome do pai/mãe ou responsável.'; fm.elements.responsavel.focus(); return; }
      if (telefone.replace(/\D/g, '').length < 10) { erro.textContent = 'Informe um WhatsApp válido com DDD para contato durante o culto.'; fm.elements.telefone.focus(); return; }
      if (!fm.elements.lgpd.checked) { erro.textContent = 'Marque a autorização do responsável legal para concluir.'; fm.elements.lgpd.focus(); return; }

      const btn = fm.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Salvando…';

      let salvo = false;
      const payload = {
        tipo: 'cultinho',
        nome,
        nascimento,
        sala,
        responsavel,
        parentescoResp,
        telefone,
        autorizados,
        alergias,
        lgpd: true
      };

      if (cfg.url && cfg.chave) {
        try {
          await rpcPublico('site_enviar', { p: payload });
          salvo = true;
        } catch {
          salvo = false;
        }
      } else {
        const db = dbLer();
        db.criancas = db.criancas || [];
        db.criancas.push({
          id: novoId(),
          nome,
          nascimento,
          sala,
          responsavel,
          parentescoResp,
          telefone,
          autorizados,
          alergias,
          autorizacao: 'Sim',
          imagem: 'Não autorizado',
          origem: 'Site',
          data: hojeISO()
        });
        dbSalvar(db);
        salvo = true;
      }

      const msgZap = [
        '🧸 *Pré-cadastro Cultinho (Entrega e Busca)*',
        `*Criança:* ${nome} (${sala})`,
        `*Nascimento:* ${nascimento.split('-').reverse().join('/')}`,
        `*Responsável:* ${responsavel} (${parentescoResp})`,
        `*WhatsApp:* ${telefone}`,
        autorizados ? `*Outros autorizados a buscar:* ${autorizados}` : '',
        alergias ? `*Alergias/Cuidados:* ${alergias}` : ''
      ].filter(Boolean).join('\n');
      const urlZap = `https://wa.me/${ZAP_SEDE}?text=${encodeURIComponent(msgZap)}`;
      if (!salvo) window.open(urlZap, '_blank', 'noopener');

      modal.innerHTML = `<button type="button" class="cx-x" data-fechar-cultinho aria-label="Fechar">✕</button>
        <div class="cx-fim" tabindex="-1">
          <span class="cx-fim-ic" aria-hidden="true">🧸</span>
          <h3>Cadastro de ${esc(nome.split(' ')[0])} concluído!</h3>
          <p class="ok">${salvo
            ? 'Os dados de entrega, pessoas autorizadas a buscar e cuidados especiais já estão registrados na recepção do Cultinho. Ao chegar ao culto, procure a equipe Kids para receber o código de segurança do dia.'
            : `Abrimos o WhatsApp com os dados prontos para a recepção do Cultinho. Não abriu? <a href="${urlZap}" target="_blank" rel="noopener">Clique aqui</a>.`}</p>
          <div class="cx-nav" style="justify-content:center">
            <button type="button" class="btn" data-fechar-cultinho>Concluir</button>
            <button type="button" class="btn btn-volta" data-outra-crianca>Cadastrar irmão(ã)</button>
          </div>
        </div>`;

      modal.querySelector('[data-outra-crianca]')?.addEventListener('click', renderForm);
      modal.querySelector('.cx-fim')?.focus({ preventScroll: true });
    });

    setTimeout(() => modal.querySelector('input[name="nome"]')?.focus({ preventScroll: true }), 40);
  };

  renderForm();
  if (!modal.open) modal.showModal();
}

export function initCultinho() {
  const verificarHash = () => {
    if (location.hash === '#cadastro-cultinho') {
      history.replaceState(null, '', location.pathname + location.search);
      abrirCadastroCultinho();
      return true;
    }
    return false;
  };

  document.addEventListener('click', e => {
    const gatilho = e.target.closest('[data-cadastro-cultinho], a[href="#cadastro-cultinho"], a[href$="#cadastro-cultinho"]');
    if (!gatilho) return;
    e.preventDefault();
    document.getElementById('nav')?.classList.remove('aberto');
    document.querySelector('.menu-btn')?.setAttribute('aria-expanded', 'false');
    abrirCadastroCultinho(gatilho.dataset.cadastroCultinho || '');
  });

  window.addEventListener('hashchange', verificarHash);
  verificarHash();
}

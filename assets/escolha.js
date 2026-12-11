/* =====================================================================
   Páginas gerais (a da rede, credo, faixas etárias...): aqui ninguém se
   cadastra. Todo botão de cadastro, pedido de oração ou "quero servir"
   pergunta antes a cidade e leva para o formulário da página daquela
   congregação, que grava no ERP dela.
   - Botões: <a href="index.html#congregacoes" data-capta="#conecte">
     (sem JavaScript, o link leva para a lista de cidades).
   - Na página da rede, os links antigos continuam valendo (#conecte,
     #pedir-oracao, #conecte-online, #servir-louvor...), inclusive o QR Code
     das lives.
   Destinos na página da cidade: #conecte, #conecte-online, #pedir-oracao,
   #pedir-oracao-online e #quero-<assunto> (o assunto vai junto com o cadastro).
   ===================================================================== */
(function () {
  const cfg = window.CONECTAR_NUVEM || {};
  const SEDE = { id: 'eldoradodosul', cidade: 'Eldorado do Sul', uf: 'RS', sede: 'Sim', endereco: 'Av. Alvício Heller, 265', bairro: 'Itaí' };
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  // No GitHub Pages (e no domínio), cada cidade é um endereço: .../guaiba. No computador, cidade.html?c=guaiba.
  const urlCidade = window.urlCidade = id => local ? 'cidade.html?c=' + encodeURIComponent(id) : encodeURIComponent(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const quero = t => '#quero-' + encodeURIComponent(t);

  if (local) document.querySelectorAll('#lista-congregacoes a[href]').forEach(a => {
    const h = a.getAttribute('href'); if (/^[a-z0-9]+$/.test(h)) a.setAttribute('href', urlCidade(h));
  });

  let lista = null;
  async function congregacoes() {
    if (lista) return lista;
    let l = [];
    try {
      if (cfg.url && cfg.chave) {
        const r = await fetch(cfg.url + '/rest/v1/rpc/site_filiais', { method: 'POST',
          headers: { apikey: cfg.chave, 'Content-Type': 'application/json' }, body: '{}' });
        if (r.ok) l = await r.json();
      }
    } catch { /* sem conexão: só a sede */ }
    if (!l.some(c => c.id === SEDE.id)) l.unshift(SEDE);
    return (lista = l);
  }

  const TITULOS = {
    '#conecte': ['👋', 'Em qual cidade você quer se conectar?'],
    '#conecte-online': ['📱', 'De qual congregação você quer fazer parte?'],
    '#pedir-oracao': ['🙏', 'Qual congregação vai orar por você?'],
    '#pedir-oracao-online': ['🙏', 'Qual congregação vai orar por você?']
  };
  let dlg;
  async function abrirEscolha(destino) {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'cx-dlg esc-dlg';
      dlg.setAttribute('aria-labelledby', 'esc-titulo');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-fechar]')) dlg.close(); });
    }
    const assunto = destino.startsWith('#quero-') ? decodeURIComponent(destino.slice(7)) : '';
    const [ic, titulo] = TITULOS[destino] || ['📍', 'Em qual cidade?'];
    const desenhar = l => {
      dlg.innerHTML = `<button type="button" class="cx-x" data-fechar aria-label="Fechar">✕</button>
        <div class="cx-topo"><span class="esc-ic" aria-hidden="true">${ic}</span>
          <h2 id="esc-titulo" tabindex="-1">${esc(titulo)}</h2>
          ${assunto ? `<p class="cx-sentido">Você quer: <b>${esc(assunto)}</b></p>` : ''}
          <p class="cx-sentido">Cada cidade tem a sua equipe. O que você enviar vai direto para a congregação que escolher.</p></div>
        <div class="ev-grade esc-lista">${l ? l.map(c => `<a class="ev-card" href="${urlCidade(c.id)}${destino}">
            <span class="ev-data"><b>⛪</b></span>
            <span class="ev-txt"><b>${esc(c.cidade || c.nome)}${c.uf ? ' – ' + esc(c.uf) : ''}${c.sede === 'Sim' ? ' <span class="tag-sede">Sede</span>' : ''}</b>
              <small>${esc([c.endereco, c.bairro].filter(Boolean).join(' – '))}</small></span>
            <span class="ev-mais" aria-hidden="true">→</span></a>`).join('') : '<p class="cx-sentido">Carregando as cidades…</p>'}</div>
        <p class="cx-sentido esc-longe">Mora longe de todas? Escolha a sede: ela transmite os cultos ao vivo e acompanha quem participa online.</p>`;
    };
    desenhar(null);
    if (!dlg.open) dlg.showModal();
    desenhar(await congregacoes());
    setTimeout(() => dlg.querySelector('h2')?.focus({ preventScroll: true }), 30);
  }
  window.abrirEscolha = abrirEscolha;

  // Botões das páginas gerais
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-capta]'); if (!a) return;
    e.preventDefault();
    abrirEscolha(a.dataset.capta);
  });

  // Página da rede: links antigos e QR Codes (#conecte, #pedir-oracao, #servir-louvor...)
  if (!document.getElementById('lista-congregacoes')) return;
  const nomeMin = s => (typeof MINS !== 'undefined' && typeof slugMin === 'function' ? MINS.find(m => slugMin(m.nome) === s)?.nome : '') || '';
  function destinoDe(h) {
    if (TITULOS[h]) return h;
    if (h === '#conecte-gc') return quero('Participar de um GC');
    if (h === '#servir') return quero('Servir em um ministério');
    if (h.startsWith('#servir-')) { const n = nomeMin(h.slice(8)); return quero(n ? 'Servir no ministério ' + n : 'Servir em um ministério'); }
    return '';
  }
  function rota() {
    const d = destinoDe(location.hash); if (!d) return;
    history.replaceState(null, '', location.pathname + location.search);
    abrirEscolha(d);
  }
  window.addEventListener('hashchange', rota);
  rota();
})();

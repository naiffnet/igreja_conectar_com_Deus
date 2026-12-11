/* =====================================================================
   Página de uma congregação (cidade.html e 404.html usam este arquivo)
   - O endereço diz a congregação: .../guaiba ou cidade.html?c=guaiba
   - Os dados vêm do ERP pelo Supabase (função site_filial), só o que o
     pastor marcou como público e só com a página "Publicada".
   - ?previa=1: aberta pelo ERP, mostra o rascunho que o ERP envia (nada
     é gravado no navegador).
   ===================================================================== */
(function () {
  const cfg = window.CONECTAR_NUVEM || {};
  const q = new URLSearchParams(location.search);
  const previa = q.has('previa');
  const el = document.getElementById('cidade');
  const ZAP_IGREJA = '51986110176';
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const SEDE_PADRAO = {   // os mesmos dados do cadastro inicial da sede no ERP (erp/filiais.js, FILIAL_PADRAO)
    id: 'eldoradodosul', nome: 'Conectar com Deus · Eldorado do Sul', cidade: 'Eldorado do Sul', uf: 'RS', sede: 'Sim',
    endereco: 'Av. Alvício Heller, 265', bairro: 'Itaí', whatsapp: '51986110176', capa: 'hero.jpg', ceia: '1º domingo do mês',
    cultos: 'Domingo 19:00 Culto Céus e Terra\nQuarta 20:00 Culto Aviva-nos', email: 'conectar.igrejas@gmail.com',
    youtube: 'https://www.youtube.com/@igrejaconectarcomdeus-eldo3079', facebook: 'https://www.facebook.com/conectar.oficial'
  };
  const FOTOS_CULTO =['louvor.jpg', 'oracao.jpg', 'culto-2020-11-22.jpg', 'boas-vindas.jpg'];

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const par = t => String(t || '').split(/\n{2,}|\r\n\r\n/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  const hora = h => h ? h.replace(/^(\d{1,2}):(\d{2}).*/, (_, H, M) => +H + 'h' + (M !== '00' ? M : '')) : '';
  const dataLonga = iso => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const dia = iso => { const [a, m, d] = iso.split('-').map(Number); const x = new Date(a, m - 1, d); return { d: String(d).padStart(2, '0'), m: x.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') }; };
  const aqui = h => location.pathname + location.search + h;   // links internos (a 404.html usa <base>)
  const quero = t => aqui('#quero-' + encodeURIComponent(t));  // abre o formulário com o assunto já escrito
  const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const idYoutube = url => { const s = String(url || ''); const m = s.match(/(?:v=|youtu\.be\/|\/live\/|\/shorts\/|\/embed\/)([\w-]{11})/) || s.match(/^([\w-]{11})$/); return m ? m[1] : ''; };

  /* Redes de cada congregação (as mesmas regras do ERP, erp/filiais.js → REDES) */
  const SVG = {
    youtube: 'M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15V9l5.8 3-5.8 3z',
    facebook: 'M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z',
    instagram: 'M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 4.9a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8zm0 8.1a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4zm5.1-9.4a1.1 1.1 0 1 0 0 2.3 1.1 1.1 0 0 0 0-2.3z',
    tiktok: 'M16.6 2h-3.4v13.4a3 3 0 1 1-2.6-3V9a6.4 6.4 0 1 0 6 6.4V8.6a7.7 7.7 0 0 0 4.5 1.4V6.6A4.5 4.5 0 0 1 16.6 2z',
    outraRede: 'M10.6 13.4a1 1 0 0 1 0-1.4l3.4-3.4a1 1 0 1 1 1.4 1.4L12 13.4a1 1 0 0 1-1.4 0zM8.5 19.6a4.5 4.5 0 0 1-3.2-7.7l2.1-2.1a1 1 0 0 1 1.4 1.4l-2.1 2.1a2.5 2.5 0 0 0 3.5 3.5l2.1-2.1a1 1 0 0 1 1.4 1.4l-2.1 2.1a4.5 4.5 0 0 1-3.1 1.4zm7.4-5.2a1 1 0 0 1-.7-1.7l2.1-2.1a2.5 2.5 0 0 0-3.5-3.5l-2.1 2.1a1 1 0 1 1-1.4-1.4l2.1-2.1a4.5 4.5 0 0 1 6.4 6.4l-2.1 2.1a1 1 0 0 1-.8.2z'
  };
  const REDES = [
    { k: 'youtube', nome: 'YouTube', cls: 'rede-yt' }, { k: 'facebook', nome: 'Facebook', cls: 'rede-fb' },
    { k: 'instagram', nome: 'Instagram', cls: 'rede-ig', base: 'https://www.instagram.com/' },
    { k: 'tiktok', nome: 'TikTok', cls: 'rede-tt', base: 'https://www.tiktok.com/@' }, { k: 'outraRede', nome: 'Outra rede', cls: 'rede-outra' }
  ];
  const linkRede = (r, v) => { v = String(v || '').trim(); if (!v) return ''; if (/^https?:\/\//i.test(v)) return v;
    return r.base ? r.base + v.replace(/^@/, '') : 'https://' + v.replace(/^\/+/, ''); };
  function redesDe(f) {
    const live = f.transmissao || (f.youtube ? 'YouTube' : f.facebook ? 'Facebook' : '');
    return REDES.map(r => ({ ...r, nome: r.k === 'outraRede' ? (f.outraRedeNome || r.nome) : r.nome, url: linkRede(r, f[r.k]),
      live: live === r.nome || (r.k === 'outraRede' && live === 'Outra rede') })).filter(r => r.url);
  }
  const botaoRede = r => `<a class="rede ${r.cls}" href="${esc(r.url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SVG[r.k]}"/></svg>${esc(r.nome)}</a>`;
  // link da live: o fixo, se houver; no YouTube, a página /live do canal (cai na transmissão quando está no ar)
  const urlLive = (f, r) => seguro(f.linkLive) || (r && r.k === 'youtube' && !/watch\?v=|youtu\.be\//.test(r.url) ? r.url.replace(/\/+$/, '') + '/live' : r ? r.url : '');

  // links escritos no ERP: só http(s), e-mail e telefone
  const seguro = u => { u = String(u || '').trim(); return /^(https?:|mailto:|tel:)/i.test(u) ? u : ''; };
  // fotos: "pasta/arquivo.jpg" = enviada pela congregação (Storage público); "arquivo.jpg" = foto do site
  const fotoUrl = x => { x = String(x || ''); if (!x) return '';
    if (/^(data:image\/|https:)/.test(x)) return x;
    return x.includes('/') ? (cfg.url || '') + '/storage/v1/object/public/site-fotos/' + x.split('/').map(encodeURIComponent).join('/') : 'assets/fotos/' + encodeURIComponent(x); };
  const fotoAbs = x => { try { return new URL(fotoUrl(x), document.baseURI).href; } catch { return ''; } };
  const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const brl = v => (+v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const inscStatus = e => {   // inscrição pelo site: aberta, encerrada ou lotada
    if (e.inscSite !== 'Sim') return '';
    if (['Cancelado', 'Realizado'].includes(e.status) || (e.inscAte && e.inscAte < hojeISO())) return 'encerrada';
    if (+e.vagas && +(e.inscritos || 0) >= +e.vagas) return 'lotada';
    return 'aberta';
  };
  /* "Tamanho da camiseta: P, M, G" vira lista; termina com * = obrigatória */
  const lerPerguntas = t => String(t || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 12).map(l => {
    const obrig = /\*\s*$/.test(l); l = l.replace(/\s*\*\s*$/, '');
    const m = l.match(/^([^:]{2,80}):\s*(.+)$/), ops = m ? m[2].split(',').map(x => x.trim()).filter(Boolean) : [];
    return ops.length >= 2 ? { rot: m[1].trim(), ops, obrig } : { rot: l.slice(0, 120), ops: [], obrig };
  });

  function slugDaPagina() {
    if (q.get('c')) return slug(q.get('c'));
    const partes = location.pathname.split('/').filter(Boolean);
    return slug(decodeURIComponent(partes.pop() || '').replace(/\.html?$/, ''));
  }
  async function rpc(nome, corpo) {
    const r = await fetch(cfg.url + '/rest/v1/rpc/' + nome, { method: 'POST',
      headers: { apikey: cfg.chave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) });
    if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch { /* sem corpo */ } throw new Error(m || 'HTTP ' + r.status); }
    return r.json();
  }

  /* "Domingo 19:00 Culto Céus e Terra" → { dia, hora, nome } (mesmo formato do ERP) */
  function lerCultos(txt) {
    const rx = /^\s*(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)(?:-feira)?\s*[,·-]?\s*(\d{1,2})\s*[:h]\s*(\d{2})?\s*[-–·,]?\s*(.*)$/i;
    const idx = { domingo: 0, segunda: 1, terca: 2, 'terça': 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6, 'sábado': 6 };
    return String(txt || '').split('\n').map(l => l.match(rx)).filter(Boolean)
      .map(m => ({ dia: idx[m[1].toLowerCase()], hora: `${m[2].padStart(2, '0')}:${m[3] || '00'}`, nome: m[4].trim() || 'Culto' }));
  }

  function desenhar(D) {
    const f = D.filial, mostrar = Array.isArray(f.mostrar) && f.mostrar.length ? f.mostrar : ['Agenda', 'Ministérios', 'GCs', 'Mensagens', 'Avisos'];
    const ver = s => mostrar.includes(s);
    const local = [f.cidade, f.uf].filter(Boolean).join(' – ');
    const zapNum = String(f.whatsapp || ZAP_IGREJA).replace(/\D/g, '');
    const zap = msg => `https://wa.me/55${zapNum.replace(/^55(?=\d{10,11}$)/, '')}?text=${encodeURIComponent(msg)}`;
    const ender = [f.endereco, f.bairro].filter(Boolean).join(' – ');
    const mapa = f.endereco ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([f.endereco, f.bairro, f.cidade, f.uf].filter(Boolean).join(', ')) : '';
    const cultos = lerCultos(f.cultos).sort((a, b) => a.dia - b.dia || a.hora.localeCompare(b.hora));
    const domingo = cultos.find(c => c.dia === 0);
    document.title = `Conectar com Deus em ${f.cidade || f.nome} · Igreja Conectar com Deus`;

    const secCultos = cultos.length ? `
      <section class="sec" id="cultos"><div class="wrap">
        <p class="kicker">Nossos encontros</p><h2>Cultos em ${esc(f.cidade)}</h2>
        <p class="sub">Todos são bem-vindos: venha como está, e traga a família.</p>
        <div class="cultos">
          ${cultos.map((c, i) => `<article class="culto">
            <div class="culto-foto"><img src="assets/fotos/${FOTOS_CULTO[i % FOTOS_CULTO.length]}" alt="" loading="lazy" width="1000" height="625">
              <time class="culto-quando"><small>${DIAS[c.dia]}</small><b>${hora(c.hora)}</b></time></div>
            <div class="culto-corpo"><p class="culto-freq">${c.dia === 0 || c.dia === 6 ? 'Todo' : 'Toda'} ${DIAS[c.dia].toLowerCase()}</p>
              <h3>${esc(c.nome)}</h3>
              ${ender ? `<ul class="culto-info"><li><span aria-hidden="true">📍</span> ${esc(ender)}</li></ul>` : ''}
              <a class="culto-link" href="${quero(`Visitar o ${c.nome}`)}">Quero visitar <span aria-hidden="true">→</span></a></div>
          </article>`).join('')}
          ${f.ceia === '1º domingo do mês' && domingo ? `<article class="culto destaque">
            <div class="culto-foto"><img src="assets/fotos/ceia.jpg" alt="" loading="lazy" width="1000" height="625">
              <time class="culto-quando"><small>1º domingo</small><b>${hora(domingo.hora)}</b></time><span class="culto-selo">Uma vez por mês</span></div>
            <div class="culto-corpo"><p class="culto-freq">1º domingo do mês</p><h3>Santa Ceia</h3>
              <p>Celebramos juntos a Ceia do Senhor, no ${esc(domingo.nome)}.</p>
              ${mapa ? `<a class="culto-link" href="${mapa}" target="_blank" rel="noopener">Como chegar <span aria-hidden="true">→</span></a>` : ''}</div>
          </article>` : ''}
        </div></div></section>` : '';

    const eventos = D.eventos || [];
    const secAgenda = ver('Agenda') && eventos.length ? `
      <section class="sec sec-alt" id="agenda"><div class="wrap">
        <p class="kicker">Agenda</p><h2>Próximos eventos</h2>
        <div class="ev-grade">${eventos.map(e => { const x = e.data ? dia(e.data) : null; return `
          <a class="ev-card" href="${aqui('#evento-' + encodeURIComponent(e.id))}">
            <span class="ev-data">${x ? `<b>${x.d}</b><small>${x.m}</small>` : '<small>Data a definir</small>'}</span>
            <span class="ev-txt"><b>${esc(e.titulo)}</b><small>${[e.data ? dataLonga(e.data) : '', hora(e.hora), e.local].filter(Boolean).map(esc).join(' · ')}</small></span>
            <span class="ev-mais" aria-hidden="true">→</span></a>`; }).join('')}</div>
      </div></section>` : '';

    const mins = D.ministerios || [];
    const secMin = ver('Ministérios') && mins.length ? `
      <section class="sec" id="ministerios"><div class="wrap">
        <p class="kicker">Onde servir</p><h2>Ministérios</h2>
        <p class="sub">Cada pessoa tem um lugar para servir. Conheça os ministérios que já funcionam aqui.</p>
        <div class="cid-min">${mins.map(m => `<article class="card">
          <h3><span aria-hidden="true">${esc(m.icone || '✨')}</span> ${esc(m.nome)}</h3>
          ${m.desc ? `<p>${esc(m.desc)}</p>` : ''}
          <p class="muted">${[m.lider ? '👤 Líder: ' + m.lider : '', m.reuniao ? '🗓️ ' + m.reuniao : ''].filter(Boolean).map(esc).join('<br>')}</p>
          <a class="btn btn-sm" href="${quero(`Servir no ministério ${m.nome}`)}">Quero servir</a>
        </article>`).join('')}</div>
      </div></section>` : '';

    const gcs = D.gcs || [];
    const secGcs = ver('GCs') && gcs.length ? `
      <section class="sec sec-alt" id="gcs"><div class="wrap">
        <p class="kicker">A igreja nas casas</p><h2>Grupos de Conexão</h2>
        <p class="sub">${gcs.length} ${gcs.length > 1 ? 'grupos se reúnem' : 'grupo se reúne'} durante a semana. Escolha um e fale com a gente: o endereço é passado pelo WhatsApp.</p>
        <div class="gc-grade">${gcs.map(g => `<article class="gc-card">
          <div class="gc-card-topo"><span class="gc-dia"><small>${esc((g.dia || 'A combinar').slice(0, 3))}</small><b>${esc(hora(g.horario) || '—')}</b></span>
            ${g.publico ? `<span class="gc-pub">${esc(g.publico)}</span>` : ''}</div>
          <h4>${esc(g.nome)}</h4><p>📍 ${esc(g.bairro || 'Bairro a combinar')}</p>
          ${g.lider ? `<p>👤 Líder: ${esc(g.lider)}</p>` : ''}
          <a class="btn btn-sm" href="${quero(`Participar do GC ${g.nome}${g.bairro ? ' (' + g.bairro + ')' : ''}`)}">Quero participar</a>
        </article>`).join('')}</div>
      </div></section>` : '';

    const redes = redesDe(f), semLive = f.transmissao === 'Não transmite';
    const rLive = semLive ? null : redes.find(r => r.live) || null, live = semLive ? '' : urlLive(f, rLive);
    const vids = ver('Mensagens') ? (D.mensagens || []).map(m => ({ ...m, yt: idYoutube(m.video) })).filter(m => m.yt).slice(0, 4) : [];
    const yt = redes.find(r => r.k === 'youtube');
    const lista = n => n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1];
    const outras = redes.filter(r => r !== rLive).map(r => r.nome);
    const subAssista = 'Onde você estiver, você faz parte.' + (live ? ` Os cultos são transmitidos ao vivo ${rLive ? 'no ' + rLive.nome : 'pela internet'}.` : '')
      + (outras.length ? ` Siga a Conectar ${f.cidade} também no ${lista(outras)}.` : '');
    const infoV = v => [v.data ? dataLonga(v.data) : '', v.pregador].filter(Boolean).map(esc).join(' · ');
    const [vDest, ...vOutros] = vids;
    const secVid = vids.length || redes.length ? `
      <section class="sec sec-dark" id="assista"><div class="wrap">
        <div class="assista-topo">
          <div><p class="kicker">Mensagens · ao vivo</p><h2>Assista aos cultos</h2><p class="sub">${esc(subAssista)}</p></div>
          ${redes.length ? `<div class="assista-redes">${redes.map(botaoRede).join('')}</div>` : ''}
        </div>
        ${live && cultos.length ? '<div class="ao-vivo" id="ao-vivo" aria-live="polite"></div>' : ''}
        ${vids.length ? `<div class="videos${vids.length === 1 ? ' so-um' : ''}" id="videos">
          <article class="video-dest" data-id="${vDest.yt}">
            <button class="capa" style="background-image:url(https://i.ytimg.com/vi/${vDest.yt}/hqdefault.jpg)" aria-label="Assistir ${esc(vDest.tema || 'mensagem')}"><i aria-hidden="true">▶</i></button>
            <div class="video-txt"><span class="selo">Mensagem mais recente</span><h3>${esc(vDest.tema || vDest.tipo || 'Culto')}</h3><p>${infoV(vDest)}</p></div>
          </article>
          ${vOutros.length ? `<div class="video-lista"><h3>Mensagens anteriores</h3>${vOutros.map((v, i) => `
            <button class="video-item" data-i="${i + 1}">
              <span class="mini" style="background-image:url(https://i.ytimg.com/vi/${v.yt}/mqdefault.jpg)"><i aria-hidden="true">▶</i></span>
              <span><b>${esc(v.tema || v.tipo || 'Culto')}</b><small>${infoV(v)}</small></span></button>`).join('')}
            ${yt ? `<a class="video-mais" href="${esc(yt.url.replace(/\/+$/, ''))}/videos" target="_blank" rel="noopener">Ver todas no YouTube →</a>` : ''}</div>` : ''}
        </div>` : ''}
        <div class="online-cta">
          <p><b>📱 Está assistindo de casa?</b> Você também faz parte. Conte de onde está participando e como podemos orar por você.</p>
          <div class="online-acoes">
            <a class="btn" href="${aqui('#conecte-online')}">Estou online, quero me conectar</a>
            <a class="btn btn-ghost" href="${aqui('#pedir-oracao-online')}">🙏 Pedir oração</a>
          </div>
        </div>
      </div></section>` : '';

    const secDoar = `
      <section class="sec" id="contribua"><div class="wrap cid-doar">
        <p class="kicker">Generosidade</p><h2>Dízimos e ofertas</h2>
        <p class="sub">Contribuir é adorar a Deus e fazer a obra acontecer em ${esc(f.cidade)}: os cultos, os ministérios, as novas gerações e o cuidado com quem precisa.</p>
        <div class="duo-card duo-doar">
          ${f.pix ? `<div class="pix"><span class="pix-rot">Chave PIX</span><b class="pix-chave">${esc(f.pix)}</b>
            <button type="button" class="pix-copiar" data-pix="${esc(f.pix)}">Copiar chave</button></div>` : ''}
          <p class="duo-obs">Você também pode contribuir presencialmente, durante os cultos.</p>
          <blockquote class="duo-verso"><p>“Deus ama quem dá com alegria.”</p><cite>2 Coríntios 9.7</cite></blockquote>
        </div>
      </div></section>`;

    const avisos = D.avisos || [];
    const secAvisos = ver('Avisos') && avisos.length ? `
      <section class="sec" id="avisos"><div class="wrap">
        <p class="kicker">Fique por dentro</p><h2>Avisos</h2>
        <div class="cid-avisos">${avisos.map(a => `<article class="card"><p class="kicker">${a.data ? esc(dataLonga(a.data)) : ''}</p><h3>${esc(a.titulo)}</h3>${par(a.texto)}</article>`).join('')}</div>
      </div></section>` : '';

    const enderCompleto = f.endereco ? [f.endereco, f.bairro, f.cidade, f.uf].filter(Boolean).join(', ') : '';
    const rota = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(enderCompleto);
    const fone = zapNum.replace(/^55(?=\d{10,11}$)/, '');
    const foneBR = fone.length === 11 ? `(${fone.slice(0, 2)}) ${fone.slice(2, 7)}-${fone.slice(7)}` : fone.length === 10 ? `(${fone.slice(0, 2)}) ${fone.slice(2, 6)}-${fone.slice(6)}` : 'Fale com a gente';
    /* Seções próprias desta congregação (ERP → Seções da página) */
    const POS = { 'Logo abaixo da capa': 'capa', 'Depois de "Quem somos"': 'sobre', 'Depois dos cultos': 'cultos', 'Depois da agenda': 'agenda',
      'Depois dos ministérios': 'ministerios', 'Depois dos GCs': 'gcs', 'Depois de "Assista"': 'assista', 'Depois dos avisos': 'avisos',
      'Antes do Conecte-se': 'conecte', 'Antes do contato': 'contato' };
    const secoes = (D.secoes || []).slice().sort((a, b) => (+a.ordem || 0) - (+b.ordem || 0) || String(a.titulo).localeCompare(String(b.titulo)));
    const posDe = x => POS[x.posicao] || (x.tipo === 'Destaque no topo' ? 'capa' : 'conecte');
    const botaoSecao = x => {
      const ev = x.evento && eventos.find(e => e.id === x.evento), t = p => esc(x.botao || p);
      switch (x.acao) {
        case 'Quero me conectar (formulário)': return `<a class="btn" href="${quero(x.titulo)}">${t('Quero participar')}</a>`;
        case 'Inscrição no evento ligado':
          if (ev && inscStatus(ev) === 'aberta') return `<a class="btn" href="${aqui('#inscricao-' + encodeURIComponent(ev.id))}">${t('Fazer minha inscrição')}</a>`;
          return ev ? `<a class="btn" href="${aqui('#evento-' + encodeURIComponent(ev.id))}">Ver o evento</a>` : `<a class="btn" href="${quero(x.titulo)}">${t('Quero participar')}</a>`;
        case 'Ver o evento ligado': return ev ? `<a class="btn" href="${aqui('#evento-' + encodeURIComponent(ev.id))}">${t('Ver o evento')}</a>` : '';
        case 'Abrir um link': return seguro(x.link) ? `<a class="btn" href="${esc(seguro(x.link))}" target="_blank" rel="noopener">${t('Saiba mais')}</a>` : '';
        case 'Falar no WhatsApp': return `<a class="btn" href="${zap(`Olá! Vi na página da Conectar ${f.cidade}: ${x.titulo}`)}" target="_blank" rel="noopener">${t('Falar no WhatsApp')}</a>`;
        default: return '';
      }
    };
    const alvoDe = x => { const ev = x.evento && eventos.find(e => e.id === x.evento);
      return x.contagem || (ev && ev.data ? ev.data + 'T' + (ev.hora || '00:00') : ''); };
    const secaoHTML = x => {
      const id = 'secao-' + slug(x.id), cor = { Cinza: 'sec-alt', Escura: 'sec-dark', Verde: 'sec-verde' }[x.estilo] || '';
      const faixa = previa && (x.status !== 'Publicada' || (x.inicio && x.inicio > hojeISO()))
        ? `<p class="sec-rasc">${x.status !== 'Publicada' ? '✏️ Rascunho: só aparece na prévia' : '⏳ Entra no ar em ' + x.inicio.split('-').reverse().join('/')}</p>` : '';
      const cab = `${faixa}${x.chamada ? `<p class="kicker">${esc(x.chamada)}</p>` : ''}<h2>${esc(x.titulo)}</h2>`;
      const alvo = alvoDe(x), cont = alvo ? `<div class="contagem" data-alvo="${esc(alvo)}" aria-live="off"></div>` : '';
      const btn = botaoSecao(x), acoes = btn ? `<p class="sec-acoes">${btn}</p>` : '';
      if (x.tipo === 'Destaque no topo') return `
      <section class="cid-destaque${x.imagem ? ' com-foto' : ''}" id="${id}"${x.imagem ? ` style="--foto:url('${esc(fotoAbs(x.imagem))}')"` : ''}>
        <div class="wrap cid-destaque-in">${cab}${x.texto ? par(x.texto) : ''}${cont}${acoes}</div></section>`;
      if (x.tipo === 'Perguntas frequentes') return `
      <section class="sec ${cor}" id="${id}"><div class="wrap">${cab}
        <div class="cid-faq">${String(x.texto || '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => { const [q, ...r] = b.split('\n');
          return `<details><summary>${esc(q)}</summary>${par(r.join('\n'))}</details>`; }).join('')}</div>${acoes}</div></section>`;
      if (x.tipo === 'Galeria de fotos') { const fs = String(x.fotos || '').split('|').filter(Boolean); return `
      <section class="sec ${cor}" id="${id}"><div class="wrap">${cab}${x.texto ? `<div class="sub">${par(x.texto)}</div>` : ''}
        <div class="cid-galeria">${fs.map((p, i) => `<button type="button" class="cid-gal-item" data-gal="${i}" aria-label="Ver foto ${i + 1} de ${fs.length}">
          <img src="${esc(fotoUrl(p))}" alt="" loading="lazy"></button>`).join('')}</div>${acoes}</div></section>`; }
      if (x.tipo === 'Vídeo') { const yt = idYoutube(x.video); return `
      <section class="sec ${cor}" id="${id}"><div class="wrap cid-bloco${x.texto ? ' com-img' : ''}${x.lado === 'Esquerda' ? ' img-esq' : ''}">
        <div class="cid-bloco-txt">${cab}${x.texto ? par(x.texto) : ''}${cont}${acoes}</div>
        ${yt ? `<div class="cid-video-bloco"><button type="button" class="capa" data-yt="${yt}" style="background-image:url(https://i.ytimg.com/vi/${yt}/hqdefault.jpg)" aria-label="Assistir ao vídeo"><i aria-hidden="true">▶</i></button></div>` : ''}
      </div></section>`; }
      return `
      <section class="sec ${cor}" id="${id}"><div class="wrap cid-bloco${x.imagem ? ' com-img' : ''}${x.lado === 'Esquerda' ? ' img-esq' : ''}">
        <div class="cid-bloco-txt">${cab}${x.texto ? par(x.texto) : ''}${cont}${acoes}</div>
        ${x.imagem ? `<img class="cid-bloco-img" src="${esc(fotoUrl(x.imagem))}" alt="" loading="lazy">` : ''}
      </div></section>`;
    };
    const em = k => secoes.filter(x => posDe(x) === k).map(secaoHTML).join('');

    el.innerHTML = `
      <section class="hero hero-foto" style="--foto:url('${esc(fotoAbs(f.capa || 'hero.jpg'))}')">
        <div class="wrap hero-in">
          <p class="kicker">Conectar com Deus · ${esc(local)}</p>
          <h1>Conectar <span>${esc(f.cidade || f.nome)}</span></h1>
          <p class="lead">${esc(f.boasVindas || `Uma igreja para você se conectar com Deus e com uma família, em ${f.cidade}.`)}</p>
          <div class="hero-cta">
            <a class="btn" href="${aqui('#conecte')}">Conecte-se com a gente</a>
            <a class="btn btn-ghost" href="${zap(`Olá! Quero conhecer a Conectar em ${f.cidade}.`)}" target="_blank" rel="noopener">💬 WhatsApp</a>
            ${mapa ? `<a class="btn btn-ghost" href="${mapa}" target="_blank" rel="noopener">📍 Como chegar</a>` : ''}
          </div>
        </div>
      </section>
      ${em('capa')}
      ${f.sobre || f.pastorNome ? `<section class="sec" id="sobre"><div class="wrap cid-sobre">
        <p class="kicker">Quem somos aqui</p><h2>A Conectar em ${esc(f.cidade)}</h2>
        ${par(f.sobre)}
        ${f.pastorNome ? `<p class="muted">Pastor responsável: <b>${esc(f.pastorNome)}</b></p>` : ''}
        <p><a href="index.html#sobre">Conheça a visão da Conectar com Deus →</a> · <a href="credo.html">No que cremos →</a></p>
      </div></section>` : ''}
      ${em('sobre')}${secCultos}${em('cultos')}${secAgenda}${em('agenda')}${secMin}${em('ministerios')}${secGcs}${em('gcs')}${secVid}${em('assista')}${secAvisos}${em('avisos')}${secDoar}${em('conecte')}
      <section class="sec" id="conecte"><div class="wrap cid-conecte">
        <p class="kicker">Queremos te conhecer</p><h2>Conecte-se com a Conectar ${esc(f.cidade)}</h2>
        <div class="cid-abas" role="tablist">
          <button type="button" role="tab" data-aba="conecte" aria-selected="true">👋 Quero me conectar</button>
          <button type="button" role="tab" data-aba="oracao" aria-selected="false">🙏 Pedido de oração</button>
        </div>
        <div class="card" id="cid-form"></div>
      </div></section>
      ${em('contato')}
      <section class="sec sec-alt" id="contato"><div class="wrap">
        <div class="contato-topo">
          <p class="kicker">Fale com a gente</p><h2>Venha nos visitar</h2>
          <p class="sub">Será uma alegria receber você na Conectar ${esc(f.cidade)}. Fale com a gente ou venha a um culto.</p>
        </div>
        <div class="contato-grid${enderCompleto ? '' : ' sem-mapa'}">
          <ul class="contato-lista">
            ${ender ? `<li><span class="contato-ic" aria-hidden="true">📍</span>
              <div><b>Endereço</b><p>${esc(f.endereco)}${f.bairro ? ' – Bairro ' + esc(f.bairro) : ''}<br>${esc(local)}</p>
              <a href="${rota}" target="_blank" rel="noopener">Como chegar →</a></div></li>` : ''}
            ${cultos.length ? `<li><span class="contato-ic" aria-hidden="true">⛪</span>
              <div><b>Cultos</b><p>${cultos.map(c => `${DIAS[c.dia]}, ${hora(c.hora)} · ${esc(c.nome)}`).join('<br>')}</p></div></li>` : ''}
            <li><span class="contato-ic" aria-hidden="true">💬</span>
              <div><b>WhatsApp</b><p><a href="${zap(`Olá! Vim pela página da Conectar em ${f.cidade}.`)}" target="_blank" rel="noopener">${esc(foneBR)}</a></p></div></li>
            ${f.email ? `<li><span class="contato-ic" aria-hidden="true">✉️</span>
              <div><b>E-mail</b><p><a href="mailto:${esc(f.email)}">${esc(f.email)}</a></p></div></li>` : ''}
            ${f.pastorNome ? `<li><span class="contato-ic" aria-hidden="true">🙏</span>
              <div><b>Pastor responsável</b><p>${esc(f.pastorNome)}</p></div></li>` : ''}
            ${redes.length ? `<li class="contato-redes">${redes.map(botaoRede).join('')}</li>` : ''}
          </ul>
          ${enderCompleto ? `<div class="contato-mapa">
            <button type="button" class="mapa mapa-capa" title="Mapa da Conectar ${esc(f.cidade)}"
              data-mapa="https://www.google.com/maps?q=${encodeURIComponent(enderCompleto)}&amp;output=embed">
              <b>📍 Ver no mapa</b><small>O mapa é do Google e só carrega quando você clicar.</small></button></div>` : ''}
        </div>
        <p class="cid-rede-nota">A Conectar em ${esc(f.cidade)} faz parte da Igreja Conectar com Deus. <a href="index.html">Conheça a igreja →</a></p>
      </div></section>`;
    $rodape(local);
    montarConecte(f, zap);
    montarAssista(cultos, live, rLive, vids);
    montarSecoes(secoes);
    const pix = el.querySelector('[data-pix]');
    if (pix) pix.onclick = () => navigator.clipboard.writeText(pix.dataset.pix).then(() => { pix.textContent = 'Copiada ✓'; setTimeout(() => pix.textContent = 'Copiar chave', 2000); });
    // Área do Membro: abre o ERP desta congregação
    document.querySelectorAll('a.nav-membro').forEach(a => a.setAttribute('href', 'erp/index.html?c=' + encodeURIComponent(f.id)));
    // menu: "Dias e horários" leva para os cultos desta cidade
    document.querySelectorAll('a[href="index.html#cultos"]').forEach(a => {
      a.setAttribute('href', aqui('#cultos'));
      const s = a.querySelector('small'); if (s) s.textContent = cultos.map(c => `${DIAS[c.dia].slice(0, 3)} ${hora(c.hora)}`).join(' · ') || 'Nesta cidade';
    });

    // Página de cada evento: .../cidade#evento-ID abre os detalhes
    const dlg = document.getElementById('ev-dlg');
    const abrir = () => {
      const m = location.hash.match(/^#(evento|inscricao)-(.+)$/); if (!m) return dlg.open && dlg.close();
      const e = eventos.find(x => x.id === decodeURIComponent(m[2])); if (!e) return;
      if (m[1] === 'inscricao' && inscStatus(e) === 'aberta') { formInscricao(e); if (!dlg.open) dlg.showModal(); return; }
      const st = inscStatus(e), resta = +e.vagas ? Math.max(0, +e.vagas - +(e.inscritos || 0)) : 0;
      const gratis = !+e.valor;
      const cal = e.data ? 'https://calendar.google.com/calendar/render?action=TEMPLATE&ctz=America/Sao_Paulo&text=' + encodeURIComponent(e.titulo)
        + '&dates=' + (e.hora ? `${e.data.replace(/-/g, '')}T${e.hora.replace(':', '').slice(0, 4)}00/${e.data.replace(/-/g, '')}T${String(Math.min(23, +e.hora.slice(0, 2) + 2)).padStart(2, '0')}${e.hora.slice(3, 5)}00`
          : `${e.data.replace(/-/g, '')}/${e.data.replace(/-/g, '')}`)
        + '&location=' + encodeURIComponent(e.local || ender) : '';
      dlg.querySelector('.min-dlg-corpo').innerHTML = `${e.foto ? `<img class="ev-foto" src="${esc(fotoUrl(e.foto))}" alt="">` : ''}<div class="min-dlg-txt">
        <p class="kicker">Evento · Conectar ${esc(f.cidade)}</p>
        <h2 tabindex="-1">${esc(e.titulo)}</h2>
        <ul class="culto-info">
          ${e.data ? `<li>🗓️ ${esc(dataLonga(e.data))}${e.hora ? ', às ' + esc(hora(e.hora)) : ''}</li>` : '<li>🗓️ Data a definir</li>'}
          ${e.local || ender ? `<li>📍 ${esc(e.local || ender)}</li>` : ''}
          <li>🎟️ ${gratis ? 'Gratuito' : 'Inscrição: ' + (+e.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}${+e.vagas ? (st === 'aberta' ? ` · ${resta} ${resta === 1 ? 'vaga restante' : 'vagas restantes'}` : ` · ${esc(e.vagas)} vagas`) : ''}</li>
          ${st === 'encerrada' ? '<li>🔒 Inscrições pelo site encerradas</li>' : st === 'lotada' ? '<li>🔒 Vagas esgotadas</li>' : ''}
        </ul>
        ${e.desc ? `<section>${par(e.desc)}</section>` : ''}
        <div class="min-dlg-acoes">
          ${st === 'aberta' ? '<button type="button" class="btn" data-inscrever>🎟️ Fazer minha inscrição</button>'
            : `<a class="btn" href="${quero(`Participar do evento ${e.titulo}${e.data ? ' (' + e.data.split('-').reverse().join('/') + ')' : ''}`)}" data-fechar>${st ? 'Falar com a equipe' : 'Quero participar'}</a>`}
          ${cal ? `<a class="btn btn-volta" href="${cal}" target="_blank" rel="noopener">Salvar na agenda</a>` : ''}
          <button type="button" class="btn btn-volta" data-fechar>Voltar</button>
        </div></div>`;
      const ins = dlg.querySelector('[data-inscrever]'); if (ins) ins.onclick = () => formInscricao(e);
      if (!dlg.open) dlg.showModal();
      setTimeout(() => dlg.querySelector('h2').focus({ preventScroll: true }), 30);
    };
    /* Inscrição pelo site: grava direto em Inscrições no ERP desta congregação (função site_inscrever) */
    const formInscricao = e => {
      const perg = lerPerguntas(e.perguntas), valor = +e.valor || 0, corpo = dlg.querySelector('.min-dlg-corpo');
      const campo = (rot, html, obrig) => `<label class="cx-campo"><span>${esc(rot)}${obrig ? '' : ' <small>(opcional)</small>'}</span>${html}</label>`;
      corpo.innerHTML = `<form class="min-dlg-txt cx-form ev-insc" novalidate>
        <p class="kicker">Inscrição · Conectar ${esc(f.cidade)}</p>
        <h2 tabindex="-1">${esc(e.titulo)}</h2>
        <p class="min-dlg-desc">${[e.data ? dataLonga(e.data) + (e.hora ? ', às ' + hora(e.hora) : '') : '', valor ? 'Inscrição: ' + brl(valor) : 'Gratuito'].filter(Boolean).map(esc).join(' · ')}</p>
        ${campo('Nome completo', '<input name="nome" maxlength="60" autocomplete="name" required>', 1)}
        ${campo('WhatsApp', '<input name="telefone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(51) 9 9999-9999" required>', 1)}
        ${perg.map((p, i) => campo(p.rot, p.ops.length
          ? `<select name="p${i}" ${p.obrig ? 'required' : ''}><option value="">Escolha</option>${p.ops.map(o => `<option>${esc(o)}</option>`).join('')}</select>`
          : `<input name="p${i}" maxlength="120" ${p.obrig ? 'required' : ''}>`, p.obrig)).join('')}
        <label class="cx-check"><input type="checkbox" name="lgpd" required> Autorizo a Igreja Conectar a guardar estes dados para a inscrição e falar comigo sobre o evento. <a href="privacidade.html" target="_blank">Como cuidamos dos dados (LGPD)</a></label>
        <p class="cx-erro" role="alert" hidden></p>
        <div class="min-dlg-acoes"><button class="btn" type="submit">Confirmar inscrição</button>
          <button type="button" class="btn btn-volta ev-voltar">Voltar</button></div>
      </form>`;
      const form = corpo.querySelector('form'), erro = form.querySelector('.cx-erro');
      form.querySelector('.ev-voltar').onclick = () => { location.hash = '#evento-' + encodeURIComponent(e.id); abrir(); };
      setTimeout(() => form.querySelector('h2').focus({ preventScroll: true }), 30);
      form.onsubmit = async ev => {
        ev.preventDefault(); erro.hidden = true;
        const falta = [...form.querySelectorAll('[required]')].find(x => x.type === 'checkbox' ? !x.checked : !x.value.trim());
        const dig = form.telefone.value.replace(/\D/g, '');
        const msg = falta ? (falta.name === 'lgpd' ? 'Marque a autorização para continuar.' : 'Preencha os campos obrigatórios.') : dig.length < 10 ? 'Confira o número de WhatsApp, com DDD.' : '';
        if (msg) { erro.textContent = msg; erro.hidden = false; (falta || form.telefone).focus(); return; }
        const respostas = perg.map((p, i) => { const v = form['p' + i].value.trim(); return v ? `${p.rot}: ${v}` : ''; }).filter(Boolean).join(' · ');
        const btn = form.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Enviando…';
        let r;
        try {
          r = previa ? { ok: true, previa: true } : await rpc('site_inscrever', { p: { evento: e.id, nome: form.nome.value.trim(), telefone: form.telefone.value.trim(), respostas, lgpd: true } });
        } catch (x) {
          btn.disabled = false; btn.textContent = 'Confirmar inscrição';
          erro.textContent = /Failed to fetch|NetworkError|HTTP 5/.test(x.message) ? 'Sem conexão agora. Tente de novo em instantes.' : x.message;
          erro.hidden = false; return;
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
        if (px) px.onclick = () => navigator.clipboard.writeText(px.dataset.pixEv).then(() => { px.textContent = 'Copiada ✓'; });
        corpo.querySelector('h2').focus({ preventScroll: true });
      };
    };
    dlg.onclick = e => { if (e.target === dlg || e.target.closest('[data-fechar]')) dlg.close(); };
    dlg.onclose = () => { if (/^#(evento|inscricao)-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); };
    window.onhashchange = abrir;
    abrir();
    if (/^#[\w-]+$/.test(location.hash) && !/^#(evento|inscricao)-/.test(location.hash)) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }

  /* Conecte-se e pedido de oração: gravam direto no ERP desta congregação (função site_enviar,
     que só cria; não lê nada). Sem conexão, abre o WhatsApp da congregação com a mensagem pronta.
     Nada fica guardado no navegador. */
  const MOMENTOS = ['É a minha primeira vez', 'Entreguei minha vida a Jesus', 'Estou voltando para Deus', 'Já venho há algum tempo', 'Sou de outra igreja, estou visitando'];
  /* Seções próprias: contagem regressiva, galeria (foto grande) e vídeo que só carrega no clique */
  function montarSecoes(secoes) {
    const conts = [...document.querySelectorAll('.contagem[data-alvo]')];
    if (conts.length) {
      const pintar = () => conts.forEach(c => {
        const alvo = new Date(c.dataset.alvo), ms = alvo - new Date();
        if (isNaN(alvo)) { c.hidden = true; return; }
        if (ms <= 0) {
          const hoje = new Date().toDateString() === alvo.toDateString();
          c.innerHTML = hoje ? '<p class="contagem-hoje">É hoje! 🎉</p>' : ''; c.hidden = !hoje; return;
        }
        const p = [[Math.floor(ms / 864e5), 'dias', 'dia'], [Math.floor(ms / 36e5) % 24, 'horas', 'hora'], [Math.floor(ms / 6e4) % 60, 'min', 'min'], [Math.floor(ms / 1e3) % 60, 'seg', 'seg']];
        c.innerHTML = p.map(([n, pl, sg]) => `<span><b>${String(n).padStart(2, '0')}</b><small>${n === 1 ? sg : pl}</small></span>`).join('');
      });
      pintar(); setInterval(pintar, 1000);
    }
    document.querySelectorAll('.cid-video-bloco .capa').forEach(b => b.onclick = () => {
      b.outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1" title="Vídeo" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    });
    const gal = document.querySelectorAll('.cid-galeria'); if (!gal.length) return;
    let dg = document.getElementById('gal-dlg');
    if (!dg) {
      dg = Object.assign(document.createElement('dialog'), { id: 'gal-dlg', className: 'gal-dlg' });
      dg.innerHTML = '<button type="button" class="gal-x" aria-label="Fechar">✕</button><button type="button" class="gal-ant" aria-label="Foto anterior">‹</button><img alt=""><button type="button" class="gal-prox" aria-label="Próxima foto">›</button><p class="gal-n"></p>';
      document.body.appendChild(dg);
    }
    let fotos = [], i = 0;
    const mostrar = n => { i = (n + fotos.length) % fotos.length; dg.querySelector('img').src = fotos[i]; dg.querySelector('.gal-n').textContent = `${i + 1} de ${fotos.length}`; };
    dg.onclick = e => { if (e.target === dg || e.target.closest('.gal-x')) dg.close(); else if (e.target.closest('.gal-ant')) mostrar(i - 1); else if (e.target.closest('.gal-prox')) mostrar(i + 1); };
    dg.onkeydown = e => { if (e.key === 'ArrowLeft') mostrar(i - 1); if (e.key === 'ArrowRight') mostrar(i + 1); };
    gal.forEach(g => g.querySelectorAll('.cid-gal-item').forEach(b => b.onclick = () => {
      fotos = [...g.querySelectorAll('img')].map(x => x.src); dg.showModal(); mostrar(+b.dataset.gal);
    }));
  }

  function montarAssista(cultos, live, rLive, vids) {
    const av = document.getElementById('ao-vivo');
    if (av) {
      const nomeLive = rLive ? rLive.nome : 'transmissão';
      const status = (agora = new Date()) => {
        const em = (c, n) => { const [h, m] = c.hora.split(':').map(Number), d = new Date(agora); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return d; };
        for (const c of cultos) if (c.dia === agora.getDay()) {
          const ini = em(c, 0), fim = new Date(ini.getTime() + 120 * 60000);
          if (agora >= new Date(ini.getTime() - 10 * 60000) && agora < fim) return { agora: true, c, comecou: agora >= ini };
        }
        for (let i = 0; i < 8; i++) { const c = cultos.find(x => x.dia === (agora.getDay() + i) % 7 && (i > 0 || em(x, 0) > agora)); if (c) return { c, n: i }; }
        return null;
      };
      const pintar = () => {
        const s = status(); if (!s) { av.hidden = true; return; }
        const canal = rLive ? rLive.url : live;
        if (s.agora) {
          av.className = 'ao-vivo agora';
          av.innerHTML = `<span class="pulso" aria-hidden="true"></span>
            <div><b>${s.comecou ? 'Ao vivo agora' : 'Começa em instantes'}</b><span>${esc(s.c.nome)}: entre e assista com a gente.</span></div>
            <div class="ao-vivo-acoes"><a class="btn" href="${esc(live)}" target="_blank" rel="noopener">▶ Assistir ${rLive ? 'no ' + esc(nomeLive) : 'ao vivo'}</a></div>`;
          return;
        }
        const rel = s.n === 0 ? 'hoje' : s.n === 1 ? 'amanhã' : DIAS[s.c.dia].toLowerCase();
        av.className = 'ao-vivo';
        av.innerHTML = `<span class="relogio" aria-hidden="true">📡</span>
          <div><b>Próxima transmissão: ${rel} às ${hora(s.c.hora)}</b><span>${esc(s.c.nome)}${rLive ? ` · no ${esc(nomeLive)}: siga o canal para ser avisado.` : ''}</span></div>
          <div class="ao-vivo-acoes"><a class="btn" href="${esc(canal)}" target="_blank" rel="noopener">🔔 Ir para o canal</a></div>`;
      };
      pintar(); setInterval(pintar, 60000);
    }
    const box = document.getElementById('videos'); if (!box) return;
    // o player só carrega no clique (página mais leve); um item da lista passa a ser o destaque
    const tocar = v => {
      const d = box.querySelector('.video-dest');
      d.querySelector('.capa, iframe').outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${v.yt}?autoplay=1" title="${esc(v.tema || 'Mensagem')}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
      d.querySelector('h3').textContent = v.tema || v.tipo || 'Culto';
      d.querySelector('.video-txt p').textContent = [v.data ? dataLonga(v.data) : '', v.pregador].filter(Boolean).join(' · ');
    };
    box.querySelector('.capa').onclick = () => tocar(vids[0]);
    box.querySelectorAll('.video-item').forEach(b => b.onclick = () => {
      box.querySelectorAll('.video-item').forEach(x => x.classList.toggle('atual', x === b));
      box.querySelector('.selo').textContent = 'Assistindo agora';
      tocar(vids[+b.dataset.i]);
      if (matchMedia('(max-width:900px)').matches) box.querySelector('.video-dest').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  function montarConecte(f, zap) {
    const caixa = document.getElementById('cid-form'); if (!caixa) return;
    // assunto: o que a pessoa escolheu antes (servir num ministério, um GC, um evento...); online: veio da live
    let aba = 'conecte', assunto = '', online = false;
    const campo = (rot, html) => `<label class="cx-campo"><span>${rot}</span>${html}</label>`;
    const sig = '<label class="cx-check"><input type="checkbox" name="sigiloso"> Pedido sigiloso: peço que fique só com o pastor</label>';
    function form() {
      caixa.innerHTML = `<form class="cx-form" novalidate>${aba === 'conecte' ? `
          ${assunto ? `<p class="cx-festa cid-assunto">📌 Você quer: <b>${esc(assunto)}</b> <button type="button" class="cid-tirar" aria-label="Tirar o assunto">✕</button></p>` : ''}
          <p class="cx-sentido">${online ? `Que bom ter você com a gente na live! ` : ''}Deixe seu contato e alguém da equipe da Conectar ${esc(f.cidade)} vai falar com você.</p>
          ${campo('Seu nome', '<input name="nome" maxlength="60" autocomplete="name" required>')}
          ${campo('Seu WhatsApp', '<input name="telefone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(51) 9 9999-9999" required>')}
          ${campo(online ? 'De qual cidade você assiste? <small>(opcional)</small>' : 'Bairro <small>(opcional)</small>', '<input name="bairro" maxlength="60">')}
          ${campo('Em que momento você está?', `<select name="momento"><option value="">Escolha</option>${MOMENTOS.map(m => `<option>${m}</option>`).join('')}</select>`)}
          ${campo('Pedido de oração <small>(opcional)</small>', '<textarea name="pedido" rows="3" maxlength="800" placeholder="Escreva com liberdade..."></textarea>')}
          ${sig}
          ${campo('Melhor horário para falarmos com você', `<select name="horario">${['Qualquer horário', 'Manhã', 'Tarde', 'Noite'].map(x => `<option>${x}</option>`).join('')}</select>`)}
          <label class="cx-check"><input type="checkbox" name="lgpd"> Autorizo a Igreja Conectar a guardar estes dados e falar comigo. Posso pedir para apagá-los quando quiser. <a href="privacidade.html" target="_blank">Como cuidamos dos dados (LGPD)</a></label>`
        : `<p class="cx-sentido">Ninguém precisa carregar o peso sozinho. O pedido fica guardado no sistema da igreja e só a equipe de intercessão vê (o sigiloso, só o pastor).</p>
          ${campo('Seu pedido', '<textarea name="pedido" rows="4" maxlength="800" placeholder="Escreva com liberdade..." required></textarea>')}
          ${campo('Seu nome <small>(opcional)</small>', '<input name="nome" maxlength="60" autocomplete="given-name">')}
          ${sig}
          <label class="cx-check"><input type="checkbox" name="lgpd"> Autorizo a Igreja Conectar a guardar este pedido para orar por mim. Posso pedir para apagá-lo quando quiser. <a href="privacidade.html" target="_blank">Como cuidamos dos dados (LGPD)</a></label>`}
        <p class="cx-erro" role="alert"></p>
        <div class="cx-nav"><button class="btn">${aba === 'conecte' ? 'Enviar' : 'Enviar pedido'}</button></div></form>`;
      caixa.querySelector('form').onsubmit = enviar;
      const tirar = caixa.querySelector('.cid-tirar');
      if (tirar) tirar.onclick = () => { assunto = ''; tirar.parentElement.remove(); };
    }
    function mensagem(d) {
      const titPedido = d.sigiloso ? '🔒 *PEDIDO SIGILOSO – para o pastor*' : '🙏 *Pedido de oração*';
      const l = [];
      if (d.tipo === 'oracao') {
        l.push(`${titPedido} (página de ${f.cidade})`, '');
        if (d.nome) l.push(`*Nome:* ${d.nome}`);
      } else {
        l.push(`Olá! Fiz meu cadastro na página da Conectar em ${f.cidade}. 😊`, '', `*Nome:* ${d.nome}`);
        if (assunto) l.push(`*Quero:* ${assunto}`);
        if (online) l.push('*Participa:* Online, pela live');
        if (d.bairro) l.push(online ? `*Cidade:* ${d.bairro}` : `*Bairro:* ${d.bairro}`);
        if (d.momento) l.push(`*Momento:* ${d.momento}`);
        l.push(`*WhatsApp:* ${d.telefone}`, `*Melhor horário:* ${d.horario}`);
        if (d.pedido) l.push('', titPedido);
      }
      if (d.pedido) l.push(`*Pedido:* ${d.pedido}`);
      return l.join('\n');
    }
    async function enviar(ev) {
      ev.preventDefault();
      const fm = ev.target, v = k => (fm.elements[k]?.value || '').trim(), erro = fm.querySelector('.cx-erro');
      const d = { tipo: aba, filial: f.id, nome: v('nome'), pedido: v('pedido'), sigiloso: !!fm.elements.sigiloso?.checked };
      if (aba === 'conecte') {
        const mom = v('momento');
        Object.assign(d, { telefone: v('telefone'), momento: mom, horario: v('horario'),
          [online ? 'cidade' : 'bairro']: v('bairro'),
          participa: online ? `Online, pela live (Conectar ${f.cidade})` : `Na Conectar em ${f.cidade}`,
          interesse: /Entreguei/.test(mom) ? 'Aceitei Jesus e quero acompanhamento' : /voltando/i.test(mom) ? 'Reconciliação'
            : /^Servir/i.test(assunto) ? 'Quero servir em um ministério' : /GC|anfitri/i.test(assunto) ? 'Quero participar de um GC'
            : /batiz/i.test(assunto) ? 'Quero me batizar' : 'Quero visitar um culto',
          obs: assunto ? `Pelo site, quer: ${assunto}.` : '' });
        if (d.nome.length < 2) { erro.textContent = 'Conte pra gente o seu nome. 🙂'; return fm.elements.nome.focus(); }
        if (d.telefone.replace(/\D/g, '').length < 10) { erro.textContent = 'Confira o seu WhatsApp, com DDD.'; return fm.elements.telefone.focus(); }
        if (!fm.elements.lgpd.checked) { erro.textContent = 'Para falarmos com você, marque a autorização.'; return fm.elements.lgpd.focus(); }
      } else if (d.pedido.length < 3) { erro.textContent = 'Escreva o seu pedido. 🙂'; return fm.elements.pedido.focus(); }
      else if (!fm.elements.lgpd.checked) { erro.textContent = 'Para guardarmos o seu pedido, marque a autorização.'; return fm.elements.lgpd.focus(); }
      d.lgpd = true;
      const b = fm.querySelector('.cx-nav .btn'); b.disabled = true; b.textContent = 'Enviando…';
      let direto = false;
      try { if (!previa && cfg.url && cfg.chave) { await rpc('site_enviar', { p: d }); direto = true; } } catch { /* cai no WhatsApp */ }
      const url = zap(mensagem(d));
      if (!direto && !previa) window.open(url, '_blank', 'noopener');
      const nome = d.nome.split(' ')[0];
      caixa.innerHTML = `<div class="cx-fim" tabindex="-1"><span class="cx-fim-ic" aria-hidden="true">${aba === 'oracao' ? '🙏' : '🎉'}</span>
        <h3>${aba === 'oracao' ? `Estamos orando por você${nome ? ', ' + esc(nome) : ''}!` : `Que alegria, ${esc(nome)}!`}</h3>
        <p class="ok">${previa ? 'Prévia: nada foi enviado.' : direto
          ? (aba === 'oracao' ? 'Seu pedido chegou à nossa equipe de intercessão.' : `Seu cadastro chegou à equipe da Conectar ${esc(f.cidade)}. Vamos falar com você em breve.`)
            + ` Quer falar agora? <a href="${url}" target="_blank" rel="noopener">Abrir o WhatsApp</a>.`
          : `Abrimos o WhatsApp com a sua mensagem pronta: <b>é só tocar em enviar</b>. Não abriu? <a href="${url}" target="_blank" rel="noopener">Clique aqui</a>.`}</p>
        <button type="button" class="btn btn-volta">Enviar outro</button></div>`;
      caixa.querySelector('.btn-volta').onclick = form;
      caixa.firstElementChild.focus({ preventScroll: true });
    }
    const marcarAba = () => document.querySelectorAll('.cid-abas [data-aba]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.aba === aba)));
    document.querySelectorAll('.cid-abas [data-aba]').forEach(t => t.onclick = () => { aba = t.dataset.aba; marcarAba(); form(); });
    /* Links que chegam da página da rede, do QR Code das lives e dos botões desta página:
       #conecte, #conecte-online, #pedir-oracao, #pedir-oracao-online, #conecte-gc, #quero-<assunto> */
    rotearConecte = () => {
      const h = location.hash;
      const m = h.match(/^#(conecte|pedir-oracao)(-online|-gc)?$/) || h.match(/^#quero-(.+)$/);
      if (!m) return false;
      online = /-online$/.test(h);
      aba = m[1] === 'pedir-oracao' ? 'oracao' : 'conecte';
      assunto = h.startsWith('#quero-') ? decodeURIComponent(m[1]).slice(0, 120) : m[2] === '-gc' ? 'Participar de um GC' : '';
      history.replaceState(null, '', location.pathname + location.search);
      marcarAba(); form();
      document.getElementById('conecte').scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => caixa.querySelector('input, textarea')?.focus({ preventScroll: true }), 400);
      return true;
    };
    if (!rotearConecte()) form();
  }
  let rotearConecte = () => false;
  window.addEventListener('hashchange', () => rotearConecte());

  function $rodape(local) {
    const r = document.getElementById('rodape-local');
    if (r) r.textContent = local;
  }

  async function naoEncontrada() {
    document.title = 'Página não encontrada · Igreja Conectar com Deus';
    let lista = [];
    try { lista = await rpc('site_filiais'); } catch { /* sem conexão: mostra só o link principal */ }
    el.innerHTML = `
      <section class="hero hero-curto"><div class="wrap hero-in">
        <p class="kicker">Ops!</p><h1>Página não encontrada</h1>
        <p class="lead">O endereço pode ter mudado ou ainda não existe.${lista.length ? ' Veja onde a Conectar com Deus está:' : ''}</p>
        <div class="hero-cta"><a class="btn" href="index.html">Ir para a página inicial</a></div>
      </div></section>
      ${lista.length ? `<section class="sec"><div class="wrap"><p class="kicker">Encontre uma Conectar perto de você</p><h2>Nossas congregações</h2>
        <div class="ev-grade">${lista.map(c => `<a class="ev-card" href="${esc(c.id)}"><span class="ev-data"><b>⛪</b></span>
          <span class="ev-txt"><b>${esc(c.cidade || c.nome)}${c.uf ? ' – ' + esc(c.uf) : ''}</b><small>${esc([c.endereco, c.bairro].filter(Boolean).join(' – ') || c.nome || '')}</small></span><span class="ev-mais" aria-hidden="true">→</span></a>`).join('')}</div>
      </div></section>` : ''}`;
  }

  async function iniciar() {
    if (previa) {
      document.body.classList.add('em-previa');
      el.insertAdjacentHTML('beforebegin', '<div class="previa-faixa">👁 Prévia: só você está vendo. A página aparece para todos quando for publicada no ERP.</div>');
      let recebeu = false;
      window.addEventListener('message', e => {
        if (e.origin !== location.origin || e.data?.tipo !== 'previa-cidade') return;
        recebeu = true; desenhar(e.data.dados);
      });
      window.opener?.postMessage({ tipo: 'cidade-pronta' }, location.origin);
      setTimeout(() => { if (!recebeu) el.querySelector('h1').textContent = 'Abra a prévia pelo botão "Pré-visualizar" no ERP.'; }, 4000);
      return;
    }
    const s = slugDaPagina();
    if (!s || !cfg.url || !cfg.chave) return naoEncontrada();
    let d = null;
    try { d = await rpc('site_filial', { p_slug: s }); } catch { /* cai na página de não encontrada */ }
    if (d && d.filial) desenhar(d);
    // A sede nunca fica fora do ar: enquanto a página dela não for publicada no ERP (ou sem conexão),
    // mostra os dados fixos que o site sempre mostrou.
    else if (s === SEDE_PADRAO.id) desenhar({ filial: SEDE_PADRAO });
    else naoEncontrada();
  }
  iniciar();
})();

/* Renderização HTML da página da congregação e de suas seções personalizadas. */
import { hojeISO } from '../../shared/dados.js';
import { esc, parHTML, horaCurta, dataLonga, diaMesCurto, slug, idYoutube, seguroUrl } from '../../shared/utils.js';
import { DIAS_SEMANA, redesDe, botaoRede, urlLive, lerCultos } from '../../shared/redes.js';
import { FOTOS_CULTO, aqui, quero, fotoUrl, fotoAbs, inscStatus, criarZap } from './helpers.js';

const POS_SECAO = {
  'Logo abaixo da capa': 'capa', 'Depois de "Quem somos"': 'sobre', 'Depois dos cultos': 'cultos', 'Depois da agenda': 'agenda',
  'Depois dos ministérios': 'ministerios', 'Depois dos GCs': 'gcs', 'Depois de "Assista"': 'assista', 'Depois dos avisos': 'avisos',
  'Antes do Conecte-se': 'conecte', 'Antes do contato': 'contato'
};

export function renderPaginaCidade(el, D, { previa }) {
  const f = D.filial;
  const mostrar = Array.isArray(f.mostrar) && f.mostrar.length ? f.mostrar : ['Agenda', 'Ministérios', 'GCs', 'Mensagens', 'Avisos'];
  const ver = s => mostrar.includes(s);
  const local = [f.cidade, f.uf].filter(Boolean).join(' – ');
  const { zap, foneBR } = criarZap(f.whatsapp);
  const ender = [f.endereco, f.bairro].filter(Boolean).join(' – ');
  const mapa = f.endereco ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([f.endereco, f.bairro, f.cidade, f.uf].filter(Boolean).join(', ')) : '';
  const cultos = lerCultos(f.cultos).toSorted((a, b) => a.dia - b.dia || a.hora.localeCompare(b.hora));
  const domingo = cultos.find(c => c.dia === 0);
  document.title = `Conectar com Deus em ${f.cidade || f.nome} · Igreja Conectar com Deus`;

  const secCultos = cultos.length ? `
    <section class="sec" id="cultos"><div class="wrap">
      <p class="kicker">Nossos encontros</p><h2>Cultos em ${esc(f.cidade)}</h2>
      <p class="sub">Todos são bem-vindos: venha como está, e traga a família.</p>
      <div class="cultos">
        ${cultos.map((c, i) => `<article class="culto">
          <div class="culto-foto"><img src="assets/fotos/${FOTOS_CULTO[i % FOTOS_CULTO.length]}" alt="" loading="lazy" width="1000" height="625">
            <time class="culto-quando"><small>${DIAS_SEMANA[c.dia]}</small><b>${horaCurta(c.hora)}</b></time></div>
          <div class="culto-corpo"><p class="culto-freq">${c.dia === 0 || c.dia === 6 ? 'Todo' : 'Toda'} ${DIAS_SEMANA[c.dia].toLowerCase()}</p>
            <h3>${esc(c.nome)}</h3>
            ${ender ? `<ul class="culto-info"><li><span aria-hidden="true">📍</span> ${esc(ender)}</li></ul>` : ''}
            <a class="culto-link" href="${quero(`Visitar o ${c.nome}`)}">Quero visitar <span aria-hidden="true">→</span></a></div>
        </article>`).join('')}
        ${f.ceia === '1º domingo do mês' && domingo ? `<article class="culto destaque">
          <div class="culto-foto"><img src="assets/fotos/ceia.jpg" alt="" loading="lazy" width="1000" height="625">
            <time class="culto-quando"><small>1º domingo</small><b>${horaCurta(domingo.hora)}</b></time><span class="culto-selo">Uma vez por mês</span></div>
          <div class="culto-corpo"><p class="culto-freq">1º domingo do mês</p><h3>Santa Ceia</h3>
            <p>Celebramos juntos a Ceia do Senhor, no ${esc(domingo.nome)}.</p>
            ${mapa ? `<a class="culto-link" href="${mapa}" target="_blank" rel="noopener">Como chegar <span aria-hidden="true">→</span></a>` : ''}</div>
        </article>` : ''}
      </div></div></section>` : '';

  const eventos = D.eventos || [];
  const secAgenda = ver('Agenda') && eventos.length ? `
    <section class="sec sec-alt" id="agenda"><div class="wrap">
      <p class="kicker">Agenda</p><h2>Próximos eventos</h2>
      <div class="ev-grade">${eventos.map(e => {
        const x = e.data ? diaMesCurto(e.data) : null;
        return `<a class="ev-card" href="${aqui('#evento-' + encodeURIComponent(e.id))}">
          <span class="ev-data">${x ? `<b>${x.d}</b><small>${x.m}</small>` : '<small>Data a definir</small>'}</span>
          <span class="ev-txt"><b>${esc(e.titulo)}</b><small>${[e.data ? dataLonga(e.data, true) : '', horaCurta(e.hora), e.local].filter(Boolean).map(esc).join(' · ')}</small></span>
          <span class="ev-mais" aria-hidden="true">→</span></a>`;
      }).join('')}</div>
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
        <div class="gc-card-topo"><span class="gc-dia"><small>${esc((g.dia || 'A combinar').slice(0, 3))}</small><b>${esc(horaCurta(g.horario) || '—')}</b></span>
          ${g.publico ? `<span class="gc-pub">${esc(g.publico)}</span>` : ''}</div>
        <h4>${esc(g.nome)}</h4><p>📍 ${esc(g.bairro || 'Bairro a combinar')}</p>
        ${g.lider ? `<p>👤 Líder: ${esc(g.lider)}</p>` : ''}
        <a class="btn btn-sm" href="${quero(`Participar do GC ${g.nome}${g.bairro ? ' (' + g.bairro + ')' : ''}`)}">Quero participar</a>
      </article>`).join('')}</div>
    </div></section>` : '';

  const redes = redesDe(f);
  const semLive = f.transmissao === 'Não transmite';
  const rLive = semLive ? null : redes.find(r => r.live) || null;
  const live = semLive ? '' : urlLive(f, rLive);
  const vids = ver('Mensagens') ? (D.mensagens || []).map(m => ({ ...m, yt: idYoutube(m.video) })).filter(m => m.yt).slice(0, 4) : [];
  const yt = redes.find(r => r.k === 'youtube');
  const listarNomes = n => (n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1]);
  const outras = redes.filter(r => r !== rLive).map(r => r.nome);
  const subAssista = 'Onde você estiver, você faz parte.'
    + (live ? ` Os cultos são transmitidos ao vivo ${rLive ? 'no ' + rLive.nome : 'pela internet'}.` : '')
    + (outras.length ? ` Siga a Conectar ${f.cidade} também no ${listarNomes(outras)}.` : '');
  const infoV = v => [v.data ? dataLonga(v.data, true) : '', v.pregador].filter(Boolean).map(esc).join(' · ');
  const [vDest, ...vOutros] = vids;

  const secVid = vids.length || redes.length ? `
    <section class="sec sec-dark" id="assista"><div class="wrap">
      <div class="assista-topo">
        <div><p class="kicker">Mensagens · ao vivo</p><h2>Assista aos cultos</h2><p class="sub">${esc(subAssista)}</p></div>
        ${redes.length ? `<div class="assista-redes">${redes.map(botaoRede).join('')}</div>` : ''}
      </div>
      ${live && cultos.length ? '<div class="ao-vivo" id="ao-vivo" aria-live="polite"></div>' : ''}
      ${vids.length ? `<div class="videos${vids.length === 1 ? ' so-um' : ''}" id="videos">
        <article class="video-dest" data-id="${esc(vDest.yt)}">
          <button type="button" class="capa" style="background-image:url(https://i.ytimg.com/vi/${esc(vDest.yt)}/hqdefault.jpg)" aria-label="Assistir ${esc(vDest.tema || 'mensagem')}"><i aria-hidden="true">▶</i></button>
          <div class="video-txt"><span class="selo">Mensagem mais recente</span><h3>${esc(vDest.tema || vDest.tipo || 'Culto')}</h3><p>${infoV(vDest)}</p></div>
        </article>
        ${vOutros.length ? `<div class="video-lista"><h3>Mensagens anteriores</h3>${vOutros.map((v, i) => `
          <button type="button" class="video-item" data-i="${i + 1}">
            <span class="mini" style="background-image:url(https://i.ytimg.com/vi/${esc(v.yt)}/mqdefault.jpg)"><i aria-hidden="true">▶</i></span>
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
      <div class="cid-avisos">${avisos.map(a => `<article class="card"><p class="kicker">${a.data ? esc(dataLonga(a.data, true)) : ''}</p><h3>${esc(a.titulo)}</h3>${parHTML(a.texto)}</article>`).join('')}</div>
    </div></section>` : '';

  const enderCompleto = f.endereco ? [f.endereco, f.bairro, f.cidade, f.uf].filter(Boolean).join(', ') : '';
  const rota = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(enderCompleto);

  const secoes = (D.secoes || []).toSorted((a, b) => (+a.ordem || 0) - (+b.ordem || 0) || String(a.titulo).localeCompare(String(b.titulo)));
  const posDe = x => POS_SECAO[x.posicao] || (x.tipo === 'Destaque no topo' ? 'capa' : 'conecte');
  const botaoSecao = x => {
    const ev = x.evento && eventos.find(e => e.id === x.evento);
    const t = p => esc(x.botao || p);
    switch (x.acao) {
      case 'Quero me conectar (formulário)': return `<a class="btn" href="${quero(x.titulo)}">${t('Quero participar')}</a>`;
      case 'Inscrição no evento ligado':
        if (ev && inscStatus(ev) === 'aberta') return `<a class="btn" href="${aqui('#inscricao-' + encodeURIComponent(ev.id))}">${t('Fazer minha inscrição')}</a>`;
        return ev ? `<a class="btn" href="${aqui('#evento-' + encodeURIComponent(ev.id))}">Ver o evento</a>` : `<a class="btn" href="${quero(x.titulo)}">${t('Quero participar')}</a>`;
      case 'Ver o evento ligado': return ev ? `<a class="btn" href="${aqui('#evento-' + encodeURIComponent(ev.id))}">${t('Ver o evento')}</a>` : '';
      case 'Abrir um link': return seguroUrl(x.link) ? `<a class="btn" href="${esc(seguroUrl(x.link))}" target="_blank" rel="noopener">${t('Saiba mais')}</a>` : '';
      case 'Falar no WhatsApp': return `<a class="btn" href="${zap(`Olá! Vi na página da Conectar ${f.cidade}: ${x.titulo}`)}" target="_blank" rel="noopener">${t('Falar no WhatsApp')}</a>`;
      default: return '';
    }
  };
  const alvoDe = x => {
    const ev = x.evento && eventos.find(e => e.id === x.evento);
    return x.contagem || (ev && ev.data ? ev.data + 'T' + (ev.hora || '00:00') : '');
  };
  const secaoHTML = x => {
    const id = 'secao-' + slug(x.id);
    const cor = { Cinza: 'sec-alt', Escura: 'sec-dark', Verde: 'sec-verde' }[x.estilo] || '';
    const faixa = previa && (x.status !== 'Publicada' || (x.inicio && x.inicio > hojeISO()))
      ? `<p class="sec-rasc">${x.status !== 'Publicada' ? '✏️ Rascunho: só aparece na prévia' : '⏳ Entra no ar em ' + x.inicio.split('-').reverse().join('/')}</p>` : '';
    const cab = `${faixa}${x.chamada ? `<p class="kicker">${esc(x.chamada)}</p>` : ''}<h2>${esc(x.titulo)}</h2>`;
    const alvo = alvoDe(x);
    const cont = alvo ? `<div class="contagem" data-alvo="${esc(alvo)}" aria-live="off"></div>` : '';
    const btn = botaoSecao(x);
    const acoes = btn ? `<p class="sec-acoes">${btn}</p>` : '';

    if (x.tipo === 'Destaque no topo') {
      return `<section class="cid-destaque${x.imagem ? ' com-foto' : ''}" id="${id}"${x.imagem ? ` style="--foto:url('${esc(fotoAbs(x.imagem))}')"` : ''}>
        <div class="wrap cid-destaque-in">${cab}${x.texto ? parHTML(x.texto) : ''}${cont}${acoes}</div></section>`;
    }
    if (x.tipo === 'Perguntas frequentes') {
      return `<section class="sec ${cor}" id="${id}"><div class="wrap">${cab}
        <div class="cid-faq">${String(x.texto || '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
          const [q, ...r] = b.split('\n');
          return `<details><summary>${esc(q)}</summary>${parHTML(r.join('\n'))}</details>`;
        }).join('')}</div>${acoes}</div></section>`;
    }
    if (x.tipo === 'Galeria de fotos') {
      const fs = String(x.fotos || '').split('|').filter(Boolean);
      return `<section class="sec ${cor}" id="${id}"><div class="wrap">${cab}${x.texto ? `<div class="sub">${parHTML(x.texto)}</div>` : ''}
        <div class="cid-galeria">${fs.map((p, i) => `<button type="button" class="cid-gal-item" data-gal="${i}" aria-label="Ver foto ${i + 1} de ${fs.length}">
          <img src="${esc(fotoUrl(p))}" alt="" loading="lazy"></button>`).join('')}</div>${acoes}</div></section>`;
    }
    if (x.tipo === 'Vídeo') {
      const ytid = idYoutube(x.video);
      return `<section class="sec ${cor}" id="${id}"><div class="wrap cid-bloco${x.texto ? ' com-img' : ''}${x.lado === 'Esquerda' ? ' img-esq' : ''}">
        <div class="cid-bloco-txt">${cab}${x.texto ? parHTML(x.texto) : ''}${cont}${acoes}</div>
        ${ytid ? `<div class="cid-video-bloco"><button type="button" class="capa" data-yt="${esc(ytid)}" style="background-image:url(https://i.ytimg.com/vi/${esc(ytid)}/hqdefault.jpg)" aria-label="Assistir ao vídeo"><i aria-hidden="true">▶</i></button></div>` : ''}
      </div></section>`;
    }
    return `<section class="sec ${cor}" id="${id}"><div class="wrap cid-bloco${x.imagem ? ' com-img' : ''}${x.lado === 'Esquerda' ? ' img-esq' : ''}">
      <div class="cid-bloco-txt">${cab}${x.texto ? parHTML(x.texto) : ''}${cont}${acoes}</div>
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
      ${parHTML(f.sobre)}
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
            <div><b>Cultos</b><p>${cultos.map(c => `${DIAS_SEMANA[c.dia]}, ${horaCurta(c.hora)} · ${esc(c.nome)}`).join('<br>')}</p></div></li>` : ''}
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

  return { f, local, ender, zap, cultos, eventos, live, rLive, vids };
}

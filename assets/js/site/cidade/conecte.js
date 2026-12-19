/* Formulário "Conecte-se" e "Pedido de oração" na página da congregação. */
import { getNuvemConfig } from '../../shared/config.js';
import { esc } from '../../shared/utils.js';
import { rpcPublico } from '../../shared/supabase-rpc.js';

const MOMENTOS = [
  'É a minha primeira vez',
  'Entreguei minha vida a Jesus',
  'Estou voltando para Deus',
  'Já venho há algum tempo',
  'Sou de outra igreja, estou visitando'
];

let roteadorAtual = () => false;
window.addEventListener('hashchange', () => roteadorAtual());

export function montarConecte(f, zap, { previa }) {
  const caixa = document.getElementById('cid-form');
  if (!caixa) return;
  const cfg = getNuvemConfig();

  let aba = 'conecte';
  let assunto = '';
  let online = false;

  const campo = (rot, html) => `<label class="cx-campo"><span>${rot}</span>${html}</label>`;
  const sig = '<label class="cx-check"><input type="checkbox" name="sigiloso"> Pedido sigiloso: peço que fique só com o pastor</label>';

  function form() {
    caixa.innerHTML = `<form class="cx-form" novalidate>${aba === 'conecte' ? `
        ${assunto ? `<p class="cx-festa cid-assunto">📌 Você quer: <b>${esc(assunto)}</b> <button type="button" class="cid-tirar" aria-label="Tirar o assunto">✕</button></p>` : ''}
        <p class="cx-sentido">${online ? 'Que bom ter você com a gente na live! ' : ''}Deixe seu contato e alguém da equipe da Conectar ${esc(f.cidade)} vai falar com você.</p>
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
        <label class="cx-check"><input type="checkbox" name="lgpd"> Autorizo a Igreja Conectar a guardar este pedido para orar por mim. Posso pedir para apagá-los quando quiser. <a href="privacidade.html" target="_blank">Como cuidamos dos dados (LGPD)</a></label>`}
      <input class="sr-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="cx-erro" role="alert"></p>
      <div class="cx-nav"><button class="btn" type="submit">${aba === 'conecte' ? 'Enviar' : 'Enviar pedido'}</button></div></form>`;

    caixa.querySelector('form').addEventListener('submit', enviar);
    const tirar = caixa.querySelector('.cid-tirar');
    if (tirar) tirar.addEventListener('click', () => { assunto = ''; tirar.parentElement.remove(); });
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
    const fm = ev.target;
    const v = k => (fm.elements[k]?.value || '').trim();
    if (v('website')) return;
    const erro = fm.querySelector('.cx-erro');
    const d = { tipo: aba, filial: f.id, nome: v('nome'), pedido: v('pedido'), sigiloso: !!fm.elements.sigiloso?.checked };

    if (aba === 'conecte') {
      const mom = v('momento');
      Object.assign(d, {
        telefone: v('telefone'),
        momento: mom,
        horario: v('horario'),
        [online ? 'cidade' : 'bairro']: v('bairro'),
        participa: online ? `Online, pela live (Conectar ${f.cidade})` : `Na Conectar em ${f.cidade}`,
        interesse: /Entreguei/.test(mom) ? 'Aceitei Jesus e quero acompanhamento'
          : /voltando/i.test(mom) ? 'Reconciliação'
          : /^Servir/i.test(assunto) ? 'Quero servir em um ministério'
          : /GC|anfitri/i.test(assunto) ? 'Quero participar de um GC'
          : /batiz/i.test(assunto) ? 'Quero me batizar'
          : 'Quero visitar um culto',
        obs: assunto ? `Pelo site, quer: ${assunto}.` : ''
      });
      if (d.nome.length < 2) { erro.textContent = 'Conte pra gente o seu nome. 🙂'; return fm.elements.nome.focus(); }
      if (d.telefone.replace(/\D/g, '').length < 10) { erro.textContent = 'Confira o seu WhatsApp, com DDD.'; return fm.elements.telefone.focus(); }
      if (!fm.elements.lgpd.checked) { erro.textContent = 'Para falarmos com você, marque a autorização.'; return fm.elements.lgpd.focus(); }
    } else if (d.pedido.length < 3) {
      erro.textContent = 'Escreva o seu pedido. 🙂';
      return fm.elements.pedido.focus();
    } else if (!fm.elements.lgpd.checked) {
      erro.textContent = 'Para guardarmos o seu pedido, marque a autorização.';
      return fm.elements.lgpd.focus();
    }

    d.lgpd = true;
    const b = fm.querySelector('.cx-nav .btn');
    b.disabled = true;
    b.textContent = 'Enviando…';

    let direto = false;
    try {
      if (!previa && cfg.url && cfg.chave) {
        await rpcPublico('site_enviar', { p: d });
        direto = true;
      }
    } catch { /* cai no WhatsApp */ }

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
    caixa.querySelector('.btn-volta').addEventListener('click', form);
    caixa.firstElementChild.focus({ preventScroll: true });
  }

  const marcarAba = () => document.querySelectorAll('.cid-abas [data-aba]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.aba === aba)));
  document.querySelectorAll('.cid-abas [data-aba]').forEach(t => {
    t.addEventListener('click', () => { aba = t.dataset.aba; marcarAba(); form(); });
  });

  roteadorAtual = () => {
    const h = location.hash;
    const m = h.match(/^#(conecte|pedir-oracao)(-online|-gc)?$/) || h.match(/^#quero-(.+)$/);
    if (!m) return false;
    online = /-online$/.test(h);
    aba = m[1] === 'pedir-oracao' ? 'oracao' : 'conecte';
    assunto = h.startsWith('#quero-') ? decodeURIComponent(m[1]).slice(0, 120) : m[2] === '-gc' ? 'Participar de um GC' : '';
    history.replaceState(null, '', location.pathname + location.search);
    marcarAba();
    form();
    document.getElementById('conecte')?.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => caixa.querySelector('input, textarea')?.focus({ preventScroll: true }), 400);
    return true;
  };

  if (!roteadorAtual()) form();
}

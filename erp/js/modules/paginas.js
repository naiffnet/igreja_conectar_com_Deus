/* Site da congregação: Seções livres da página e Fotos da congregação. */
import { getNuvemConfig } from '../../../assets/js/shared/config.js';
import { novoId, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, dataBR } from '../../../assets/js/shared/utils.js';
import { Nuvem } from '../core/nuvem.js';
import { $, store, tabela, salvar, registrarAcoes } from '../core/state.js';
import { listaFiliais, filialDe, nomeFilial, sedeId, filialDaPagina } from '../core/filiais-state.js';

export const FOTOS_CAPA = ['hero.jpg', 'boas-vindas.jpg', 'louvor.jpg', 'abraco.jpg', 'familia.jpg', 'gc.jpg', 'culto-2020-11-22.jpg', 'oracao.jpg', 'servir.jpg', 'jovens.jpg'];
export const TIPOS_SECAO = ['Destaque no topo', 'Texto e imagem', 'Perguntas frequentes', 'Galeria de fotos', 'Vídeo'];
export const POSICOES_SECAO = ['Logo abaixo da capa', 'Depois de "Quem somos"', 'Depois dos cultos', 'Depois da agenda', 'Depois dos ministérios',
  'Depois dos GCs', 'Depois de "Assista"', 'Depois dos avisos', 'Antes do Conecte-se', 'Antes do contato'];
export const ACOES_SECAO = ['Sem botão', 'Quero me conectar (formulário)', 'Inscrição no evento ligado', 'Ver o evento ligado', 'Abrir um link', 'Falar no WhatsApp'];
export const CAMPOS_SECAO_SITE = ['id', 'tipo', 'titulo', 'chamada', 'posicao', 'texto', 'imagem', 'fotos', 'video', 'lado', 'estilo',
  'evento', 'contagem', 'acao', 'botao', 'link', 'inicio', 'fim', 'ordem', 'status'];
export const BUCKET_FOTOS = 'site-fotos';

export function periodoSecao(r) {
  const hoje = hojeISO();
  const d = x => dataBR(x).slice(0, 5);
  if (r.fim && r.fim < hoje) return '<span class="tag vermelho">Encerrada</span>';
  if (r.inicio && r.inicio > hoje) return `a partir de ${d(r.inicio)}${r.fim ? ' até ' + d(r.fim) : ''}`;
  return r.fim ? `até ${d(r.fim)}` : 'sempre';
}

export function validarSecao(r) {
  const ev = r.evento && tabela('eventos').find(e => e.id === r.evento);
  if (r.inicio && r.fim && r.fim < r.inicio) return { texto: 'A data de saída do ar é antes da data de início.' };
  if (r.tipo === 'Galeria de fotos' && !r.fotos) return { texto: 'Escolha as fotos da galeria.' };
  if (r.tipo === 'Vídeo' && !/(?:v=|youtu\.be\/|\/live\/|\/shorts\/|\/embed\/)[\w-]{11}/.test(r.video || '')) return { texto: 'Cole o link do vídeo do YouTube.' };
  if (r.tipo === 'Perguntas frequentes' && !(r.texto || '').trim()) return { texto: 'Escreva as perguntas e respostas no Texto.' };
  if (r.acao === 'Abrir um link' && !r.link) return { texto: 'Cole o link do botão.' };
  if (/evento ligado/.test(r.acao || '') && !ev) return { texto: 'Escolha o evento ligado ao botão.' };
  if (ev && ev.site !== 'Sim') return { aviso: `O evento "${ev.titulo}" não está marcado "Mostrar na página da congregação": a contagem e o botão dele não vão aparecer.` };
  if (r.acao === 'Inscrição no evento ligado' && ev && ev.inscSite !== 'Sim') return { aviso: `O evento "${ev.titulo}" não recebe inscrição pelo site (veja "Inscrição pelo site?" em Eventos). O botão vai abrir o formulário de contato.` };
  return null;
}

export function urlFoto(x) {
  x = String(x || '');
  if (!x) return '';
  if (/^(data:|https?:)/.test(x)) return x;
  if (x.includes('/')) return (getNuvemConfig()?.url || '') + '/storage/v1/object/public/' + BUCKET_FOTOS + '/' + x;
  return '../assets/fotos/' + x;
}

export function fotosDisponiveis() {
  const fid = filialDaPagina();
  const proprias = (store.dbTodo.fotosSite || []).filter(f => !fid || filialDe(f) === fid)
    .map(f => ({ v: f.caminho, t: f.legenda || f.nome || 'Foto', propria: 1 }));
  return [...proprias, ...FOTOS_CAPA.map(x => ({ v: x, t: 'Foto do site' }))];
}

const miniFotos = sel => sel.map(x => `<img src="${esc(urlFoto(x))}" alt="" loading="lazy">`).join('') || '<small class="desc-mod">Nenhuma foto escolhida.</small>';

export function campoFotoHTML(c, v) {
  const sel = String(v || '').split('|').filter(Boolean);
  return `<div class="${c.largo ? 'largo ' : ''}campo-foto" data-multi="${c.t === 'fotos' ? 1 : ''}">
    <span class="campo-foto-rot">${c.l}</span>
    <input type="hidden" name="${c.k}" value="${esc(sel.join('|'))}">
    <div class="campo-foto-sel">${miniFotos(sel)}</div>
    <p class="campo-foto-acoes"><button type="button" class="btn peq sec" data-foto-abrir>Escolher</button>
      ${c.t === 'foto' ? '<button type="button" class="btn peq sec" data-foto-tirar>Sem foto</button>' : ''}</p>
    <div class="foto-escolha" hidden></div>
  </div>`;
}
store.campoFotoHTML = campoFotoHTML;

export function initCampoFoto() {
  document.addEventListener('click', e => {
    const caixa = e.target.closest('.campo-foto');
    if (!caixa) return;
    const inp = caixa.querySelector('input[type=hidden]');
    const multi = !!caixa.dataset.multi;
    const grade = caixa.querySelector('.foto-escolha');
    const sel = () => inp.value.split('|').filter(Boolean);
    const gravar = lista => {
      inp.value = lista.join('|');
      caixa.querySelector('.campo-foto-sel').innerHTML = miniFotos(lista);
    };
    const desenhar = () => {
      const s = sel();
      const ops = fotosDisponiveis();
      grade.innerHTML = `${ops.map(o => `<button type="button" class="foto-op${s.includes(o.v) ? ' marcada' : ''}" data-v="${esc(o.v)}" title="${esc(o.t)}">
          <img src="${esc(urlFoto(o.v))}" alt="" loading="lazy">${o.propria ? '' : '<small>do site</small>'}</button>`).join('')}
        <p class="desc-mod foto-escolha-nota">${multi ? 'Clique para marcar ou desmarcar. ' : ''}Para usar fotos próprias, envie em <a href="#fotosSite">Fotos da congregação</a> (salve este formulário antes).</p>`;
    };
    if (e.target.closest('[data-foto-abrir]')) {
      grade.hidden = !grade.hidden;
      if (!grade.hidden) desenhar();
      return;
    }
    if (e.target.closest('[data-foto-tirar]')) {
      gravar([]);
      grade.hidden = true;
      return;
    }
    const op = e.target.closest('.foto-op');
    if (!op) return;
    const v = op.dataset.v;
    if (multi) {
      const s = sel();
      gravar(s.includes(v) ? s.filter(x => x !== v) : [...s, v]);
      desenhar();
    } else {
      gravar([v]);
      grade.hidden = true;
    }
  });
}

export async function reduzirFoto(file, max) {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) throw new Error(`Não consegui abrir "${file.name}". Use JPG, PNG ou WebP.`);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, erro) => c.toBlob(b => (b ? ok(b) : erro(new Error('Falha ao preparar a foto.'))), 'image/jpeg', 0.82));
}

const blobParaDataUrl = b => new Promise(ok => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.readAsDataURL(b);
});

export function usosDaFoto(caminho) {
  const u = [];
  (store.dbTodo.secoes || []).forEach(s => { if (s.imagem === caminho || String(s.fotos || '').split('|').includes(caminho)) u.push(`seção "${s.titulo}"`); });
  (store.dbTodo.eventos || []).forEach(e => { if (e.foto === caminho) u.push(`evento "${e.titulo}"`); });
  (store.dbTodo.filiais || []).forEach(f => { if (f.capa === caminho) u.push(`capa de ${nomeFilial(f.id)}`); });
  return u;
}

export function renderFotosSite() {
  const el = $('#conteudo');
  const fid = filialDaPagina();
  if (!fid) {
    el.innerHTML = `<p class="desc-mod">Cada congregação tem as suas fotos. Escolha de qual quer ver ou enviar.</p>
      <div class="caixa"><ul class="lista-p">${listaFiliais().map(f => `<li><span>⛪ ${esc(nomeFilial(f.id))}</span>
        <button type="button" class="btn peq" data-acao="trocar-filial" data-id="${esc(f.id)}">Abrir</button></li>`).join('')}</ul></div>`;
    return;
  }
  const fotos = tabela('fotosSite').filter(f => filialDe(f) === fid).toSorted((a, b) => (b.data || '').localeCompare(a.data || ''));
  el.innerHTML = `
    <p class="desc-mod">Fotos que a página da Conectar ${esc(nomeFilial(fid))} pode usar: na capa, no destaque, nos textos, nos eventos e nas galerias.
      <b>Só envie fotos com a autorização por escrito de quem aparece</b> (das crianças, dos pais). As fotos ficam públicas no site.</p>
    <form id="foto-form" class="caixa pg-form">
      <h3>Enviar fotos</h3>
      <label>Fotos (JPG, PNG ou WebP · são reduzidas para carregar rápido)<input type="file" name="arq" accept="image/jpeg,image/png,image/webp" multiple required></label>
      <label>Legenda (opcional, ajuda a achar depois)<input name="legenda" maxlength="80" placeholder="Ex.: Batismo de novembro"></label>
      <label class="check-linha"><input type="checkbox" name="aut" required> Tenho a autorização por escrito de todas as pessoas que aparecem (das crianças, dos pais).</label>
      <p><button class="btn" type="submit">Enviar</button> <span id="foto-prog" class="desc-mod"></span></p>
    </form>
    <div class="caixa"><h3>Fotos da Conectar ${esc(nomeFilial(fid))} (${fotos.length})</h3>
      ${fotos.length ? `<div class="fotos-grade">${fotos.map(f => `<figure>
        <img src="${esc(urlFoto(f.caminho))}" alt="${esc(f.legenda || '')}" loading="lazy">
        <figcaption><span>${esc(f.legenda || f.nome || 'Foto')}<br><small>${dataBR(f.data)}${usosDaFoto(f.caminho).length ? ' · em uso' : ''}</small></span>
          <button type="button" class="btn peq perigo" data-acao="excluir-foto-site" data-id="${esc(f.id)}" aria-label="Excluir foto">✕</button></figcaption></figure>`).join('')}</div>`
        : '<div class="vazio">Nenhuma foto enviada ainda.</div>'}
    </div>`;
  $('#foto-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const arqs = fd.getAll('arq').filter(a => a.size);
    const prog = $('#foto-prog');
    const btn = e.target.querySelector('button');
    if (!arqs.length) return;
    btn.disabled = true;
    try {
      for (const [i, a] of arqs.entries()) {
        prog.textContent = `Enviando ${i + 1} de ${arqs.length}…`;
        const blob = await reduzirFoto(a, Nuvem.ativa ? 1600 : 900);
        let caminho;
        if (Nuvem.ativa) {
          caminho = `${fid}/${novoId()}.jpg`;
          const { error } = await Nuvem.sb.storage.from(BUCKET_FOTOS).upload(caminho, blob, { contentType: 'image/jpeg' });
          if (error) throw error;
        } else {
          caminho = await blobParaDataUrl(blob);
        }
        const r = { id: novoId(), caminho, nome: a.name.slice(0, 80), legenda: String(fd.get('legenda') || '').trim(), data: hojeISO(), autorizacao: 'Sim' };
        if (fid !== sedeId()) r.filial = fid;
        tabela('fotosSite').push(r);
      }
      salvar();
      prog.textContent = '';
      renderFotosSite();
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      prog.textContent = '';
      alert(/row-level|permission|403|Unauthorized/i.test(err.message || '') ? 'Seu perfil não tem permissão para enviar fotos desta congregação.' : 'Não foi possível enviar: ' + (err.message || err));
      salvar();
      renderFotosSite();
    }
  };
}

export async function excluirFotoSite(id) {
  const f = tabela('fotosSite').find(x => x.id === id);
  if (!f) return;
  const usos = usosDaFoto(f.caminho);
  if (!confirm((usos.length ? `Esta foto está em uso: ${usos.join(', ')}. Ela vai sumir desses lugares.\n\n` : '') + 'Excluir esta foto? Ela sai do site e não pode ser recuperada.')) return;
  if (Nuvem.ativa && !/^data:/.test(f.caminho)) {
    const { error } = await Nuvem.sb.storage.from(BUCKET_FOTOS).remove([f.caminho]);
    if (error) return alert('Não foi possível excluir a foto: ' + error.message);
  }
  store.db.fotosSite = tabela('fotosSite').filter(x => x.id !== id);
  salvar();
  renderFotosSite();
}

registrarAcoes({
  'excluir-foto-site': el => excluirFotoSite(el.dataset.id)
});

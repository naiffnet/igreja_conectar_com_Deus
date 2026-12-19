/* Helpers específicos da página da congregação (cidade.html / 404.html). */
import { getNuvemConfig } from '../../shared/config.js';
import { hojeISO } from '../../shared/dados.js';
import { ZAP_SEDE } from '../../shared/redes.js';

export const FOTOS_CULTO = ['louvor.jpg', 'oracao.jpg', 'culto-2020-11-22.jpg', 'boas-vindas.jpg'];

export const aqui = h => location.pathname + location.search + h;
export const quero = t => aqui('#quero-' + encodeURIComponent(t));

export function fotoUrl(x) {
  const s = String(x || '');
  if (!s) return '';
  if (/^(data:image\/|https:)/.test(s)) return s;
  const cfg = getNuvemConfig();
  return s.includes('/')
    ? `${cfg.url || ''}/storage/v1/object/public/site-fotos/${s.split('/').map(encodeURIComponent).join('/')}`
    : 'assets/fotos/' + encodeURIComponent(s);
}

export function fotoAbs(x) {
  try { return new URL(fotoUrl(x), document.baseURI).href; } catch { return ''; }
}

export function inscStatus(e) {
  if (e.inscSite !== 'Sim') return '';
  if (['Cancelado', 'Realizado'].includes(e.status) || (e.inscAte && e.inscAte < hojeISO())) return 'encerrada';
  if (+e.vagas && +(e.inscritos || 0) >= +e.vagas) return 'lotada';
  return 'aberta';
}

/* "Tamanho da camiseta: P, M, G" vira lista; termina com * = obrigatória */
export function lerPerguntas(t) {
  return String(t || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 12).map(l => {
    const obrig = /\*\s*$/.test(l);
    const limpo = l.replace(/\s*\*\s*$/, '');
    const m = limpo.match(/^([^:]{2,80}):\s*(.+)$/);
    const ops = m ? m[2].split(',').map(x => x.trim()).filter(Boolean) : [];
    return ops.length >= 2 ? { rot: m[1].trim(), ops, obrig } : { rot: limpo.slice(0, 120), ops: [], obrig };
  });
}

export function criarZap(whatsapp) {
  const zapNum = String(whatsapp || ZAP_SEDE).replace(/\D/g, '');
  const semDdi = zapNum.replace(/^55(?=\d{10,11}$)/, '');
  const foneBR = semDdi.length === 11
    ? `(${semDdi.slice(0, 2)}) ${semDdi.slice(2, 7)}-${semDdi.slice(7)}`
    : semDdi.length === 10
      ? `(${semDdi.slice(0, 2)}) ${semDdi.slice(2, 6)}-${semDdi.slice(6)}`
      : 'Fale com a gente';
  const zap = msg => `https://wa.me/55${semDdi}?text=${encodeURIComponent(msg)}`;
  return { zap, foneBR };
}

/* Utilitários puros compartilhados entre o site público e o ERP. */
import { hojeISO } from './dados.js';

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC_MAP[c]);

export const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export const slug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

export const slugMin = nome => String(nome || '').normalize('NFD').replace(/[\u0300-\u036f']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const soDig = s => String(s || '').replace(/\D/g, '');

export const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const dataBR = d => (d ? String(d).split('-').reverse().join('/') : '');

export const mesAtual = () => hojeISO().slice(0, 7);

export const horaCurta = h => (h ? String(h).replace(/^(\d{1,2}):(\d{2}).*/, (_, H, M) => +H + 'h' + (M !== '00' ? M : '')) : '');

export function dataLonga(iso, comDiaSemana = false) {
  const [a, m, d] = String(iso).split('-').map(Number);
  const opts = comDiaSemana
    ? { weekday: 'long', day: 'numeric', month: 'long' }
    : { day: 'numeric', month: 'long', year: 'numeric' };
  return new Date(a, m - 1, d).toLocaleDateString('pt-BR', opts);
}

export function diaMesCurto(iso) {
  const [a, m, d] = String(iso).split('-').map(Number);
  const x = new Date(a, m - 1, d);
  return { d: String(d).padStart(2, '0'), m: x.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') };
}

/* Datas sem fuso: soma dias e conta dias entre duas datas ISO */
export function addDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

export const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);

// Aceita youtube.com/watch?v=ID, youtu.be/ID, /live/ID, /shorts/ID, /embed/ID ou só o ID
export function idYoutube(url) {
  const s = String(url || '').trim();
  const m = s.match(/(?:v=|youtu\.be\/|\/live\/|\/shorts\/|\/embed\/)([\w-]{11})/) || s.match(/^([\w-]{11})$/);
  return m ? m[1] : '';
}

// Links escritos no ERP: só http(s), e-mail e telefone
export function seguroUrl(u) {
  const s = String(u || '').trim();
  return /^(https?:|mailto:|tel:)/i.test(s) ? s : '';
}

export const parHTML = t => String(t || '').split(/\n{2,}|\r\n\r\n/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');

/* Download seguro de Blob com liberação de memória (URL.revokeObjectURL). */
export function baixarBlob(blob, nome) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* Remove chaves perigosas (__proto__, constructor, prototype) de JSON importado (anti-Prototype Pollution). */
export function sanitizarJson(val) {
  if (Array.isArray(val)) return val.map(sanitizarJson);
  if (!val || typeof val !== 'object') return val;
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = sanitizarJson(v);
  }
  return out;
}

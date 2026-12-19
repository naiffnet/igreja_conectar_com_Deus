/* Motor de impressão (etiquetas, listas, relatórios, certificados e atas). */
import { esc } from '../../../assets/js/shared/utils.js';
import { raizSite } from './filiais-state.js';

export const logoURL = () => `${raizSite()}assets/logo-320.png`;

export const cabecalho = (titulo, sub = '') => `<div class="cab"><img src="${logoURL()}" alt="">
  <div><h1>${esc(titulo)}</h1><p class="sub" style="margin:0">Igreja Conectar com Deus · Eldorado do Sul – RS${sub ? ' · ' + esc(sub) : ''}</p></div></div>`;

export const assinaturas = (...quem) => `<div class="ass">${quem.map(q => `<div>${q}</div>`).join('')}</div>`;

export const CSS_CERT = `@page{size:A4 landscape;margin:12mm} body{margin:0}
  .cert{border:3px solid #18a39b;outline:1px solid #18a39b;outline-offset:-10px;padding:16mm 20mm;min-height:150mm;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4mm;box-sizing:border-box;page-break-after:always}
  .cert img{height:24mm} .cert h1{font-size:30px;letter-spacing:4px;color:#127c76;margin:0} .cert .nome{font-size:28px;font-weight:700;border-bottom:1px solid #999;padding:0 12mm 2mm}
  .cert p{font-size:15px;max-width:200mm;line-height:1.6;margin:0} .cert .ass{width:100%;max-width:220mm;margin-top:12mm} .cert small{color:#777}`;

export const CSS_CARTA = `.carta p{font-size:14px;line-height:1.8;text-align:justify} .carta .num{text-align:right;color:#5d6b70}`;

export function imprimir(titulo, corpo, css = '') {
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) return alert('O navegador bloqueou a janela de impressão. Permita pop-ups para este site.');
  w.document.open();
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; style-src 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'">
    <title>${esc(titulo)}</title><style>
    body{font-family:Poppins,Arial,sans-serif;color:#1d2528;margin:24px;font-size:13px}
    h1{font-size:18px;margin:0 0 4px} h2{font-size:14px;margin:18px 0 6px} .sub{color:#5d6b70;margin:0 0 14px}
    table{width:100%;border-collapse:collapse;margin:6px 0} th,td{border:1px solid #cfd8d8;padding:5px 7px;text-align:left}
    th{background:#eef4f4;font-size:11px;text-transform:uppercase} td.v,th.v{text-align:right} tfoot td{font-weight:700;background:#f6f9f9}
    .cab{display:flex;align-items:center;gap:12px;border-bottom:2px solid #18a39b;padding-bottom:10px;margin-bottom:12px}
    .cab img{height:46px} .ass{display:flex;gap:40px;margin-top:48px} .ass div{flex:1;border-top:1px solid #333;padding-top:4px;text-align:center;font-size:11px}
    @media print{body{margin:10mm} .np{display:none}} ${css}</style></head><body>
    <p class="np"><button type="button" data-print>🖨 Imprimir / salvar PDF</button></p>${corpo}</body></html>`);
  w.document.close();
  w.document.querySelector('[data-print]')?.addEventListener('click', () => w.print());
  w.focus();
  setTimeout(() => w.print(), 400);
}

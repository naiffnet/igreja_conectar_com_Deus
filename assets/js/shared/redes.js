/* Redes sociais, cultos fixos e status de transmissão (compartilhado entre site e ERP). */
import { esc, seguroUrl } from './utils.js';

export const CANAL_YT_SEDE = 'https://www.youtube.com/@igrejaconectarcomdeus-eldo3079';
export const FACEBOOK_SEDE = 'https://www.facebook.com/conectar.oficial';
export const ZAP_SEDE = '51986110176';

export const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const DIA_IDX = { domingo: 0, segunda: 1, terca: 2, 'terça': 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6, 'sábado': 6 };
const DIA_CURTO = { domingo: 'Dom', segunda: 'Seg', terca: 'Ter', 'terça': 'Ter', quarta: 'Qua', quinta: 'Qui', sexta: 'Sex', sabado: 'Sáb', 'sábado': 'Sáb' };
const DIA_RX = /^\s*(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)(?:-feira)?\s*[,·-]?\s*(\d{1,2})\s*[:h]\s*(\d{2})?\s*[-–·,]?\s*(.*)$/i;

export const TRANSMISSOES_SEDE = [
  { dia: 0, hora: '19:00', nome: 'Culto Céus e Terra', duracao: 120 },
  { dia: 3, hora: '20:00', nome: 'Culto Aviva-nos', duracao: 120 }
];

export const REDES_SVG = {
  youtube: 'M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15V9l5.8 3-5.8 3z',
  facebook: 'M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z',
  instagram: 'M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 4.9a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8zm0 8.1a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4zm5.1-9.4a1.1 1.1 0 1 0 0 2.3 1.1 1.1 0 0 0 0-2.3z',
  tiktok: 'M16.6 2h-3.4v13.4a3 3 0 1 1-2.6-3V9a6.4 6.4 0 1 0 6 6.4V8.6a7.7 7.7 0 0 0 4.5 1.4V6.6A4.5 4.5 0 0 1 16.6 2z',
  outraRede: 'M10.6 13.4a1 1 0 0 1 0-1.4l3.4-3.4a1 1 0 1 1 1.4 1.4L12 13.4a1 1 0 0 1-1.4 0zM8.5 19.6a4.5 4.5 0 0 1-3.2-7.7l2.1-2.1a1 1 0 0 1 1.4 1.4l-2.1 2.1a2.5 2.5 0 0 0 3.5 3.5l2.1-2.1a1 1 0 0 1 1.4 1.4l-2.1 2.1a4.5 4.5 0 0 1-3.1 1.4zm7.4-5.2a1 1 0 0 1-.7-1.7l2.1-2.1a2.5 2.5 0 0 0-3.5-3.5l-2.1 2.1a1 1 0 1 1-1.4-1.4l2.1-2.1a4.5 4.5 0 0 1 6.4 6.4l-2.1 2.1a1 1 0 0 1-.8.2z'
};

export const REDES = [
  { k: 'youtube', nome: 'YouTube', cls: 'rede-yt', ic: '▶', cor: '#e62117' },
  { k: 'facebook', nome: 'Facebook', cls: 'rede-fb', ic: 'f', cor: '#1877f2' },
  { k: 'instagram', nome: 'Instagram', cls: 'rede-ig', ic: '◎', cor: '#d62976', base: 'https://www.instagram.com/' },
  { k: 'tiktok', nome: 'TikTok', cls: 'rede-tt', ic: '♪', cor: '#111', base: 'https://www.tiktok.com/@' },
  { k: 'outraRede', nome: 'Outra rede', cls: 'rede-outra', ic: '🔗', cor: '#14857c' }
];

export function linkRede(r, v) {
  const s = String(v || '').trim();
  if (!s) return '';
  const bruto = /^https?:\/\//i.test(s) ? s : (r.base ? r.base + s.replace(/^@/, '') : 'https://' + s.replace(/^\/+/, ''));
  return seguroUrl(bruto);
}

export function redesDe(f) {
  const live = f.transmissao || (f.youtube ? 'YouTube' : f.facebook ? 'Facebook' : '');
  return REDES
    .map(r => ({
      ...r,
      nome: r.k === 'outraRede' ? (f.outraRedeNome || r.nome) : r.nome,
      url: linkRede(r, f[r.k]),
      live: live === r.nome || (r.k === 'outraRede' && live === 'Outra rede')
    }))
    .filter(r => r.url);
}

export const botaoRede = r =>
  `<a class="rede ${r.cls}" href="${esc(r.url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${REDES_SVG[r.k]}"/></svg>${esc(r.nome)}</a>`;

export function urlLive(f, r) {
  return seguroUrl(f.linkLive)
    || (r && r.k === 'youtube' && !/watch\?v=|youtu\.be\//.test(r.url) ? r.url.replace(/\/+$/, '') + '/live' : r ? r.url : '');
}

/* "Domingo 19:00 Culto Céus e Terra" → { ok: [{ dia, hora, nome }], ruins: [...] } */
export function lerCultosDetalhado(txt) {
  const ok = [];
  const ruins = [];
  for (const l of String(txt || '').split('\n').map(s => s.trim()).filter(Boolean)) {
    const m = l.match(DIA_RX);
    if (!m) { ruins.push(l); continue; }
    ok.push({ dia: DIA_IDX[m[1].toLowerCase()], hora: `${m[2].padStart(2, '0')}:${m[3] || '00'}`, nome: m[4].trim() || 'Culto' });
  }
  return { ok, ruins };
}

export const lerCultos = txt => lerCultosDetalhado(txt).ok;

export function formatarCultosResumo(txt) {
  return String(txt || '').split('\n')
    .map(l => l.match(/^\s*(\S+?)(?:-feira)?\s+(\d{1,2})\s*[:h]\s*(\d{2})?/i))
    .filter(m => m && DIA_CURTO[m[1].toLowerCase()])
    .map(m => `${DIA_CURTO[m[1].toLowerCase()]} ${+m[2]}h${m[3] && m[3] !== '00' ? m[3] : ''}`)
    .join(' · ');
}

export function statusAoVivo(transmissoes, agora = new Date()) {
  const quando = (t, dias) => {
    const [h, m] = t.hora.split(':').map(Number);
    const d = new Date(agora);
    d.setDate(d.getDate() + dias);
    d.setHours(h, m, 0, 0);
    return d;
  };
  for (const t of transmissoes) {
    if (t.hora && t.dia === agora.getDay()) {
      const ini = quando(t, 0);
      const fim = new Date(ini.getTime() + (t.duracao || 120) * 60000);
      if (agora >= new Date(ini.getTime() - 10 * 60000) && agora < fim) {
        return { aoVivo: true, t, comecou: agora >= ini };
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const dia = (agora.getDay() + i) % 7;
    const t = transmissoes.find(x => x.dia === dia && (!x.hora || i > 0 || quando(x, 0) > agora));
    if (t) return { aoVivo: false, t, emDias: i, data: t.hora ? quando(t, i) : null };
  }
  return null;
}

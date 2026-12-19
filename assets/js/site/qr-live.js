/* Controlador da página qr-live.html (geração de QR Codes e faixas PNG para transmissão). */
import { qrMatriz, qrDesenhar } from './qr.js';
import { copiarTexto } from '../shared/dialog.js';

const QRS = [
  { id: 'conecte', hash: '#conecte-online', titulo: 'Conecte-se', faixa: 'Está em casa? Conecte-se com a gente', sub: 'Aponte a câmera do celular' },
  { id: 'oracao', hash: '#pedir-oracao-online', titulo: 'Pedido de oração', faixa: 'Quer que a gente ore por você?', sub: 'Aponte a câmera e envie o seu pedido' }
];

const baseInicial = new URL('./', location.href).href;
const baseInput = document.getElementById('base');
if (baseInput) baseInput.value = baseInicial;

function criarFaixa(qrCanvas, q) {
  const c = document.createElement('canvas');
  const W = 900, H = 300;
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.roundRect(0, 0, W, H, 28);
  g.fill();
  g.fillStyle = '#18a39b';
  g.fillRect(0, H - 14, W, 14);
  g.imageSmoothingEnabled = false;
  g.drawImage(qrCanvas, 20, 20, 250, 250);

  const caber = (t, peso, tam, y, cor) => {
    g.fillStyle = cor;
    do { g.font = `${peso} ${tam}px Poppins, Arial, sans-serif`; tam -= 2; } while (g.measureText(t).width > W - 330 && tam > 14);
    g.fillText(t, 300, y);
  };
  const linhas = q.faixa.split(/(?<=\?)\s+/);
  linhas.forEach((t, i) => caber(t, 700, 40, 100 + i * 50, '#1d2528'));
  caber('📱 ' + q.sub, 600, 28, 100 + linhas.length * 50 + 20, '#0f7f78');
  g.fillStyle = '#5d6b70';
  g.font = '400 22px Poppins, Arial, sans-serif';
  g.fillText('Igreja Conectar com Deus · Eldorado do Sul', 300, 255);
  return c;
}

const baixarCanvas = (canvas, nome) => Object.assign(document.createElement('a'), {
  href: canvas.toDataURL('image/png'),
  download: nome
}).click();

function gerar() {
  let base = (baseInput?.value || '').trim() || baseInicial;
  if (!/^https?:\/\//.test(base)) base = 'https://' + base;
  if (!base.endsWith('/') && !/\.html?$/.test(base)) base += '/';
  const aviso = document.getElementById('aviso-local');
  if (aviso) aviso.hidden = !/\/\/(localhost|127\.|\[::1\])/.test(base);

  const grade = document.getElementById('grade');
  if (!grade) return;
  grade.replaceChildren();

  QRS.forEach(q => {
    const url = base + q.hash;
    const m = qrMatriz(url);
    const cv = qrDesenhar(document.createElement('canvas'), m, { modulo: 12, margem: 4 });
    const card = document.createElement('section');
    card.className = 'qr-card';

    const h2 = document.createElement('h2');
    h2.textContent = q.titulo;
    const code = document.createElement('code');
    code.textContent = url;
    const ac = document.createElement('div');
    ac.className = 'acoes';
    const rot = document.createElement('p');
    rot.className = 'qr-faixa-rot';
    rot.textContent = 'Faixa para a live:';

    const fx = criarFaixa(cv, q);
    const img = Object.assign(new Image(), {
      src: fx.toDataURL('image/png'),
      className: 'faixa',
      alt: 'Prévia da faixa: ' + q.faixa
    });

    [
      ['⬇ QR Code (PNG)', () => baixarCanvas(cv, `qr-${q.id}.png`)],
      ['⬇ Faixa para a live', () => baixarCanvas(fx, `faixa-${q.id}.png`)],
      ['📋 Copiar link', e => copiarTexto(url, e.currentTarget, { rotuloPadrao: '📋 Copiar link', rotuloOk: 'Link copiado ✓' })]
    ].forEach(([t, fn], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-sm' + (i ? ' btn-volta' : '');
      b.textContent = t;
      b.addEventListener('click', fn);
      ac.appendChild(b);
    });

    card.append(h2, cv, code, ac, rot, img);
    grade.appendChild(card);
  });
}

document.getElementById('gerar')?.addEventListener('click', gerar);
(document.fonts?.ready || Promise.resolve()).then(gerar);

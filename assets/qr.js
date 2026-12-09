/* Gerador de QR Code (ISO/IEC 18004), sem dependências.
   Modo byte (UTF-8), correção de erro nível M (~15%), versões 1 a 10 (até ~210 caracteres).
   Uso: const m = qrMatriz('https://...');  // m[y][x] = true (escuro)
        qrDesenhar(canvas, m, { modulo: 10, margem: 4 }); */
(function () {
  // Nível M. Por versão: [codewords de correção por bloco, [qtd blocos, dados por bloco], ...]
  const ECC_M = [null,
    [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]],
    [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]];
  const ALINHAMENTO = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

  /* Aritmética em GF(256), polinômio 0x11D */
  function gfMul(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; }
    return z;
  }
  function rsDivisor(grau) {
    const r = new Array(grau).fill(0); r[grau - 1] = 1;
    let raiz = 1;
    for (let i = 0; i < grau; i++) {
      for (let j = 0; j < grau; j++) { r[j] = gfMul(r[j], raiz); if (j + 1 < grau) r[j] ^= r[j + 1]; }
      raiz = gfMul(raiz, 0x02);
    }
    return r;
  }
  function rsResto(dados, divisor) {
    const r = new Array(divisor.length).fill(0);
    for (const b of dados) {
      const f = b ^ r.shift(); r.push(0);
      divisor.forEach((c, i) => { r[i] ^= gfMul(c, f); });
    }
    return r;
  }
  const dadosPorVersao = v => ECC_M[v].slice(1).reduce((s, [n, d]) => s + n * d, 0);

  function codificar(texto) {
    const bytes = Array.from(new TextEncoder().encode(texto));
    let v = 1;
    for (; v <= 10; v++) if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= dadosPorVersao(v) * 8) break;
    if (v > 10) throw new Error('Texto longo demais para o QR Code (máx. ~210 caracteres).');
    const bits = [], add = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    add(0b0100, 4); add(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => add(b, 8));
    const cap = dadosPorVersao(v) * 8;
    add(0, Math.min(4, cap - bits.length));
    add(0, (8 - bits.length % 8) % 8);
    const dados = [];
    for (let i = 0; i < bits.length; i += 8) dados.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    for (let p = 0xEC; dados.length < cap / 8; p ^= 0xEC ^ 0x11) dados.push(p);
    // divide em blocos, calcula a correção e intercala
    const [ec, ...grupos] = ECC_M[v], div = rsDivisor(ec), blocos = [];
    let k = 0;
    grupos.forEach(([n, d]) => { for (let i = 0; i < n; i++) { const b = dados.slice(k, k += d); blocos.push({ d: b, e: rsResto(b, div) }); } });
    const fim = [], maxD = Math.max(...blocos.map(b => b.d.length));
    for (let i = 0; i < maxD; i++) blocos.forEach(b => { if (i < b.d.length) fim.push(b.d[i]); });
    for (let i = 0; i < ec; i++) blocos.forEach(b => fim.push(b.e[i]));
    return { v, codewords: fim };
  }

  const MASCARAS = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
    (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0];

  function montar(v, codewords, mascara) {
    const n = v * 4 + 17;
    const m = Array.from({ length: n }, () => new Array(n).fill(false));
    const fn = Array.from({ length: n }, () => new Array(n).fill(false));
    const set = (x, y, escuro) => { m[y][x] = escuro; fn[y][x] = true; };
    // padrões de tempo
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    // localizadores (com separador)
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(([cx, cy]) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
        if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4);
      }
    });
    // alinhamento
    const al = ALINHAMENTO[v], u = al.length - 1;
    al.forEach((a, i) => al.forEach((b, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === u) || (i === u && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    // informação de formato (nível M = 00) e módulo escuro
    const fmt = (() => { const d = (0 << 3) | mascara; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); return ((d << 10) | r) ^ 0x5412; })();
    const bit = (val, i) => ((val >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) set(8, i, bit(fmt, i));
    set(8, 7, bit(fmt, 6)); set(8, 8, bit(fmt, 7)); set(7, 8, bit(fmt, 8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(fmt, i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(fmt, i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(fmt, i));
    set(8, n - 8, true);
    // informação de versão (7+)
    if (v >= 7) {
      let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const vb = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, b = Math.floor(i / 3); set(a, b, bit(vb, i)); set(b, a, bit(vb, i)); }
    }
    // dados em zigue-zague, de baixo para cima, de duas em duas colunas
    let i = 0;
    for (let dir = n - 1; dir >= 1; dir -= 2) {
      if (dir === 6) dir = 5;
      for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
        const x = dir - j, sobe = ((dir + 1) & 2) === 0, y = sobe ? n - 1 - vert : vert;
        if (!fn[y][x] && i < codewords.length * 8) { m[y][x] = bit(codewords[i >>> 3], 7 - (i & 7)); i++; }
      }
    }
    const mk = MASCARAS[mascara];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y][x] && mk(x, y)) m[y][x] = !m[y][x];
    return { m, fn };
  }

  /* Penalidade (regras 1 a 4 da norma), para escolher a máscara mais fácil de ler */
  function penalidade(m) {
    const n = m.length; let p = 0;
    const linha = get => {
      for (let a = 0; a < n; a++) {
        let run = 1;
        for (let b = 1; b <= n; b++) {
          if (b < n && get(a, b) === get(a, b - 1)) run++;
          else { if (run >= 5) p += run - 2; run = 1; }
        }
        for (let b = 0; b + 10 < n; b++) {
          const s = Array.from({ length: 11 }, (_, k) => get(a, b + k) ? 1 : 0).join('');
          if (s === '10111010000' || s === '00001011101') p += 40;
        }
      }
    };
    linha((a, b) => m[a][b]); linha((a, b) => m[b][a]);
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
    const escuros = m.flat().filter(Boolean).length;
    p += Math.floor(Math.abs(escuros * 20 - n * n * 10) / (n * n)) * 10;
    return p;
  }

  window.qrMatriz = function (texto) {
    const { v, codewords } = codificar(texto);
    let melhor = null;
    for (let k = 0; k < 8; k++) { const r = montar(v, codewords, k), p = penalidade(r.m); if (!melhor || p < melhor.p) melhor = { ...r, p, k }; }
    const m = melhor.m; m.versao = v; m.mascara = melhor.k; m.funcao = melhor.fn; m.codewords = codewords;
    return m;
  };
  window.qrDesenhar = function (canvas, m, { modulo = 10, margem = 4, cor = '#111', fundo = '#fff' } = {}) {
    const n = m.length, t = (n + margem * 2) * modulo;
    canvas.width = canvas.height = t;
    const c = canvas.getContext('2d');
    c.fillStyle = fundo; c.fillRect(0, 0, t, t); c.fillStyle = cor;
    m.forEach((l, y) => l.forEach((d, x) => { if (d) c.fillRect((x + margem) * modulo, (y + margem) * modulo, modulo, modulo); }));
    return canvas;
  };
  window.__qrInterno = { codificar, montar, MASCARAS, rsDivisor, rsResto, gfMul, ECC_M };
})();

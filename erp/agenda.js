/* =========================================================
   Agenda: calendário da igreja e compromissos
   O calendário não tem dados próprios: junta, na hora, tudo o que já tem data
   nos outros módulos. Cada perfil só vê o que vem dos módulos liberados para ele.
   ========================================================= */

const AGENDA_TIPOS = {
  culto:       { nome: 'Cultos',            cor: '#18a39b' },
  evento:      { nome: 'Eventos',           cor: '#1f8fe5' },
  compromisso: { nome: 'Compromissos',      cor: '#7a5af5' },
  gc:          { nome: 'GCs',               cor: '#f08c2e' },
  escola:      { nome: 'Escola',            cor: '#0f7f78' },
  expedicao:   { nome: 'Expedição',         cor: '#c2410c' },
  escala:      { nome: 'Escalas',           cor: '#64748b' },
  oficial:     { nome: 'Atas e assembleias', cor: '#334155' },
  aniversario: { nome: 'Aniversários',      cor: '#db2777' }
};
const COMPROMISSO_REPETE = ['Não se repete', 'Toda semana', 'A cada 15 dias', 'Todo mês'];
const compromissoOculto = r => r.para === 'Só o pastor' && perfil !== 'pastor';

const diaSemana = iso => new Date(iso + 'T12:00').getDay();
function* diasDoPeriodo(ini, fim) { for (let d = ini; d <= fim; d = addDias(d, 1)) yield d; }

/* Datas em que um compromisso acontece dentro do período (com as repetições). */
function datasCompromisso(c, ini, fim) {
  if (!c.data) return [];
  const rep = c.repete || 'Não se repete', ate = c.ate && c.ate < fim ? c.ate : fim, out = [];
  if (rep === 'Não se repete') return c.data >= ini && c.data <= fim ? [c.data] : [];
  if (rep === 'Todo mês') {
    const dia = +c.data.slice(8);
    for (let [y, m] = c.data.slice(0, 7).split('-').map(Number); ; m++) {
      if (m > 12) { m = 1; y++; }
      const ult = new Date(y, m, 0).getDate();
      if (dia > ult) continue;   // dia 31 em mês de 30 dias: pula
      const d = `${y}-${String(m).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
      if (d > ate) break;
      if (d >= ini) out.push(d);
    }
    return out;
  }
  const passo = rep === 'Toda semana' ? 7 : 14;
  let d = c.data;
  if (d < ini) d = addDias(d, Math.ceil(diasEntre(d, ini) / passo) * passo);
  for (; d <= ate; d = addDias(d, passo)) out.push(d);
  return out;
}

/* Todos os itens da agenda entre duas datas ISO (inclusive). */
function agendaItens(ini, fim) {
  const it = [], add = (tipo, data, hora, titulo, link, det = '') => it.push({ tipo, data, hora: hora || '', titulo, link, det });
  const ativo = r => r.status !== 'Inativo';

  // Cultos fixos (horários do site) e o registro de cada culto
  for (const d of diasDoPeriodo(ini, fim)) {
    const w = diaSemana(d);
    if (w === 0) add('culto', d, '19:00', 'Culto Céus e Terra' + (+d.slice(8) <= 7 ? ' · Santa Ceia' : ''), pode('cultos') ? 'cultos' : '');
    if (w === 3) add('culto', d, '20:00', 'Culto Aviva-nos', pode('cultos') ? 'cultos' : '');
  }
  if (pode('cultos')) tabela('cultos').filter(c => c.data >= ini && c.data <= fim && /especial|Batismo/i.test(c.tipo || ''))
    .forEach(c => add('culto', c.data, '', c.tipo + (c.tema ? ' – ' + c.tema : ''), 'cultos'));

  if (pode('eventos')) tabela('eventos').filter(e => e.data >= ini && e.data <= fim && e.status !== 'Cancelado')
    .forEach(e => add('evento', e.data, e.hora, e.titulo, 'eventos', [e.local, e.status].filter(Boolean).join(' · ')));

  if (pode('compromissos')) tabela('compromissos').filter(c => !compromissoOculto(c)).forEach(c => {
    const quem = c.para === 'Um ministério' ? nomeDe('ministerios', c.ministerio) : c.para;
    datasCompromisso(c, ini, fim).forEach(d => add('compromisso', d, c.hora, c.titulo, 'compromissos',
      [c.horaFim ? 'até ' + c.horaFim : '', c.local, quem].filter(Boolean).join(' · ')));
  });

  if (pode('gcs')) tabela('gcs').filter(g => g.status !== 'Inativo' && DIAS.includes(g.dia)).forEach(g => {
    for (const d of diasDoPeriodo(ini, fim)) if (DIAS[diaSemana(d)] === g.dia)
      add('gc', d, g.horario, 'GC ' + g.nome, 'gcs', g.bairro || '');
  });

  if (pode('turmas')) tabela('turmas').filter(t => t.status !== 'Concluída' && DIAS.includes(t.dia)).forEach(t => {
    for (const d of diasDoPeriodo(t.inicio && t.inicio > ini ? t.inicio : ini, fim)) if (DIAS[diaSemana(d)] === t.dia)
      add('escola', d, t.horario, 'Escola – ' + (t.modulo || '').split(' –')[0], 'turmas', nomeDe('pessoas', t.professor));
  });

  if (pode('expEncontros')) tabela('expEncontros').filter(e => e.data >= ini && e.data <= fim)
    .forEach(e => add('expedicao', e.data, '', 'Expedição' + (e.tema ? ' – ' + e.tema : ''), 'expEncontros'));

  if (pode('escalas')) {
    const grupos = {};
    tabela('escalas').filter(e => e.data >= ini && e.data <= fim).forEach(e => {
      const k = e.data + '|' + (e.culto || ''); (grupos[k] ||= []).push(e);
    });
    Object.entries(grupos).forEach(([k, l]) => {
      const [d, culto] = k.split('|'), pend = l.filter(e => e.confirmado !== 'Confirmado').length;
      add('escala', d, '', `Escala ${culto ? '– ' + culto.split(' (')[0] : ''} (${l.length})`, 'escalas', pend ? `${pend} sem confirmar` : 'todos confirmados');
    });
  }

  if (pode('atas')) tabela('atas').filter(a => a.data >= ini && a.data <= fim)
    .forEach(a => add('oficial', a.data, a.hora, a.tipo || 'Reunião oficial', 'atas', a.status || ''));

  if (pode('pessoas')) tabela('pessoas').filter(p => p.nascimento && ativo(p)).forEach(p => {
    for (let y = +ini.slice(0, 4); y <= +fim.slice(0, 4); y++) {
      const d = y + p.nascimento.slice(4);
      if (d >= ini && d <= fim) add('aniversario', d, '', '🎂 ' + p.nome, 'pessoas', `${y - +p.nascimento.slice(0, 4)} anos`);
    }
  });

  return it.sort((a, b) => a.data.localeCompare(b.data) || (a.hora || '99').localeCompare(b.hora || '99'));
}

/* ---------- Tela do calendário ---------- */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function calEstado() {
  return estado.calendario ||= { ref: hojeISO(), modo: matchMedia('(max-width:700px)').matches ? 'semana' : 'mes', ocultos: [] };
}
function inicioSemana(iso) { return addDias(iso, -diaSemana(iso)); }

function renderCalendario() {
  const st = calEstado(), hoje = hojeISO();
  let ini, fim, titulo;
  if (st.modo === 'mes') {
    const p = st.ref.slice(0, 7) + '-01', [y, m] = p.split('-').map(Number);
    ini = inicioSemana(p);
    fim = addDias(inicioSemana(`${y}-${String(m).padStart(2, '0')}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`), 6);
    titulo = `${MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} de ${y}`;
  } else {
    ini = inicioSemana(st.ref); fim = addDias(ini, 6);
    titulo = `${dataBR(ini).slice(0, 5)} a ${dataBR(fim)}`;
  }
  const todos = agendaItens(ini, fim);
  const presentes = Object.keys(AGENDA_TIPOS).filter(t => todos.some(i => i.tipo === t));
  const itens = todos.filter(i => !st.ocultos.includes(i.tipo));
  const porDia = {}; itens.forEach(i => (porDia[i.data] ||= []).push(i));

  const chip = t => `<button type="button" class="cal-chip ${st.ocultos.includes(t) ? 'off' : ''}" style="--c:${AGENDA_TIPOS[t].cor}" onclick="calFiltro('${t}')">${AGENDA_TIPOS[t].nome}</button>`;
  const item = (i, curto) => `<${i.link ? `a href="#${i.link}"` : 'span'} class="cal-item" style="--c:${AGENDA_TIPOS[i.tipo].cor}" title="${esc([i.hora, i.titulo, i.det].filter(Boolean).join(' · '))}">
      ${i.hora ? `<b>${i.hora}</b> ` : ''}${esc(i.titulo)}${!curto && i.det ? `<small>${esc(i.det)}</small>` : ''}</${i.link ? 'a' : 'span'}>`;

  let corpo;
  if (st.modo === 'mes') {
    const mes = st.ref.slice(0, 7), MAX = 4;
    corpo = `<div class="cal-mes">${DIAS.map(d => `<div class="cal-cab">${d.slice(0, 3)}</div>`).join('')}
      ${[...diasDoPeriodo(ini, fim)].map(d => { const l = porDia[d] || [];
        return `<div class="cal-dia ${d.slice(0, 7) !== mes ? 'fora' : ''} ${d === hoje ? 'hoje' : ''}">
          <button type="button" class="cal-num" onclick="calDia('${d}')" title="Ver a semana">${+d.slice(8)}</button>
          ${l.slice(0, MAX).map(i => item(i, true)).join('')}
          ${l.length > MAX ? `<button type="button" class="cal-mais" onclick="calDia('${d}')">+${l.length - MAX} mais</button>` : ''}</div>`; }).join('')}</div>`;
  } else {
    corpo = `<div class="cal-semana">${[...diasDoPeriodo(ini, fim)].map(d => { const l = porDia[d] || [];
      return `<div class="cal-linha ${d === hoje ? 'hoje' : ''}"><div class="cal-data"><b>${+d.slice(8)}</b><small>${DIAS[diaSemana(d)]}</small></div>
        <div class="cal-lista">${l.length ? l.map(i => item(i, false)).join('') : '<span class="cal-vazio">—</span>'}</div></div>`; }).join('')}</div>`;
  }

  $('#conteudo').innerHTML = `<p class="desc-mod">Tudo o que tem data na igreja, num lugar só: cultos, eventos, compromissos, GCs, aulas da Escola, Expedição, escalas, reuniões oficiais e aniversários. Clique num item para abrir o cadastro dele.</p>
    <div class="cal-barra">
      <div class="cal-nav"><button class="btn peq sec" onclick="calIr(-1)" aria-label="Anterior">‹</button>
        <button class="btn peq sec" onclick="calHoje()">Hoje</button>
        <button class="btn peq sec" onclick="calIr(1)" aria-label="Próximo">›</button>
        <h3>${titulo}</h3></div>
      <div class="cal-nav"><button class="btn peq ${st.modo === 'mes' ? '' : 'sec'}" onclick="calModo('mes')">Mês</button>
        <button class="btn peq ${st.modo === 'semana' ? '' : 'sec'}" onclick="calModo('semana')">Semana</button>
        ${pode('compromissos') ? `<button class="btn peq" onclick="editar('compromissos')">+ Compromisso</button>` : ''}</div>
    </div>
    ${presentes.length ? `<div class="cal-chips">${presentes.map(chip).join('')}</div>` : ''}
    ${corpo}`;
}
function calIr(n) {
  const st = calEstado();
  if (st.modo === 'mes') { const [y, m] = st.ref.split('-').map(Number), t = new Date(y, m - 1 + n, 1);
    st.ref = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-01`; }
  else st.ref = addDias(st.ref, 7 * n);
  renderCalendario();
}
function calHoje() { calEstado().ref = hojeISO(); renderCalendario(); }
function calModo(m) { calEstado().modo = m; renderCalendario(); }
function calDia(d) { Object.assign(calEstado(), { ref: d, modo: 'semana' }); renderCalendario(); }
function calFiltro(t) { const o = calEstado().ocultos, i = o.indexOf(t); i < 0 ? o.push(t) : o.splice(i, 1); renderCalendario(); }

/* Validação do cadastro de compromissos */
function validarCompromisso(n) {
  if (n.para === 'Só o pastor' && perfil !== 'pastor') return { texto: 'Só o pastor pode marcar compromissos na agenda pessoal dele.' };
  if (n.para === 'Um ministério' && !n.ministerio) return { texto: 'Escolha o ministério.' };
  if (n.ate && n.ate < n.data) return { texto: 'A data "Repetir até" é anterior à data do compromisso.' };
  if (n.horaFim && n.hora && n.horaFim < n.hora) return { texto: 'O horário final é anterior ao inicial.' };
  return null;
}

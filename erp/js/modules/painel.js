/* Painel inicial do ERP: KPIs, cuidado pastoral, mensagens do dia, presença e agenda. */
import { hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, brl, dataBR, mesAtual, addDias } from '../../../assets/js/shared/utils.js';
import { $, store, ETAPAS, tabela, pode, nomeDe, pessoa, realizado } from '../core/state.js';
import { variasFiliais, filialPorId, filialAtual } from '../core/filiais-state.js';
import { corTag } from '../core/ui.js';
import { situacaoPrazo, prazoDe, tagPrazo, resumoCrm } from './visitantes.js';
import { alertasGc } from './gcs.js';
import { AGENDA_TIPOS, agendaItens } from './agenda.js';
import { painelRede, painelRedes } from './filiais.js';

const zapCom = (tel, txt) => `https://wa.me/55${String(tel).replace(/\D/g, '')}?text=${encodeURIComponent(txt)}`;
const assinatura = () => {
  const f = variasFiliais() ? filialPorId(filialAtual()) : null;
  return 'Igreja Conectar com Deus' + (f?.cidade ? ' · ' + f.cidade : '');
};

export function mensagensDoDia() {
  const hoje = hojeISO();
  const amanha = addDias(hoje, 1);
  const md = hoje.slice(5);
  const itens = [];
  const podeMsg = p => p?.telefone && p.aceitaMsg !== 'Não';
  tabela('pessoas').filter(p => (p.status === 'Ativo' || !p.status) && (p.nascimento || '').slice(5) === md && podeMsg(p)).forEach(p =>
    itens.push({
      ic: '🎂', nome: p.nome, motivo: 'Aniversário hoje', tel: p.telefone,
      txt: `Feliz aniversário, ${p.nome.split(' ')[0]}! 🎉 Que Deus te abençoe neste novo ano de vida, com saúde, paz e muita alegria. A igreja celebra com você! – ${assinatura()}`
    }));
  tabela('escalas').filter(e => e.data === amanha && e.confirmado !== 'Não pode').forEach(e => {
    const p = pessoa(e.pessoa);
    if (!podeMsg(p)) return;
    itens.push({
      ic: '📋', nome: p.nome, motivo: `Escala amanhã · ${nomeDe('ministerios', e.ministerio) || 'serviço'}${e.funcao ? ' (' + e.funcao + ')' : ''}`, tel: p.telefone,
      txt: `Oi, ${p.nome.split(' ')[0]}! Lembrete: amanhã (${dataBR(amanha)}) você está na escala de ${nomeDe('ministerios', e.ministerio) || 'serviço'}${e.funcao ? ' (' + e.funcao + ')' : ''}${e.culto ? ' no ' + e.culto : ''}. Obrigado por servir! 🙌 – ${assinatura()}`
    });
  });
  tabela('visitantes').filter(v => (v.etapa || ETAPAS[0]) === ETAPAS[0] && v.telefone && v.data >= addDias(hoje, -7)).forEach(v =>
    itens.push({
      ic: '👋', nome: v.nome, motivo: `Novo conectado (${v.origem || 'cadastro'}, ${dataBR(v.data)})`, tel: v.telefone,
      txt: `Olá, ${v.nome.split(' ')[0]}! 😊 Aqui é da ${assinatura()}. Que alegria ter você com a gente! Queria saber como você está e como podemos caminhar junto com você.`
    }));
  return itens;
}

export function painelMensagensDia() {
  const l = mensagensDoDia();
  if (!l.length) return '';
  return `<div class="painel"><h3>💬 Mensagens para hoje</h3>
    <ul class="lista-p">${l.slice(0, 12).map(i => `<li><span>${i.ic} ${esc(i.nome)}<br><small style="color:var(--muted)">${esc(i.motivo)}</small></span>
      <a class="btn peq" target="_blank" rel="noopener" href="${zapCom(i.tel, i.txt)}" title="${esc(i.txt)}" data-marcar-enviado>Enviar</a></li>`).join('')}</ul>
    ${l.length > 12 ? `<p class="desc-mod" style="margin:.4rem 0 0">E mais ${l.length - 12}.</p>` : ''}
    <p class="desc-mod" style="margin:.4rem 0 0">A mensagem já vem escrita; dá para mudar antes de enviar. Sai do seu WhatsApp, uma pessoa por vez.</p></div>`;
}

export function painelCuidado() {
  if (!pode('visitantes') && !pode('gcs')) return '';
  const atr = pode('visitantes')
    ? tabela('visitantes').filter(v => ['atrasado', 'hoje'].includes(situacaoPrazo(v).s)).toSorted((a, b) => prazoDe(a).localeCompare(prazoDe(b)))
    : [];
  const { ausentes, semGc } = pode('gcs') ? alertasGc() : { ausentes: [], semGc: [] };
  const itens = [
    ...atr.slice(0, 5).map(v => `<li><span>${esc(v.nome)}<br><small style="color:var(--muted)">Novo conectado · ${v.consolidador ? esc(nomeDe('pessoas', v.consolidador)) : 'sem consolidador'}</small></span>${tagPrazo(v)}</li>`),
    ...ausentes.slice(0, 5).map(a => `<li><span><button type="button" class="link" data-acao="ficha" data-id="${esc(a.p.id)}">${esc(a.p.nome)}</button><br><small style="color:var(--muted)">Faltou aos 3 últimos encontros · ${esc(a.g.nome)}</small></span><span class="tag vermelho">GC</span></li>`)
  ];
  return `<div class="painel ${itens.length ? 'atencao' : ''}"><h3>💛 Quem precisa de cuidado</h3>
    ${itens.length ? `<ul class="lista-p">${itens.join('')}</ul>` : '<p class="desc-mod">Nenhum contato atrasado e ninguém sumido dos GCs. 🙌</p>'}
    <p class="desc-mod" style="margin:.6rem 0 0">${pode('visitantes') ? '<a href="#visitantes">Abrir quadro de consolidação</a>' : ''}${pode('gcs') && semGc.length ? ` · <a href="#gcs">${semGc.length} pessoa(s) sem GC</a>` : ''}</p></div>`;
}

export function renderPainel() {
  const pessoas = tabela('pessoas');
  const mes = mesAtual();
  const mm = mes.slice(5);
  const membros = pessoas.filter(p => p.tipo === 'Membro' && p.status === 'Ativo').length;
  const visMes = tabela('visitantes').filter(v => (v.data || '').startsWith(mes)).length;
  const cultos = tabela('cultos').toSorted((a, b) => a.data.localeCompare(b.data)).slice(-8);
  const media = cultos.length ? Math.round(cultos.reduce((s, c) => s + (+c.adultos || 0) + (+c.criancas || 0), 0) / cultos.length) : 0;
  const fin = tabela('financeiro').filter(f => (f.data || '').startsWith(mes) && realizado(f));
  const ent = fin.filter(f => f.tipo === 'Entrada').reduce((s, f) => s + +f.valor, 0);
  const sai = fin.filter(f => f.tipo === 'Saída').reduce((s, f) => s + +f.valor, 0);
  const aniv = pessoas.filter(p => p.status !== 'Inativo' && (p.nascimento || '').slice(5, 7) === mm).toSorted((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));
  const orac = tabela('oracao').filter(o => o.status !== 'Respondido' && !store.MOD.oracao?.oculta?.(o));
  const novos = tabela('visitantes').toSorted((a, b) => (b.data || '').localeCompare(a.data || '')).slice(0, 6);
  const maxC = Math.max(1, ...cultos.map(c => (+c.adultos || 0) + (+c.criancas || 0)));
  const vFin = pode('financeiro');

  const h = new Date().getHours();
  const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const prox7 = agendaItens(hojeISO(), addDias(hojeISO(), 7)).filter(i => i.tipo !== 'escala').slice(0, 10);

  $('#conteudo').innerHTML = `
    <div class="boas-vindas">
      <div><b>${saud}!</b><p>Cada número deste painel é uma vida que Deus confiou à Conectar. Cuide de cada uma com carinho.</p></div>
    </div>
    ${painelRede()}
    <div class="kpis">
      <div class="kpi dest"><small>Membros ativos</small><b>${membros}</b></div>
      <div class="kpi"><small>Pessoas cadastradas</small><b>${pessoas.length}</b></div>
      <div class="kpi"><small>Novos conectados no mês</small><b>${visMes}</b></div>
      <div class="kpi"><small>Média por culto (últimos 8)</small><b>${media}</b></div>
      <div class="kpi"><small>GCs ativos</small><b>${tabela('gcs').filter(g => g.status !== 'Inativo').length}</b></div>
      ${vFin ? `<div class="kpi"><small>Saldo do mês</small><b style="color:${ent - sai >= 0 ? 'var(--verde)' : 'var(--vermelho)'}">${brl(ent - sai)}</b></div>` : ''}
    </div>
    <div class="paineis">
      ${painelCuidado()}
      ${pode('visitantes') ? (() => {
        const crm = resumoCrm();
        return `<div class="painel"><h3>🎯 CRM de Vidas (Pré e Pós-Conversão)</h3>
          <ul class="lista-p">
            <li><span>🌱 Pré-Conversão (Visitantes / Evangelismo)</span><b style="color:var(--azul)">${crm.pre}</b></li>
            <li><span>✝️ Conversões (Decisões por Cristo)</span><b style="color:var(--verde)">${crm.pos} (${crm.taxa}%)</b></li>
            <li><span>🔥 Pós-Conversão (Em consolidação / GC / Escola)</span><b>${crm.emPosAtivo}</b></li>
            <li><span>🛡️ Retenção Pós-Conversão</span><b style="color:${crm.risco ? 'var(--vermelho)' : 'var(--verde)'}">${crm.risco ? crm.risco + ' precisam de contato' : 'Em dia'}</b></li>
          </ul>
          <p class="desc-mod" style="margin:.6rem 0 0"><a href="#visitantes">Abrir funil CRM completo</a></p></div>`;
      })() : ''}
      ${painelMensagensDia()}
      ${painelRedes()}
      <div class="painel"><h3>Presença nos cultos</h3>
        ${cultos.some(c => c.adultos || c.criancas) ? `<div class="barras">${cultos.map(c => {
          const t = (+c.adultos || 0) + (+c.criancas || 0);
          return `<div><em>${t}</em><i style="height:${t / maxC * 100}%"></i>${dataBR(c.data).slice(0, 5)}</div>`;
        }).join('')}</div>`
          : '<p class="desc-mod">Registre a contagem em <a href="#cultos">Cultos e Presença</a> para ver o gráfico.</p>'}
      </div>
      <div class="painel"><h3>🎂 Aniversariantes do mês</h3>
        ${aniv.length ? `<ul class="lista-p">${aniv.map(p => `<li><span>${esc(p.nome)}</span><b>${p.nascimento.slice(8)}/${mm}</b></li>`).join('')}</ul>` : '<p class="desc-mod">Nenhum aniversariante cadastrado neste mês.</p>'}
      </div>
      <div class="painel"><h3>✨ Novos conectados recentes</h3>
        ${novos.length ? `<ul class="lista-p">${novos.map(v => `<li><span>${esc(v.nome)}<br><small style="color:var(--muted)">${dataBR(v.data)} · ${esc(v.origem || '')}</small></span><span class="tag ${corTag(v.etapa)}">${esc(v.etapa)}</span></li>`).join('')}</ul>` : '<p class="desc-mod">Nenhum visitante ainda. Os cadastros feitos no site aparecem aqui.</p>'}
      </div>
      <div class="painel"><h3>🙏 Pedidos de oração em aberto</h3>
        ${orac.length ? `<ul class="lista-p">${orac.slice(0, 6).map(o => `<li><span>${esc(String(o.pedido).slice(0, 70))}</span><small>${dataBR(o.data)}</small></li>`).join('')}</ul>` : '<p class="desc-mod">Nenhum pedido em aberto.</p>'}
      </div>
      <div class="painel"><h3>📅 Próximos 7 dias</h3>
        ${prox7.length ? `<ul class="lista-p">${prox7.map(i => `<li><span><i class="cal-ponto" style="--c:${AGENDA_TIPOS[i.tipo].cor}"></i>${esc(i.titulo)}</span>
          <b>${dataBR(i.data).slice(0, 5)}${i.hora ? ' ' + i.hora : ''}</b></li>`).join('')}</ul>` : '<p class="desc-mod">Nada marcado para os próximos dias.</p>'}
        <p class="desc-mod" style="margin:.6rem 0 0"><a href="#calendario">Abrir o calendário</a></p>
      </div>
      ${vFin ? `<div class="painel"><h3>💰 Financeiro do mês</h3><ul class="lista-p">
        <li><span>Entradas</span><b style="color:var(--verde)">${brl(ent)}</b></li>
        <li><span>Saídas</span><b style="color:var(--vermelho)">${brl(sai)}</b></li>
        <li><span>Dízimos</span><b>${brl(fin.filter(f => f.categoria === 'Dízimo').reduce((s, f) => s + +f.valor, 0))}</b></li>
        <li><span>Ofertas</span><b>${brl(fin.filter(f => (f.categoria || '').startsWith('Oferta')).reduce((s, f) => s + +f.valor, 0))}</b></li></ul></div>` : ''}
    </div>`;
}

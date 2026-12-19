/* Registro central de módulos (MODULOS, MOD, MENU, RELACIONADOS, EXPEDICAO, ACERVO_ROTULO). */
import { MODULOS_ESCOLA, hojeISO } from '../../../assets/js/shared/dados.js';
import { esc, brl, dataBR, addDias } from '../../../assets/js/shared/utils.js';
import { store, DIAS, ETAPAS, ETAPA_CONVERSAO, faseCrmDe, PARENTESCO, tabela, nomeDe, linkZap, saldoConta, idadeDe } from '../core/state.js';
import { filialDe } from '../core/filiais-state.js';

import { renderPainel } from './painel.js';
import { renderAcervo } from './acervo.js';
import { responsaveisDa, membrosDa } from './familias.js';
import { renderAlertasGc } from './gcs.js';
import { renderTrilha, tagProximoPasso, validarMatricula } from './trilha.js';
import { renderTopoVisitantes, renderVisitantes, tagPrazo, tagFaseCrm, situacaoPrazo, emRiscoPosConversao } from './visitantes.js';
import { renderKids, CAMPOS_KID } from './kids.js';
import {
  EXP_NIVEIS, EXP_ESP_OPS, EXP_PRESENCA_MIN,
  expFrequencia, expProntoSubir, tagSubirNivel,
  pontosEquipe, validarExpedicionario, renderTopoExpedicao, renderRankingExp
} from './expedicao.js';
import { problemasEscala, validarEscala, renderTopoEscalas, botaoConfirmarEscala } from './escalas.js';
import { COMPROMISSO_REPETE, validarCompromisso, compromissoOculto, renderCalendario } from './agenda.js';
import { renderResumoFin, renderPagarReceber, renderRelatoriosFin } from './financeiro.js';
import { renderDocumentos, renderTopoAtas, validarAta } from './secretaria.js';
import { inscritosDe, nomeInscrito, foneInscrito, validarInscricao, lancarInscricaoFin, renderTopoInscricoes } from './eventos.js';
import { renderListas } from './listas.js';
import { TIPOS_SECAO, POSICOES_SECAO, ACOES_SECAO, periodoSecao, validarSecao, renderFotosSite } from './paginas.js';
import {
  validarFilial, aoSalvarFilial, bloqueioExcluirFilial, aoExcluirFilial,
  acoesFilial, botaoTransferir, renderHistorico, renderPaginaFilial
} from './filiais.js';
import { renderLgpd } from './lgpd.js';
import { renderConfig } from './config.js';

export function initRegistry() {
  const MODULOS = [
    { id: 'painel', nome: 'Painel', icone: '📊', custom: renderPainel },
    { id: 'acervo', nome: 'Acervo de Ensino', icone: '📘', custom: () => renderAcervo() },

    {
      id: 'pessoas', nome: 'Membros e Pessoas', icone: '👥',
      desc: 'Cadastro único de membros, congregados e visitantes frequentes.',
      filtro: 'tipo',
      campos: [
        { k: 'nome', l: 'Nome completo', req: 1, largo: 1 },
        { k: 'tipo', l: 'Tipo', t: 'select', op: ['Membro', 'Congregado', 'Visitante', 'Criança'] },
        { k: 'status', l: 'Status', t: 'select', op: ['Ativo', 'Inativo', 'Transferido', 'Falecido'] },
        { k: 'nascimento', l: 'Nascimento', t: 'date' },
        { k: 'sexo', l: 'Sexo', t: 'select', op: ['Feminino', 'Masculino'] },
        { k: 'telefone', l: 'WhatsApp', t: 'tel' },
        { k: 'email', l: 'E-mail', t: 'email' },
        { k: 'bairro', l: 'Bairro' },
        { k: 'familia', l: 'Família', t: 'select', ref: 'familias', vazio: 1 },
        { k: 'parentesco', l: 'Na família é', t: 'select', op: PARENTESCO, vazio: 1 },
        { k: 'estadoCivil', l: 'Estado civil', t: 'select', op: ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)'] },
        { k: 'dataConversao', l: 'Decisão por Cristo (conversão)', t: 'date' },
        { k: 'batizado', l: 'Batizado nas águas', t: 'select', op: ['Não', 'Sim'] },
        { k: 'dataBatismo', l: 'Data do batismo', t: 'date' },
        { k: 'membroDesde', l: 'Membro desde', t: 'date' },
        { k: 'admissao', l: 'Admitido(a) por', t: 'select', op: ['Batismo', 'Transferência', 'Aclamação (profissão de fé)', 'Fundador'], vazio: 1 },
        { k: 'igrejaAnterior', l: 'Igreja de origem (se transferência)' },
        { k: 'aceitaMsg', l: 'Aceita receber mensagens da igreja', t: 'select', op: ['Sim', 'Não'] },
        { k: 'gc', l: 'Grupo de Conexão', t: 'select', ref: 'gcs', vazio: 1 },
        { k: 'ministerios', l: 'Serve nos ministérios', t: 'multi', ref: 'ministerios', largo: 1 },
        { k: 'obs', l: 'Observações', t: 'textarea', largo: 1 }
      ],
      colunas: ['nome', 'tipo', 'telefone', 'familia', 'gc', '_passo', 'status'],
      calc: { _passo: r => tagProximoPasso(r) },
      rotulos: { _passo: 'Próximo passo' },
      acoesExtra: r => `<button type="button" class="btn peq" data-acao="ficha" data-id="${esc(r.id)}">Ficha</button>` + botaoTransferir(r)
    },

    {
      id: 'familias', nome: 'Famílias', icone: '👨‍👩‍👧',
      desc: 'Agrupe as pessoas da mesma casa. Para incluir alguém, abra o cadastro da pessoa (ou da criança no Kids) e escolha a família. Quem estiver marcado como Responsável ou Cônjuge pode buscar as crianças no Kids.',
      campos: [
        { k: 'nome', l: 'Nome da família', req: 1, ph: 'ex.: Família Souza' },
        { k: 'telefone', l: 'WhatsApp da casa', t: 'tel' },
        { k: 'bairro', l: 'Bairro' },
        { k: 'endereco', l: 'Endereço' },
        { k: 'obs', l: 'Observações', t: 'textarea', largo: 1 }
      ],
      colunas: ['nome', '_resp', '_qtd', 'bairro', 'telefone'],
      calc: {
        _resp: r => esc(responsaveisDa(r.id).map(p => p.nome).join(', ')) || '<span style="color:#b5c1c3">—</span>',
        _qtd: r => membrosDa(r.id).length
      },
      rotulos: { _resp: 'Responsáveis', _qtd: 'Pessoas' },
      acoesExtra: r => `<button type="button" class="btn peq sec" data-acao="ver-familia" data-id="${esc(r.id)}">Ver</button>`
    },

    {
      id: 'visitantes', nome: 'CRM · Pré e Pós-Conversão', icone: '✨',
      desc: 'CRM pastoral de vidas: a Pré-Conversão acompanha visitantes e contatos evangelísticos (1º contato em até 48h); a Conversão marca a decisão por Cristo; e o Pós-Conversão cuida da consolidação, integração no GC, Escola, Batismo e Membresia para que ninguém se perca.',
      filtro: 'etapa', topo: renderTopoVisitantes, custom: renderVisitantes,
      aoSalvar: n => {
        if (!n.prazo) n.prazo = addDias(n.data || hojeISO(), 2);
        if (/Aceitei Jesus|Reconciliação/i.test(n.interesse || '') || /Entreguei|voltando/i.test(n.momento || '')) {
          n.convertido = 'Sim';
          if (!n.dataConversao) n.dataConversao = n.data || hojeISO();
          if (!n.etapa || n.etapa === 'Novo contato') n.etapa = ETAPA_CONVERSAO;
        }
      },
      campos: [
        { k: 'nome', l: 'Nome', req: 1, largo: 1 },
        { k: 'telefone', l: 'WhatsApp', t: 'tel' },
        { k: 'bairro', l: 'Bairro' },
        { k: 'data', l: 'Data da 1ª visita / entrada', t: 'date', padrao: hojeISO },
        { k: 'origem', l: 'Canal de entrada (origem)', t: 'select', op: ['Culto', 'Site', 'GC', 'Evangelismo', 'Convite de membro', 'Redes sociais', 'Transmissão Online'] },
        { k: 'interesse', l: 'Interesse', t: 'select', op: ['Quero visitar um culto', 'Aceitei Jesus e quero acompanhamento', 'Quero participar de um GC', 'Quero me batizar', 'Reconciliação', 'Quero servir em um ministério'] },
        { k: 'participa', l: 'Participa', t: 'select', op: ['No templo, em Eldorado do Sul', 'Online, pelo YouTube ou Facebook', 'Em um GC, numa casa', 'Ainda não vim, quero conhecer'], vazio: 1 },
        { k: 'cidade', l: 'Cidade (se online)' },
        { k: 'momento', l: 'Momento da caminhada', t: 'select', op: ['É a minha primeira vez', 'Entreguei minha vida a Jesus', 'Estou voltando para Deus', 'Já venho há algum tempo', 'Sou de outra igreja, estou visitando'], vazio: 1 },
        { k: 'horario', l: 'Melhor horário para contato', t: 'select', op: ['Qualquer horário', 'Manhã', 'Tarde', 'Noite'], vazio: 1 },
        { k: 'convertido', l: 'Já tomou decisão por Cristo (Conversão)?', t: 'select', op: ['Não', 'Sim'] },
        { k: 'dataConversao', l: 'Data da conversão / decisão', t: 'date' },
        { k: 'tipoConversao', l: 'Tipo de decisão', t: 'select', op: ['Conversão (entregou a vida a Jesus)', 'Reconciliação (voltou para Jesus)'], vazio: 1 },
        { k: 'localConversao', l: 'Onde aconteceu a decisão', t: 'select', op: ['No Culto', 'No Grupo de Conexão (GC)', 'Transmissão Online / Live', 'Visita / Evangelismo pessoal', 'Evento / Retiro', 'Aconselhamento pastoral'], vazio: 1 },
        { k: 'consolidador', l: 'Consolidador responsável', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'prazo', l: 'Próximo follow-up até', t: 'date', padrao: () => addDias(hojeISO(), 2) },
        { k: 'etapa', l: 'Etapa do Funil CRM', t: 'select', op: ETAPAS },
        { k: 'obs', l: 'Anotações do acompanhamento', t: 'textarea', largo: 1 }
      ],
      colunas: ['data', 'nome', '_fase', 'telefone', 'origem', 'consolidador', '_prazo', 'etapa'],
      calc: { _fase: r => tagFaseCrm(r), _prazo: r => tagPrazo(r) },
      rotulos: { _fase: 'Fase CRM', _prazo: 'Próximo follow-up' },
      acoesExtra: r => `<button type="button" class="btn peq sec" data-acao="crm-timeline" data-id="${esc(r.id)}">Timeline</button> `
        + `<button type="button" class="btn peq" data-acao="registrar-contato" data-id="${esc(r.id)}">📞 Contato</button> `
        + (faseCrmDe(r) === 'pre' ? `<button type="button" class="btn peq sec" data-acao="registrar-conversao" data-id="${esc(r.id)}">✝️ Conversão</button> ` : '')
        + linkZap(r.telefone)
    },

    {
      id: 'ministerios', nome: 'Ministérios', icone: '🎯',
      desc: 'Os ministérios da Conectar, seus líderes e reuniões. O número de voluntários vem do cadastro de pessoas.',
      campos: [
        { k: 'nome', l: 'Nome', req: 1 },
        { k: 'icone', l: 'Ícone (emoji)' },
        { k: 'lider', l: 'Líder', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'vice', l: 'Vice-líder', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'reuniao', l: 'Reunião / ensaio' },
        { k: 'status', l: 'Status', t: 'select', op: ['Ativo', 'Em formação', 'Pausado'] },
        { k: 'desc', l: 'Propósito', t: 'textarea', largo: 1 }
      ],
      colunas: ['icone', 'nome', 'lider', 'vice', 'reuniao', '_voluntarios', 'status'],
      calc: { _voluntarios: r => tabela('pessoas').filter(p => (p.ministerios || []).includes(r.id)).length },
      rotulos: { _voluntarios: 'Voluntários' }
    },

    {
      id: 'escalas', nome: 'Escalas', icone: '🗓️',
      desc: 'Escala de voluntários por culto e ministério (louvor, mídia, recepção, kids, diaconia...). O sistema avisa quando a pessoa marcou que não pode naquela data ou já está escalada em outro lugar no mesmo dia.',
      filtro: 'ministerio', ordem: 'data', topo: renderTopoEscalas, validar: validarEscala,
      acoesExtra: r => botaoConfirmarEscala(r),
      campos: [
        { k: 'data', l: 'Data', t: 'date', req: 1, padrao: hojeISO },
        { k: 'culto', l: 'Culto / evento', t: 'select', op: ['Culto Céus e Terra (domingo)', 'Culto Aviva-nos (quarta)', 'Santa Ceia', 'Evento especial'] },
        { k: 'ministerio', l: 'Ministério', t: 'select', ref: 'ministerios' },
        { k: 'funcao', l: 'Função', ph: 'ex.: Vocal, Bateria, Projeção, Porta' },
        { k: 'pessoa', l: 'Voluntário', t: 'select', ref: 'pessoas', req: 1 },
        { k: 'confirmado', l: 'Confirmação', t: 'select', op: ['Pendente', 'Confirmado', 'Não pode'] }
      ],
      colunas: ['data', 'culto', 'ministerio', 'funcao', 'pessoa', 'confirmado', '_alerta'],
      calc: {
        _alerta: r => {
          const a = problemasEscala(r);
          return a.length ? `<span class="tag vermelho" title="${esc(a.join(' / '))}">⚠ ${a.length > 1 ? a.length + ' avisos' : (a[0].startsWith('Indisponível') ? 'indisponível' : 'conflito')}</span>` : '';
        }
      },
      rotulos: { _alerta: 'Aviso' }
    },

    {
      id: 'bloqueios', nome: 'Indisponibilidades', icone: '🚫',
      desc: 'Datas em que o voluntário avisou que não pode servir (viagem, trabalho, saúde). A escala avisa antes de colocar a pessoa nessas datas.',
      ordem: 'de',
      campos: [
        { k: 'pessoa', l: 'Voluntário', t: 'select', ref: 'pessoas', req: 1 },
        { k: 'de', l: 'De', t: 'date', req: 1, padrao: hojeISO },
        { k: 'ate', l: 'Até', t: 'date', req: 1, padrao: hojeISO },
        { k: 'motivo', l: 'Motivo', ph: 'ex.: viagem' }
      ],
      validar: n => (n.ate < n.de ? { texto: 'A data final é anterior à inicial.' } : null),
      colunas: ['pessoa', 'de', 'ate', 'motivo']
    },

    { id: 'kids', nome: 'Cultinho · Entrega e Busca', icone: '🧸', custom: renderKids },

    {
      id: 'expedicionarios', nome: 'Expedicionários', icone: '🧭',
      desc: 'Pré-adolescentes de 10 a 13 anos. Marque as especialidades concluídas: o sistema mostra quem já pode subir de nível (uma especialidade nova em cada área, o projeto de serviço e ' + EXP_PRESENCA_MIN + '% de presença no nível). Dados de menores: só quem cuida da Expedição deve ver.',
      filtro: 'nivel', topo: renderTopoExpedicao, validar: validarExpedicionario,
      campos: [
        { k: 'nome', l: 'Nome', req: 1, largo: 1 },
        { k: 'nascimento', l: 'Nascimento', t: 'date' },
        { k: 'equipe', l: 'Equipe', t: 'select', ref: 'expEquipes', vazio: 1 },
        { k: 'nivel', l: 'Nível', t: 'select', op: EXP_NIVEIS },
        { k: 'entrada', l: 'Entrou em', t: 'date', padrao: hojeISO },
        { k: 'familia', l: 'Família', t: 'select', ref: 'familias', vazio: 1 },
        { k: 'responsavel', l: 'Responsável' },
        { k: 'telefone', l: 'WhatsApp do responsável', t: 'tel' },
        { k: 'autorizacao', l: 'Autorização dos pais', t: 'select', op: ['Pendente', 'Entregue'] },
        { k: 'saude', l: 'Ficha de saúde', t: 'select', op: ['Pendente', 'Entregue'] },
        { k: 'imagem', l: 'Uso de imagem', t: 'select', op: ['Não autorizado', 'Autorizado'] },
        { k: 'alergias', l: 'Alergias / cuidados', largo: 1 },
        { k: 'insignias', l: 'Especialidades concluídas (insígnias)', t: 'multi', op: EXP_ESP_OPS, largo: 1 },
        { k: 'servico', l: 'Projeto de serviço no nível atual', t: 'select', op: ['Não', 'Sim'] },
        { k: 'status', l: 'Status', t: 'select', op: ['Ativo', 'Inativo'] },
        { k: 'obs', l: 'Observações', t: 'textarea', largo: 1 }
      ],
      colunas: ['nome', '_idade', 'equipe', 'nivel', '_insignias', '_freq', '_subir', 'status'],
      calc: {
        _idade: r => idadeDe(r.nascimento) ?? '—',
        _insignias: r => `<span title="${esc((r.insignias || []).join('\n'))}">${(r.insignias || []).length}</span>`,
        _freq: r => { const f = expFrequencia(r); return f == null ? '—' : `<span class="tag ${f >= EXP_PRESENCA_MIN ? 'verde' : 'amarelo'}">${f}%</span>`; },
        _subir: r => tagSubirNivel(r)
      },
      rotulos: { _idade: 'Idade', _insignias: 'Insígnias', _freq: 'Presença', _subir: 'Próximo nível' },
      acoesExtra: r => (expProntoSubir(r) ? `<button type="button" class="btn peq" data-acao="subir-nivel" data-id="${esc(r.id)}">⬆ Subir</button>` : '') + linkZap(r.telefone)
    },

    {
      id: 'expEquipes', nome: 'Expedição – Equipes', icone: '🚩',
      desc: 'Equipes de 5 a 6 expedicionários, com dois adultos responsáveis (nunca um adulto sozinho com um menor). O capitão muda a cada dois meses.',
      topo: renderRankingExp,
      campos: [
        { k: 'nome', l: 'Nome da equipe', req: 1 },
        { k: 'grito', l: 'Grito / lema da equipe' },
        { k: 'conselheiro', l: 'Conselheiro', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'conselheiro2', l: 'Segundo adulto', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'capitao', l: 'Capitão atual', t: 'select', ref: 'expedicionarios', vazio: 1 },
        { k: 'status', l: 'Status', t: 'select', op: ['Ativo', 'Inativo'] }
      ],
      colunas: ['nome', 'conselheiro', 'conselheiro2', 'capitao', '_membros', '_pontos', 'status'],
      calc: {
        _membros: r => {
          const n = tabela('expedicionarios').filter(x => x.equipe === r.id && x.status !== 'Inativo').length;
          return n > 6 ? `<span class="tag amarelo" title="Ideal: 5 a 6">${n}</span>` : n;
        },
        _pontos: r => pontosEquipe(r.id)
      },
      rotulos: { _membros: 'Expedicionários', _pontos: 'Pontos' }
    },

    {
      id: 'expEncontros', nome: 'Expedição – Encontros', icone: '📋',
      desc: 'Um registro por encontro, com a lista de presença. A presença conta para subir de nível.', ordem: 'data',
      campos: [
        { k: 'data', l: 'Data', t: 'date', req: 1, padrao: hojeISO },
        { k: 'tema', l: 'Palavra / tema', largo: 1 },
        { k: 'especialidade', l: 'Oficina (especialidade)', t: 'select', op: EXP_ESP_OPS, vazio: 1, largo: 1 },
        { k: 'presencas', l: 'Quem esteve presente', t: 'multi', ref: 'expedicionarios', largo: 1 },
        { k: 'obs', l: 'Como foi', t: 'textarea', largo: 1 }
      ],
      colunas: ['data', 'tema', 'especialidade', '_pres'],
      calc: { _pres: r => `${(r.presencas || []).length} presentes` },
      rotulos: { _pres: 'Presença' }
    },

    {
      id: 'expPontos', nome: 'Expedição – Pontos', icone: '🏆',
      desc: 'Pontos das equipes: presença, Bíblia trazida, tarefa feita e desafios. O ranking aparece em Equipes.', filtro: 'equipe', ordem: 'data',
      campos: [
        { k: 'data', l: 'Data', t: 'date', req: 1, padrao: hojeISO },
        { k: 'equipe', l: 'Equipe', t: 'select', ref: 'expEquipes', req: 1 },
        { k: 'motivo', l: 'Motivo', t: 'select', op: ['Presença', 'Bíblia trazida', 'Tarefa de casa', 'Desafio vencido', 'Visitante trazido', 'Outro'] },
        { k: 'pontos', l: 'Pontos', t: 'number', req: 1 },
        { k: 'obs', l: 'Observação' }
      ],
      colunas: ['data', 'equipe', 'motivo', 'pontos', 'obs']
    },

    {
      id: 'gcs', nome: "GC's – Grupos de Conexão", icone: '🏠',
      desc: 'Grupos de Conexão ativos aparecem automaticamente no site. Use ✓ Presença depois de cada encontro: com a lista de quem veio, o sistema avisa quem está faltando.',
      topo: renderAlertasGc,
      acoesExtra: r => `<button type="button" class="btn peq" data-acao="lancar-presenca" data-id="${esc(r.id)}">✓ Presença</button>`,
      campos: [
        { k: 'nome', l: 'Nome do GC', req: 1 },
        { k: 'publico', l: 'Público', t: 'select', op: ['Misto', 'Casais', 'Jovens', 'Adolescentes', 'Mulheres', 'Homens', 'Crianças'] },
        { k: 'lider', l: 'Líder', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'anfitriao', l: 'Anfitrião', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'bairro', l: 'Bairro' },
        { k: 'endereco', l: 'Endereço' },
        { k: 'dia', l: 'Dia', t: 'select', op: DIAS },
        { k: 'horario', l: 'Horário', t: 'time' },
        { k: 'status', l: 'Status', t: 'select', op: ['Ativo', 'Multiplicando', 'Inativo'] }
      ],
      colunas: ['nome', 'publico', 'lider', 'bairro', 'dia', 'horario', '_membros', 'status'],
      calc: { _membros: r => tabela('pessoas').filter(p => p.gc === r.id).length },
      rotulos: { _membros: 'Membros' }
    },

    {
      id: 'relatoriosGc', nome: 'Relatórios de GC', icone: '📝',
      desc: 'Relatório semanal de cada Grupo de Conexão.', filtro: 'gc', ordem: 'data',
      campos: [
        { k: 'gc', l: 'GC', t: 'select', ref: 'gcs', req: 1 },
        { k: 'data', l: 'Data', t: 'date', padrao: hojeISO },
        { k: 'presencas', l: 'Quem esteve presente', t: 'multi', ref: 'pessoas', largo: 1 },
        { k: 'presentes', l: 'Presentes (total)', t: 'number' },
        { k: 'visitantes', l: 'Visitantes', t: 'number' },
        { k: 'decisoes', l: 'Decisões por Cristo', t: 'number' },
        { k: 'oferta', l: 'Oferta (R$)', t: 'money' },
        { k: 'obs', l: 'Como foi / pedidos', t: 'textarea', largo: 1 }
      ],
      aoSalvar: n => { if (n.presencas?.length && !(+n.presentes >= n.presencas.length)) n.presentes = String(n.presencas.length); },
      colunas: ['data', 'gc', 'presentes', '_lista', 'visitantes', 'decisoes', 'oferta'],
      calc: { _lista: r => (r.presencas?.length ? `<span class="tag verde">${r.presencas.length} nomes</span>` : '<span style="color:#b5c1c3">sem lista</span>') },
      rotulos: { _lista: 'Lista de presença' }
    },

    {
      id: 'cultos', nome: 'Cultos e Presença', icone: '⛪',
      desc: 'Registro de cada culto: pregador, tema e contagem de pessoas.', ordem: 'data',
      campos: [
        { k: 'data', l: 'Data', t: 'date', req: 1, padrao: hojeISO },
        { k: 'tipo', l: 'Culto', t: 'select', op: ['Céus e Terra (domingo)', 'Aviva-nos (quarta)', 'Santa Ceia', 'Culto especial', 'Batismo'] },
        { k: 'pregador', l: 'Pregador' },
        { k: 'tema', l: 'Tema / texto bíblico' },
        { k: 'adultos', l: 'Adultos', t: 'number' },
        { k: 'criancas', l: 'Crianças', t: 'number' },
        { k: 'visitantes', l: 'Visitantes', t: 'number' },
        { k: 'decisoes', l: 'Decisões por Cristo', t: 'number' },
        { k: 'video', l: 'Link do YouTube', largo: 1 }
      ],
      colunas: ['data', 'tipo', 'pregador', 'tema', '_total', 'visitantes', 'decisoes'],
      calc: { _total: r => (+r.adultos || 0) + (+r.criancas || 0) },
      rotulos: { _total: 'Total' }
    },

    {
      id: 'eventos', nome: 'Eventos', icone: '🎉',
      desc: 'Agenda de eventos, retiros, conferências e ações.', ordem: 'data',
      campos: [
        { k: 'titulo', l: 'Evento', req: 1, largo: 1 },
        { k: 'data', l: 'Data', t: 'date' },
        { k: 'hora', l: 'Hora', t: 'time' },
        { k: 'local', l: 'Local' },
        { k: 'ministerio', l: 'Ministério responsável', t: 'select', ref: 'ministerios', vazio: 1 },
        { k: 'vagas', l: 'Vagas', t: 'number' },
        { k: 'valor', l: 'Valor da inscrição', t: 'money' },
        { k: 'status', l: 'Status', t: 'select', op: ['Planejado', 'Inscrições abertas', 'Realizado', 'Cancelado'] },
        { k: 'site', l: 'Mostrar na página da congregação?', t: 'select', op: ['Não', 'Sim'], padrao: () => 'Não' },
        { k: 'desc', l: 'Descrição (aparece no site, se marcado)', t: 'textarea', largo: 1 },
        { k: 'foto', l: 'Foto do evento (no site)', t: 'foto', largo: 1 },
        { k: 'inscSite', l: 'Inscrição pelo site?', t: 'select', op: ['Não', 'Sim'], padrao: () => 'Não' },
        { k: 'inscAte', l: 'Inscrições pelo site até', t: 'date' },
        {
          k: 'perguntas', l: 'Perguntas da inscrição (uma por linha)', t: 'textarea', largo: 1,
          ph: 'Idade\nTamanho da camiseta: P, M, G, GG\nAlguma alergia ou restrição?\n(com opções depois dos dois-pontos vira lista; termine com * para ser obrigatória)'
        }
      ],
      validar: r => (r.inscSite === 'Sim' && r.site !== 'Sim' ? { aviso: 'Para receber inscrições pelo site, o evento também precisa estar marcado "Mostrar na página da congregação".' } : null),
      colunas: ['data', 'hora', 'titulo', 'ministerio', 'local', '_insc', 'status', '_site'],
      calc: {
        _insc: r => {
          const n = inscritosDe(r.id).length || +r.inscritos || 0;
          return `${n}${r.vagas ? ' / ' + r.vagas : ''}${r.vagas && n >= +r.vagas ? ' <span class="tag vermelho">lotado</span>' : ''}`;
        },
        _site: r => (r.site === 'Sim' ? '<span class="tag verde">🌐 No site</span>' : '')
      },
      rotulos: { _insc: 'Inscritos', _site: 'Site' },
      acoesExtra: r => `<button type="button" class="btn peq" data-acao="ver-inscritos" data-id="${esc(r.id)}">👥 Inscritos</button>`
    },

    {
      id: 'inscricoes', nome: 'Inscrições', icone: '🎟️',
      desc: 'Inscrição nome a nome nos eventos. Ao marcar como pago, a entrada vai sozinha para o Financeiro. No dia, use ✓ Chegou para a lista de presença.',
      filtro: 'evento', ordem: 'data', topo: renderTopoInscricoes, validar: validarInscricao, aoSalvar: lancarInscricaoFin,
      campos: [
        { k: 'evento', l: 'Evento', t: 'select', ref: 'eventos', req: 1, largo: 1 },
        { k: 'pessoa', l: 'Pessoa cadastrada', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'nome', l: 'Ou nome (quem não tem cadastro)' },
        { k: 'telefone', l: 'WhatsApp', t: 'tel' },
        { k: 'data', l: 'Inscrito em', t: 'date', padrao: hojeISO },
        { k: 'pago', l: 'Pagamento', t: 'select', op: ['Pendente', 'Pago', 'Isento'] },
        { k: 'forma', l: 'Forma', t: 'select', op: ['PIX', 'Dinheiro', 'Cartão', 'Transferência'], vazio: 1 },
        { k: 'presente', l: 'Presença no evento', t: 'select', op: ['—', 'Chegou'] },
        { k: 'obs', l: 'Observações (alergia, carona, tamanho de camiseta...)', largo: 1 }
      ],
      colunas: ['_nome', 'evento', '_fone', 'pago', 'presente'],
      calc: {
        _nome: r => esc(nomeInscrito(r)),
        _fone: r => esc(foneInscrito(r)),
        pago: r => `<span class="tag ${r.pago === 'Pago' ? 'verde' : r.pago === 'Isento' ? 'azul' : 'amarelo'}">${esc(r.pago || 'Pendente')}</span>`,
        presente: r => (r.presente === 'Chegou' ? '<span class="tag verde">✓ chegou</span>' : '')
      },
      rotulos: { _nome: 'Nome', _fone: 'WhatsApp' },
      acoesExtra: r => (r.presente === 'Chegou' ? '' : `<button type="button" class="btn peq" data-acao="marcar-chegada" data-id="${esc(r.id)}">✓ Chegou</button>`)
    },

    { id: 'trilha', nome: 'Trilha de Discipulado', icone: '🧭', custom: renderTrilha },

    {
      id: 'turmas', nome: 'Escola – Turmas', icone: '🎓',
      desc: 'Escola Fundamentados no Propósito: turmas de cada um dos 5 módulos.',
      campos: [
        { k: 'modulo', l: 'Módulo', t: 'select', op: MODULOS_ESCOLA, req: 1, largo: 1 },
        { k: 'professor', l: 'Professor', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'inicio', l: 'Início', t: 'date' },
        { k: 'dia', l: 'Dia', t: 'select', op: DIAS },
        { k: 'horario', l: 'Horário', t: 'time' },
        { k: 'status', l: 'Status', t: 'select', op: ['Inscrições', 'Em andamento', 'Concluída'] }
      ],
      colunas: ['modulo', 'professor', 'inicio', 'dia', 'horario', '_alunos', 'status'],
      calc: { _alunos: r => tabela('matriculas').filter(m => m.turma === r.id).length },
      rotulos: { _alunos: 'Alunos' }
    },

    {
      id: 'matriculas', nome: 'Escola – Alunos', icone: '📚',
      desc: 'Matrículas, frequência e conclusão de cada aluno. Os módulos seguem em ordem: para entrar no Módulo 2 é preciso ter concluído o Módulo 1, e assim por diante (o pastor pode autorizar exceções).', filtro: 'situacao',
      validar: validarMatricula,
      campos: [
        { k: 'aluno', l: 'Aluno', t: 'select', ref: 'pessoas', req: 1 },
        { k: 'turma', l: 'Turma', t: 'select', ref: 'turmas', req: 1, largo: 1 },
        { k: 'frequencia', l: 'Frequência (%)', t: 'number' },
        { k: 'situacao', l: 'Situação', t: 'select', op: ['Cursando', 'Concluído', 'Desistente'] }
      ],
      colunas: ['aluno', 'turma', 'frequencia', 'situacao']
    },

    {
      id: 'oracao', nome: 'Pedidos de Oração', icone: '🙏',
      desc: 'Pedidos recebidos pelo pop-up do site e nos cultos. Pedidos sigilosos só aparecem para o pastor.', filtro: 'status', ordem: 'data',
      campos: [
        { k: 'nome', l: 'Nome' },
        { k: 'telefone', l: 'WhatsApp (opcional)', t: 'tel' },
        { k: 'data', l: 'Data', t: 'date', padrao: hojeISO },
        { k: 'pedido', l: 'Pedido', t: 'textarea', req: 1, largo: 1 },
        { k: 'sigiloso', l: 'Sigiloso', t: 'select', op: ['Não', 'Sim'] },
        { k: 'responsavel', l: 'Intercessor responsável', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'status', l: 'Status', t: 'select', op: ['Aberto', 'Em oração', 'Respondido'] }
      ],
      colunas: ['data', 'nome', 'pedido', 'responsavel', 'status'],
      acoesExtra: r => (!r.sigiloso || r.sigiloso === 'Não' || store.perfil === 'pastor' ? linkZap(r.telefone) : ''),
      oculta: r => r.sigiloso === 'Sim' && store.perfil !== 'pastor'
    },

    {
      id: 'pastoral', nome: 'Gabinete Pastoral', icone: '🔒', so: 'pastor',
      desc: 'Aconselhamentos e visitas. Acesso restrito ao pastor.', ordem: 'data',
      campos: [
        { k: 'pessoa', l: 'Pessoa', req: 1 },
        { k: 'data', l: 'Data', t: 'date', padrao: hojeISO },
        { k: 'tipo', l: 'Tipo', t: 'select', op: ['Aconselhamento', 'Visita domiciliar', 'Visita hospitalar', 'Luto', 'Casais', 'Libertação', 'Batismo (entrevista)'] },
        { k: 'responsavel', l: 'Atendido por' },
        { k: 'retorno', l: 'Retorno em', t: 'date' },
        { k: 'resumo', l: 'Anotações (confidencial)', t: 'textarea', largo: 1 }
      ],
      colunas: ['data', 'pessoa', 'tipo', 'responsavel', 'retorno']
    },

    { id: 'documentos', nome: 'Documentos', icone: '📜', custom: renderDocumentos },

    {
      id: 'atas', nome: 'Atas e Assembleias', icone: '📖',
      desc: 'Livro de atas da Assembleia Geral, da Diretoria e do Conselho Ministerial. Para Assembleia, o sistema confere a antecedência de 10 dias do edital e o quórum da 1ª chamada (Estatuto, art. 23).',
      filtro: 'tipo', ordem: 'data', topo: renderTopoAtas, validar: validarAta,
      aoSalvar: n => { if (!n.numero) n.numero = String(Math.max(0, ...tabela('atas').map(x => +x.numero || 0)) + 1).padStart(3, '0'); },
      campos: [
        { k: 'tipo', l: 'Reunião', t: 'select', op: ['Assembleia Geral Ordinária', 'Assembleia Geral Extraordinária', 'Reunião da Diretoria', 'Conselho Ministerial', 'Conselho Fiscal'] },
        { k: 'numero', l: 'Nº da ata', ph: 'automático' },
        { k: 'data', l: 'Data', t: 'date', req: 1, padrao: hojeISO },
        { k: 'hora', l: 'Hora (1ª chamada)', t: 'time' },
        { k: 'local', l: 'Local', padrao: () => 'Sede – Av. Alvício Heller, 265, Bairro Itaí, Eldorado do Sul', largo: 1 },
        { k: 'convocadaEm', l: 'Edital publicado em', t: 'date' },
        { k: 'chamada', l: 'Instalada em', t: 'select', op: ['1ª chamada', '2ª chamada'] },
        { k: 'presentes', l: 'Membros presentes', t: 'number' },
        { k: 'presidente', l: 'Presidiu', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'secretario', l: 'Secretariou', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'pauta', l: 'Pauta (um item por linha)', t: 'textarea', largo: 1 },
        { k: 'deliberacoes', l: 'Deliberações (o que foi decidido, com a votação)', t: 'textarea', largo: 1 },
        { k: 'status', l: 'Situação', t: 'select', op: ['Rascunho', 'Aprovada e assinada'] }
      ],
      colunas: ['numero', 'data', 'tipo', 'presentes', 'status'],
      acoesExtra: r => `<button type="button" class="btn peq" data-acao="imprimir-ata" data-id="${esc(r.id)}">🖨 Ata</button>`
        + (r.tipo?.startsWith('Assembleia')
          ? ` <button type="button" class="btn peq sec" data-acao="imprimir-edital" data-id="${esc(r.id)}">📣 Edital</button> <button type="button" class="btn peq sec" data-acao="lista-assembleia" data-id="${esc(r.id)}">✍ Lista</button>`
          : '')
    },

    { id: 'listas', nome: 'Listas e WhatsApp', icone: '📇', custom: renderListas },
    { id: 'calendario', nome: 'Calendário da igreja', icone: '📅', custom: renderCalendario },

    {
      id: 'compromissos', nome: 'Compromissos e reuniões', icone: '📌',
      desc: 'Reuniões de liderança, ensaios, visitas e a agenda do pastor. Tudo aparece no Calendário. Compromissos marcados "Só o pastor" ficam visíveis apenas para ele.',
      filtro: 'tipo', ordem: 'data', validar: validarCompromisso, esconder: compromissoOculto,
      campos: [
        { k: 'titulo', l: 'Compromisso', req: 1, largo: 1 },
        { k: 'tipo', l: 'Tipo', t: 'select', op: ['Reunião de liderança', 'Reunião de ministério', 'Ensaio', 'Visita', 'Agenda do pastor', 'Outro'] },
        { k: 'para', l: 'Para quem', t: 'select', op: ['Toda a liderança', 'Um ministério', 'Só o pastor'] },
        { k: 'ministerio', l: 'Ministério (se for de um ministério)', t: 'select', ref: 'ministerios', vazio: 1 },
        { k: 'data', l: 'Data', t: 'date', req: 1, padrao: hojeISO },
        { k: 'hora', l: 'Início', t: 'time' },
        { k: 'horaFim', l: 'Fim', t: 'time' },
        { k: 'local', l: 'Local' },
        { k: 'repete', l: 'Repetição', t: 'select', op: COMPROMISSO_REPETE },
        { k: 'ate', l: 'Repetir até (vazio = sem fim)', t: 'date' },
        { k: 'obs', l: 'Observações / pauta', t: 'textarea', largo: 1 }
      ],
      colunas: ['data', 'hora', 'titulo', 'tipo', '_para', 'local', '_rep'],
      calc: {
        _para: r => esc(r.para === 'Um ministério' ? nomeDe('ministerios', r.ministerio) : (r.para || 'Toda a liderança')),
        _rep: r => (r.repete && r.repete !== 'Não se repete' ? `<span class="tag azul">${esc(r.repete.toLowerCase())}${r.ate ? ' até ' + dataBR(r.ate) : ''}</span>` : '')
      },
      rotulos: { _para: 'Para quem', _rep: 'Repetição' }
    },

    { id: 'pagarReceber', nome: 'A pagar e a receber', icone: '⏳', custom: renderPagarReceber },
    { id: 'relatoriosFin', nome: 'Relatórios financeiros', icone: '📄', custom: renderRelatoriosFin },

    {
      id: 'financeiro', nome: 'Lançamentos', icone: '💰',
      desc: 'Dízimos, ofertas e despesas. Lance também o que ainda vai pagar ou receber (situação "Pendente") e dê baixa quando acontecer. Use o ministério como centro de custo.', filtro: 'tipo', ordem: 'data', topo: renderResumoFin,
      acoesExtra: r => (r.situacao === 'Pendente' ? `<button type="button" class="btn peq" data-acao="dar-baixa" data-id="${esc(r.id)}">✓ Baixa</button>` : ''),
      campos: [
        { k: 'data', l: 'Data (ou vencimento)', t: 'date', req: 1, padrao: hojeISO },
        { k: 'situacao', l: 'Situação', t: 'select', op: ['Realizado', 'Pendente'] },
        { k: 'tipo', l: 'Tipo', t: 'select', op: ['Entrada', 'Saída'] },
        { k: 'conta', l: 'Conta / caixa', t: 'select', ref: 'contas', vazio: 1 },
        { k: 'categoria', l: 'Categoria', t: 'select', op: ['Dízimo', 'Oferta', 'Oferta missionária', 'Oferta de GC', 'Inscrição de evento', 'Doação', 'Aluguel', 'Energia / Água', 'Internet', 'Manutenção', 'Material', 'Ação social', 'Sustento missionário', 'Prebenda pastoral', 'Repasse à sede', 'Repasse de congregação', 'Outros'] },
        { k: 'valor', l: 'Valor', t: 'money', req: 1 },
        { k: 'forma', l: 'Forma', t: 'select', op: ['PIX', 'Dinheiro', 'Cartão', 'Transferência', 'Boleto'] },
        { k: 'pessoa', l: 'Contribuinte / fornecedor', t: 'select', ref: 'pessoas', vazio: 1 },
        { k: 'ministerio', l: 'Centro de custo', t: 'select', ref: 'ministerios', vazio: 1 },
        { k: 'descricao', l: 'Descrição', largo: 1 }
      ],
      colunas: ['data', 'tipo', 'categoria', 'pessoa', 'conta', 'forma', 'valor', '_sit'],
      calc: {
        _sit: r => (r.situacao === 'Pendente'
          ? `<span class="tag ${r.data < hojeISO() ? 'vermelho' : 'amarelo'}">${r.data < hojeISO() ? 'vencido' : r.tipo === 'Saída' ? 'a pagar' : 'a receber'}</span>`
          : '<span class="tag verde">ok</span>')
      },
      rotulos: { _sit: 'Situação' }
    },

    {
      id: 'contas', nome: 'Contas e Caixa', icone: '🏦',
      desc: 'Onde o dinheiro está: caixa (espécie), conta corrente, poupança. O saldo soma o saldo inicial com os lançamentos realizados de cada conta.',
      campos: [
        { k: 'nome', l: 'Nome', req: 1, ph: 'ex.: Caixa da igreja, Conta Sicredi' },
        { k: 'tipo', l: 'Tipo', t: 'select', op: ['Caixa (espécie)', 'Conta corrente', 'Poupança', 'Conta de pagamento'] },
        { k: 'banco', l: 'Banco / agência' },
        { k: 'saldoInicial', l: 'Saldo inicial', t: 'money' },
        { k: 'inicio', l: 'Saldo inicial em', t: 'date', padrao: hojeISO }
      ],
      colunas: ['nome', 'tipo', 'banco', 'saldoInicial', '_saldo'],
      calc: { _saldo: r => { const s = saldoConta(r.id); return `<b style="color:${s >= 0 ? 'var(--verde)' : 'var(--vermelho)'}">${brl(s)}</b>`; } },
      rotulos: { _saldo: 'Saldo atual' }
    },

    {
      id: 'missoes', nome: 'Missões e Ação Social', icone: '🌎',
      desc: 'Missionários sustentados, projetos e famílias assistidas.', filtro: 'tipo',
      campos: [
        { k: 'nome', l: 'Nome', req: 1 },
        { k: 'tipo', l: 'Tipo', t: 'select', op: ['Missionário', 'Projeto missionário', 'Família assistida', 'Instituição parceira'] },
        { k: 'local', l: 'Local' },
        { k: 'contato', l: 'Contato' },
        { k: 'valorMensal', l: 'Apoio mensal', t: 'money' },
        { k: 'status', l: 'Status', t: 'select', op: ['Ativo', 'Encerrado'] },
        { k: 'obs', l: 'Observações', t: 'textarea', largo: 1 }
      ],
      colunas: ['nome', 'tipo', 'local', 'contato', 'valorMensal', 'status']
    },

    {
      id: 'patrimonio', nome: 'Patrimônio', icone: '🎛️',
      desc: 'Inventário de bens e equipamentos.', filtro: 'categoria',
      campos: [
        { k: 'item', l: 'Item', req: 1, largo: 1 },
        { k: 'categoria', l: 'Categoria', t: 'select', op: ['Som', 'Instrumentos', 'Vídeo / Mídia', 'Móveis', 'Eletrodomésticos', 'Kids', 'Outros'] },
        { k: 'local', l: 'Local' },
        { k: 'quantidade', l: 'Quantidade', t: 'number' },
        { k: 'valor', l: 'Valor unitário', t: 'money' },
        { k: 'aquisicao', l: 'Aquisição', t: 'date' },
        { k: 'estado', l: 'Estado', t: 'select', op: ['Novo', 'Bom', 'Precisa de reparo', 'Inutilizado'] }
      ],
      colunas: ['item', 'categoria', 'local', 'quantidade', 'valor', 'estado']
    },

    {
      id: 'avisos', nome: 'Avisos e Comunicação', icone: '📢',
      desc: 'Avisos para o culto, redes sociais e grupos de WhatsApp. Para as lives, use os <a href="../qr-live.html" target="_blank" rel="noopener">QR Codes de cadastro e oração</a>.', ordem: 'data',
      campos: [
        { k: 'titulo', l: 'Título', req: 1, largo: 1 },
        { k: 'data', l: 'Publicar em', t: 'date', padrao: hojeISO },
        { k: 'publico', l: 'Público', t: 'select', op: ['Toda a igreja', 'Líderes', 'Jovens', 'Mulheres', 'Homens', 'Voluntários'] },
        { k: 'site', l: 'Mostrar na página da congregação?', t: 'select', op: ['Não', 'Sim'], padrao: () => 'Não' },
        { k: 'texto', l: 'Texto', t: 'textarea', largo: 1 }
      ],
      colunas: ['data', 'titulo', 'publico', 'texto', '_site'],
      calc: { _site: r => (r.site === 'Sim' ? '<span class="tag verde">🌐 No site</span>' : '') },
      rotulos: { _site: 'Site' },
      acoesExtra: r => `<button type="button" class="btn peq sec" data-acao="copiar-aviso" data-id="${esc(r.id)}">Copiar</button>`
    },

    {
      id: 'filiais', nome: 'Congregações', icone: '⛪', so: 'pastor',
      desc: 'Cada congregação da Conectar com Deus. O pastor presidente cadastra as novas e define a sede; o pastor de cada uma mantém em dia os dados dela (endereço, contatos e cultos fixos). Os cultos fixos aparecem sozinhos na Agenda.',
      campos: [
        { k: 'nome', l: 'Nome da congregação', req: 1, ph: 'Conectar com Deus · Guaíba' },
        { k: 'cidade', l: 'Cidade', req: 1 },
        { k: 'uf', l: 'UF', padrao: () => 'RS' },
        { k: 'status', l: 'Situação', t: 'select', op: ['Em implantação', 'Ativa', 'Inativa'], padrao: () => 'Em implantação' },
        { k: 'endereco', l: 'Endereço do templo', largo: 1, ph: 'Rua, número (vai aparecer no site)' },
        { k: 'bairro', l: 'Bairro' },
        { k: 'inicio', l: 'Início das atividades', t: 'date' },
        { k: 'pastorNome', l: 'Pastor responsável' },
        { k: 'whatsapp', l: 'WhatsApp da congregação', t: 'tel' },
        { k: 'email', l: 'E-mail', t: 'email' },
        { k: 'youtube', l: 'Canal do YouTube', t: 'url', ph: 'https://www.youtube.com/@...' },
        { k: 'facebook', l: 'Página no Facebook', t: 'url', ph: 'https://www.facebook.com/...' },
        { k: 'instagram', l: 'Instagram', ph: '@conectar... ou o link' },
        { k: 'tiktok', l: 'TikTok', ph: '@conectar... ou o link' },
        { k: 'outraRedeNome', l: 'Outra rede (nome)', ph: 'Ex.: Spotify, Kwai, site' },
        { k: 'outraRede', l: 'Outra rede (link)', t: 'url' },
        { k: 'transmissao', l: 'Transmissão ao vivo dos cultos', t: 'select', op: ['YouTube', 'Facebook', 'Instagram', 'TikTok', 'Outra rede', 'Não transmite'], padrao: () => 'YouTube' },
        { k: 'linkLive', l: 'Link fixo da live (opcional)', t: 'url', ph: 'Só se a live não fica no canal acima' },
        { k: 'pix', l: 'Chave PIX para dízimos e ofertas (vai aparecer no site)', largo: 1, ph: 'Só a chave da conta da igreja, conferida com a tesouraria' },
        { k: 'cultos', l: 'Cultos fixos (um por linha: dia, hora e nome)', t: 'textarea', largo: 1, ph: 'Domingo 19:00 Culto Céus e Terra\nQuarta 20:00 Culto Aviva-nos' },
        { k: 'ceia', l: 'Santa Ceia', t: 'select', op: ['1º domingo do mês', 'A definir'], padrao: () => '1º domingo do mês' },
        { k: 'financas', l: 'Finanças', t: 'select', op: ['Próprias', 'Pela sede'], padrao: () => 'Pela sede' },
        { k: 'sede', l: 'É a sede?', t: 'select', op: ['Não', 'Sim'], padrao: () => 'Não' },
        { k: 'obs', l: 'Observações', t: 'textarea', largo: 1 }
      ],
      colunas: ['nome', 'cidade', 'status', 'pastorNome', 'financas', 'sede'],
      validar: validarFilial, aoSalvar: aoSalvarFilial, acoesExtra: acoesFilial,
      antesExcluir: bloqueioExcluirFilial, aoExcluir: aoExcluirFilial
    },

    { id: 'paginaFilial', nome: 'Página da congregação', icone: '🌐', custom: renderPaginaFilial, so: 'pastor' },

    {
      id: 'secoes', nome: 'Seções da página', icone: '🧩', so: 'pastor', ordem: 'inicio',
      desc: 'Blocos que só a página desta congregação tem: um destaque no topo (com contagem regressiva para um evento), textos com imagem, perguntas frequentes, galeria de fotos ou um vídeo. Escolha onde cada um aparece e por quanto tempo. Use 👁 Prévia para ver antes de publicar.',
      campos: [
        { k: 'tipo', l: 'Tipo de bloco', t: 'select', op: TIPOS_SECAO, req: 1, padrao: () => 'Texto e imagem' },
        { k: 'status', l: 'Situação', t: 'select', op: ['Rascunho', 'Publicada'], padrao: () => 'Rascunho' },
        { k: 'titulo', l: 'Título', req: 1, largo: 1 },
        { k: 'chamada', l: 'Chamada pequena acima do título', ph: 'Ex.: Conferência 2027, Projeto social' },
        { k: 'posicao', l: 'Onde aparece na página (vazio: o destaque no topo, os outros antes do Conecte-se)', t: 'select', op: POSICOES_SECAO, vazio: 1 },
        { k: 'texto', l: 'Texto (nas perguntas frequentes: a pergunta na 1ª linha, a resposta embaixo, e uma linha em branco entre elas)', t: 'textarea', largo: 1 },
        { k: 'imagem', l: 'Imagem (destaque e texto)', t: 'foto', largo: 1 },
        { k: 'fotos', l: 'Fotos da galeria', t: 'fotos', largo: 1 },
        { k: 'video', l: 'Link do vídeo no YouTube (bloco de vídeo)', t: 'url', largo: 1 },
        { k: 'lado', l: 'Imagem do lado', t: 'select', op: ['Direita', 'Esquerda'] },
        { k: 'estilo', l: 'Cor do fundo', t: 'select', op: ['Clara', 'Cinza', 'Escura', 'Verde'] },
        { k: 'evento', l: 'Evento ligado (contagem regressiva e inscrição)', t: 'select', ref: 'eventos', vazio: 1, largo: 1 },
        { k: 'contagem', l: 'Ou contagem regressiva até', t: 'datetime-local' },
        { k: 'acao', l: 'Botão', t: 'select', op: ACOES_SECAO, padrao: () => 'Sem botão' },
        { k: 'botao', l: 'Texto do botão', ph: 'Ex.: Quero ajudar' },
        { k: 'link', l: 'Link do botão (se for "Abrir um link")', t: 'url' },
        { k: 'inicio', l: 'Aparece a partir de', t: 'date' },
        { k: 'fim', l: 'Sai do ar depois de', t: 'date' },
        { k: 'ordem', l: 'Ordem (no mesmo lugar, o menor vem antes)', t: 'number' }
      ],
      colunas: ['tipo', 'titulo', 'posicao', '_periodo', 'status'],
      calc: {
        _periodo: r => periodoSecao(r),
        status: r => `<span class="tag ${r.status === 'Publicada' ? 'verde' : 'amarelo'}">${esc(r.status || 'Rascunho')}</span>`
      },
      rotulos: { _periodo: 'No ar', posicao: 'Onde aparece' },
      validar: validarSecao,
      acoesExtra: r => `<button type="button" class="btn peq sec" data-acao="previa-pagina" data-id="${esc(filialDe(r))}">👁 Prévia</button>`
    },

    { id: 'fotosSite', nome: 'Fotos da congregação', icone: '📷', custom: renderFotosSite, so: 'pastor' },
    { id: 'lgpd', nome: 'Privacidade (LGPD)', icone: '🔒', custom: () => renderLgpd(), so: 'pastor' },
    { id: 'historico', nome: 'Histórico de alterações', icone: '🕘', custom: renderHistorico, so: 'pastor' },
    { id: 'config', nome: 'Usuários e configurações', icone: '⚙️', custom: renderConfig, so: 'pastor' }
  ];

  const MOD = Object.fromEntries(MODULOS.filter(m => m.id).map(m => [m.id, m]));
  MOD._kid = { id: 'criancas', nome: 'Criança (Cultinho)', campos: CAMPOS_KID };
  MOD.criancas = MOD._kid;

  const EXPEDICAO = {
    abas: ['expedicionarios', 'expEquipes', 'expEncontros', 'expPontos'],
    nome: 'Expedição 2:52',
    icone: '🧭',
    rotulos: { expedicionarios: 'Expedicionários', expEquipes: 'Equipes', expEncontros: 'Encontros', expPontos: 'Pontos' }
  };

  const MENU = [
    { itens: ['painel'] },
    { secao: 'Agenda', icone: '📅', itens: ['calendario', 'compromissos', 'eventos', 'inscricoes'] },
    {
      secao: 'Secretaria', icone: '🗂️', itens: [
        { sub: 'Pessoas' }, 'pessoas', 'familias',
        { sub: 'Registros oficiais' }, 'cultos', 'documentos', 'atas',
        { sub: 'Comunicação' }, 'avisos', 'listas'
      ]
    },
    {
      secao: 'Ministérios', icone: '🎯', itens: [
        { sub: 'Gestão dos ministérios' }, 'ministerios', 'escalas', 'bloqueios',
        { sub: 'Pastoral e Intercessão' }, 'pastoral', 'oracao',
        { sub: 'CRM · Pré e Pós-Conversão' }, 'visitantes',
        { sub: 'Grupos de Conexão' }, 'gcs', 'relatoriosGc',
        { sub: 'Novas Gerações' }, 'kids', EXPEDICAO,
        { sub: 'Missões e Ação Social' }, 'missoes'
      ]
    },
    { secao: 'Escolas', icone: '🎓', itens: ['acervo', 'trilha', { sub: 'Seminário Fundamentados no Propósito' }, 'turmas', 'matriculas'] },
    { secao: 'Financeiro', icone: '💰', itens: ['financeiro', 'pagarReceber', 'contas', 'relatoriosFin'] },
    { secao: 'ADM', icone: '🏛️', itens: ['filiais', { sub: 'Site da congregação' }, 'paginaFilial', 'secoes', 'fotosSite', { sub: 'Administração' }, 'patrimonio', 'lgpd', 'historico', 'config'] }
  ];

  const RELACIONADOS = {
    pessoas: ['familias', 'documentos', 'atas'], familias: ['pessoas', 'kids'],
    visitantes: ['trilha', 'gcs', 'acervo:processos'],
    cultos: ['escalas', 'avisos'], documentos: ['pessoas', 'atas'], atas: ['pessoas', 'documentos'],
    avisos: ['listas', 'eventos', 'paginaFilial'], listas: ['avisos', 'pessoas'],
    ministerios: ['escalas', 'bloqueios', 'acervo:ministerios'], escalas: ['bloqueios', 'ministerios', 'cultos'], bloqueios: ['escalas', 'ministerios'],
    pastoral: ['oracao', 'pessoas'], oracao: ['pastoral', 'acervo:ministerios'],
    gcs: ['relatoriosGc', 'visitantes', 'acervo:gcs'], relatoriosGc: ['gcs', 'acervo:gcs'],
    kids: ['familias', 'acervo:faixas'], expedicionarios: ['familias', 'acervo:faixas'], expEquipes: ['acervo:faixas'],
    expEncontros: ['acervo:faixas'], expPontos: ['acervo:faixas'],
    missoes: ['financeiro'],
    trilha: ['turmas', 'gcs', 'visitantes', 'acervo:escola'], turmas: ['matriculas', 'trilha', 'acervo:escola'], matriculas: ['turmas', 'trilha'],
    calendario: ['compromissos', 'eventos', 'escalas'], compromissos: ['calendario', 'eventos'],
    eventos: ['calendario', 'inscricoes', 'financeiro', 'paginaFilial'], inscricoes: ['eventos', 'financeiro'],
    financeiro: ['pagarReceber', 'contas', 'relatoriosFin'], pagarReceber: ['financeiro', 'contas'], contas: ['financeiro', 'pagarReceber'],
    relatoriosFin: ['financeiro', 'contas'], patrimonio: ['financeiro'],
    filiais: ['paginaFilial', 'config', 'historico'], paginaFilial: ['secoes', 'fotosSite', 'eventos', 'avisos', 'filiais'],
    secoes: ['paginaFilial', 'fotosSite', 'eventos'], fotosSite: ['secoes', 'paginaFilial'],
    historico: ['filiais', 'config'], config: ['filiais', 'historico']
  };

  const ACERVO_ROTULO = {
    escola: 'apostilas da Escola',
    faixas: 'material das faixas etárias',
    ministerios: 'manuais dos ministérios',
    gcs: 'roteiros de GC',
    processos: 'processos da igreja',
    lideranca: 'formação de líderes'
  };

  store.MODULOS = MODULOS;
  store.MOD = MOD;
  store.EXPEDICAO = EXPEDICAO;
  store.MENU = MENU;
  store.RELACIONADOS = RELACIONADOS;
  store.ACERVO_ROTULO = ACERVO_ROTULO;
  store.contadorExtras.visitantes = () => tabela('visitantes').filter(v => ['atrasado', 'hoje'].includes(situacaoPrazo(v).s) || emRiscoPosConversao(v)).length;
  store.contadorExtras.escalas = () => tabela('escalas').filter(e => e.data >= hojeISO() && problemasEscala(e).length).length;
}

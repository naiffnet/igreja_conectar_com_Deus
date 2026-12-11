/* =========================================================
   ERP Igreja Conectar com Deus — protótipo (dados no navegador)
   ========================================================= */

/* ---------- Utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = d => d ? d.split('-').reverse().join('/') : '';
const mesAtual = () => hojeISO().slice(0, 7);
/* Com a nuvem ligada (config.js), `db` vem do Supabase e nada fica no navegador.
   Sem a chave, funciona como protótipo, salvando no navegador. */
/* `dbTodo` tem todas as congregações; `db` é o que a tela mostra (ver filiais.js). */
let dbTodo = Nuvem.ativa ? {} : dbLer();
let db = dbTodo;
const salvar = () => { fundir(); return Nuvem.ativa ? Nuvem.salvar(dbTodo) : dbSalvar(dbTodo); };
const tabela = k => (db[k] = db[k] || []);

/* ---------- Perfis de acesso ---------- */
const PERFIS = {
  pastor:     { nome: 'Pastor / Administrador', icone: '👑', desc: 'Acesso total, inclusive gabinete pastoral', mods: '*' },
  secretaria: { nome: 'Secretaria', icone: '🗂️', desc: 'Pessoas, cultos, eventos, escola, comunicação',
                mods: ['painel','calendario','compromissos','acervo','pessoas','familias','visitantes','ministerios','bloqueios','gcs','relatoriosGc','cultos','eventos','inscricoes','escalas','kids','expedicionarios','expEquipes','expEncontros','expPontos','trilha','turmas','matriculas','oracao','avisos','patrimonio','documentos','atas','listas'] },
  tesouraria: { nome: 'Tesouraria', icone: '💰', desc: 'Financeiro, missões e patrimônio',
                mods: ['painel','calendario','compromissos','acervo','financeiro','contas','missoes','patrimonio','eventos','inscricoes'] },
  lider:      { nome: 'Líder de Ministério', icone: '🎯', desc: 'Ministérios, escalas, eventos, kids',
                mods: ['painel','calendario','compromissos','acervo','ministerios','escalas','bloqueios','eventos','inscricoes','kids','expedicionarios','expEquipes','expEncontros','expPontos','avisos','oracao'] },
  gc:         { nome: 'Líder de GC', icone: '🏠', desc: 'Seu Grupo de Conexão e relatórios',
                mods: ['painel','calendario','compromissos','acervo','gcs','relatoriosGc','visitantes','trilha','oracao'] }
};
let perfil = Nuvem.ativa ? null : sessionStorage.getItem('conectar_perfil');
let usuario = null; // na nuvem: { user_id, email, nome, papel, gc }
// Telas que seguem a permissão de outro módulo (ex.: A pagar e a receber = quem vê o Financeiro).
const PODE_COMO = { pagarReceber: 'financeiro', relatoriosFin: 'financeiro' };
const pode = m => { m = PODE_COMO[m] || m; return !!perfil && (PERFIS[perfil].mods === '*' || PERFIS[perfil].mods.includes(m)); };

/* ---------- Opções reutilizadas ---------- */
/* Vínculos entre cadastros: o campo com `ref` grava o ID do registro,
   e o nome é buscado na hora de mostrar. Renomear não quebra mais nada. */
const REF = {
  pessoas:     { rot: p => p.nome, ativo: p => p.status !== 'Inativo' },
  gcs:         { rot: g => g.nome },
  familias:    { rot: f => f.nome },
  contas:      { rot: c => c.nome },
  eventos:     { rot: e => `${e.titulo}${e.data ? ' · ' + dataBR(e.data) : ''}` },
  ministerios: { rot: m => m.nome },
  expEquipes:  { rot: e => e.nome, ativo: e => e.status !== 'Inativo' },
  expedicionarios: { rot: x => x.nome, ativo: x => x.status !== 'Inativo' },
  turmas:      { rot: t => `${(t.modulo || '').split(' –')[0]} · ${nomeDe('pessoas', t.professor) || 's/ prof.'} · ${dataBR(t.inicio)}` }
};
function nomeDe(ref, id) {
  if (!id) return '';
  const r = tabela(ref).find(x => x.id === id);
  return r ? REF[ref].rot(r) : id; // texto antigo ainda não migrado aparece como está
}
const opsRef = ref => tabela(ref).filter(REF[ref].ativo || (() => true))
  .map(r => ({ v: r.id, t: REF[ref].rot(r) })).sort((a, b) => a.t.localeCompare(b.t));
/* Opções de um campo sempre como [{v, t}] */
function opsDe(c) {
  if (c.ref) return opsRef(c.ref);
  const ops = typeof c.op === 'function' ? c.op() : (c.op || []);
  return ops.map(o => typeof o === 'object' ? o : { v: o, t: o });
}
/* Valor de um campo como texto (busca, ordenação, CSV) */
function textoCampo(c, v) {
  if (v == null) return '';
  if (c?.ref) return Array.isArray(v) ? v.map(x => nomeDe(c.ref, x)).join(', ') : nomeDe(c.ref, v);
  return Array.isArray(v) ? v.join(', ') : String(v);
}
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const ETAPAS = ['Novo contato', 'Contatado', 'Voltou ao culto', 'No GC', 'Na Escola', 'Batizado', 'Membro'];
const PARENTESCO = ['Responsável', 'Cônjuge', 'Filho(a)', 'Outro'];
/* Datas sem fuso: soma dias e conta dias entre duas datas ISO */
function addDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number), t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);

/* ---------- Expedição 2:52 (pré-adolescentes, 10 a 13 anos) ----------
   Quatro áreas de Lucas 2.52, quatro níveis e 24 especialidades (ver expedicao.html). */
const EXP_AREAS = [
  { k: 'Sabedoria', c: 'Sab' }, { k: 'Estatura', c: 'Est' },
  { k: 'Graça com Deus', c: 'Deus' }, { k: 'Graça com os outros', c: 'Outros' }
];
const EXP_NIVEIS = ['Bússola', 'Mapa', 'Trilha', 'Guia'];
const EXP_ESP = {
  'Sabedoria': ['Panorama da Bíblia', 'Detetive da Bíblia', 'Perguntas difíceis', 'Doutrinas da fé', 'Heróis da fé', 'Missões e povos'],
  'Estatura': ['Primeiros socorros', 'Cozinha', 'Dinheiro com sabedoria', 'Seguro na internet', 'Orientação e trilha', 'Mãos à obra'],
  'Graça com Deus': ['Oração', 'Devocional', 'Memória da Palavra', 'Adoração', 'Jejum digital', 'Meu testemunho'],
  'Graça com os outros': ['Falar em público', 'Mídia com propósito', 'Servir a cidade', 'Amizade e conflitos', 'Família', 'Liderança']
};
/* Cada especialidade gravada como "Área · Nome", para saber a área sem outra tabela */
const EXP_ESP_OPS = Object.entries(EXP_ESP).flatMap(([a, l]) => l.map(n => `${a} · ${n}`));
const EXP_PRESENCA_MIN = 75; // % de presença para subir de nível

/* ---------- Definição dos módulos ----------
   Cada módulo vira automaticamente: lista + busca + filtro + formulário.  */
const MODULOS = [
  { id: 'painel', nome: 'Painel', icone: '📊', custom: renderPainel },
  { id: 'acervo', nome: 'Acervo de Ensino', icone: '📘', custom: () => renderAcervo() },

  { id: 'pessoas', nome: 'Membros e Pessoas', icone: '👥',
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
    calc: { _passo: r => tagProximoPasso(r) }, rotulos: { _passo: 'Próximo passo' },
    acoesExtra: r => `<button class="btn peq" onclick="ficha('${r.id}')">Ficha</button>` + botaoTransferir(r) },

  { id: 'familias', nome: 'Famílias', icone: '👨‍👩‍👧',
    desc: 'Agrupe as pessoas da mesma casa. Para incluir alguém, abra o cadastro da pessoa (ou da criança no Kids) e escolha a família. Quem estiver marcado como Responsável ou Cônjuge pode buscar as crianças no Kids.',
    campos: [
      { k: 'nome', l: 'Nome da família', req: 1, ph: 'ex.: Família Souza' },
      { k: 'telefone', l: 'WhatsApp da casa', t: 'tel' },
      { k: 'bairro', l: 'Bairro' },
      { k: 'endereco', l: 'Endereço' },
      { k: 'obs', l: 'Observações', t: 'textarea', largo: 1 }
    ],
    colunas: ['nome', '_resp', '_qtd', 'bairro', 'telefone'],
    calc: { _resp: r => esc(responsaveisDa(r.id).map(p => p.nome).join(', ')) || '<span style="color:#b5c1c3">—</span>',
            _qtd: r => membrosDa(r.id).length },
    rotulos: { _resp: 'Responsáveis', _qtd: 'Pessoas' },
    acoesExtra: r => `<button class="btn peq sec" onclick="verFamilia('${r.id}')">Ver</button>` },

  { id: 'visitantes', nome: 'Novos Conectados', icone: '✨',
    desc: 'Visitantes e novos convertidos. Cada pessoa tem um consolidador e um prazo para o próximo contato: 48h depois da visita e, a partir daí, o prazo combinado em cada contato.',
    filtro: 'etapa', topo: renderTopoVisitantes, custom: renderVisitantes,
    aoSalvar: n => { if (!n.prazo) n.prazo = addDias(n.data || hojeISO(), 2); },
    campos: [
      { k: 'nome', l: 'Nome', req: 1, largo: 1 },
      { k: 'telefone', l: 'WhatsApp', t: 'tel' },
      { k: 'bairro', l: 'Bairro' },
      { k: 'data', l: 'Data da 1ª visita', t: 'date', padrao: hojeISO },
      { k: 'origem', l: 'Como chegou', t: 'select', op: ['Culto', 'Site', 'GC', 'Evangelismo', 'Convite de membro', 'Redes sociais'] },
      { k: 'interesse', l: 'Interesse', t: 'select', op: ['Quero visitar um culto', 'Aceitei Jesus e quero acompanhamento', 'Quero participar de um GC', 'Quero me batizar', 'Reconciliação', 'Quero servir em um ministério'] },
      { k: 'participa', l: 'Participa', t: 'select', op: ['No templo, em Eldorado do Sul', 'Online, pelo YouTube ou Facebook', 'Em um GC, numa casa', 'Ainda não vim, quero conhecer'], vazio: 1 },
      { k: 'cidade', l: 'Cidade (se online)' },
      { k: 'momento', l: 'Momento da caminhada', t: 'select', op: ['É a minha primeira vez', 'Entreguei minha vida a Jesus', 'Estou voltando para Deus', 'Já venho há algum tempo', 'Sou de outra igreja, estou visitando'], vazio: 1 },
      { k: 'horario', l: 'Melhor horário para contato', t: 'select', op: ['Qualquer horário', 'Manhã', 'Tarde', 'Noite'], vazio: 1 },
      { k: 'consolidador', l: 'Consolidador responsável', t: 'select', ref: 'pessoas', vazio: 1 },
      { k: 'prazo', l: 'Próximo contato até', t: 'date', padrao: () => addDias(hojeISO(), 2) },
      { k: 'etapa', l: 'Etapa', t: 'select', op: ETAPAS },
      { k: 'obs', l: 'Anotações do acompanhamento', t: 'textarea', largo: 1 }
    ],
    colunas: ['data', 'nome', 'telefone', 'origem', 'consolidador', '_prazo', 'etapa'],
    calc: { _prazo: r => tagPrazo(r) }, rotulos: { _prazo: 'Próximo contato' },
    acoesExtra: r => `<button class="btn peq" onclick="registrarContato('${r.id}')">📞 Contato</button>` + linkZap(r.telefone) },

  { id: 'ministerios', nome: 'Ministérios', icone: '🎯',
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
    rotulos: { _voluntarios: 'Voluntários' } },

  { id: 'escalas', nome: 'Escalas', icone: '🗓️',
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
    calc: { _alerta: r => { const a = problemasEscala(r); return a.length ? `<span class="tag vermelho" title="${esc(a.join(' / '))}">⚠ ${a.length > 1 ? a.length + ' avisos' : (a[0].startsWith('Indisponível') ? 'indisponível' : 'conflito')}</span>` : ''; } },
    rotulos: { _alerta: 'Aviso' } },

  { id: 'bloqueios', nome: 'Indisponibilidades', icone: '🚫',
    desc: 'Datas em que o voluntário avisou que não pode servir (viagem, trabalho, saúde). A escala avisa antes de colocar a pessoa nessas datas.',
    ordem: 'de',
    campos: [
      { k: 'pessoa', l: 'Voluntário', t: 'select', ref: 'pessoas', req: 1 },
      { k: 'de', l: 'De', t: 'date', req: 1, padrao: hojeISO },
      { k: 'ate', l: 'Até', t: 'date', req: 1, padrao: hojeISO },
      { k: 'motivo', l: 'Motivo', ph: 'ex.: viagem' }
    ],
    validar: n => n.ate < n.de ? { texto: 'A data final é anterior à inicial.' } : null,
    colunas: ['pessoa', 'de', 'ate', 'motivo'] },

  { id: 'kids', nome: 'Kids – Check-in', icone: '🧸', custom: renderKids },

  { id: 'expedicionarios', nome: 'Expedicionários', icone: '🧭',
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
    calc: { _idade: r => idadeDe(r.nascimento) ?? '—',
            _insignias: r => `<span title="${esc((r.insignias || []).join('\n'))}">${(r.insignias || []).length}</span>`,
            _freq: r => { const f = expFrequencia(r); return f == null ? '—' : `<span class="tag ${f >= EXP_PRESENCA_MIN ? 'verde' : 'amarelo'}">${f}%</span>`; },
            _subir: r => tagSubirNivel(r) },
    rotulos: { _idade: 'Idade', _insignias: 'Insígnias', _freq: 'Presença', _subir: 'Próximo nível' },
    acoesExtra: r => (expProntoSubir(r) ? `<button class="btn peq" onclick="subirNivel('${r.id}')">⬆ Subir</button>` : '') + linkZap(r.telefone) },

  { id: 'expEquipes', nome: 'Expedição – Equipes', icone: '🚩',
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
    calc: { _membros: r => { const n = tabela('expedicionarios').filter(x => x.equipe === r.id && x.status !== 'Inativo').length;
              return n > 6 ? `<span class="tag amarelo" title="Ideal: 5 a 6">${n}</span>` : n; },
            _pontos: r => pontosEquipe(r.id) },
    rotulos: { _membros: 'Expedicionários', _pontos: 'Pontos' } },

  { id: 'expEncontros', nome: 'Expedição – Encontros', icone: '📋',
    desc: 'Um registro por encontro, com a lista de presença. A presença conta para subir de nível.', ordem: 'data',
    campos: [
      { k: 'data', l: 'Data', t: 'date', req: 1, padrao: hojeISO },
      { k: 'tema', l: 'Palavra / tema', largo: 1 },
      { k: 'especialidade', l: 'Oficina (especialidade)', t: 'select', op: EXP_ESP_OPS, vazio: 1, largo: 1 },
      { k: 'presencas', l: 'Quem esteve presente', t: 'multi', ref: 'expedicionarios', largo: 1 },
      { k: 'obs', l: 'Como foi', t: 'textarea', largo: 1 }
    ],
    colunas: ['data', 'tema', 'especialidade', '_pres'],
    calc: { _pres: r => `${(r.presencas || []).length} presentes` }, rotulos: { _pres: 'Presença' } },

  { id: 'expPontos', nome: 'Expedição – Pontos', icone: '🏆',
    desc: 'Pontos das equipes: presença, Bíblia trazida, tarefa feita e desafios. O ranking aparece em Equipes.', filtro: 'equipe', ordem: 'data',
    campos: [
      { k: 'data', l: 'Data', t: 'date', req: 1, padrao: hojeISO },
      { k: 'equipe', l: 'Equipe', t: 'select', ref: 'expEquipes', req: 1 },
      { k: 'motivo', l: 'Motivo', t: 'select', op: ['Presença', 'Bíblia trazida', 'Tarefa de casa', 'Desafio vencido', 'Visitante trazido', 'Outro'] },
      { k: 'pontos', l: 'Pontos', t: 'number', req: 1 },
      { k: 'obs', l: 'Observação' }
    ],
    colunas: ['data', 'equipe', 'motivo', 'pontos', 'obs'] },

  { id: 'gcs', nome: "GC's – Grupos de Conexão", icone: '🏠',
    desc: 'Grupos de Conexão ativos aparecem automaticamente no site. Use ✓ Presença depois de cada encontro: com a lista de quem veio, o sistema avisa quem está faltando.',
    topo: renderAlertasGc,
    acoesExtra: r => `<button class="btn peq" onclick="lancarPresenca('${r.id}')">✓ Presença</button>`,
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
    rotulos: { _membros: 'Membros' } },

  { id: 'relatoriosGc', nome: 'Relatórios de GC', icone: '📝',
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
    calc: { _lista: r => r.presencas?.length ? `<span class="tag verde">${r.presencas.length} nomes</span>` : '<span style="color:#b5c1c3">sem lista</span>' },
    rotulos: { _lista: 'Lista de presença' } },

  { id: 'cultos', nome: 'Cultos e Presença', icone: '⛪',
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
    calc: { _total: r => (+r.adultos || 0) + (+r.criancas || 0) }, rotulos: { _total: 'Total' } },

  { id: 'eventos', nome: 'Eventos', icone: '🎉',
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
      { k: 'perguntas', l: 'Perguntas da inscrição (uma por linha)', t: 'textarea', largo: 1,
        ph: 'Idade\nTamanho da camiseta: P, M, G, GG\nAlguma alergia ou restrição?\n(com opções depois dos dois-pontos vira lista; termine com * para ser obrigatória)' }
    ],
    validar: r => r.inscSite === 'Sim' && r.site !== 'Sim' ? { aviso: 'Para receber inscrições pelo site, o evento também precisa estar marcado "Mostrar na página da congregação".' } : null,
    colunas: ['data', 'hora', 'titulo', 'ministerio', 'local', '_insc', 'status', '_site'],
    calc: { _insc: r => { const n = inscritosDe(r.id).length || +r.inscritos || 0;
      return `${n}${r.vagas ? ' / ' + r.vagas : ''}${r.vagas && n >= +r.vagas ? ' <span class="tag vermelho">lotado</span>' : ''}`; },
      _site: r => r.site === 'Sim' ? '<span class="tag verde">🌐 No site</span>' : '' },
    rotulos: { _insc: 'Inscritos', _site: 'Site' },
    acoesExtra: r => `<button class="btn peq" onclick="verInscritos('${r.id}')">👥 Inscritos</button>` },

  { id: 'inscricoes', nome: 'Inscrições', icone: '🎟️',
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
    calc: { _nome: r => esc(nomeInscrito(r)), _fone: r => esc(foneInscrito(r)),
            pago: r => `<span class="tag ${r.pago === 'Pago' ? 'verde' : r.pago === 'Isento' ? 'azul' : 'amarelo'}">${esc(r.pago || 'Pendente')}</span>`,
            presente: r => r.presente === 'Chegou' ? '<span class="tag verde">✓ chegou</span>' : '' },
    rotulos: { _nome: 'Nome', _fone: 'WhatsApp' },
    acoesExtra: r => r.presente === 'Chegou' ? '' : `<button class="btn peq" onclick="marcarChegada('${r.id}')">✓ Chegou</button>` },

  { id: 'trilha', nome: 'Trilha de Discipulado', icone: '🧭', custom: renderTrilha },
  { id: 'turmas', nome: 'Escola – Turmas', icone: '🎓',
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
    rotulos: { _alunos: 'Alunos' } },

  { id: 'matriculas', nome: 'Escola – Alunos', icone: '📚',
    desc: 'Matrículas, frequência e conclusão de cada aluno. Os módulos seguem em ordem: para entrar no Módulo 2 é preciso ter concluído o Módulo 1, e assim por diante (o pastor pode autorizar exceções).', filtro: 'situacao',
    validar: validarMatricula,
    campos: [
      { k: 'aluno', l: 'Aluno', t: 'select', ref: 'pessoas', req: 1 },
      { k: 'turma', l: 'Turma', t: 'select', ref: 'turmas', req: 1, largo: 1 },
      { k: 'frequencia', l: 'Frequência (%)', t: 'number' },
      { k: 'situacao', l: 'Situação', t: 'select', op: ['Cursando', 'Concluído', 'Desistente'] }
    ],
    colunas: ['aluno', 'turma', 'frequencia', 'situacao'] },

  { id: 'oracao', nome: 'Pedidos de Oração', icone: '🙏',
    desc: 'Pedidos recebidos pelo site e nos cultos. Pedidos sigilosos só aparecem para o pastor.', filtro: 'status', ordem: 'data',
    campos: [
      { k: 'nome', l: 'Nome' },
      { k: 'data', l: 'Data', t: 'date', padrao: hojeISO },
      { k: 'pedido', l: 'Pedido', t: 'textarea', req: 1, largo: 1 },
      { k: 'sigiloso', l: 'Sigiloso', t: 'select', op: ['Não', 'Sim'] },
      { k: 'responsavel', l: 'Intercessor responsável', t: 'select', ref: 'pessoas', vazio: 1 },
      { k: 'status', l: 'Status', t: 'select', op: ['Aberto', 'Em oração', 'Respondido'] }
    ],
    colunas: ['data', 'nome', 'pedido', 'responsavel', 'status'],
    oculta: r => r.sigiloso === 'Sim' && perfil !== 'pastor' },

  { id: 'pastoral', nome: 'Gabinete Pastoral', icone: '🔒',
    desc: 'Aconselhamentos e visitas. Acesso restrito ao pastor.', ordem: 'data',
    campos: [
      { k: 'pessoa', l: 'Pessoa', req: 1 },
      { k: 'data', l: 'Data', t: 'date', padrao: hojeISO },
      { k: 'tipo', l: 'Tipo', t: 'select', op: ['Aconselhamento', 'Visita domiciliar', 'Visita hospitalar', 'Luto', 'Casais', 'Libertação', 'Batismo (entrevista)'] },
      { k: 'responsavel', l: 'Atendido por' },
      { k: 'retorno', l: 'Retorno em', t: 'date' },
      { k: 'resumo', l: 'Anotações (confidencial)', t: 'textarea', largo: 1 }
    ],
    colunas: ['data', 'pessoa', 'tipo', 'responsavel', 'retorno'] },

  { id: 'documentos', nome: 'Documentos', icone: '📜', custom: renderDocumentos },
  { id: 'atas', nome: 'Atas e Assembleias', icone: '📖',
    desc: 'Livro de atas da Assembleia Geral, da Diretoria e do Conselho Ministerial. Para Assembleia, o sistema confere a antecedência de 10 dias do edital e o quórum da 1ª chamada (Estatuto, art. 23).',
    filtro: 'tipo', ordem: 'data', topo: renderTopoAtas, validar: validarAta,
    aoSalvar: (n, a) => { if (!n.numero) n.numero = String(Math.max(0, ...tabela('atas').map(x => +x.numero || 0)) + 1).padStart(3, '0'); },
    campos: [
      { k: 'tipo', l: 'Reunião', t: 'select', op: ['Assembleia Geral Ordinária', 'Assembleia Geral Extraordinária', 'Reunião da Diretoria', 'Conselho Ministerial', 'Conselho Fiscal'] },
      { k: 'numero', l: 'Nº da ata', ph: 'automático' },
      { k: 'data', l: 'Data', t: 'date', req: 1, padrao: hojeISO },
      { k: 'hora', l: 'Hora (1ª chamada)', t: 'time' },
      { k: 'local', l: 'Local', padrao: () => 'Sede – Av. Alvício Heller, 265, Bairro Itaí, Eldorado do Sul' , largo: 1 },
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
    acoesExtra: r => `<button class="btn peq" onclick="imprimirAta('${r.id}')">🖨 Ata</button>`
      + (r.tipo?.startsWith('Assembleia') ? ` <button class="btn peq sec" onclick="imprimirEdital('${r.id}')">📣 Edital</button> <button class="btn peq sec" onclick="listaAssembleia('${r.id}')">✍ Lista</button>` : '') },
  { id: 'listas', nome: 'Listas e WhatsApp', icone: '📇', custom: renderListas },

  { id: 'calendario', nome: 'Calendário da igreja', icone: '📅', custom: renderCalendario },
  { id: 'compromissos', nome: 'Compromissos e reuniões', icone: '📌',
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
    calc: { _para: r => esc(r.para === 'Um ministério' ? nomeDe('ministerios', r.ministerio) : (r.para || 'Toda a liderança')),
            _rep: r => r.repete && r.repete !== 'Não se repete' ? `<span class="tag azul">${esc(r.repete.toLowerCase())}${r.ate ? ' até ' + dataBR(r.ate) : ''}</span>` : '' },
    rotulos: { _para: 'Para quem', _rep: 'Repetição' } },

  { id: 'pagarReceber', nome: 'A pagar e a receber', icone: '⏳', custom: renderPagarReceber },
  { id: 'relatoriosFin', nome: 'Relatórios financeiros', icone: '📄', custom: renderRelatoriosFin },
  { id: 'financeiro', nome: 'Lançamentos', icone: '💰',
    desc: 'Dízimos, ofertas e despesas. Lance também o que ainda vai pagar ou receber (situação "Pendente") e dê baixa quando acontecer. Use o ministério como centro de custo.', filtro: 'tipo', ordem: 'data', topo: renderResumoFin,
    acoesExtra: r => r.situacao === 'Pendente' ? `<button class="btn peq" onclick="darBaixa('${r.id}')">✓ Baixa</button>` : '',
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
    calc: { _sit: r => r.situacao === 'Pendente'
      ? `<span class="tag ${r.data < hojeISO() ? 'vermelho' : 'amarelo'}">${r.data < hojeISO() ? 'vencido' : r.tipo === 'Saída' ? 'a pagar' : 'a receber'}</span>` : '<span class="tag verde">ok</span>' },
    rotulos: { _sit: 'Situação' } },

  { id: 'contas', nome: 'Contas e Caixa', icone: '🏦',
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
    rotulos: { _saldo: 'Saldo atual' } },

  { id: 'missoes', nome: 'Missões e Ação Social', icone: '🌎',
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
    colunas: ['nome', 'tipo', 'local', 'contato', 'valorMensal', 'status'] },

  { id: 'patrimonio', nome: 'Patrimônio', icone: '🎛️',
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
    colunas: ['item', 'categoria', 'local', 'quantidade', 'valor', 'estado'] },

  { id: 'avisos', nome: 'Avisos e Comunicação', icone: '📢',
    desc: 'Avisos para o culto, redes sociais e grupos de WhatsApp. Para as lives, use os <a href="../qr-live.html" target="_blank" rel="noopener">QR Codes de cadastro e oração</a>.', ordem: 'data',
    campos: [
      { k: 'titulo', l: 'Título', req: 1, largo: 1 },
      { k: 'data', l: 'Publicar em', t: 'date', padrao: hojeISO },
      { k: 'publico', l: 'Público', t: 'select', op: ['Toda a igreja', 'Líderes', 'Jovens', 'Mulheres', 'Homens', 'Voluntários'] },
      { k: 'site', l: 'Mostrar na página da congregação?', t: 'select', op: ['Não', 'Sim'], padrao: () => 'Não' },
      { k: 'texto', l: 'Texto', t: 'textarea', largo: 1 }
    ],
    colunas: ['data', 'titulo', 'publico', 'texto', '_site'],
    calc: { _site: r => r.site === 'Sim' ? '<span class="tag verde">🌐 No site</span>' : '' }, rotulos: { _site: 'Site' },
    acoesExtra: r => `<button class="btn peq sec" onclick="copiarAviso('${r.id}')">Copiar</button>` },

  { id: 'filiais', nome: 'Congregações', icone: '⛪', so: 'pastor',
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
    validar: validarFilial, aoSalvar: aoSalvarFilial, acoesExtra: acoesFilial, antesExcluir: bloqueioExcluirFilial, aoExcluir: aoExcluirFilial },
  { id: 'paginaFilial', nome: 'Página da congregação', icone: '🌐', custom: renderPaginaFilial, so: 'pastor' },
  { id: 'secoes', nome: 'Seções da página', icone: '🧩', so: 'pastor', ordem: 'inicio',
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
    calc: { _periodo: r => periodoSecao(r),
            status: r => `<span class="tag ${r.status === 'Publicada' ? 'verde' : 'amarelo'}">${esc(r.status || 'Rascunho')}</span>` },
    rotulos: { _periodo: 'No ar', posicao: 'Onde aparece' },
    validar: validarSecao,
    acoesExtra: r => `<button class="btn peq sec" onclick="previaPagina('${esc(filialDe(r))}')">👁 Prévia</button>` },
  { id: 'fotosSite', nome: 'Fotos da congregação', icone: '📷', custom: renderFotosSite, so: 'pastor' },
  { id: 'lgpd', nome: 'Privacidade (LGPD)', icone: '🔒', custom: () => renderLgpd(), so: 'pastor' },
  { id: 'historico', nome: 'Histórico de alterações', icone: '🕘', custom: renderHistorico, so: 'pastor' },
  { id: 'config', nome: 'Usuários e configurações', icone: '⚙️', custom: renderConfig, so: 'pastor' }
];
const MOD = Object.fromEntries(MODULOS.filter(m => m.id).map(m => [m.id, m]));

/* ---------- Menu: 6 áreas, com subgrupos ----------
   Um item pode ser o id de um módulo, { sub: 'título' } ou { abas: [...] } (vários módulos num item só, com abas no topo). */
const EXPEDICAO = { abas: ['expedicionarios', 'expEquipes', 'expEncontros', 'expPontos'], nome: 'Expedição 2:52', icone: '🧭',
  rotulos: { expedicionarios: 'Expedicionários', expEquipes: 'Equipes', expEncontros: 'Encontros', expPontos: 'Pontos' } };
const MENU = [
  { itens: ['painel'] },
  { secao: 'Agenda', icone: '📅', itens: ['calendario', 'compromissos', 'eventos', 'inscricoes'] },
  { secao: 'Secretaria', icone: '🗂️', itens: [
    { sub: 'Pessoas' }, 'pessoas', 'familias',
    { sub: 'Registros oficiais' }, 'cultos', 'documentos', 'atas',
    { sub: 'Comunicação' }, 'avisos', 'listas'] },
  { secao: 'Ministérios', icone: '🎯', itens: [
    { sub: 'Gestão dos ministérios' }, 'ministerios', 'escalas', 'bloqueios',
    { sub: 'Pastoral e Intercessão' }, 'pastoral', 'oracao',
    { sub: 'Evangelismo e Consolidação' }, 'visitantes',
    { sub: 'Grupos de Conexão' }, 'gcs', 'relatoriosGc',
    { sub: 'Novas Gerações' }, 'kids', EXPEDICAO,
    { sub: 'Missões e Ação Social' }, 'missoes'] },
  { secao: 'Escolas', icone: '🎓', itens: ['acervo', 'trilha', { sub: 'Seminário Fundamentados no Propósito' }, 'turmas', 'matriculas'] },
  { secao: 'Financeiro', icone: '💰', itens: ['financeiro', 'pagarReceber', 'contas', 'relatoriosFin'] },
  { secao: 'ADM', icone: '🏛️', itens: ['filiais', { sub: 'Site da congregação' }, 'paginaFilial', 'secoes', 'fotosSite', { sub: 'Administração' }, 'patrimonio', 'lgpd', 'historico', 'config'] }
];

/* ---------- Áreas relacionadas: atalhos no topo de cada tela ----------
   'acervo:area' abre o Acervo já na área certa. */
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
  filiais: ['paginaFilial', 'config', 'historico'], paginaFilial: ['secoes', 'fotosSite', 'eventos', 'avisos', 'filiais'], secoes: ['paginaFilial', 'fotosSite', 'eventos'], fotosSite: ['secoes', 'paginaFilial'], historico: ['filiais', 'config'], config: ['filiais', 'historico']
};
const ACERVO_ROTULO = { escola: 'apostilas da Escola', faixas: 'material das faixas etárias', ministerios: 'manuais dos ministérios',
  gcs: 'roteiros de GC', processos: 'processos da igreja', lideranca: 'formação de líderes' };
function abrirAcervo(area) {
  Object.assign(ac, { v: 'area', area, col: null, id: null });
  if (location.hash === '#acervo') renderAcervo(); else location.hash = 'acervo';
}
MOD.pastoral.so = 'pastor';

/* ---------- Dados iniciais ---------- */
function semear() {
  if (db._semeado) return;
  if (Nuvem.ativa && !['pastor', 'secretaria'].includes(perfil)) return; // só quem cadastra tudo monta a base inicial
  db.ministerios = MINISTERIOS_BASE.map(m => ({ id: novoId(), nome: m.nome, icone: m.icone, desc: m.desc, status: m.apoio ? 'Em formação' : 'Ativo' }));
  const idMin = n => db.ministerios.find(m => m.nome === n).id;
  const pastor = { id: novoId(), nome: 'William R. Bica Naiff', tipo: 'Membro', status: 'Ativo', sexo: 'Masculino', nascimento: '', batizado: 'Sim', ministerios: [idMin('Apostólico'), idMin('Pastoral')], obs: 'Pastor. Preencher a data de nascimento.' };
  db.pessoas = [pastor];
  db.ministerios.find(m => m.nome === 'Pastoral').lider = pastor.id;
  db._v = 2;
  db.cultos = [
    { id: novoId(), data: '2021-12-19', tipo: 'Céus e Terra (domingo)', tema: 'Culto Céus e Terra', video: 'https://www.youtube.com/watch?v=aDeq7v4HBFU' },
    { id: novoId(), data: '2021-12-15', tipo: 'Aviva-nos (quarta)', tema: 'Culto Aviva-nos', video: 'https://www.youtube.com/watch?v=ay1419DnGZk' },
    { id: novoId(), data: '2021-12-05', tipo: 'Santa Ceia', tema: 'Santa Ceia', video: 'https://www.youtube.com/watch?v=fbizY_X9giE' }
  ];
  db._semeado = 1;
  salvar();
}

/* Migração v1 → v2: vínculos gravados pelo nome passam a ser gravados pelo ID */
function migrar() {
  if (!db._semeado || db._v >= 2) return;
  if (Nuvem.ativa && !['pastor', 'secretaria'].includes(perfil)) return;
  const porNome = ref => Object.fromEntries(tabela(ref).map(r => [REF[ref].rot(r), r.id]));
  // rótulo antigo das turmas usava o nome do professor, antes de migrar
  const turmasAntigas = Object.fromEntries(tabela('turmas').map(t =>
    [`${(t.modulo || '').split(' –')[0]} · ${t.professor || 's/ prof.'} · ${dataBR(t.inicio)}`, t.id]));
  const mapas = { pessoas: porNome('pessoas'), gcs: porNome('gcs'), ministerios: porNome('ministerios'), turmas: turmasAntigas };
  const ids = ref => new Set(tabela(ref).map(r => r.id));
  for (const m of MODULOS) {
    if (!m.campos) continue;
    for (const c of m.campos.filter(c => c.ref)) {
      const ok = ids(c.ref), conv = v => (!v || ok.has(v)) ? v : (mapas[c.ref][v] || v);
      tabela(m.id).forEach(r => { if (r[c.k] != null) r[c.k] = Array.isArray(r[c.k]) ? r[c.k].map(conv) : conv(r[c.k]); });
    }
  }
  db._v = 2;
  salvar();
}

/* ---------- Login ---------- */
function montarLogin() {
  $('#login-demo').hidden = Nuvem.ativa;
  $('#login-nuvem').hidden = !Nuvem.ativa;
  if (!Nuvem.ativa) {
    $('#perfis').innerHTML = Object.entries(PERFIS).map(([k, p]) =>
      `<button onclick="entrar('${k}')"><span>${p.icone}</span><div><b>${p.nome}</b><small>${p.desc}</small></div></button>`).join('');
    return;
  }
  let criando = false;
  const msg = (t, ok) => { $('#lg-msg').textContent = t; $('#lg-msg').classList.toggle('ok', !!ok); };
  $('#lg-trocar').onclick = () => {
    criando = !criando; msg(''); $('#lg-senha').value = '';
    $('#lg-nome-l').hidden = !criando;
    $('#lg-senha').autocomplete = criando ? 'new-password' : 'current-password';
    $('#lg-botao').textContent = criando ? 'Criar conta' : 'Entrar';
    $('#lg-trocar').textContent = criando ? 'Já tenho conta: entrar' : 'Primeiro acesso? Criar conta';
  };
  $('#lg-esqueci').onclick = async () => {
    const email = $('#lg-email').value.trim();
    if (!email) return msg('Digite o seu e-mail acima e clique de novo em "Esqueci a senha".');
    const { error } = await Nuvem.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    msg(error ? 'Não foi possível enviar: ' + error.message : 'Enviamos um link para o seu e-mail para criar uma nova senha.', !error);
  };
  $('#login-nuvem').onsubmit = async e => {
    e.preventDefault();
    const email = $('#lg-email').value.trim(), senha = $('#lg-senha').value;
    $('#lg-botao').disabled = true; msg(criando ? 'Criando conta…' : 'Entrando…', true);
    try {
      if (criando) {
        const { data, error } = await Nuvem.sb.auth.signUp({ email, password: senha,
          options: { data: { nome: $('#lg-nome').value.trim() }, emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        if (!data.session) {
          $('#lg-trocar').click(); $('#lg-nome').value = ''; // volta para "Entrar", com o e-mail já preenchido
          return msg(`Conta criada! Enviamos um link de confirmação para ${email}. Clique nele (veja também o spam) e depois entre aqui com a sua senha.`, true);
        }
      } else {
        const { error } = await Nuvem.sb.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
      }
      msg(''); await entrarNuvem();
    } catch (err) {
      msg(/invalid login/i.test(err.message) ? 'E-mail ou senha incorretos.'
        : /not confirmed/i.test(err.message) ? 'Confirme o seu e-mail antes de entrar (veja a caixa de entrada e o spam).'
        : /already registered/i.test(err.message) ? 'Este e-mail já tem conta. Use "Entrar" ou "Esqueci a senha".'
        : err.message);
    } finally { $('#lg-botao').disabled = false; }
  };
}
function entrar(k) { perfil = k; sessionStorage.setItem('conectar_perfil', k); iniciar(); }

/* Login na nuvem: busca o perfil do usuário e os dados que ele pode ver */
async function entrarNuvem() {
  const { data: { user } } = await Nuvem.sb.auth.getUser();
  if (!user) return;
  const { data: u, error } = await Nuvem.sb.from('erp_usuarios').select('*').eq('user_id', user.id).maybeSingle();
  if (error) { alert('Não foi possível ler o seu perfil: ' + error.message); return; }
  if (!u?.papel || !PERFIS[u.papel]) { $('#login-nuvem').hidden = true; $('#login-espera').hidden = false; return; }
  usuario = u; perfil = u.papel;
  $('#conteudo').innerHTML = '<p class="desc-mod">Carregando os dados…</p>';
  try { definirDados(await Nuvem.carregar()); }
  catch (e) { alert('Não foi possível carregar os dados: ' + e.message); return; }
  iniciar();
}
async function recarregarNuvem() {
  if (!Nuvem.ativa || !perfil || Nuvem.ocupada()) return;
  try { definirDados(await Nuvem.carregar()); montarMenu(); rota(); } catch (e) { console.error(e); }
}
window.addEventListener('nuvem-recarregar', recarregarNuvem);
/* Ao voltar para a aba depois de um tempo, traz o que os outros lançaram */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Nuvem.ativa && Nuvem.idadeMin() > 2 && !$('#dlg').open) recarregarNuvem();
});

async function sair() {
  if (Nuvem.ativa) {
    if (Nuvem.ocupada() && !confirm('Ainda há alterações sendo salvas. Sair mesmo assim?')) return;
    await Nuvem.sb.auth.signOut();
    definirDados({}); usuario = null;
    $('#login-espera').hidden = true; $('#login-nuvem').hidden = false; $('#lg-senha').value = '';
  }
  sessionStorage.removeItem('conectar_perfil'); perfil = null; location.hash = '';
  $('#conteudo').innerHTML = ''; $('#app').hidden = true; $('#login').hidden = false;
}

function iniciar() {
  if (!Nuvem.ativa) definirDados(dbLer());
  semear();
  migrar();
  migrarFiliais();
  $('#login').hidden = true; $('#app').hidden = false;
  $('#perfil-atual').textContent = PERFIS[perfil].icone + ' ' + (usuario?.nome || PERFIS[perfil].nome);
  $('#perfil-atual').title = PERFIS[perfil].nome + (usuario?.email ? ' · ' + usuario.email : '');
  montarMenu();
  rota();
}
function visivel(m) { return pode(m.id) && (!m.so || m.so === perfil); }
const menuFechadas = new Set();   // seções recolhidas (só nesta aba do navegador)
function contadorMenu(id) {
  return id === 'oracao' ? tabela('oracao').filter(o => o.status === 'Aberto' && !MOD.oracao.oculta(o)).length
       : id === 'visitantes' ? tabela('visitantes').filter(v => ['atrasado', 'hoje'].includes(situacaoPrazo(v).s)).length
       : id === 'gcs' ? alertasGc().ausentes.length
       : id === 'pagarReceber' ? tabela('financeiro').filter(f => f.situacao === 'Pendente' && f.data < hojeISO()).length : 0;
}
function montarMenu() {
  montarSeletorFilial();
  const link = (href, ids, icone, nome, n) =>
    `<a href="#${href}" data-ids="${ids.join(' ')}">${icone} ${esc(nome)}${n ? `<span class="badge">${n}</span>` : ''}</a>`;
  let html = '';
  for (const s of MENU) {
    let corpo = '', subPend = '';
    for (const it of s.itens) {
      if (typeof it === 'object' && it.sub) { subPend = `<div class="sub">${esc(it.sub)}</div>`; continue; }
      let a = '';
      if (typeof it === 'object' && it.abas) {
        const vis = it.abas.filter(id => MOD[id] && visivel(MOD[id]));
        if (vis.length) a = link(vis[0], vis, it.icone, it.nome, 0);
      } else if (MOD[it] && visivel(MOD[it])) a = link(it, [it], MOD[it].icone, MOD[it].nome, contadorMenu(it));
      if (a) { corpo += subPend + a; subPend = ''; }
    }
    if (!corpo) continue;   // seção sem nenhum item liberado para este perfil não aparece
    html += s.secao
      ? `<details class="secao" data-secao="${s.secao}" ${menuFechadas.has(s.secao) ? '' : 'open'}><summary>${s.icone} ${s.secao}</summary>${corpo}</details>`
      : corpo;
  }
  $('#menu').innerHTML = html;
  $('#menu').querySelectorAll('details.secao').forEach(d => d.ontoggle = () => d.open ? menuFechadas.delete(d.dataset.secao) : menuFechadas.add(d.dataset.secao));
  marcarMenu();
}
function marcarMenu(id = location.hash.slice(1) || 'painel') {
  $('#menu').querySelectorAll('a').forEach(a => a.classList.toggle('ativo', a.dataset.ids.split(' ').includes(id)));
}
// Abas (Expedição) e atalhos para as áreas relacionadas, acima do conteúdo da tela.
function desenharRelacionados(id) {
  const el = $('#relacionados');
  let html = '';
  if (EXPEDICAO.abas.includes(id)) {
    const vis = EXPEDICAO.abas.filter(x => visivel(MOD[x]));
    html += `<div class="abas">${vis.map(x => `<a href="#${x}" class="${x === id ? 'ativa' : ''}">${MOD[x].icone} ${EXPEDICAO.rotulos[x]}</a>`).join('')}</div>`;
  }
  const atalhos = (RELACIONADOS[id] || []).map(r => {
    if (r.startsWith('acervo:')) { const area = r.slice(7);
      return pode('acervo') ? `<button type="button" class="atalho" onclick="abrirAcervo('${area}')">📘 ${ACERVO_ROTULO[area]}</button>` : ''; }
    return MOD[r] && visivel(MOD[r]) ? `<a class="atalho" href="#${r}">${MOD[r].icone} ${esc(MOD[r].nome)}</a>` : '';
  }).filter(Boolean);
  if (atalhos.length) html += `<div class="atalhos"><small>Relacionados:</small>${atalhos.join('')}</div>`;
  el.innerHTML = html;
  el.hidden = !html;
}

/* ---------- Roteamento ---------- */
function rota() {
  if (!perfil) return;
  if (!Nuvem.ativa) definirDados(dbLer());
  let id = location.hash.slice(1) || 'painel';
  if (!MOD[id] || !visivel(MOD[id])) id = 'painel';
  const m = MOD[id];
  marcarMenu(id);
  desenharRelacionados(id);
  $('#titulo').textContent = m.icone + ' ' + m.nome;
  $('#lateral').classList.remove('aberta');
  m.custom ? m.custom(m) : renderLista(m);
}
window.addEventListener('hashchange', rota);
$('#btn-menu').onclick = () => $('#lateral').classList.toggle('aberta');

/* ---------- Lista genérica ---------- */
const estado = {};
function rotulo(m, k) { return m.rotulos?.[k] || m.campos.find(c => c.k === k)?.l || k; }
function valorCel(m, r, k) {
  if (m.oculta?.(r) && ['pedido', 'nome'].includes(k)) return k === 'pedido' ? '🔒 Pedido sigiloso' : '—';
  if (m.calc?.[k]) return m.calc[k](r);
  const c = m.campos.find(c => c.k === k) || {}, v = r[k];
  if (v == null || v === '') return '<span style="color:#b5c1c3">—</span>';
  if (c.t === 'date') return dataBR(v);
  if (c.t === 'money') return brl(v);
  if (c.t === 'multi') return v.map(x => `<span class="tag">${esc(c.ref ? nomeDe(c.ref, x) : x)}</span>`).join(' ');
  if (c.ref) return esc(nomeDe(c.ref, v));
  if (['status', 'etapa', 'confirmado', 'situacao', 'tipo'].includes(k)) return `<span class="tag ${corTag(v)}">${esc(v)}</span>`;
  if (c.t === 'textarea' || k === 'pedido') return esc(String(v).slice(0, 90)) + (String(v).length > 90 ? '…' : '');
  return esc(v);
}
function corTag(v) {
  if (['Ativo', 'Confirmado', 'Concluído', 'Respondido', 'Membro', 'Batizado', 'Entrada', 'Realizado'].includes(v)) return 'verde'; // 'Realizado' serve a eventos e ao financeiro
  if (['Inativo', 'Não pode', 'Desistente', 'Saída', 'Cancelado', 'Falecido'].includes(v)) return 'vermelho';
  if (['Pendente', 'Aberto', 'Novo contato', 'Em formação', 'Inscrições abertas'].includes(v)) return 'amarelo';
  return 'azul';
}
function renderLista(m) {
  const st = estado[m.id] = estado[m.id] || { busca: '', filtro: '' };
  const campoF = m.filtro && m.campos.find(c => c.k === m.filtro);
  const opsF = campoF ? opsDe(campoF) : [];
  $('#conteudo').innerHTML = `
    ${m.desc ? `<p class="desc-mod">${m.desc}</p>` : ''}
    <div id="topo-mod"></div>
    <div class="ferramentas">
      <input id="busca" placeholder="Buscar..." value="${esc(st.busca)}">
      ${campoF ? `<select id="filtro"><option value="">${campoF.l}: todos</option>${opsF.map(o => `<option value="${esc(o.v)}" ${o.v === st.filtro ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>` : ''}
      <button class="btn sec" onclick="exportarCSV('${m.id}')">⬇ Exportar</button>
      <button class="btn" onclick="editar('${m.id}')">+ Novo</button>
    </div>
    <div class="caixa"><div class="tabela-wrap" id="tab"></div></div>`;
  $('#busca').oninput = e => { st.busca = e.target.value; desenharTabela(m); };
  if (campoF) $('#filtro').onchange = e => { st.filtro = e.target.value; desenharTabela(m); };
  if (m.topo) m.topo($('#topo-mod'));
  desenharTabela(m);
}
function linhasFiltradas(m) {
  const st = estado[m.id] || {};
  let rows = tabela(m.id).filter(r => !m.esconder?.(r));   // registros que este perfil não deve nem saber que existem
  if (st.filtro) rows = rows.filter(r => r[m.filtro] === st.filtro);
  if (st.busca) {
    const b = st.busca.toLowerCase();
    rows = rows.filter(r => !m.oculta?.(r) && m.campos.map(c => textoCampo(c, r[c.k])).join(' ').toLowerCase().includes(b));
  }
  if (m.ordem) rows.sort((a, b) => (b[m.ordem] || '').localeCompare(a[m.ordem] || ''));
  else {
    const c0 = m.campos.find(c => c.k === m.colunas[0]);
    rows.sort((a, b) => textoCampo(c0, a[m.colunas[0]]).localeCompare(textoCampo(c0, b[m.colunas[0]])));
  }
  return rows;
}
function desenharTabela(m) {
  const rows = linhasFiltradas(m);
  if (!rows.length) { $('#tab').innerHTML = `<div class="vazio">Nenhum registro ainda. Clique em <b>+ Novo</b> para começar.</div>`; return; }
  const colF = mostrarColunaFilial(m);
  $('#tab').innerHTML = `<table><thead><tr>${colF ? '<th>Congregação</th>' : ''}${m.colunas.map(k => `<th>${rotulo(m, k)}</th>`).join('')}<th></th></tr></thead><tbody>
    ${rows.map(r => `<tr>${colF ? `<td>${esc(nomeFilial(filialDe(r)))}</td>` : ''}${m.colunas.map(k => `<td class="${['pedido', 'texto', 'tema', 'ministerios', 'turma', 'modulo'].includes(k) ? 'quebra' : ''}">${valorCel(m, r, k)}</td>`).join('')}
      <td class="acoes">${m.acoesExtra ? m.acoesExtra(r) : ''} ${m.oculta?.(r) ? '' : `<button class="btn peq sec" onclick="editar('${m.id}','${r.id}')">Editar</button>
      <button class="btn peq perigo" onclick="excluir('${m.id}','${r.id}')" aria-label="Excluir">✕</button>`}</td></tr>`).join('')}
    </tbody></table><div class="rodape-tab">${rows.length} registro(s)</div>`;
}

/* ---------- Formulário genérico ---------- */
/* Diálogo com campos: usado pelos cadastros e pelas ações (contato, presença).
   aoSalvar(valores) pode devolver false para manter o diálogo aberto. */
function dialogo(titulo, campos, valores, aoSalvar, extraHTML = '') {
  $('#dlg-titulo').textContent = titulo;
  $('#dlg-campos').innerHTML = (extraHTML ? `<div class="extra">${extraHTML}</div>` : '') + campos.map(c => campoHTML(c, valores[c.k])).join('');
  $('#dlg-form').onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target), o = {};
    campos.forEach(c => { o[c.k] = c.t === 'multi' ? fd.getAll(c.k) : (fd.get(c.k) ?? '').toString().trim(); });
    if (aoSalvar(o) === false) return;
    salvar(); $('#dlg').close(); montarMenu(); rota();
  };
  $('#dlg').showModal();
}
function editar(mid, rid) {
  const m = MOD[mid], r = rid ? tabela(m.id).find(x => x.id === rid) : null;
  const campos = camposComFilial(m);   // em "Toda a rede", pergunta de qual congregação é
  let valores = r || Object.fromEntries(m.campos.filter(c => c.padrao).map(c => [c.k, c.padrao()]));
  if (campos !== m.campos) valores = { ...valores, filial: r ? filialDe(r) : sedeId() };
  dialogo((rid ? 'Editar · ' : 'Novo · ') + m.nome, campos, valores, o => {
    const novo = { ...(r || { id: novoId() }), ...o };
    /* validar devolve: texto (regra; só o pastor pode abrir exceção),
       { aviso } (qualquer um pode confirmar) ou { texto } (erro, não salva) */
    const v = m.validar?.(novo, r);
    if (typeof v === 'string') {
      if (perfil !== 'pastor') { alert(v); return false; }
      if (!confirm(v + '\n\nComo pastor, você pode autorizar esta exceção. Salvar mesmo assim?')) return false;
    } else if (v?.texto) { alert(v.texto); return false; }
    else if (v?.aviso && !confirm(v.aviso + '\n\nSalvar mesmo assim?')) return false;
    m.aoSalvar?.(novo, r);
    if (r) Object.assign(r, novo); else tabela(m.id).push(novo);
  });
}
function campoHTML(c, v) {
  if (c.t === 'foto' || c.t === 'fotos') return campoFotoHTML(c, v);
  const ops = (c.t === 'select' || c.t === 'multi') ? opsDe(c) : [];
  const req = c.req ? 'required' : '', cls = c.largo ? 'largo' : '', val = esc(v ?? '');
  // valor gravado que não está mais nas opções (ex.: pessoa inativa) continua aparecendo
  const comAtual = atuais => [...atuais.filter(x => x && !ops.some(o => o.v === x)).map(x => ({ v: x, t: textoCampo(c, x) })), ...ops];
  let inp;
  if (c.t === 'select') {
    const lista = comAtual(v ? [v] : []);
    inp = `<select name="${c.k}" ${req}>${c.vazio ? '<option value="">—</option>' : ''}${lista.map(o => `<option value="${esc(o.v)}" ${o.v === v ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;
  } else if (c.t === 'multi') {
    const lista = comAtual(v || []);
    inp = `<div class="multi">${lista.map(o => `<label><input type="checkbox" name="${c.k}" value="${esc(o.v)}" ${(v || []).includes(o.v) ? 'checked' : ''}>${esc(o.t)}</label>`).join('')}</div>`;
  } else if (c.t === 'textarea') {
    inp = `<textarea name="${c.k}" rows="3" ${req}>${val}</textarea>`;
  } else {
    const tipo = c.t === 'money' ? 'number" step="0.01" min="0' : (c.t || 'text');
    inp = `<input name="${c.k}" type="${tipo}" value="${val}" placeholder="${esc(c.ph || '')}" ${req}>`;
  }
  return `<label class="${cls}">${c.l}${c.req ? ' *' : ''}${inp}</label>`;
}
function excluir(mid, rid) {
  const alvo = tabela(mid).find(r => r.id === rid), bloqueio = MOD[mid].antesExcluir?.(alvo);
  if (bloqueio) return alert(bloqueio);
  if (!confirm('Excluir este registro? Esta ação não pode ser desfeita.')) return;
  MOD[mid].aoExcluir?.(alvo);
  db[mid] = tabela(mid).filter(r => r.id !== rid); salvar(); montarMenu(); rota();
}
function exportarCSV(mid) {
  const m = MOD[mid], rows = linhasFiltradas(m).filter(r => !m.oculta?.(r));
  const cab = m.campos.map(c => c.l);
  const lin = rows.map(r => m.campos.map(c => `"${textoCampo(c, r[c.k]).replace(/"/g, '""')}"`).join(';'));
  const blob = new Blob(['﻿' + [cab.join(';'), ...lin].join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `conectar-${mid}-${hojeISO()}.csv` });
  a.click();
}
function copiarAviso(id) {
  const a = tabela('avisos').find(x => x.id === id);
  navigator.clipboard.writeText(`*${a.titulo}*\n\n${a.texto || ''}\n\n_Igreja Conectar com Deus_`).then(() => alert('Aviso copiado! Cole no WhatsApp.'));
}

/* ---------- Painel ---------- */
function renderPainel() {
  const pessoas = tabela('pessoas'), mes = mesAtual(), mm = mes.slice(5);
  const membros = pessoas.filter(p => p.tipo === 'Membro' && p.status === 'Ativo').length;
  const visMes = tabela('visitantes').filter(v => (v.data || '').startsWith(mes)).length;
  const cultos = tabela('cultos').slice().sort((a, b) => a.data.localeCompare(b.data)).slice(-8);
  const media = cultos.length ? Math.round(cultos.reduce((s, c) => s + (+c.adultos || 0) + (+c.criancas || 0), 0) / cultos.length) : 0;
  const fin = tabela('financeiro').filter(f => (f.data || '').startsWith(mes) && realizado(f));
  const ent = fin.filter(f => f.tipo === 'Entrada').reduce((s, f) => s + +f.valor, 0);
  const sai = fin.filter(f => f.tipo === 'Saída').reduce((s, f) => s + +f.valor, 0);
  const aniv = pessoas.filter(p => p.status !== 'Inativo' && (p.nascimento || '').slice(5, 7) === mm).sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));
  const orac = tabela('oracao').filter(o => o.status !== 'Respondido' && !MOD.oracao.oculta(o));
  const novos = tabela('visitantes').slice().sort((a, b) => (b.data || '').localeCompare(a.data || '')).slice(0, 6);
  const maxC = Math.max(1, ...cultos.map(c => (+c.adultos || 0) + (+c.criancas || 0)));
  const vFin = pode('financeiro');

  const h = new Date().getHours(), saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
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
      ${painelMensagensDia()}
      ${painelRedes()}
      <div class="painel"><h3>Presença nos cultos</h3>
        ${cultos.some(c => c.adultos || c.criancas) ? `<div class="barras">${cultos.map(c => { const t = (+c.adultos || 0) + (+c.criancas || 0);
          return `<div><em>${t}</em><i style="height:${t / maxC * 100}%"></i>${dataBR(c.data).slice(0, 5)}</div>`; }).join('')}</div>`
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
      ${(() => { const l = agendaItens(hojeISO(), addDias(hojeISO(), 7)).filter(i => i.tipo !== 'escala').slice(0, 10);
        return `<div class="painel"><h3>📅 Próximos 7 dias</h3>
        ${l.length ? `<ul class="lista-p">${l.map(i => `<li><span><i class="cal-ponto" style="--c:${AGENDA_TIPOS[i.tipo].cor}"></i>${esc(i.titulo)}</span>
          <b>${dataBR(i.data).slice(0, 5)}${i.hora ? ' ' + i.hora : ''}</b></li>`).join('')}</ul>` : '<p class="desc-mod">Nada marcado para os próximos dias.</p>'}
        <p class="desc-mod" style="margin:.6rem 0 0"><a href="#calendario">Abrir o calendário</a></p></div>`; })()}
      ${vFin ? `<div class="painel"><h3>💰 Financeiro do mês</h3><ul class="lista-p">
        <li><span>Entradas</span><b style="color:var(--verde)">${brl(ent)}</b></li>
        <li><span>Saídas</span><b style="color:var(--vermelho)">${brl(sai)}</b></li>
        <li><span>Dízimos</span><b>${brl(fin.filter(f => f.categoria === 'Dízimo').reduce((s, f) => s + +f.valor, 0))}</b></li>
        <li><span>Ofertas</span><b>${brl(fin.filter(f => (f.categoria || '').startsWith('Oferta')).reduce((s, f) => s + +f.valor, 0))}</b></li></ul></div>` : ''}
    </div>`;
}

/* Painel: quem precisa de cuidado hoje (consolidação atrasada + ausentes do GC) */
function painelCuidado() {
  if (!pode('visitantes') && !pode('gcs')) return '';
  const atr = pode('visitantes') ? tabela('visitantes').filter(v => ['atrasado', 'hoje'].includes(situacaoPrazo(v).s))
    .sort((a, b) => prazoDe(a).localeCompare(prazoDe(b))) : [];
  const { ausentes, semGc } = pode('gcs') ? alertasGc() : { ausentes: [], semGc: [] };
  const itens = [
    ...atr.slice(0, 5).map(v => `<li><span>${esc(v.nome)}<br><small style="color:var(--muted)">Novo conectado · ${v.consolidador ? esc(nomeDe('pessoas', v.consolidador)) : 'sem consolidador'}</small></span>${tagPrazo(v)}</li>`),
    ...ausentes.slice(0, 5).map(a => `<li><span><button class="link" onclick="ficha('${a.p.id}')">${esc(a.p.nome)}</button><br><small style="color:var(--muted)">Faltou aos 3 últimos encontros · ${esc(a.g.nome)}</small></span><span class="tag vermelho">GC</span></li>`)
  ];
  return `<div class="painel ${itens.length ? 'atencao' : ''}"><h3>💛 Quem precisa de cuidado</h3>
    ${itens.length ? `<ul class="lista-p">${itens.join('')}</ul>` : '<p class="desc-mod">Nenhum contato atrasado e ninguém sumido dos GCs. 🙌</p>'}
    <p class="desc-mod" style="margin:.6rem 0 0">${pode('visitantes') ? `<a href="#visitantes">Abrir quadro de consolidação</a>` : ''}${pode('gcs') && semGc.length ? ` · <a href="#gcs">${semGc.length} pessoa(s) sem GC</a>` : ''}</p></div>`;
}

/* ---------- Funil de consolidação ---------- */
function renderFunil(el) {
  const v = tabela('visitantes');
  el.innerHTML = `<div class="funil">${ETAPAS.map(e => `<div><b>${v.filter(x => x.etapa === e).length}</b><small>${e}</small></div>`).join('')}</div>`;
}

/* ---------- Resumo financeiro ---------- */
/* Lançamentos antigos não têm situação: contam como realizados */
const realizado = f => f.situacao !== 'Pendente';
const somaTipo = (arr, t) => arr.filter(x => x.tipo === t).reduce((s, x) => s + (+x.valor || 0), 0);
function saldoConta(cid) {
  const c = tabela('contas').find(x => x.id === cid) || {};
  const l = tabela('financeiro').filter(f => f.conta === cid && realizado(f) && (!c.inicio || f.data >= c.inicio));
  return (+c.saldoInicial || 0) + somaTipo(l, 'Entrada') - somaTipo(l, 'Saída');
}
function renderResumoFin(el) {
  const ano = hojeISO().slice(0, 4), f = tabela('financeiro').filter(realizado), hoje = hojeISO();
  const mes = f.filter(x => (x.data || '').startsWith(mesAtual())), doAno = f.filter(x => (x.data || '').startsWith(ano));
  const saldo = tabela('contas').length ? tabela('contas').reduce((s, c) => s + saldoConta(c.id), 0) + (somaTipo(f.filter(x => !x.conta), 'Entrada') - somaTipo(f.filter(x => !x.conta), 'Saída'))
    : somaTipo(f, 'Entrada') - somaTipo(f, 'Saída');
  const pend = tabela('financeiro').filter(x => !realizado(x)).sort((a, b) => a.data.localeCompare(b.data));
  const em30 = pend.filter(x => x.data <= addDias(hoje, 30));
  el.innerHTML = `<div class="kpis">
    <div class="kpi dest"><small>Saldo atual</small><b>${brl(saldo)}</b></div>
    <div class="kpi"><small>Entradas do mês</small><b style="color:var(--verde)">${brl(somaTipo(mes, 'Entrada'))}</b></div>
    <div class="kpi"><small>Saídas do mês</small><b style="color:var(--vermelho)">${brl(somaTipo(mes, 'Saída'))}</b></div>
    <div class="kpi"><small>Entradas em ${ano}</small><b>${brl(somaTipo(doAno, 'Entrada'))}</b></div></div>
    <div class="paineis alertas">
      <div class="painel ${pend.some(x => x.data < hoje) ? 'atencao' : ''}"><h3>⏳ A pagar e a receber (próximos 30 dias)</h3>
        ${em30.length ? `<ul class="lista-p">${em30.map(x => `<li><span>${dataBR(x.data)} · ${esc(x.descricao || x.categoria || '')}${x.data < hoje ? ' <span class="tag vermelho">vencido</span>' : ''}</span>
          <span><b style="color:${x.tipo === 'Saída' ? 'var(--vermelho)' : 'var(--verde)'}">${x.tipo === 'Saída' ? '−' : '+'}${brl(x.valor)}</b> <button class="btn peq" onclick="darBaixa('${x.id}')">✓ Baixa</button></span></li>`).join('')}</ul>
          <p class="desc-mod" style="margin:.5rem 0 0">A pagar: <b>${brl(somaTipo(em30, 'Saída'))}</b> · A receber: <b>${brl(somaTipo(em30, 'Entrada'))}</b></p>`
          : '<p class="desc-mod">Nada pendente nos próximos 30 dias.</p>'}</div>
      <div class="painel"><h3>🏦 Saldo por conta</h3>
        ${tabela('contas').length ? `<ul class="lista-p">${tabela('contas').map(c => `<li><span>${esc(c.nome)}</span><b>${brl(saldoConta(c.id))}</b></li>`).join('')}</ul>`
          : '<p class="desc-mod">Cadastre o caixa e as contas em <a href="#contas">Contas e Caixa</a> para ver o saldo de cada uma.</p>'}</div>
      <div class="painel"><h3>📄 Relatórios</h3>
        <p><button class="btn" onclick="prestacaoContas()">Prestação de contas do mês</button></p>
        <p><button class="btn sec" onclick="extratoContribuinte()">Declaração de contribuições (por pessoa)</button></p>
        <p class="desc-mod" style="margin:0">Saem prontos para imprimir ou salvar em PDF, com espaço para as assinaturas.</p></div>
    </div>`;
}
// Tela própria para o que ainda vai ser pago ou recebido (lançamentos com situação "Pendente").
function renderPagarReceber() {
  const st = estado.pagarReceber ||= { ver: 'todos' }, hoje = hojeISO();
  const pend = tabela('financeiro').filter(x => !realizado(x)).sort((a, b) => a.data.localeCompare(b.data));
  const venc = pend.filter(x => x.data < hoje);
  const lista = pend.filter(x => st.ver === 'todos' || (st.ver === 'vencidos' ? x.data < hoje : x.tipo === st.ver));
  const filtro = (v, t) => `<button class="btn peq ${st.ver === v ? '' : 'sec'}" onclick="estado.pagarReceber.ver='${v}';rota()">${t}</button>`;
  $('#conteudo').innerHTML = `<p class="desc-mod">Contas que ainda vão ser pagas ou recebidas. Para lançar uma nova, use <b>+ Novo lançamento</b> com a situação "Pendente" e a data de vencimento. Quando acontecer, clique em ✓ Baixa.</p>
    <div class="kpis">
      <div class="kpi"><small>A pagar</small><b style="color:var(--vermelho)">${brl(somaTipo(pend, 'Saída'))}</b></div>
      <div class="kpi"><small>A receber</small><b style="color:var(--verde)">${brl(somaTipo(pend, 'Entrada'))}</b></div>
      <div class="kpi ${venc.length ? 'dest' : ''}"><small>Vencidos</small><b>${venc.length}</b></div></div>
    <div class="barra-acoes" style="display:flex;gap:.4rem;flex-wrap:wrap;margin:1rem 0">
      ${filtro('todos', 'Todos')}${filtro('Saída', 'A pagar')}${filtro('Entrada', 'A receber')}${filtro('vencidos', 'Vencidos')}
      <button class="btn peq" style="margin-left:auto" onclick="editar('financeiro')">+ Novo lançamento</button></div>
    <div class="painel">${lista.length ? `<ul class="lista-p">${lista.map(x => `<li><span>${dataBR(x.data)} · ${esc(x.descricao || x.categoria || '')}
        ${x.data < hoje ? ' <span class="tag vermelho">vencido</span>' : ''} <small>${x.tipo === 'Saída' ? 'a pagar' : 'a receber'}</small></span>
        <span><b style="color:${x.tipo === 'Saída' ? 'var(--vermelho)' : 'var(--verde)'}">${x.tipo === 'Saída' ? '−' : '+'}${brl(x.valor)}</b>
        <button class="btn peq" onclick="darBaixa('${x.id}')">✓ Baixa</button> <button class="btn peq sec" onclick="editar('financeiro','${x.id}')">Editar</button></span></li>`).join('')}</ul>`
      : '<p class="desc-mod" style="margin:0">Nada pendente aqui.</p>'}</div>`;
}
function renderRelatoriosFin() {
  $('#conteudo').innerHTML = `<p class="desc-mod">Relatórios prontos para imprimir ou salvar em PDF, com espaço para as assinaturas.</p>
    <div class="paineis">
      <div class="painel"><h3>📊 Prestação de contas do mês</h3><p class="desc-mod">Saldo inicial e final, entradas e saídas por categoria, contas pendentes e todos os lançamentos do mês. Os dízimos aparecem somados, sem identificar quem deu.</p>
        <button class="btn" onclick="prestacaoContas()">Gerar prestação de contas</button></div>
      <div class="painel"><h3>🧾 Declaração de contribuições</h3><p class="desc-mod">Comprovante anual do que uma pessoa contribuiu, para quem pedir (por exemplo, para o imposto de renda).</p>
        <button class="btn" onclick="extratoContribuinte()">Gerar declaração</button></div>
      ${painelFinRede()}
    </div>`;
}
function darBaixa(id) {
  const f = tabela('financeiro').find(x => x.id === id);
  const d = prompt(`Dar baixa em "${f.descricao || f.categoria}" (${brl(f.valor)}).\nData em que foi ${f.tipo === 'Saída' ? 'pago' : 'recebido'} (dd/mm/aaaa):`, dataBR(hojeISO()));
  if (d === null) return;
  const m = d.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return alert('Data inválida. Use o formato dd/mm/aaaa.');
  f.situacao = 'Realizado'; f.vencimento = f.data; f.data = `${m[3]}-${m[2]}-${m[1]}`;
  salvar(); rota();
}
function prestacaoContas() {
  dialogo('Prestação de contas', [{ k: 'mes', l: 'Mês', t: 'month', req: 1 }], { mes: mesAtual() }, o => {
    const mes = o.mes, ini = mes + '-01', todos = tabela('financeiro').filter(realizado);
    const antes = todos.filter(f => f.data < ini), doMes = todos.filter(f => (f.data || '').startsWith(mes));
    const saldoIni = tabela('contas').filter(c => !c.inicio || c.inicio < ini).reduce((s, c) => s + (+c.saldoInicial || 0), 0) + somaTipo(antes, 'Entrada') - somaTipo(antes, 'Saída');
    const ent = somaTipo(doMes, 'Entrada'), sai = somaTipo(doMes, 'Saída');
    const porCat = t => Object.entries(doMes.filter(f => f.tipo === t).reduce((a, f) => (a[f.categoria || 'Outros'] = (a[f.categoria || 'Outros'] || 0) + +f.valor, a), {})).sort((a, b) => b[1] - a[1]);
    const tab = (t, titulo) => { const l = porCat(t); return `<h2>${titulo}</h2><table><thead><tr><th>Categoria</th><th class="v">Valor</th></tr></thead><tbody>
      ${l.map(([c, v]) => `<tr><td>${esc(c)}</td><td class="v">${brl(v)}</td></tr>`).join('') || '<tr><td colspan="2">Nenhum lançamento.</td></tr>'}</tbody>
      <tfoot><tr><td>Total</td><td class="v">${brl(t === 'Entrada' ? ent : sai)}</td></tr></tfoot></table>`; };
    const pend = tabela('financeiro').filter(f => !realizado(f) && f.data <= addDias(mes + '-28', 10));
    const nomeMes = new Date(ini + 'T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    imprimir('Prestação de contas ' + mes, cabecalho('Prestação de contas', nomeMes) + `
      <table><tbody><tr><td>Saldo no início do mês</td><td class="v">${brl(saldoIni)}</td></tr>
        <tr><td>(+) Entradas</td><td class="v">${brl(ent)}</td></tr><tr><td>(−) Saídas</td><td class="v">${brl(sai)}</td></tr></tbody>
        <tfoot><tr><td>Saldo no fim do mês</td><td class="v">${brl(saldoIni + ent - sai)}</td></tr></tfoot></table>
      ${tab('Entrada', 'Entradas por categoria')}${tab('Saída', 'Saídas por categoria')}
      ${tabela('contas').length ? `<h2>Saldo atual por conta</h2><table><tbody>${tabela('contas').map(c => `<tr><td>${esc(c.nome)}</td><td class="v">${brl(saldoConta(c.id))}</td></tr>`).join('')}</tbody></table>` : ''}
      ${pend.length ? `<h2>Compromissos pendentes</h2><table><thead><tr><th>Vencimento</th><th>Descrição</th><th>Tipo</th><th class="v">Valor</th></tr></thead><tbody>
        ${pend.map(f => `<tr><td>${dataBR(f.data)}</td><td>${esc(f.descricao || f.categoria || '')}</td><td>${f.tipo === 'Saída' ? 'A pagar' : 'A receber'}</td><td class="v">${brl(f.valor)}</td></tr>`).join('')}</tbody></table>` : ''}
      <h2>Lançamentos do mês</h2><table><thead><tr><th>Data</th><th>Tipo</th><th>Categoria</th><th>Descrição</th><th class="v">Valor</th></tr></thead><tbody>
        ${doMes.sort((a, b) => a.data.localeCompare(b.data)).map(f => `<tr><td>${dataBR(f.data)}</td><td>${f.tipo}</td><td>${esc(f.categoria || '')}</td><td>${esc(f.descricao || '')}</td><td class="v">${f.tipo === 'Saída' ? '−' : ''}${brl(f.valor)}</td></tr>`).join('')}</tbody></table>
      <p class="sub" style="margin-top:14px">Os valores de dízimos aparecem somados por categoria, sem identificar contribuintes.</p>
      <div class="ass"><div>Tesoureiro(a)</div><div>Pastor Presidente</div><div>Conselho Fiscal</div></div>`);
  });
}
function extratoContribuinte() {
  const anos = [0, 1, 2, 3].map(i => String(+hojeISO().slice(0, 4) - i));
  dialogo('Declaração de contribuições', [
    { k: 'pessoa', l: 'Contribuinte', t: 'select', ref: 'pessoas', req: 1, largo: 1 },
    { k: 'ano', l: 'Ano', t: 'select', op: anos }
  ], { ano: anos[0] }, o => {
    const p = pessoa(o.pessoa);
    const l = tabela('financeiro').filter(f => f.pessoa === o.pessoa && f.tipo === 'Entrada' && realizado(f) && (f.data || '').startsWith(o.ano)).sort((a, b) => a.data.localeCompare(b.data));
    if (!l.length) { alert(`Nenhuma contribuição de ${p.nome} registrada em ${o.ano}.`); return false; }
    const total = l.reduce((s, f) => s + +f.valor, 0);
    imprimir('Declaração ' + p.nome, cabecalho('Declaração de contribuições', o.ano) + `
      <p>Declaramos, para os devidos fins, que <b>${esc(p.nome)}</b> contribuiu voluntariamente com a Igreja Conectar com Deus, no ano de <b>${o.ano}</b>, conforme os lançamentos abaixo, totalizando <b>${brl(total)}</b>.</p>
      <table><thead><tr><th>Data</th><th>Categoria</th><th>Forma</th><th class="v">Valor</th></tr></thead><tbody>
        ${l.map(f => `<tr><td>${dataBR(f.data)}</td><td>${esc(f.categoria || '')}</td><td>${esc(f.forma || '')}</td><td class="v">${brl(f.valor)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="3">Total em ${o.ano}</td><td class="v">${brl(total)}</td></tr></tfoot></table>
      <p>Eldorado do Sul, ${new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
      <div class="ass"><div>Tesoureiro(a)</div><div>Pastor Presidente</div></div>
      <p class="sub" style="margin-top:20px">"Cada um dê conforme determinou em seu coração, não com pesar ou por obrigação, pois Deus ama quem dá com alegria." (2 Co 9.7)</p>`);
  });
}

/* ---------- Impressão (etiquetas, lista de papel, relatórios) ---------- */
function imprimir(titulo, corpo, css = '') {
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) return alert('O navegador bloqueou a janela de impressão. Permita pop-ups para este site.');
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${esc(titulo)}</title><style>
    body{font-family:Poppins,Arial,sans-serif;color:#1d2528;margin:24px;font-size:13px}
    h1{font-size:18px;margin:0 0 4px} h2{font-size:14px;margin:18px 0 6px} .sub{color:#5d6b70;margin:0 0 14px}
    table{width:100%;border-collapse:collapse;margin:6px 0} th,td{border:1px solid #cfd8d8;padding:5px 7px;text-align:left}
    th{background:#eef4f4;font-size:11px;text-transform:uppercase} td.v,th.v{text-align:right} tfoot td{font-weight:700;background:#f6f9f9}
    .cab{display:flex;align-items:center;gap:12px;border-bottom:2px solid #18a39b;padding-bottom:10px;margin-bottom:12px}
    .cab img{height:46px} .ass{display:flex;gap:40px;margin-top:48px} .ass div{flex:1;border-top:1px solid #333;padding-top:4px;text-align:center;font-size:11px}
    @media print{body{margin:10mm} .np{display:none}} ${css}</style></head><body>
    <p class="np"><button onclick="print()">🖨 Imprimir / salvar PDF</button></p>${corpo}</body></html>`);
  w.document.close(); w.focus();
  setTimeout(() => w.print(), 400);
}
const cabecalho = (titulo, sub = '') => `<div class="cab"><img src="${location.origin}${location.pathname.replace(/erp\/[^/]*$/, '')}assets/logo-320.png" alt="">
  <div><h1>${esc(titulo)}</h1><p class="sub" style="margin:0">Igreja Conectar com Deus · Eldorado do Sul – RS${sub ? ' · ' + esc(sub) : ''}</p></div></div>`;

/* ---------- Kids check-in ---------- */
/* Salas e lotação máxima (ajuste conforme o espaço e o número de voluntários) */
const SALAS_KIDS = [
  { nome: 'Berçário (0–2)', cap: 6 }, { nome: 'Maternal (3–5)', cap: 10 },
  { nome: 'Kids (6–8)', cap: 15 }, { nome: 'Juniores (9–11)', cap: 15 }
];
function renderKids() {
  const kids = tabela('criancas'), ck = tabela('checkins').filter(c => c.data === hojeISO());
  $('#conteudo').innerHTML = `
    <p class="desc-mod">Check-in das crianças no culto de hoje (${dataBR(hojeISO())}). Cada entrada gera um código; a criança só é entregue a quem apresentar o código. Irmãos recebem o mesmo código, e o responsável leva uma etiqueta só para buscar todos.</p>
    <div class="ferramentas"><input id="busca-k" placeholder="Buscar criança ou responsável...">
      <button class="btn sec" onclick="listaPapelKids()" title="Para usar se faltar internet ou energia">🖨 Lista de papel</button>
      <button class="btn" onclick="editarCrianca()">+ Cadastrar criança</button></div>
    <div class="kpis"><div class="kpi dest"><small>Crianças presentes agora</small><b>${ck.filter(c => !c.saida).length}</b></div>
      ${SALAS_KIDS.map(s => { const n = presentesNaSala(s.nome); return `<div class="kpi ${n >= s.cap ? 'cheia' : ''}"><small>${s.nome}</small><b>${n}<span class="cap">/${s.cap}</span></b></div>`; }).join('')}</div>
    <div class="kids-grid" id="kids"></div>`;
  const desenhar = b => {
    const lista = kids.filter(k => !b || (k.nome + quemBusca(k).join(' ')).toLowerCase().includes(b.toLowerCase()));
    $('#kids').innerHTML = lista.length ? lista.map(k => {
      const c = ck.find(x => x.crianca === k.id && !x.saida), fam = tabela('familias').find(f => f.id === k.familia);
      const tel = k.telefone || fam?.telefone;
      return `<div class="kid ${c ? 'dentro' : ''}"><b>${esc(k.nome)}</b><small>${esc(k.sala || '')}${fam ? ' · ' + esc(fam.nome) : ''} ${tel ? '· ' + esc(tel) : ''}</small>
        <small>Podem buscar: <b>${esc(quemBusca(k).join(', ') || '— cadastre a família ou o responsável')}</b></small>
        ${k.alergias ? `<span class="alergia">⚠ ${esc(k.alergias)}</span>` : ''}
        ${c ? `<span class="cod">#${c.codigo}</span><small>Entrou às ${c.entrada}</small><div class="kid-acoes"><button class="btn sec" onclick="etiquetaKids(dentroHoje().filter(x => x.codigo === '${c.codigo}').map(x => x.id))">🖨 Etiqueta</button><button class="btn" onclick="checkout('${c.id}')">Check-out</button></div>`
            : `${(() => { const s = ck.filter(x => x.crianca === k.id && x.saida).at(-1); return s ? `<small>Saiu hoje às ${s.saida}${s.retirou ? ' com ' + esc(s.retirou) : ''} (código #${s.codigo})</small>` : ''; })()}
            <div class="kid-acoes"><button class="btn" onclick="checkin('${k.id}')">Check-in</button>${(() => { const fora = irmaosDe(k).filter(x => !ck.some(y => y.crianca === x.id && !y.saida));
                return fora.length > 1 ? `<button class="btn sec" onclick="checkinFamilia('${k.id}')" title="${esc(fora.map(x => x.nome).join(', '))}">👨‍👩‍👧 Família (${fora.length})</button>` : ''; })()}</div>`}
        <button class="link" style="text-align:left" onclick="editarCrianca('${k.id}')">Editar cadastro</button></div>`;
    }).join('') : '<div class="vazio">Nenhuma criança cadastrada.</div>';
  };
  $('#busca-k').oninput = e => desenhar(e.target.value);
  desenhar('');
}
const CAMPOS_KID = [
  { k: 'nome', l: 'Nome da criança', req: 1, largo: 1 },
  { k: 'nascimento', l: 'Nascimento', t: 'date' },
  { k: 'sala', l: 'Sala', t: 'select', op: SALAS_KIDS.map(s => s.nome) },
  { k: 'familia', l: 'Família', t: 'select', ref: 'familias', vazio: 1 },
  { k: 'responsavel', l: 'Responsável (se a família não estiver cadastrada)' },
  { k: 'telefone', l: 'WhatsApp do responsável', t: 'tel' },
  { k: 'autorizados', l: 'Outros autorizados a buscar', largo: 1 },
  { k: 'alergias', l: 'Alergias / cuidados especiais', largo: 1 }
];
/* O formulário genérico grava na tabela "criancas" (id do módulo auxiliar) */
MOD._kid = { id: 'criancas', nome: 'Criança', campos: CAMPOS_KID, colunas: ['nome', 'sala', 'responsavel', 'telefone', 'alergias'], so: 'nenhum' };
function editarCrianca(id) { editar('_kid', id); }
/* Quem pode buscar: responsáveis/cônjuges da família + responsável avulso + outros autorizados */
function quemBusca(k) {
  const nomes = [...(k.familia ? responsaveisDa(k.familia).map(p => p.nome) : []), k.responsavel, ...(k.autorizados || '').split(/[,;]/)];
  return [...new Set(nomes.map(n => (n || '').trim()).filter(Boolean))];
}
const presentesNaSala = sala => tabela('checkins').filter(c => c.data === hojeISO() && !c.saida
  && tabela('criancas').find(k => k.id === c.crianca)?.sala === sala).length;
/* Código de retirada por família: irmãos que entram no mesmo culto recebem o mesmo código,
   e o responsável leva uma etiqueta só para buscar todos. */
const dentroHoje = () => tabela('checkins').filter(c => c.data === hojeISO() && !c.saida);
const irmaosDe = k => k.familia ? tabela('criancas').filter(x => x.familia === k.familia) : [k];
function codigoDaFamilia(k) {
  const ids = new Set(irmaosDe(k).map(x => x.id));
  const ja = dentroHoje().find(c => ids.has(c.crianca));
  if (ja) return ja.codigo;
  const usados = tabela('checkins').filter(c => c.data === hojeISO()).map(c => c.codigo);
  let cod; do { cod = String(Math.floor(100 + Math.random() * 900)); } while (usados.includes(cod));
  return cod;
}
function checkinDe(lista) {
  // sala cheia: avisa uma vez por sala
  const porSala = {};
  lista.forEach(k => { const s = SALAS_KIDS.find(x => x.nome === k.sala); if (s) porSala[s.nome] = (porSala[s.nome] || 0) + 1; });
  for (const [sala, n] of Object.entries(porSala)) {
    const s = SALAS_KIDS.find(x => x.nome === sala), atual = presentesNaSala(sala);
    if (atual + n > s.cap && !confirm(`A sala ${sala} vai passar do limite (${atual + n}/${s.cap}).\nSó faça o check-in se houver voluntários suficientes. Continuar?`)) return;
  }
  const cod = codigoDaFamilia(lista[0]), hora = new Date().toTimeString().slice(0, 5);
  const novos = lista.map(k => ({ id: novoId(), crianca: k.id, data: hojeISO(), entrada: hora, codigo: cod }));
  tabela('checkins').push(...novos);
  salvar(); rota();
  etiquetaKids(novos.map(c => c.id));
}
function checkin(kid) { checkinDe([tabela('criancas').find(x => x.id === kid)]); }
function checkinFamilia(kid) {
  const k = tabela('criancas').find(x => x.id === kid), dentro = new Set(dentroHoje().map(c => c.crianca));
  checkinDe(irmaosDe(k).filter(x => !dentro.has(x.id)));
}
/* Duas etiquetas com o mesmo código (modelo Planning Center): a da criança leva alergias e sala;
   a do responsável leva só o código e o primeiro nome, sem sala nem telefone. */
function etiquetaKids(cids) {
  const cs = [].concat(cids).map(id => tabela('checkins').find(x => x.id === id)).filter(Boolean);
  if (!cs.length) return;
  const kid = c => tabela('criancas').find(x => x.id === c.crianca) || {}, c0 = cs[0];
  const nomes = cs.map(c => (kid(c).nome || '').split(' ')[0]);
  const juntos = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes.at(-1) : nomes[0];
  imprimir('Etiqueta Kids', cs.map(c => { const k = kid(c); return `
    <div class="etq"><div class="cod">${c.codigo}</div><b>${esc(k.nome)}</b><span>${esc(k.sala || '')} · ${dataBR(c.data)} ${c.entrada}</span>
      ${k.alergias ? `<span class="al">⚠ ${esc(k.alergias)}</span>` : ''}<small>Entregar só a quem apresentar o código ${c.codigo}</small></div>`; }).join('') + `
    <div class="etq resp"><div class="cod">${c0.codigo}</div><b>Responsável por ${esc(juntos)}</b><span>${dataBR(c0.data)}</span>
      <small>Apresente esta etiqueta para buscar ${cs.length > 1 ? 'as crianças' : 'a criança'}</small></div>`,
    `.etq{width:62mm;height:38mm;border:1px dashed #999;border-radius:6px;padding:3mm;margin:0 0 4mm;display:flex;flex-direction:column;gap:1mm;page-break-inside:avoid;box-sizing:border-box}
     .etq .cod{font-size:26px;font-weight:800;letter-spacing:3px} .etq b{font-size:14px} .etq span{font-size:11px}
     .etq .al{color:#c00;font-weight:700} .etq small{font-size:9px;color:#555;margin-top:auto} .etq.resp{border-style:solid}`);
}
function listaPapelKids() {
  const kids = tabela('criancas').slice().sort((a, b) => (a.sala || '').localeCompare(b.sala || '') || a.nome.localeCompare(b.nome));
  imprimir('Kids – lista de papel', cabecalho('Kids – lista de check-in em papel', `Culto de ${dataBR(hojeISO())}`) + `
    <p class="sub">Plano B para quando faltar internet ou energia. Anote o código na etiqueta de papel da criança e no papel do responsável.</p>
    <table><thead><tr><th>Criança</th><th>Sala</th><th>Podem buscar</th><th>Alergias</th><th>Telefone</th><th>Código</th><th>Entrada</th><th>Saída / quem buscou</th></tr></thead><tbody>
    ${kids.map(k => `<tr><td>${esc(k.nome)}</td><td>${esc(k.sala || '')}</td><td>${esc(quemBusca(k).join(', '))}</td><td>${esc(k.alergias || '')}</td>
      <td>${esc(k.telefone || tabela('familias').find(f => f.id === k.familia)?.telefone || '')}</td><td></td><td></td><td style="width:22%"></td></tr>`).join('')}
    ${'<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>'.repeat(6)}</tbody></table>`);
}
function checkout(id) {
  const c = tabela('checkins').find(x => x.id === id);
  const k = tabela('criancas').find(x => x.id === c.crianca) || {};
  const cod = prompt(`Entrega de ${k.nome || 'criança'}.\nPodem buscar: ${quemBusca(k).join(', ') || 'não informado'}.\n\nDigite o código apresentado pelo responsável:`);
  if (cod === null) return;
  if (cod.trim() !== c.codigo) return alert('Código não confere. Não entregue a criança e chame a liderança.');
  // irmãos com o mesmo código, ainda na sala: entrega junto?
  const irmaos = dentroHoje().filter(x => x.id !== c.id && x.codigo === c.codigo);
  const juntos = irmaos.length && confirm(`Entregar também ${irmaos.map(x => tabela('criancas').find(k => k.id === x.crianca)?.nome || 'criança').join(', ')} (mesmo código)?`) ? irmaos : [];
  const quem = prompt('Quem buscou? (nome de quem está levando)', quemBusca(k)[0] || '');
  const hora = new Date().toTimeString().slice(0, 5);
  [c, ...juntos].forEach(x => { x.saida = hora; if (quem?.trim()) x.retirou = quem.trim().slice(0, 60); });
  salvar(); rota();
}

/* =========================================================
   CUIDADO COM PESSOAS
   Baseado na pesquisa (docs/PESQUISA-ERP-IGREJAS.md):
   famílias (todos os sistemas), consolidação com prazo e quadro (Rock Connections,
   Planning Center), trilha de discipulado (Rock Steps, InChurch Jornadas) e
   presença nominal no GC com alertas (Enuves, Planning Center Groups).
   ========================================================= */
const linkZap = tel => tel ? ` <a class="btn peq sec" target="_blank" rel="noopener" href="https://wa.me/55${String(tel).replace(/\D/g, '')}">WhatsApp</a>` : '';
const pessoa = id => tabela('pessoas').find(p => p.id === id);

/* ---------- Famílias ---------- */
const membrosDa = fid => [...tabela('pessoas').filter(p => p.familia === fid), ...tabela('criancas').filter(k => k.familia === fid).map(k => ({ ...k, tipo: 'Criança', kids: 1 }))];
const responsaveisDa = fid => tabela('pessoas').filter(p => p.familia === fid && ['Responsável', 'Cônjuge'].includes(p.parentesco) && p.status !== 'Falecido');
function verFamilia(fid) {
  const f = tabela('familias').find(x => x.id === fid), ms = membrosDa(fid);
  abrirFicha(`<h3>👨‍👩‍👧 ${esc(f.nome)}</h3>
    <p class="desc-mod">${[f.bairro, f.endereco, f.telefone].filter(Boolean).map(esc).join(' · ') || 'Sem endereço cadastrado'}</p>
    ${ms.length ? `<ul class="lista-p">${ms.map(p => `<li><span>${p.kids ? '🧸' : '👤'} ${p.kids ? esc(p.nome) : `<button class="link" onclick="ficha('${p.id}')">${esc(p.nome)}</button>`}
      <small style="color:var(--muted)"> · ${esc(p.kids ? 'Criança (Kids)' : (p.parentesco || p.tipo || ''))}</small></span>
      ${['Responsável', 'Cônjuge'].includes(p.parentesco) ? '<span class="tag verde">pode buscar no Kids</span>' : ''}</li>`).join('')}</ul>`
      : '<p class="desc-mod">Ninguém vinculado ainda. Abra o cadastro da pessoa e escolha esta família.</p>'}`);
}

/* ---------- Consolidação: prazo, contatos e quadro ---------- */
const prazoDe = v => v.prazo || addDias(v.data || hojeISO(), 2);
function situacaoPrazo(v) {
  if (v.etapa === 'Membro' || v.semContato) return { s: 'fim' };
  const d = diasEntre(hojeISO(), prazoDe(v));
  return { s: d < 0 ? 'atrasado' : d === 0 ? 'hoje' : 'ok', d };
}
function tagPrazo(v) {
  const { s, d } = situacaoPrazo(v);
  if (s === 'fim') return `<span class="tag">${v.semContato ? 'não contatar' : 'concluído'}</span>`;
  if (s === 'atrasado') return `<span class="tag vermelho">⏰ atrasado ${-d} dia${d < -1 ? 's' : ''}</span>`;
  if (s === 'hoje') return '<span class="tag amarelo">contatar hoje</span>';
  return `<span class="tag azul">até ${dataBR(prazoDe(v)).slice(0, 5)}</span>`;
}
const CAMPOS_CONTATO = [
  { k: 'data', l: 'Data do contato', t: 'date', req: 1 },
  { k: 'canal', l: 'Como foi', t: 'select', op: ['WhatsApp', 'Ligação', 'Visita', 'No culto', 'No GC'] },
  { k: 'resultado', l: 'Resultado', t: 'select', op: ['Conversamos', 'Não respondeu', 'Pediu para não ser contatado'] },
  { k: 'proximo', l: 'Próximo contato até', t: 'date' },
  { k: 'nota', l: 'Anotação', t: 'textarea', largo: 1 }
];
function registrarContato(id) {
  const v = tabela('visitantes').find(x => x.id === id), hist = v.contatos || [];
  const histHTML = hist.length ? `<b>Contatos anteriores</b><ul class="lista-p hist">${hist.slice().reverse().map(c =>
    `<li><span>${dataBR(c.data)} · ${esc(c.canal)} · ${esc(c.resultado)}${c.nota ? `<br><small>${esc(c.nota)}</small>` : ''}</span><small>${esc(c.por || '')}</small></li>`).join('')}</ul>`
    : '<p class="desc-mod" style="margin:0">Primeiro contato com esta pessoa.</p>';
  dialogo('Registrar contato · ' + v.nome, CAMPOS_CONTATO, { data: hojeISO(), proximo: addDias(hojeISO(), 7) }, o => {
    (v.contatos = v.contatos || []).push({ ...o, por: PERFIS[perfil].nome });
    v.ultimoContato = o.data;
    if (o.resultado === 'Pediu para não ser contatado') { v.semContato = 1; v.prazo = ''; }
    else { v.semContato = 0; v.prazo = o.resultado === 'Não respondeu' && !o.proximo ? addDias(o.data, 2) : (o.proximo || addDias(o.data, 7)); }
    if (v.etapa === 'Novo contato' && o.resultado === 'Conversamos') v.etapa = 'Contatado';
  }, histHTML);
}
function moverEtapa(id, para) {
  const v = tabela('visitantes').find(x => x.id === id);
  const i = typeof para === 'number' ? ETAPAS.indexOf(v.etapa || ETAPAS[0]) + para : ETAPAS.indexOf(para);
  if (i < 0 || i >= ETAPAS.length) return;
  v.etapa = ETAPAS[i]; salvar(); montarMenu(); rota();
}
/* Leva o visitante para o cadastro de Pessoas, para entrar na trilha de discipulado */
function cadastrarComoPessoa(id) {
  const v = tabela('visitantes').find(x => x.id === id);
  if (v.pessoa && pessoa(v.pessoa)) return ficha(v.pessoa);
  if (!confirm(`Cadastrar ${v.nome} em Membros e Pessoas? Assim ele(a) entra na Trilha de Discipulado.`)) return;
  const p = { id: novoId(), nome: v.nome, telefone: v.telefone, bairro: v.bairro, tipo: 'Congregado', status: 'Ativo', obs: `Veio de Novos Conectados (1ª visita em ${dataBR(v.data)}).` };
  tabela('pessoas').push(p); v.pessoa = p.id; salvar(); rota(); ficha(p.id);
}
function renderTopoVisitantes(el) {
  const st = estado.visitantes, v = tabela('visitantes');
  const atr = v.filter(x => situacaoPrazo(x).s === 'atrasado').length, hoje = v.filter(x => situacaoPrazo(x).s === 'hoje').length;
  const doSite = v.filter(x => x.origem === 'Site' && x.data >= addDias(hojeISO(), -2) && (x.etapa || ETAPAS[0]) === ETAPAS[0]).length;
  el.innerHTML = `<div class="modos"><button class="${st.modo !== 'lista' ? 'ativo' : ''}" onclick="modoVisitantes('quadro')">▦ Quadro</button><button class="${st.modo === 'lista' ? 'ativo' : ''}" onclick="modoVisitantes('lista')">☰ Lista</button>
      <button class="colar" onclick="colarFicha()" title="Os cadastros do site chegam sozinhos. Use isto só quando um cadastro vier pelo WhatsApp (por exemplo, se o site estava sem conexão com o sistema).">📥 Colar ficha do WhatsApp</button></div>
    ${doSite ? `<div class="alerta" style="background:#e2f0fd;border-color:#bcd9f5">🌐 <b>${doSite}</b> cadastro(s) novo(s) pelo site nos últimos 2 dias, esperando o primeiro contato.</div>` : ''}
    ${atr || hoje ? `<div class="alerta">⏰ ${atr ? `<b>${atr}</b> pessoa(s) com contato atrasado` : ''}${atr && hoje ? ' e ' : ''}${hoje ? `<b>${hoje}</b> para contatar hoje` : ''}. Quem chega precisa sentir que foi visto.</div>` : ''}
    <div class="funil">${ETAPAS.map(e => `<div><b>${v.filter(x => (x.etapa || ETAPAS[0]) === e).length}</b><small>${e}</small></div>`).join('')}</div>`;
}
function modoVisitantes(modo) { estado.visitantes.modo = modo; rota(); }

/* Enquanto o sistema não está online, o site manda o cadastro pelo WhatsApp no formato "*Campo:* valor".
   Aqui a secretaria cola a mensagem e o sistema cria o Novo Conectado (e o pedido de oração, se houver). */
function lerFicha(txt) {
  const o = {};
  txt.split(/\r?\n/).forEach(l => { const m = l.match(/^\s*\*([^*:]+):\*\s*(.*)$/); if (m) o[m[1].trim().toLowerCase()] = m[2].trim(); });
  o._sigiloso = /PEDIDO SIGILOSO/i.test(txt);
  return o;
}
function colarFicha() {
  dialogo('Colar ficha do site', [{ k: 'txt', l: 'Mensagem recebida no WhatsApp', t: 'textarea', req: 1, largo: 1 }], {}, o => {
    const f = lerFicha(o.txt);
    if (!f.nome && !f.pedido) { alert('Não encontrei os dados da ficha. Copie a mensagem inteira, do jeito que chegou no WhatsApp.'); return false; }
    const criados = [];
    if (f.nome && f.whatsapp) {
      const fone = f.whatsapp.replace(/\D/g, '');
      const ja = tabela('visitantes').find(v => (v.telefone || '').replace(/\D/g, '') === fone);
      if (ja && !confirm(`${ja.nome} já está em Novos Conectados com este WhatsApp. Cadastrar de novo mesmo assim?`)) return false;
      const passos = f['próximos passos'] || '', mom = f.momento || '', min = f['ministério'] || '';
      const interesse = /Entreguei/.test(mom) ? 'Aceitei Jesus e quero acompanhamento' : /voltando/i.test(mom) ? 'Reconciliação'
        : min ? 'Quero servir em um ministério' : /batizar/i.test(passos) ? 'Quero me batizar' : /GC/.test(passos) ? 'Quero participar de um GC' : 'Quero visitar um culto';
      tabela('visitantes').push({ id: novoId(), nome: f.nome, telefone: f.whatsapp, bairro: f.bairro || '', cidade: f.cidade || '',
        data: hojeISO(), origem: 'Site', interesse, participa: f.participa || '', momento: mom, horario: f['melhor horário'] || '',
        etapa: 'Novo contato', prazo: addDias(hojeISO(), 2),
        obs: [passos && `Próximos passos que marcou no site: ${passos}.`, min && `Quer servir no ministério: ${min}.`].filter(Boolean).join(' ') });
      criados.push(`${f.nome} em Novos Conectados (contato até ${dataBR(addDias(hojeISO(), 2))})${min ? `, querendo servir em ${min}` : ''}`);
    }
    if (f.pedido) {
      tabela('oracao').push({ id: novoId(), nome: f.nome || 'Anônimo', pedido: f.pedido, data: hojeISO(), status: 'Aberto',
        sigiloso: f._sigiloso ? 'Sim' : 'Não', origem: 'Site' });
      criados.push(`pedido de oração${f._sigiloso ? ' sigiloso (só o pastor vê)' : ''}`);
    }
    alert('Cadastrado: ' + criados.join(' e ') + '.');
  }, '<p class="desc-mod" style="margin:0">No WhatsApp, toque e segure a mensagem que veio do site, escolha <b>Copiar</b> e cole abaixo. Funciona com o cadastro "Conecte-se" e com o pedido de oração.</p>');
}
function renderVisitantes(m) {
  const st = estado[m.id] = estado[m.id] || { busca: '', filtro: '', modo: 'quadro' };
  if (st.modo === 'lista') return renderLista(m);
  const cons = opsRef('pessoas').filter(o => tabela('visitantes').some(v => v.consolidador === o.v));
  $('#conteudo').innerHTML = `
    <p class="desc-mod">${m.desc}</p>
    <div id="topo-mod"></div>
    <div class="ferramentas">
      <input id="busca" placeholder="Buscar..." value="${esc(st.busca)}">
      <select id="f-cons"><option value="">Consolidador: todos</option>${cons.map(o => `<option value="${o.v}" ${o.v === st.cons ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>
      <label class="chk"><input type="checkbox" id="f-atr" ${st.atrasados ? 'checked' : ''}> Só atrasados</label>
      <button class="btn" onclick="editar('visitantes')">+ Novo</button>
    </div>
    <div class="quadro" id="quadro"></div>`;
  renderTopoVisitantes($('#topo-mod'));
  $('#busca').oninput = e => { st.busca = e.target.value; desenharQuadro(); };
  $('#f-cons').onchange = e => { st.cons = e.target.value; desenharQuadro(); };
  $('#f-atr').onchange = e => { st.atrasados = e.target.checked; desenharQuadro(); };
  desenharQuadro();
}
function desenharQuadro() {
  const st = estado.visitantes, b = (st.busca || '').toLowerCase();
  const vs = tabela('visitantes').filter(v => (!b || (v.nome + ' ' + (v.bairro || '')).toLowerCase().includes(b))
    && (!st.cons || v.consolidador === st.cons) && (!st.atrasados || situacaoPrazo(v).s === 'atrasado'))
    .sort((a, b) => prazoDe(a).localeCompare(prazoDe(b)));
  $('#quadro').innerHTML = ETAPAS.map((e, i) => {
    const cs = vs.filter(v => (v.etapa || ETAPAS[0]) === e);
    return `<div class="coluna" ondragover="event.preventDefault();this.classList.add('alvo')" ondragleave="this.classList.remove('alvo')" ondrop="event.preventDefault();moverEtapa(event.dataTransfer.getData('text'),'${e}')">
      <h4>${e}<span>${cs.length}</span></h4>
      ${cs.map(v => { const s = situacaoPrazo(v).s, u = (v.contatos || []).slice(-1)[0];
        return `<div class="cartao ${s}" draggable="true" ondragstart="event.dataTransfer.setData('text','${v.id}')">
          <b>${esc(v.nome)}</b>
          <small>${dataBR(v.data)}${v.origem ? ' · ' + esc(v.origem) : ''}${v.bairro ? ' · ' + esc(v.bairro) : ''}</small>
          <small>👤 ${v.consolidador ? esc(nomeDe('pessoas', v.consolidador)) : '<i>sem consolidador</i>'}</small>
          ${u ? `<small>Último contato: ${dataBR(u.data).slice(0, 5)} · ${esc(u.canal)} · ${esc(u.resultado)}</small>` : ''}
          ${tagPrazo(v)}
          <div class="cartao-acoes">
            <button title="Etapa anterior" ${i === 0 ? 'disabled' : ''} onclick="moverEtapa('${v.id}',-1)">◀</button>
            <button title="Registrar contato" onclick="registrarContato('${v.id}')">📞</button>
            ${v.telefone ? `<a title="WhatsApp" target="_blank" rel="noopener" href="https://wa.me/55${v.telefone.replace(/\D/g, '')}">💬</a>` : ''}
            <button title="${v.pessoa ? 'Ver ficha' : 'Cadastrar em Pessoas'}" onclick="cadastrarComoPessoa('${v.id}')">${v.pessoa ? '🪪' : '➕'}</button>
            <button title="Editar" onclick="editar('visitantes','${v.id}')">✎</button>
            <button title="Próxima etapa" ${i === ETAPAS.length - 1 ? 'disabled' : ''} onclick="moverEtapa('${v.id}',1)">▶</button>
          </div></div>`; }).join('') || '<p class="coluna-vazia">—</p>'}
    </div>`;
  }).join('');
}

/* ---------- Trilha de discipulado (calculada, sem digitação extra) ---------- */
function matriculasDe(pid) {
  return tabela('matriculas').filter(m => m.aluno === pid).map(m => ({ ...m, modulo: tabela('turmas').find(t => t.id === m.turma)?.modulo }));
}
const moduloConcluido = (pid, mod) => matriculasDe(pid).some(m => m.modulo === mod && m.situacao === 'Concluído');
const modPasso = i => ({ k: 'm' + (i + 1), l: `Módulo ${i + 1}`, titulo: MODULOS_ESCOLA[i],
  ok: p => moduloConcluido(p.id, MODULOS_ESCOLA[i]) ? 1 : matriculasDe(p.id).some(m => m.modulo === MODULOS_ESCOLA[i] && m.situacao === 'Cursando') ? 0.5 : 0 });
/* Ordem sugerida da caminhada (igual ao site: Visite → GC → Escola → Batismo → Sirva). Ajuste aqui se a liderança preferir outra. */
const PASSOS = [
  { k: 'gc', l: 'Em um GC', titulo: 'Participa de um Grupo de Conexão', ok: p => p.gc ? 1 : 0 },
  modPasso(0),
  { k: 'batismo', l: 'Batismo', titulo: 'Batizado nas águas', ok: p => p.batizado === 'Sim' ? 1 : 0 },
  { k: 'membro', l: 'Membro', titulo: 'Membro da igreja', ok: p => p.tipo === 'Membro' ? 1 : 0 },
  { k: 'servindo', l: 'Servindo', titulo: 'Serve em um ministério', ok: p => (p.ministerios || []).length ? 1 : 0 },
  modPasso(1), modPasso(2), modPasso(3), modPasso(4)
];
const naTrilha = () => tabela('pessoas').filter(p => p.status === 'Ativo' && p.tipo !== 'Criança');
const proximoPasso = p => PASSOS.find(s => s.ok(p) < 1);
function tagProximoPasso(p) {
  if (p.tipo === 'Criança' || p.status !== 'Ativo') return '<span style="color:#b5c1c3">—</span>';
  const s = proximoPasso(p);
  return s ? `<span class="tag azul" title="${esc(s.titulo)}">${s.l}</span>` : '<span class="tag verde">Trilha completa</span>';
}
function validarMatricula(n, antigo) {
  if (antigo && antigo.turma === n.turma && antigo.aluno === n.aluno) return;
  if (tabela('matriculas').some(x => x.id !== n.id && x.aluno === n.aluno && x.turma === n.turma)) return 'Esta pessoa já está matriculada nesta turma.';
  const t = tabela('turmas').find(x => x.id === n.turma), i = MODULOS_ESCOLA.indexOf(t?.modulo);
  if (i > 0 && !moduloConcluido(n.aluno, MODULOS_ESCOLA[i - 1]))
    return `Pré-requisito: para cursar o Módulo ${i + 1}, ${nomeDe('pessoas', n.aluno)} precisa ter concluído o Módulo ${i} (${MODULOS_ESCOLA[i - 1].split(' –')[0]}).`;
}
function renderTrilha() {
  const st = estado.trilha = estado.trilha || { busca: '', passo: '' };
  const ps = naTrilha();
  $('#conteudo').innerHTML = `
    <p class="desc-mod">Em que ponto da caminhada está cada pessoa: Visite → GC → Escola → Batismo → Sirva. O sistema calcula sozinho a partir do cadastro, dos GCs e da Escola, sem digitar nada a mais.</p>
    <div class="funil">${PASSOS.map(s => `<div title="${esc(s.titulo)}"><b>${ps.filter(p => s.ok(p) === 1).length}</b><small>${s.l}</small></div>`).join('')}</div>
    <div class="ferramentas">
      <input id="busca" placeholder="Buscar pessoa..." value="${esc(st.busca)}">
      <select id="f-passo"><option value="">Próximo passo: todos</option>${PASSOS.map(s => `<option value="${s.k}" ${s.k === st.passo ? 'selected' : ''}>${s.l}</option>`).join('')}<option value="fim" ${st.passo === 'fim' ? 'selected' : ''}>Trilha completa</option></select>
    </div>
    <div class="caixa"><div class="tabela-wrap" id="tab"></div></div>`;
  const desenhar = () => {
    const b = st.busca.toLowerCase();
    const rows = ps.filter(p => (!b || p.nome.toLowerCase().includes(b)) && (!st.passo || (proximoPasso(p)?.k || 'fim') === st.passo))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    $('#tab').innerHTML = rows.length ? `<table class="trilha"><thead><tr><th>Pessoa</th>${PASSOS.map(s => `<th title="${esc(s.titulo)}">${s.l}</th>`).join('')}<th>Próximo passo</th><th></th></tr></thead><tbody>
      ${rows.map(p => `<tr><td>${esc(p.nome)}</td>${PASSOS.map(s => { const v = s.ok(p); return `<td class="passo">${v === 1 ? '<i class="ok">✓</i>' : v ? '<i class="meio" title="Cursando">◐</i>' : '<i>·</i>'}</td>`; }).join('')}
        <td>${tagProximoPasso(p)}</td><td class="acoes"><button class="btn peq sec" onclick="ficha('${p.id}')">Ficha</button></td></tr>`).join('')}
      </tbody></table><div class="rodape-tab">${rows.length} pessoa(s) · ✓ concluído · ◐ cursando</div>`
      : '<div class="vazio">Nenhuma pessoa encontrada. A trilha mostra as pessoas ativas de Membros e Pessoas.</div>';
  };
  $('#busca').oninput = e => { st.busca = e.target.value; desenhar(); };
  $('#f-passo').onchange = e => { st.passo = e.target.value; desenhar(); };
  desenhar();
}

/* ---------- Presença nominal no GC e alertas de cuidado ---------- */
function lancarPresenca(gid) {
  const g = tabela('gcs').find(x => x.id === gid);
  const membros = tabela('pessoas').filter(p => p.gc === gid && p.status === 'Ativo').sort((a, b) => a.nome.localeCompare(b.nome));
  const campos = [
    { k: 'data', l: 'Data do encontro', t: 'date', req: 1 },
    { k: 'presencas', l: 'Quem veio', t: 'multi', largo: 1, op: membros.map(p => ({ v: p.id, t: p.nome })) },
    { k: 'visitantes', l: 'Visitantes', t: 'number' },
    { k: 'decisoes', l: 'Decisões por Cristo', t: 'number' },
    { k: 'oferta', l: 'Oferta (R$)', t: 'money' },
    { k: 'obs', l: 'Como foi / pedidos', t: 'textarea', largo: 1 }
  ];
  const aviso = membros.length ? `Marque quem esteve no encontro do <b>${esc(g.nome)}</b>. Quem faltar a 3 encontros seguidos aparece nos alertas para o líder e o pastor.`
    : `<span class="alerta" style="display:block;margin:0">Nenhuma pessoa está vinculada ao ${esc(g.nome)}. Abra o cadastro das pessoas e escolha este GC no campo "Grupo de Conexão".</span>`;
  dialogo('Presença · ' + g.nome, campos, { data: hojeISO() }, o => {
    tabela('relatoriosGc').push({ id: novoId(), gc: gid, ...o, presentes: String(o.presencas.length + (+o.visitantes || 0)) });
  }, aviso);
}
function alertasGc() {
  const hoje = hojeISO(), rel = tabela('relatoriosGc'), ausentes = [], parados = [];
  tabela('gcs').filter(g => g.status !== 'Inativo').forEach(g => {
    const rs = rel.filter(r => r.gc === g.id).sort((a, b) => (b.data || '').localeCompare(a.data || ''));
    if (!rs[0] || diasEntre(rs[0].data, hoje) > 14) parados.push({ g, ult: rs[0]?.data });
    const ult3 = rs.filter(r => r.presencas?.length).slice(0, 3);
    if (ult3.length === 3) tabela('pessoas').filter(p => p.gc === g.id && p.status === 'Ativo')
      .forEach(p => { if (ult3.every(r => !r.presencas.includes(p.id))) ausentes.push({ p, g }); });
  });
  const semGc = tabela('pessoas').filter(p => p.status === 'Ativo' && ['Membro', 'Congregado'].includes(p.tipo) && !p.gc);
  return { ausentes, parados, semGc };
}
const itemPessoa = (p, extra = '') => `<li><span><button class="link" onclick="ficha('${p.id}')">${esc(p.nome)}</button>${extra}</span>${p.telefone ? `<a class="btn peq sec" target="_blank" rel="noopener" href="https://wa.me/55${p.telefone.replace(/\D/g, '')}">💬</a>` : ''}</li>`;
function renderAlertasGc(el) {
  const { ausentes, parados, semGc } = alertasGc();
  el.innerHTML = `<div class="paineis alertas">
    <div class="painel ${ausentes.length ? 'atencao' : ''}"><h3>🔔 Faltaram aos 3 últimos encontros</h3>
      ${ausentes.length ? `<ul class="lista-p">${ausentes.map(a => itemPessoa(a.p, `<small style="color:var(--muted)"> · ${esc(a.g.nome)}</small>`)).join('')}</ul>` : '<p class="desc-mod">Ninguém sumiu. 🙌 (O alerta usa os encontros lançados com ✓ Presença.)</p>'}</div>
    <div class="painel"><h3>🏠 Membros e congregados sem GC (${semGc.length})</h3>
      ${semGc.length ? `<ul class="lista-p">${semGc.slice(0, 6).map(p => itemPessoa(p, p.bairro ? `<small style="color:var(--muted)"> · ${esc(p.bairro)}</small>` : '')).join('')}</ul>${semGc.length > 6 ? `<p class="desc-mod">e mais ${semGc.length - 6}…</p>` : ''}` : '<p class="desc-mod">Todos estão em um GC.</p>'}</div>
    <div class="painel"><h3>⏸ GCs sem encontro registrado há 14 dias</h3>
      ${parados.length ? `<ul class="lista-p">${parados.map(x => `<li><span>${esc(x.g.nome)}</span><small>${x.ult ? 'último: ' + dataBR(x.ult) : 'nunca lançado'}</small></li>`).join('')}</ul>` : '<p class="desc-mod">Todos os GCs estão em dia.</p>'}</div>
  </div>`;
}

/* ---------- Expedição 2:52: níveis, presença e pontos ---------- */
function idadeDe(nasc) { return nasc ? Math.floor(diasEntre(nasc, hojeISO()) / 365.25) : null; }
/* A cada nível, uma especialidade nova por área: para sair de Bússola, 1 por área;
   de Mapa, 2; de Trilha, 3. Devolve as áreas que ainda não chegaram lá. */
function expAreasFaltando(x) {
  const precisa = EXP_NIVEIS.indexOf(x.nivel || EXP_NIVEIS[0]) + 1;
  const conta = a => (x.insignias || []).filter(i => i.split(' · ')[0] === a).length;
  return EXP_AREAS.filter(a => conta(a.k) < precisa);
}
/* % de presença nos encontros desde a entrada (ou desde a última subida de nível) */
function expFrequencia(x) {
  const desde = x.nivelDesde || x.entrada || '';
  const encs = tabela('expEncontros').filter(e => e.data >= desde && e.data <= hojeISO());
  if (!encs.length) return null;
  return Math.round(100 * encs.filter(e => (e.presencas || []).includes(x.id)).length / encs.length);
}
function expProntoSubir(x) {
  if (x.status === 'Inativo' || (x.nivel || EXP_NIVEIS[0]) === EXP_NIVEIS.at(-1)) return false;
  const f = expFrequencia(x);
  return !expAreasFaltando(x).length && x.servico === 'Sim' && f != null && f >= EXP_PRESENCA_MIN;
}
function tagSubirNivel(x) {
  const nivel = x.nivel || EXP_NIVEIS[0];
  if (nivel === EXP_NIVEIS.at(-1)) return '<span class="tag azul">Guia: nível final</span>';
  if (expProntoSubir(x)) return `<span class="tag verde">pronto para ${EXP_NIVEIS[EXP_NIVEIS.indexOf(nivel) + 1]}</span>`;
  const falta = expAreasFaltando(x).map(a => a.c), f = expFrequencia(x);
  const itens = [...(falta.length ? ['falta ' + falta.join(', ')] : []), ...(x.servico !== 'Sim' ? ['serviço'] : []),
                 ...(f == null ? ['sem encontros'] : f < EXP_PRESENCA_MIN ? ['presença'] : [])];
  return `<small style="color:var(--muted)">${esc(itens.join(' · ') || 'sem encontros lançados')}</small>`;
}
function subirNivel(id) {
  const x = tabela('expedicionarios').find(r => r.id === id); if (!x) return;
  const atual = x.nivel || EXP_NIVEIS[0], prox = EXP_NIVEIS[EXP_NIVEIS.indexOf(atual) + 1];
  if (!prox || !confirm(`${x.nome} sobe de ${atual} para ${prox}. Confirmar? (Celebre no culto, com a família!)`)) return;
  x.nivel = prox; x.nivelDesde = hojeISO(); x.servico = 'Não'; // o novo nível pede um novo projeto de serviço
  salvar(); rota();
}
function validarExpedicionario(n) {
  const i = idadeDe(n.nascimento);
  if (i != null && (i < 9 || i > 14)) return { aviso: `${n.nome} tem ${i} anos. A Expedição 2:52 é para 10 a 13 anos.` };
  if (n.autorizacao !== 'Entregue') return { aviso: 'A autorização escrita dos pais ainda não foi entregue. Sem ela, o expedicionário não deve participar de atividades nem de saídas.' };
  return null;
}
const pontosEquipe = eid => tabela('expPontos').filter(p => p.equipe === eid).reduce((s, p) => s + (+p.pontos || 0), 0);
function renderTopoExpedicao(el) {
  const xs = tabela('expedicionarios').filter(x => x.status !== 'Inativo');
  const porNivel = EXP_NIVEIS.map(n => xs.filter(x => (x.nivel || EXP_NIVEIS[0]) === n).length);
  const prontos = xs.filter(expProntoSubir), semAut = xs.filter(x => x.autorizacao !== 'Entregue');
  el.innerHTML = `<div class="kpis">${EXP_NIVEIS.map((n, i) => `<div class="kpi"><small>${n}</small><b>${porNivel[i]}</b></div>`).join('')}
    <div class="kpi dest"><small>Prontos para subir</small><b>${prontos.length}</b></div>
    <div class="kpi ${semAut.length ? 'cheia' : ''}"><small>Sem autorização dos pais</small><b>${semAut.length}</b></div></div>`;
}
function renderRankingExp(el) {
  const eqs = tabela('expEquipes').filter(e => e.status !== 'Inativo').map(e => ({ e, p: pontosEquipe(e.id) })).sort((a, b) => b.p - a.p);
  const semDois = tabela('expEquipes').filter(e => e.status !== 'Inativo' && !(e.conselheiro && e.conselheiro2));
  el.innerHTML = `<div class="paineis alertas">
    <div class="painel"><h3>🏆 Ranking das equipes</h3>${eqs.length ? `<ul class="lista-p">${eqs.map((x, i) => `<li><span>${i + 1}º ${esc(x.e.nome)}</span><small>${x.p} pontos</small></li>`).join('')}</ul>` : '<p class="desc-mod">Nenhuma equipe cadastrada.</p>'}</div>
    <div class="painel ${semDois.length ? 'atencao' : ''}"><h3>🛡️ Equipes sem dois adultos</h3>${semDois.length ? `<ul class="lista-p">${semDois.map(e => `<li><span>${esc(e.nome)}</span></li>`).join('')}</ul>` : '<p class="desc-mod">Todas as equipes têm dois adultos responsáveis.</p>'}</div>
  </div>`;
}

/* ---------- Escalas: indisponibilidade, conflito e confirmação (Planning Center Services, Enuves) ---------- */
function problemasEscala(r) {
  const out = [];
  const b = tabela('bloqueios').find(x => x.pessoa === r.pessoa && x.de <= r.data && r.data <= (x.ate || x.de));
  if (b) out.push(`Indisponível: ${nomeDe('pessoas', r.pessoa)} avisou que não pode de ${dataBR(b.de)} a ${dataBR(b.ate || b.de)}${b.motivo ? ' (' + b.motivo + ')' : ''}.`);
  const outra = tabela('escalas').filter(x => x.id !== r.id && x.pessoa === r.pessoa && x.data === r.data && x.confirmado !== 'Não pode');
  outra.forEach(x => out.push(`Conflito: ${nomeDe('pessoas', r.pessoa)} já está escalado(a) nesse dia em ${nomeDe('ministerios', x.ministerio) || 'outro ministério'}${x.funcao ? ' (' + x.funcao + ')' : ''}${x.culto ? ' · ' + x.culto : ''}.`));
  return out;
}
function validarEscala(n, antigo) {
  if (antigo && antigo.pessoa === n.pessoa && antigo.data === n.data) return;
  const p = problemasEscala(n);
  return p.length ? { aviso: p.join('\n') } : null;
}
function botaoConfirmarEscala(r) {
  const p = pessoa(r.pessoa);
  if (!p?.telefone || r.confirmado === 'Confirmado') return '';
  const txt = `Olá, ${p.nome.split(' ')[0]}! 😊 Você está na escala de ${nomeDe('ministerios', r.ministerio) || 'serviço'}${r.funcao ? ' (' + r.funcao + ')' : ''} no ${r.culto || 'culto'} de ${dataBR(r.data)}. Pode confirmar? Se não puder, avise para organizarmos a troca. Deus abençoe! – Igreja Conectar`;
  return `<a class="btn peq sec" target="_blank" rel="noopener" title="Pedir confirmação pelo WhatsApp" href="https://wa.me/55${p.telefone.replace(/\D/g, '')}?text=${encodeURIComponent(txt)}">💬 Confirmar</a>`;
}
function renderTopoEscalas(el) {
  const datas = [...new Set(tabela('escalas').map(e => e.data).filter(d => d >= hojeISO()))].sort();
  const pend = tabela('escalas').filter(e => e.data >= hojeISO() && (e.confirmado || 'Pendente') === 'Pendente').length;
  const probs = tabela('escalas').filter(e => e.data >= hojeISO() && problemasEscala(e).length).length;
  el.innerHTML = `<div class="ferramentas escala-topo">
    ${datas.length ? `<select id="dia-escala">${datas.map(d => `<option value="${d}">${dataBR(d)}</option>`).join('')}</select>
      <button class="btn sec" onclick="copiarEscala()">📋 Copiar escala do dia para o WhatsApp</button>` : '<span class="desc-mod" style="margin:0">Nenhuma escala futura.</span>'}
    <a class="btn sec" href="#bloqueios">🚫 Indisponibilidades</a></div>
    ${pend || probs ? `<div class="alerta">${pend ? `<b>${pend}</b> escala(s) futura(s) aguardando confirmação. Use 💬 Confirmar para pedir pelo WhatsApp.` : ''}${pend && probs ? '<br>' : ''}${probs ? `⚠ <b>${probs}</b> escala(s) com conflito ou voluntário indisponível.` : ''}</div>` : ''}`;
}
function copiarEscala() {
  const d = $('#dia-escala').value, es = tabela('escalas').filter(e => e.data === d && e.confirmado !== 'Não pode');
  const porMin = {};
  es.forEach(e => (porMin[nomeDe('ministerios', e.ministerio) || 'Outros'] ||= []).push(e));
  const txt = `*Escala · ${dataBR(d)}*${es[0]?.culto ? '\n' + es[0].culto : ''}\n\n` + Object.entries(porMin).sort().map(([m, l]) =>
    `*${m}*\n` + l.map(e => `• ${e.funcao ? e.funcao + ': ' : ''}${nomeDe('pessoas', e.pessoa)}${e.confirmado === 'Confirmado' ? ' ✅' : ''}`).join('\n')).join('\n\n') + '\n\n_Igreja Conectar com Deus_';
  navigator.clipboard.writeText(txt).then(() => alert('Escala copiada! Cole no grupo de WhatsApp dos voluntários.'));
}

/* ================= SECRETARIA (Estatuto, arts. 9 a 13, 22 a 27) ================= */
const porExtenso = iso => iso ? new Date(iso + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : '____ de __________ de ______';
/* Concordância: usa o sexo do cadastro; sem ele, usa a forma "o(a)" */
function gen(p) {
  if (p?.sexo === 'Masculino') return { o: 'o', irmao: 'o irmão', ele: 'ele', batizado: 'batizado', proprio: 'do próprio', admitido: 'admitido' };
  if (p?.sexo === 'Feminino') return { o: 'a', irmao: 'a irmã', ele: 'ela', batizado: 'batizada', proprio: 'da própria', admitido: 'admitida' };
  return { o: 'o(a)', irmao: 'o(a) irmão(ã)', ele: 'ele(a)', batizado: 'batizado(a)', proprio: 'do(a) próprio(a)', admitido: 'admitido(a)' };
}
const idadeEm = (p, iso) => p.nascimento ? Math.floor(diasEntre(p.nascimento, iso) / 365.25) : null;
const membrosAtivos = () => tabela('pessoas').filter(p => p.tipo === 'Membro' && p.status === 'Ativo');
/* Número no rol de membros: dado uma vez e nunca reaproveitado */
function rolDe(p) {
  if (!p.rol) { p.rol = Math.max(0, ...tabela('pessoas').map(x => +x.rol || 0)) + 1; salvar(); }
  return p.rol;
}
/* Direito a voto (art. 11): membro efetivo ativo, 18 anos ou mais e 6 meses ou mais como membro */
function direitoVoto(iso = hojeISO()) {
  const aptos = [], semDados = [];
  membrosAtivos().forEach(p => {
    const id = idadeEm(p, iso);
    if (id == null || !p.membroDesde) { semDados.push(p); return; }
    if (id >= 18 && p.membroDesde <= addDias(iso, -182)) aptos.push(p);
  });
  const ordem = (a, b) => a.nome.localeCompare(b.nome);
  return { aptos: aptos.sort(ordem), semDados: semDados.sort(ordem), maioria: Math.floor(aptos.length / 2) + 1 };
}

/* ---------- Documentos: carteirinha, certificados, cartas ---------- */
function numeroDoc() {
  const ano = hojeISO().slice(0, 4), n = tabela('documentos').filter(d => (d.numero || '').startsWith(ano)).length + 1;
  return `${ano}/${String(n).padStart(3, '0')}`;
}
function registrarDoc(tipo, pessoaId, dados = {}) {
  const d = { id: novoId(), numero: numeroDoc(), data: hojeISO(), tipo, pessoa: pessoaId, dados };
  tabela('documentos').push(d); salvar();
  return d;
}
const assinaturas = (...quem) => `<div class="ass">${quem.map(q => `<div>${q}</div>`).join('')}</div>`;
const CSS_CERT = `@page{size:A4 landscape;margin:12mm} body{margin:0}
  .cert{border:3px solid #18a39b;outline:1px solid #18a39b;outline-offset:-10px;padding:16mm 20mm;min-height:150mm;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4mm;box-sizing:border-box;page-break-after:always}
  .cert img{height:24mm} .cert h1{font-size:30px;letter-spacing:4px;color:#127c76;margin:0} .cert .nome{font-size:28px;font-weight:700;border-bottom:1px solid #999;padding:0 12mm 2mm}
  .cert p{font-size:15px;max-width:200mm;line-height:1.6;margin:0} .cert .ass{width:100%;max-width:220mm;margin-top:12mm} .cert small{color:#777}`;
const CSS_CARTA = `.carta p{font-size:14px;line-height:1.8;text-align:justify} .carta .num{text-align:right;color:#5d6b70}`;
const logoURL = () => `${location.origin}${location.pathname.replace(/erp\/[^/]*$/, '')}assets/logo-320.png`;

function htmlDocumento(d) {
  const p = pessoa(d.pessoa) || { nome: d.dados.nome || '' }, g = gen(p), x = d.dados;
  const desde = p.membroDesde ? ` desde ${porExtenso(p.membroDesde)}` : '';
  const bat = p.dataBatismo ? `, tendo sido ${g.batizado} nas águas em ${porExtenso(p.dataBatismo)}` : '';
  const local = `<p style="text-align:right">Eldorado do Sul (RS), ${porExtenso(d.data)}.</p>`;
  const carta = (titulo, corpo) => ({ titulo, css: CSS_CARTA, corpo: cabecalho(titulo) +
    `<div class="carta"><p class="num">Documento nº ${d.numero}</p>${corpo}${local}${assinaturas('Pastor Presidente', 'Secretário(a)')}</div>` });
  switch (d.tipo) {
    case 'Carta de transferência': return carta('Carta de transferência', `
      <p>${x.destino ? `À <b>${esc(x.destino)}</b>.` : 'À igreja de destino.'}<br>Graça e paz da parte de nosso Senhor Jesus Cristo!</p>
      <p>Declaramos que ${g.irmao} <b>${esc(p.nome)}</b> é membro da Igreja Conectar com Deus${desde}${bat}, e que, até a presente data, encontra-se em plena comunhão conosco.</p>
      <p>A pedido ${g.proprio}, concedemos esta carta de transferência e ${g.o} recomendamos ao vosso cuidado pastoral, rogando que ${g.o} recebam no amor de Cristo. A partir da sua admissão nessa igreja, ${g.ele} deixa de fazer parte do nosso rol de membros.</p>
      ${x.obs ? `<p>${esc(x.obs)}</p>` : ''}<p>Esta carta é válida por 90 dias a partir da data de emissão.</p>`);
    case 'Carta de recomendação': return carta('Carta de recomendação', `
      <p>A quem possa interessar.<br>Graça e paz!</p>
      <p>Apresentamos ${g.irmao} <b>${esc(p.nome)}</b>, membro da Igreja Conectar com Deus${desde}, em plena comunhão conosco${x.destino ? `, que estará em <b>${esc(x.destino)}</b>` : ''}.</p>
      <p>Pedimos que ${g.o} recebam no Senhor, como convém aos santos (Romanos 16.2).</p>${x.obs ? `<p>${esc(x.obs)}</p>` : ''}`);
    case 'Declaração de membro': return carta('Declaração', `
      <p>Declaramos, ${x.destino ? `para fins de <b>${esc(x.destino)}</b>` : 'para os devidos fins'}, que <b>${esc(p.nome)}</b> é membro da Igreja Conectar com Deus${desde}, com sede na Av. Alvício Heller, 265, Bairro Itaí, Eldorado do Sul (RS)${p.status === 'Ativo' ? ', e está em atividade' : ''}.</p>${x.obs ? `<p>${esc(x.obs)}</p>` : ''}`);
    case 'Certificado de batismo': return { titulo: d.tipo, css: CSS_CERT, corpo: `<div class="cert"><img src="${logoURL()}" alt="">
      <h1>CERTIFICADO DE BATISMO</h1><p>Certificamos que</p><div class="nome">${esc(p.nome)}</div>
      <p>foi ${g.batizado} nas águas em nome do Pai, do Filho e do Espírito Santo, em ${porExtenso(p.dataBatismo)}, na Igreja Conectar com Deus, em Eldorado do Sul (RS), confessando Jesus Cristo como Senhor e Salvador.</p>
      <p><i>"Quem crer e for batizado será salvo." (Marcos 16.16)</i></p>${assinaturas('Pastor Presidente', 'Secretário(a)')}<small>Nº ${d.numero}</small></div>` };
    case 'Certificado de membro': return { titulo: d.tipo, css: CSS_CERT, corpo: `<div class="cert"><img src="${logoURL()}" alt="">
      <h1>CERTIFICADO DE MEMBRO</h1><p>Certificamos que</p><div class="nome">${esc(p.nome)}</div>
      <p>foi ${g.admitido} como membro da Igreja Conectar com Deus${p.admissao ? ` por ${esc(p.admissao.toLowerCase())}` : ''}${p.membroDesde ? ` em ${porExtenso(p.membroDesde)}` : ''}, sob o número ${rolDe(p)} do rol de membros.</p>
      <p><i>"Assim, em Cristo, nós, que somos muitos, formamos um só corpo." (Romanos 12.5)</i></p>${assinaturas('Pastor Presidente', 'Secretário(a)')}<small>Nº ${d.numero}</small></div>` };
    case 'Certificado da Escola': return { titulo: d.tipo, css: CSS_CERT, corpo: `<div class="cert"><img src="${logoURL()}" alt="">
      <h1>CERTIFICADO</h1><p>Certificamos que</p><div class="nome">${esc(p.nome)}</div>
      <p>concluiu o <b>${esc(x.modulo || '')}</b> da Escola Fundamentados no Propósito, da Igreja Conectar com Deus${x.inicio ? `, iniciado em ${dataBR(x.inicio)}` : ''}${x.frequencia ? `, com ${esc(x.frequencia)}% de frequência` : ''}.</p>
      ${assinaturas('Pastor Presidente', x.professor ? esc(x.professor) + '<br>Professor(a)' : 'Professor(a)')}<small>Nº ${d.numero}</small></div>` };
  }
}
function carteirinhas(lista) {
  const ano = +hojeISO().slice(0, 4);
  imprimir('Carteiras de membro', `<div class="grade-cart">${lista.map(p => `<div class="cart">
      <div class="topo"><img src="${logoURL()}" alt=""><div><b>IGREJA CONECTAR COM DEUS</b><span>Eldorado do Sul – RS</span></div></div>
      <div class="corpo"><div class="foto">foto<br>3×4</div><div><small>CARTEIRA DE MEMBRO</small><b class="nm">${esc(p.nome)}</b>
        <span>Rol nº <b>${rolDe(p)}</b>${p.membroDesde ? ` · Membro desde ${dataBR(p.membroDesde)}` : ''}</span>
        ${p.dataBatismo ? `<span>Batismo: ${dataBR(p.dataBatismo)}</span>` : ''}<span>Válida até 31/12/${ano + 1}</span></div></div>
      <div class="pe">Pastor Presidente</div></div>`).join('')}</div>`,
    `.grade-cart{display:grid;grid-template-columns:repeat(2,86mm);gap:6mm}
     .cart{width:86mm;height:54mm;border:1px solid #9cc;border-radius:3mm;padding:3mm;box-sizing:border-box;display:flex;flex-direction:column;page-break-inside:avoid;font-size:9px;background:linear-gradient(135deg,#fff 60%,#e3f4f3)}
     .cart .topo{display:flex;gap:2mm;align-items:center;border-bottom:1.5px solid #18a39b;padding-bottom:1.5mm} .cart .topo img{height:9mm}
     .cart .topo b{display:block;font-size:10px;color:#127c76} .cart .corpo{display:flex;gap:3mm;margin-top:2mm;flex:1}
     .cart .foto{width:19mm;height:24mm;border:1px dashed #999;display:grid;place-items:center;text-align:center;color:#999;flex:none}
     .cart .corpo span{display:block} .cart .nm{display:block;font-size:12px;margin:.5mm 0 1mm} .cart small{color:#127c76;font-weight:700;letter-spacing:1px}
     .cart .pe{border-top:1px solid #333;width:40mm;margin-left:auto;text-align:center;font-size:7px}`);
}
function renderDocumentos() {
  const docs = tabela('documentos').slice().reverse(), mem = membrosAtivos().length;
  $('#conteudo').innerHTML = `<p class="desc-mod">Documentos oficiais da Secretaria, prontos para imprimir ou salvar em PDF. Cada documento recebe um número e fica registrado aqui (Estatuto, art. 27 § 3º: o Secretário mantém o rol de membros, os livros e a correspondência oficial).</p>
    <div class="paineis docs">
      <div class="painel"><h3>🪪 Carteira de membro</h3><p class="desc-mod">Tamanho de cartão (8,6 × 5,4 cm), com espaço para foto 3×4.</p>
        <p><button class="btn" onclick="emitir('carteira')">Uma pessoa</button> <button class="btn sec" onclick="emitir('carteiras')">Todos os membros (${mem})</button></p></div>
      <div class="painel"><h3>🎓 Certificados</h3><p class="desc-mod">Batismo, membro e conclusão de módulo da Escola.</p>
        <p><button class="btn" onclick="emitir('certificado')">Emitir certificado</button></p></div>
      <div class="painel"><h3>✉️ Cartas e declarações</h3><p class="desc-mod">Transferência, recomendação e declaração de membro.</p>
        <p><button class="btn" onclick="emitir('carta')">Emitir carta</button></p></div>
      <div class="painel"><h3>📒 Rol de membros</h3><p class="desc-mod">Livro com todos os membros ativos, número, admissão e batismo.</p>
        <p><button class="btn sec" onclick="imprimirRol()">Imprimir rol</button></p></div>
    </div>
    <div class="caixa" style="margin-top:1rem"><div class="tabela-wrap">${docs.length ? `<table><thead><tr><th>Nº</th><th>Data</th><th>Documento</th><th>Pessoa</th><th></th></tr></thead><tbody>
      ${docs.map(d => `<tr><td>${d.numero}</td><td>${dataBR(d.data)}</td><td>${esc(d.tipo)}${d.dados.destino ? ` <small style="color:var(--muted)">· ${esc(d.dados.destino)}</small>` : ''}</td><td>${esc(nomeDe('pessoas', d.pessoa))}</td>
        <td class="acoes"><button class="btn peq sec" onclick="reimprimir('${d.id}')">🖨 Reimprimir</button></td></tr>`).join('')}</tbody></table>
      <div class="rodape-tab">${docs.length} documento(s) emitido(s)</div>` : '<div class="vazio">Nenhum documento emitido ainda.</div>'}</div></div>`;
}
function reimprimir(id) { const h = htmlDocumento(tabela('documentos').find(d => d.id === id)); imprimir(h.titulo, h.corpo, h.css); }
function emitir(qual) {
  const campoMembro = { k: 'pessoa', l: 'Membro', t: 'select', req: 1, largo: 1,
    op: () => membrosAtivos().sort((a, b) => a.nome.localeCompare(b.nome)).map(p => ({ v: p.id, t: p.nome })) };
  const semMembros = () => { if (!membrosAtivos().length) { alert('Nenhum membro ativo cadastrado (tipo Membro, status Ativo).'); return true; } };
  if (qual === 'carteiras') { if (!semMembros()) carteirinhas(membrosAtivos().sort((a, b) => a.nome.localeCompare(b.nome))); return; }
  if (qual === 'carteira') {
    if (semMembros()) return;
    return dialogo('Carteira de membro', [campoMembro], {}, o => { carteirinhas([pessoa(o.pessoa)]); });
  }
  if (qual === 'carta') {
    if (semMembros()) return;
    return dialogo('Carta ou declaração', [
      { k: 'tipo', l: 'Documento', t: 'select', op: ['Carta de transferência', 'Carta de recomendação', 'Declaração de membro'], largo: 1 }, campoMembro,
      { k: 'destino', l: 'Igreja de destino / lugar / finalidade', largo: 1, ph: 'ex.: Igreja Batista Central de Canoas' },
      { k: 'obs', l: 'Texto adicional (opcional)', t: 'textarea', largo: 1 },
      { k: 'transferir', l: 'Na carta de transferência: marcar a pessoa como Transferida', t: 'select', op: ['Não', 'Sim'], largo: 1 }
    ], {}, o => {
      const p = pessoa(o.pessoa);
      const d = registrarDoc(o.tipo, o.pessoa, { destino: o.destino, obs: o.obs });
      if (o.tipo === 'Carta de transferência' && o.transferir === 'Sim') { p.status = 'Transferido'; p.obs = `${p.obs ? p.obs + '\n' : ''}Transferido(a) para ${o.destino || 'outra igreja'} em ${dataBR(hojeISO())} (carta nº ${d.numero}).`; }
      reimprimir(d.id);
    }, '<p class="desc-mod" style="margin:0">Confira os dados do cadastro (sexo, membro desde, batismo): eles entram no texto da carta.</p>');
  }
  if (qual === 'certificado') {
    const concl = tabela('matriculas').filter(m => m.situacao === 'Concluído');
    return dialogo('Certificado', [
      { k: 'tipo', l: 'Certificado', t: 'select', op: ['Certificado de batismo', 'Certificado de membro', 'Certificado da Escola'], largo: 1 },
      { k: 'pessoa', l: 'Pessoa (batismo ou membro)', t: 'select', ref: 'pessoas', vazio: 1, largo: 1 },
      { k: 'matricula', l: 'Aluno e módulo concluído (Escola)', t: 'select', vazio: 1, largo: 1,
        op: () => concl.map(m => ({ v: m.id, t: `${nomeDe('pessoas', m.aluno)} – ${(tabela('turmas').find(t => t.id === m.turma)?.modulo || '').split(' –')[0]}` })) }
    ], {}, o => {
      let d;
      if (o.tipo === 'Certificado da Escola') {
        const m = concl.find(x => x.id === o.matricula);
        if (!m) { alert('Escolha o aluno e o módulo concluído. Só aparecem matrículas com situação "Concluído".'); return false; }
        const t = tabela('turmas').find(x => x.id === m.turma) || {};
        d = registrarDoc(o.tipo, m.aluno, { modulo: t.modulo, inicio: t.inicio, frequencia: m.frequencia, professor: nomeDe('pessoas', t.professor) });
      } else {
        const p = pessoa(o.pessoa);
        if (!p) { alert('Escolha a pessoa.'); return false; }
        if (o.tipo === 'Certificado de batismo' && !p.dataBatismo) { alert(`Preencha a data do batismo no cadastro de ${p.nome} antes de emitir o certificado.`); return false; }
        if (o.tipo === 'Certificado de membro' && p.tipo !== 'Membro') { alert(`${p.nome} não está cadastrado(a) como Membro.`); return false; }
        d = registrarDoc(o.tipo, p.id);
      }
      reimprimir(d.id);
    });
  }
}
function imprimirRol() {
  const ms = membrosAtivos();
  // quem ainda não tem número recebe na ordem de admissão
  ms.filter(p => !p.rol).sort((a, b) => (a.membroDesde || '9').localeCompare(b.membroDesde || '9')).forEach(rolDe);
  const dv = direitoVoto();
  imprimir('Rol de membros', cabecalho('Rol de membros', `posição em ${dataBR(hojeISO())}`) + `
    <table><thead><tr><th>Nº</th><th>Nome</th><th>Nascimento</th><th>Membro desde</th><th>Admissão</th><th>Batismo</th><th>Vota?</th></tr></thead><tbody>
    ${ms.sort((a, b) => a.rol - b.rol).map(p => { return `<tr><td>${p.rol}</td><td>${esc(p.nome)}</td><td>${dataBR(p.nascimento)}</td><td>${dataBR(p.membroDesde)}</td>
      <td>${esc(p.admissao || '')}</td><td>${dataBR(p.dataBatismo)}</td><td>${dv.aptos.includes(p) ? 'Sim' : dv.semDados.includes(p) ? '?' : 'Não'}</td></tr>`; }).join('')}</tbody></table>
    <p class="sub">Total: ${ms.length} membro(s) ativo(s). "Vota?" segue o art. 11 do Estatuto (18 anos e 6 meses como membro); "?" = falta data de nascimento ou de admissão.</p>
    ${assinaturas('Secretário(a)', 'Pastor Presidente')}`);
}

/* ---------- Atas e Assembleias ---------- */
function renderTopoAtas(el) {
  const dv = direitoVoto();
  el.innerHTML = `<div class="paineis alertas"><div class="painel"><h3>🗳️ Quórum hoje (Estatuto, arts. 11 e 23)</h3>
    <ul class="lista-p"><li><span>Membros com direito a voto</span><b>${dv.aptos.length}</b></li>
      <li><span>Maioria absoluta (1ª chamada)</span><b>${dv.aptos.length ? dv.maioria : '—'}</b></li>
      <li><span>2ª chamada (30 min depois)</span><b>qualquer número</b></li></ul>
    ${dv.semDados.length ? `<p class="desc-mod" style="margin:.5rem 0 0">⚠ ${dv.semDados.length} membro(s) sem data de nascimento ou "membro desde": ${dv.semDados.slice(0, 5).map(p => `<a href="javascript:ficha('${p.id}')">${esc(p.nome)}</a>`).join(', ')}${dv.semDados.length > 5 ? '…' : ''}. Complete o cadastro para o quórum ficar certo.</p>` : ''}
    <p class="desc-mod" style="margin:.5rem 0 0">Reforma do estatuto, Declaração de Fé, imóveis e dissolução têm quórum especial (arts. 7, 41, 45 e 46).</p></div></div>`;
}
function validarAta(n) {
  if (!n.tipo?.startsWith('Assembleia')) return;
  const av = [], dv = direitoVoto(n.data);
  if (!n.convocadaEm) av.push('Falta a data em que o edital foi publicado.');
  else if (diasEntre(n.convocadaEm, n.data) < 10) av.push(`O edital foi publicado só ${diasEntre(n.convocadaEm, n.data)} dia(s) antes. O Estatuto pede pelo menos 10 dias (art. 23 § 1º).`);
  if (n.chamada === '1ª chamada' && n.presentes && +n.presentes < dv.maioria)
    av.push(`Em 1ª chamada são necessários ${dv.maioria} membros com direito a voto (maioria absoluta de ${dv.aptos.length}); com ${n.presentes} presentes a Assembleia só se instala em 2ª chamada.`);
  return av.length ? { aviso: av.join('\n') } : null;
}
const itensPauta = t => (t || '').split('\n').map(s => s.replace(/^\s*\d+[.)-]?\s*/, '').trim()).filter(Boolean);
function imprimirAta(id) {
  const a = tabela('atas').find(x => x.id === id), ano = (a.data || '').slice(0, 4), sec = nomeDe('pessoas', a.secretario);
  imprimir(`Ata ${a.numero}/${ano}`, `<div style="text-align:center"><img src="${logoURL()}" style="height:50px" alt=""><h1>ATA Nº ${esc(a.numero || '___')}/${ano} – ${esc((a.tipo || '').toUpperCase())}</h1>
    <p class="sub">IGREJA CONECTAR COM DEUS · Eldorado do Sul – RS</p></div>
    <p style="text-align:justify;line-height:1.9;font-size:14px">Aos ${porExtenso(a.data)}${a.hora ? `, às ${a.hora.replace(':', 'h')}` : ''}, ${a.local ? `na ${esc(a.local)}` : 'na sede da Igreja'},
    reuniram-se${a.chamada ? ` em ${a.chamada}` : ''}${a.presentes ? ` ${esc(a.presentes)} membros` : ''} da Igreja Conectar com Deus${a.tipo?.startsWith('Assembleia') ? `, convocados por edital publicado em ${dataBR(a.convocadaEm) || '___/___/____'}` : ''},
    sob a presidência de ${esc(nomeDe('pessoas', a.presidente)) || '______________________'}, secretariada por ${esc(sec) || '______________________'}.
    ${itensPauta(a.pauta).length ? `A pauta foi a seguinte: ${itensPauta(a.pauta).map((p, i) => `${i + 1}) ${esc(p)}`).join('; ')}.` : ''}
    ${a.deliberacoes ? esc(a.deliberacoes).replace(/\n/g, ' ') : ''}
    Nada mais havendo a tratar, eu, ${esc(sec) || '______________________'}, que secretariei a reunião, lavrei a presente ata, que, lida e aprovada, vai assinada por mim e pelo presidente.</p>
    ${assinaturas('Presidente', 'Secretário(a)')}${a.tipo?.startsWith('Assembleia') ? '<p class="sub" style="margin-top:20px">Anexo: lista de presença assinada pelos membros.</p>' : ''}`,
    'h1{font-size:16px;margin-top:6px}');
}
function imprimirEdital(id) {
  const a = tabela('atas').find(x => x.id === id), pauta = itensPauta(a.pauta);
  if (!a.hora) return alert('Preencha a hora da 1ª chamada antes de imprimir o edital.');
  if (/estatuto|declara(ção|cao) de f[ée]|im[óo]ve|dissolu/i.test(a.pauta || '')
      && !confirm('A pauta tem assunto com quórum especial (estatuto, Declaração de Fé, imóveis ou dissolução). Confira os arts. 7, 41, 45 e 46: o horário da 2ª chamada e o quórum podem ser outros. Imprimir assim mesmo?')) return;
  const [h, m] = a.hora.split(':').map(Number), seg = new Date(2000, 0, 1, h, m + 30).toTimeString().slice(0, 5);
  imprimir('Edital de convocação', cabecalho('Edital de convocação') + `
    <h2 style="text-align:center;font-size:16px">${esc((a.tipo || '').toUpperCase())}</h2>
    <p style="text-align:justify;line-height:1.9;font-size:14px">O Pastor Presidente da Igreja Conectar com Deus, com base no Estatuto (arts. 22 e 23), convoca os membros com direito a voto para a <b>${esc(a.tipo)}</b>,
    a realizar-se em <b>${porExtenso(a.data)}</b>, ${a.local ? `na ${esc(a.local)}` : 'na sede da Igreja'}, às <b>${a.hora.replace(':', 'h')}</b> em primeira chamada, com a presença da maioria absoluta dos membros com direito a voto,
    ou às <b>${seg.replace(':', 'h')}</b> em segunda chamada, com qualquer número, para tratar da seguinte pauta:</p>
    <ol style="font-size:14px;line-height:1.8">${pauta.map(p => `<li>${esc(p)}</li>`).join('') || '<li>__________________________</li>'}</ol>
    <p style="font-size:13px">Têm direito a voto os membros efetivos com 18 anos ou mais e pelo menos 6 meses como membro (art. 11).</p>
    <p style="text-align:right">Eldorado do Sul (RS), ${porExtenso(a.convocadaEm || hojeISO())}.</p>${assinaturas('Pastor Presidente')}`);
}
function listaAssembleia(id) {
  const a = tabela('atas').find(x => x.id === id), dv = direitoVoto(a.data);
  imprimir('Lista de presença', cabecalho('Lista de presença', `${a.tipo} · ${dataBR(a.data)}`) + `
    <p class="sub">${dv.aptos.length} membros com direito a voto · maioria absoluta para a 1ª chamada: <b>${dv.maioria}</b></p>
    <table><thead><tr><th style="width:5%">Nº</th><th>Nome</th><th style="width:45%">Assinatura</th></tr></thead><tbody>
    ${dv.aptos.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.nome)}</td><td style="height:26px"></td></tr>`).join('')}
    ${dv.semDados.map(p => `<tr><td>?</td><td>${esc(p.nome)} <small>(conferir direito a voto)</small></td><td style="height:26px"></td></tr>`).join('')}</tbody></table>
    ${assinaturas('Secretário(a)')}`);
}

/* ---------- Inscrições em eventos ---------- */
const inscritosDe = eid => tabela('inscricoes').filter(i => i.evento === eid);
const nomeInscrito = r => r.pessoa ? nomeDe('pessoas', r.pessoa) : (r.nome || '');
const foneInscrito = r => r.telefone || pessoa(r.pessoa)?.telefone || '';
function validarInscricao(n, a) {
  if (!n.pessoa && !n.nome) return { texto: 'Escolha a pessoa cadastrada ou digite o nome.' };
  if (n.pessoa && tabela('inscricoes').some(i => i.id !== n.id && i.evento === n.evento && i.pessoa === n.pessoa))
    return { texto: `${nomeDe('pessoas', n.pessoa)} já está inscrito(a) neste evento.` };
  const ev = tabela('eventos').find(e => e.id === n.evento) || {};
  if (ev.status === 'Cancelado') return { aviso: 'Este evento está cancelado.' };
  if (!a || a.evento !== n.evento) {
    const ocup = inscritosDe(n.evento).length;
    if (ev.vagas && ocup >= +ev.vagas) return { aviso: `O evento está lotado (${ocup} de ${ev.vagas} vagas).` };
  }
}
/* Pagamento confirmado vira entrada no Financeiro; se voltar a pendente, o lançamento sai */
function lancarInscricaoFin(n) {
  const ev = tabela('eventos').find(e => e.id === n.evento) || {};
  if (n.pago === 'Pago' && +ev.valor > 0 && !n.lancamento) {
    const f = { id: novoId(), data: hojeISO(), situacao: 'Realizado', tipo: 'Entrada', categoria: 'Inscrição de evento', valor: ev.valor,
      forma: n.forma || 'PIX', pessoa: n.pessoa || '', descricao: `Inscrição – ${ev.titulo} – ${nomeInscrito(n)}` };
    tabela('financeiro').push(f); n.lancamento = f.id;
  } else if (n.pago !== 'Pago' && n.lancamento) {
    db.financeiro = tabela('financeiro').filter(f => f.id !== n.lancamento); delete n.lancamento;
  }
}
function marcarChegada(id) { tabela('inscricoes').find(i => i.id === id).presente = 'Chegou'; salvar(); rota(); }
function verInscritos(eid) { estado.inscricoes = { busca: '', filtro: eid }; location.hash = 'inscricoes'; }
function novaInscricao(eid) { editar('inscricoes'); $('#dlg-form').evento.value = eid; }
function renderTopoInscricoes(el) {
  const eid = estado.inscricoes?.filtro, ev = tabela('eventos').find(e => e.id === eid);
  if (!ev) { el.innerHTML = '<div class="alerta">Escolha um evento no filtro abaixo (ou use 👥 Inscritos na tela de Eventos) para ver vagas, pagamentos e a lista de presença.</div>'; return; }
  const l = inscritosDe(eid), pagos = l.filter(i => i.pago === 'Pago').length;
  el.innerHTML = `<div class="kpis">
      <div class="kpi dest"><small>${esc(ev.titulo)}</small><b>${l.length}${ev.vagas ? `<span class="cap">/${ev.vagas}</span>` : ''}</b></div>
      ${+ev.valor ? `<div class="kpi"><small>Pagos</small><b style="color:var(--verde)">${pagos}</b></div>
      <div class="kpi"><small>Pagamento pendente</small><b style="color:var(--vermelho)">${l.filter(i => (i.pago || 'Pendente') === 'Pendente').length}</b></div>
      <div class="kpi"><small>Arrecadado</small><b>${brl(pagos * +ev.valor)}</b></div>` : ''}
      <div class="kpi"><small>Chegaram</small><b>${l.filter(i => i.presente === 'Chegou').length}</b></div></div>
    <div class="ferramentas"><button class="btn" onclick="novaInscricao('${eid}')">+ Inscrever neste evento</button>
      <button class="btn sec" onclick="listaPresencaEvento('${eid}')">🖨 Lista de presença</button>
      <button class="btn sec" onclick="copiarInscritos('${eid}')">📋 Copiar lista para WhatsApp</button></div>`;
}
function listaPresencaEvento(eid) {
  const ev = tabela('eventos').find(e => e.id === eid), l = inscritosDe(eid).sort((a, b) => nomeInscrito(a).localeCompare(nomeInscrito(b)));
  imprimir('Lista ' + ev.titulo, cabecalho(ev.titulo, `${dataBR(ev.data)}${ev.local ? ' · ' + ev.local : ''}`) + `
    <table><thead><tr><th>Nº</th><th>Nome</th><th>WhatsApp</th>${+ev.valor ? '<th>Pagamento</th>' : ''}<th>Observações</th><th style="width:20%">Assinatura</th></tr></thead><tbody>
    ${l.map((i, n) => `<tr><td>${n + 1}</td><td>${esc(nomeInscrito(i))}</td><td>${esc(foneInscrito(i))}</td>${+ev.valor ? `<td>${esc(i.pago || 'Pendente')}</td>` : ''}<td>${esc(i.obs || '')}</td><td></td></tr>`).join('')}</tbody></table>
    <p class="sub">${l.length} inscrito(s)</p>`);
}
function copiarInscritos(eid) {
  const ev = tabela('eventos').find(e => e.id === eid), l = inscritosDe(eid).sort((a, b) => nomeInscrito(a).localeCompare(nomeInscrito(b)));
  const txt = `*${ev.titulo}* · ${dataBR(ev.data)}\nInscritos (${l.length}${ev.vagas ? '/' + ev.vagas : ''}):\n\n${l.map((i, n) => `${n + 1}. ${nomeInscrito(i)}${+ev.valor && i.pago === 'Pago' ? ' ✅' : ''}`).join('\n')}\n\n_Igreja Conectar com Deus_`;
  navigator.clipboard.writeText(txt).then(() => alert('Lista copiada! Cole no grupo do evento.'));
}

/* ---------- Mensagens do dia (Painel): o que vale mandar hoje, já escrito, um clique por pessoa ----------
   Respeita quem marcou que não aceita mensagens. Cada envio sai do WhatsApp de quem clica. */
const zapCom = (tel, txt) => `https://wa.me/55${String(tel).replace(/\D/g, '')}?text=${encodeURIComponent(txt)}`;
const assinatura = () => { const f = variasFiliais() ? filialPorId(filialAtual()) : null; return 'Igreja Conectar com Deus' + (f?.cidade ? ' · ' + f.cidade : ''); };
function mensagensDoDia() {
  const hoje = hojeISO(), amanha = addDias(hoje, 1), md = hoje.slice(5), itens = [];
  const pode = p => p?.telefone && p.aceitaMsg !== 'Não';
  tabela('pessoas').filter(p => (p.status === 'Ativo' || !p.status) && (p.nascimento || '').slice(5) === md && pode(p)).forEach(p =>
    itens.push({ ic: '🎂', nome: p.nome, motivo: 'Aniversário hoje', tel: p.telefone,
      txt: `Feliz aniversário, ${p.nome.split(' ')[0]}! 🎉 Que Deus te abençoe neste novo ano de vida, com saúde, paz e muita alegria. A igreja celebra com você! – ${assinatura()}` }));
  tabela('escalas').filter(e => e.data === amanha && e.confirmado !== 'Não pode').forEach(e => {
    const p = pessoa(e.pessoa); if (!pode(p)) return;
    itens.push({ ic: '📋', nome: p.nome, motivo: `Escala amanhã · ${nomeDe('ministerios', e.ministerio) || 'serviço'}${e.funcao ? ' (' + e.funcao + ')' : ''}`, tel: p.telefone,
      txt: `Oi, ${p.nome.split(' ')[0]}! Lembrete: amanhã (${dataBR(amanha)}) você está na escala de ${nomeDe('ministerios', e.ministerio) || 'serviço'}${e.funcao ? ' (' + e.funcao + ')' : ''}${e.culto ? ' no ' + e.culto : ''}. Obrigado por servir! 🙌 – ${assinatura()}` });
  });
  tabela('visitantes').filter(v => (v.etapa || ETAPAS[0]) === ETAPAS[0] && v.telefone && v.data >= addDias(hoje, -7)).forEach(v =>
    itens.push({ ic: '👋', nome: v.nome, motivo: `Novo conectado (${v.origem || 'cadastro'}, ${dataBR(v.data)})`, tel: v.telefone,
      txt: `Olá, ${v.nome.split(' ')[0]}! 😊 Aqui é da ${assinatura()}. Que alegria ter você com a gente! Queria saber como você está e como podemos caminhar junto com você.` }));
  return itens;
}
function painelMensagensDia() {
  const l = mensagensDoDia();
  if (!l.length) return '';
  return `<div class="painel"><h3>💬 Mensagens para hoje</h3>
    <ul class="lista-p">${l.slice(0, 12).map(i => `<li><span>${i.ic} ${esc(i.nome)}<br><small style="color:var(--muted)">${esc(i.motivo)}</small></span>
      <a class="btn peq" target="_blank" rel="noopener" href="${zapCom(i.tel, i.txt)}" title="${esc(i.txt)}" onclick="this.classList.add('enviado')">Enviar</a></li>`).join('')}</ul>
    ${l.length > 12 ? `<p class="desc-mod" style="margin:.4rem 0 0">E mais ${l.length - 12}.</p>` : ''}
    <p class="desc-mod" style="margin:.4rem 0 0">A mensagem já vem escrita; dá para mudar antes de enviar. Sai do seu WhatsApp, uma pessoa por vez.</p></div>`;
}

/* ---------- Listas segmentadas e WhatsApp (sem envio em massa: um clique por pessoa) ---------- */
const PRESETS_LISTA = {
  'Aniversariantes do mês': { niver: true },
  'Membros e congregados sem GC': { tipos: ['Membro', 'Congregado'], gc: '_sem' },
  'Pais e responsáveis do Kids': { kids: true, tipos: [] },
  'Membros com direito a voto': { voto: true, tipos: ['Membro'] }
};
function filtroListaPadrao() { return { tipos: ['Membro', 'Congregado'], gc: '', min: '', ministerio: '', bairro: '', sexo: '', idMin: '', idMax: '', niver: false, kids: false, voto: false,
  msg: 'Olá, {nome}! 😊 Aqui é da Igreja Conectar com Deus. ' }; }
function resultadoLista(f) {
  const mm = mesAtual().slice(5), hoje = hojeISO();
  let ps = tabela('pessoas').filter(p => p.status === 'Ativo' || !p.status);
  if (f.kids) {
    const ids = new Set();
    tabela('criancas').forEach(k => { if (k.familia) responsaveisDa(k.familia).forEach(p => ids.add(p.id)); });
    ps = ps.filter(p => ids.has(p.id));
  } else if (f.voto) ps = direitoVoto().aptos;
  else if (f.tipos.length) ps = ps.filter(p => f.tipos.includes(p.tipo));
  if (f.gc === '_sem') ps = ps.filter(p => !p.gc); else if (f.gc) ps = ps.filter(p => p.gc === f.gc);
  if (f.ministerio) ps = ps.filter(p => (p.ministerios || []).includes(f.ministerio));
  if (f.bairro) ps = ps.filter(p => (p.bairro || '').toLowerCase().includes(f.bairro.toLowerCase()));
  if (f.sexo) ps = ps.filter(p => p.sexo === f.sexo);
  if (f.idMin !== '' || f.idMax !== '') ps = ps.filter(p => { const i = idadeEm(p, hoje); return i != null && (f.idMin === '' || i >= +f.idMin) && (f.idMax === '' || i <= +f.idMax); });
  if (f.niver) ps = ps.filter(p => (p.nascimento || '').slice(5, 7) === mm).sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));
  else ps = ps.slice().sort((a, b) => a.nome.localeCompare(b.nome));
  return { todos: ps, comFone: ps.filter(p => p.telefone && p.aceitaMsg !== 'Não'), naoAceita: ps.filter(p => p.aceitaMsg === 'Não'), semFone: ps.filter(p => !p.telefone && p.aceitaMsg !== 'Não') };
}
const msgPara = (msg, p) => msg.replace(/\{nome\}/g, p.nome.split(' ')[0]);
function renderListas() {
  const f = estado.listas ||= filtroListaPadrao();
  const sel = (id, ops, v, todos) => `<select id="${id}"><option value="">${todos}</option>${ops.map(o => `<option value="${esc(o.v)}" ${o.v === v ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;
  $('#conteudo').innerHTML = `<p class="desc-mod">Monte uma lista de pessoas e fale com cada uma pelo WhatsApp. O envio é um clique por pessoa, pelo seu próprio WhatsApp: nada de disparo em massa, que pode bloquear o número. Quem marcou que não aceita mensagens fica de fora (LGPD, Estatuto art. 43).</p>
    <div class="modos">${Object.keys(PRESETS_LISTA).map(n => `<button class="btn peq sec" onclick="presetLista('${n}')">${n}</button>`).join('')}<button class="btn peq sec" onclick="estado.listas=filtroListaPadrao();renderListas()">Limpar</button></div>
    <div class="caixa filtros-lista">
      <div class="chks">${['Membro', 'Congregado', 'Visitante'].map(t => `<label class="chk"><input type="checkbox" data-tipo="${t}" ${f.tipos.includes(t) ? 'checked' : ''}>${t}</label>`).join('')}
        <label class="chk"><input type="checkbox" id="l-niver" ${f.niver ? 'checked' : ''}>Aniversariantes do mês</label></div>
      <div class="ferramentas">
        <select id="l-gc"><option value="">GC: todos</option><option value="_sem" ${f.gc === '_sem' ? 'selected' : ''}>Sem GC</option>${opsRef('gcs').map(o => `<option value="${o.v}" ${o.v === f.gc ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>
        ${sel('l-min', opsRef('ministerios'), f.ministerio, 'Ministério: todos')}
        ${sel('l-sexo', [{ v: 'Feminino', t: 'Mulheres' }, { v: 'Masculino', t: 'Homens' }], f.sexo, 'Homens e mulheres')}
        <input id="l-bairro" placeholder="Bairro" value="${esc(f.bairro)}">
        <input id="l-idmin" type="number" min="0" placeholder="Idade de" value="${esc(f.idMin)}"><input id="l-idmax" type="number" min="0" placeholder="até" value="${esc(f.idMax)}">
      </div>
      ${f.kids || f.voto ? `<p class="desc-mod" style="margin:.4rem 0 0">Lista especial: <b>${f.kids ? 'pais e responsáveis do Kids' : 'membros com direito a voto'}</b>. Os outros filtros refinam essa lista.</p>` : ''}
      <label class="largo">Mensagem (use {nome} para o primeiro nome)<textarea id="l-msg" rows="2">${esc(f.msg)}</textarea></label>
    </div><div id="l-res"></div>`;
  const ler = () => {
    f.tipos = [...document.querySelectorAll('[data-tipo]:checked')].map(i => i.dataset.tipo);
    Object.assign(f, { niver: $('#l-niver').checked, gc: $('#l-gc').value, ministerio: $('#l-min').value, sexo: $('#l-sexo').value,
      bairro: $('#l-bairro').value, idMin: $('#l-idmin').value, idMax: $('#l-idmax').value, msg: $('#l-msg').value });
    desenharLista();
  };
  document.querySelectorAll('.filtros-lista input, .filtros-lista select, .filtros-lista textarea').forEach(e => e.oninput = ler);
  desenharLista();
}
function presetLista(n) { estado.listas = { ...filtroListaPadrao(), ...PRESETS_LISTA[n] }; renderListas(); }
function desenharLista() {
  const f = estado.listas, r = resultadoLista(f);
  const zap = p => `https://wa.me/55${p.telefone.replace(/\D/g, '')}?text=${encodeURIComponent(msgPara(f.msg, p))}`;
  $('#l-res').innerHTML = `<div class="ferramentas" style="margin-top:1rem"><b>${r.comFone.length} pessoa(s) com WhatsApp</b>
      <span class="desc-mod" style="margin:0">${r.semFone.length ? `· ${r.semFone.length} sem telefone` : ''}${r.naoAceita.length ? ` · ${r.naoAceita.length} não aceita(m) mensagens` : ''}</span>
      <span style="flex:1"></span>
      <button class="btn sec" onclick="copiarLista('nomes')">📋 Copiar nomes</button><button class="btn sec" onclick="copiarLista('fones')">📋 Copiar telefones</button>
      <button class="btn sec" onclick="csvLista()">⬇ Planilha</button></div>
    <div class="caixa"><div class="tabela-wrap">${r.todos.length ? `<table><thead><tr><th>Nome</th><th>Tipo</th><th>WhatsApp</th><th>GC</th>${f.niver ? '<th>Aniversário</th>' : ''}<th></th></tr></thead><tbody>
      ${r.todos.map(p => `<tr class="${r.comFone.includes(p) ? '' : 'apagada'}"><td>${esc(p.nome)}</td><td>${esc(p.tipo || '')}</td><td>${esc(p.telefone || '—')}</td><td>${esc(nomeDe('gcs', p.gc)) || '—'}</td>
        ${f.niver ? `<td>${dataBR(p.nascimento).slice(0, 5)}</td>` : ''}
        <td class="acoes">${r.comFone.includes(p) ? `<a class="btn peq" target="_blank" rel="noopener" href="${zap(p)}" onclick="this.classList.add('enviado')">💬 Enviar</a>` : p.aceitaMsg === 'Não' ? '<small>não aceita</small>' : '<small>sem telefone</small>'}</td></tr>`).join('')}</tbody></table>`
      : '<div class="vazio">Ninguém nesta lista.</div>'}</div></div>`;
}
function copiarLista(o) {
  const r = resultadoLista(estado.listas);
  const t = o === 'nomes' ? r.todos.map(p => p.nome).join('\n') : r.comFone.map(p => p.telefone).join('\n');
  navigator.clipboard.writeText(t).then(() => alert(`${o === 'nomes' ? r.todos.length + ' nome(s)' : r.comFone.length + ' telefone(s)'} copiado(s).`));
}
function csvLista() {
  const r = resultadoLista(estado.listas), q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const lin = r.todos.map(p => [p.nome, p.tipo, p.telefone, p.email, p.bairro, nomeDe('gcs', p.gc), dataBR(p.nascimento)].map(q).join(';'));
  const blob = new Blob(['﻿' + ['Nome;Tipo;WhatsApp;E-mail;Bairro;GC;Nascimento', ...lin].join('\n')], { type: 'text/csv;charset=utf-8' });
  Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `conectar-lista-${hojeISO()}.csv` }).click();
}

/* ---------- Ficha da pessoa: família, trilha, GC, escola ---------- */
function abrirFicha(html) { $('#ficha-conteudo').innerHTML = html; if (!$('#ficha').open) $('#ficha').showModal(); }
function ficha(pid) {
  const p = pessoa(pid); if (!p) return;
  const fam = tabela('familias').find(f => f.id === p.familia), outros = fam ? membrosDa(fam.id).filter(x => x.id !== p.id) : [];
  const g = tabela('gcs').find(x => x.id === p.gc);
  const rel = g ? tabela('relatoriosGc').filter(r => r.gc === g.id && r.presencas?.length).sort((a, b) => (b.data || '').localeCompare(a.data || '')).slice(0, 8) : [];
  const veio = rel.filter(r => r.presencas.includes(p.id)).length, prox = proximoPasso(p);
  const idade = p.nascimento ? Math.floor(diasEntre(p.nascimento, hojeISO()) / 365.25) : null;
  abrirFicha(`
    <div class="ficha-topo"><div class="avatar">${esc(p.nome.split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join(''))}</div>
      <div><h3>${esc(p.nome)}</h3><span class="tag ${corTag(p.tipo)}">${esc(p.tipo || '')}</span> <span class="tag ${corTag(p.status)}">${esc(p.status || '')}</span>
      <p class="desc-mod" style="margin:.3rem 0 0">${[idade != null ? idade + ' anos' : '', p.bairro, p.telefone].filter(Boolean).map(esc).join(' · ')}${linkZap(p.telefone)}</p></div></div>
    <h4>🧭 Trilha de discipulado</h4>
    <div class="passos-ficha">${PASSOS.map(s => { const v = s.ok(p); return `<span class="${v === 1 ? 'ok' : v ? 'meio' : ''} ${prox === s ? 'prox' : ''}" title="${esc(s.titulo)}">${v === 1 ? '✓' : v ? '◐' : '○'} ${s.l}</span>`; }).join('')}</div>
    <p class="desc-mod">${prox ? `Próximo passo: <b>${prox.titulo}</b>.` : 'Trilha completa! 🎉'}</p>
    <div class="ficha-grade">
      <div><h4>👨‍👩‍👧 Família</h4>${fam ? `<p><button class="link" onclick="verFamilia('${fam.id}')">${esc(fam.nome)}</button>${p.parentesco ? ' · ' + esc(p.parentesco) : ''}</p>
        ${outros.length ? `<ul class="lista-p">${outros.map(o => `<li><span>${esc(o.nome)}</span><small>${esc(o.kids ? 'Criança (Kids)' : o.parentesco || o.tipo || '')}</small></li>`).join('')}</ul>` : ''}` : '<p class="desc-mod">Sem família vinculada.</p>'}</div>
      <div><h4>🏠 Grupo de Conexão</h4>${g ? `<p><b>${esc(g.nome)}</b></p>${rel.length ? `<p class="desc-mod" style="margin:0">Esteve em <b>${veio} de ${rel.length}</b> encontros lançados</p>
        <div class="bolinhas">${rel.slice().reverse().map(r => `<i class="${r.presencas.includes(p.id) ? 'sim' : ''}" title="${dataBR(r.data)}"></i>`).join('')}</div>` : '<p class="desc-mod">Nenhum encontro com lista de presença ainda.</p>'}` : '<p class="desc-mod">Ainda não participa de um GC.</p>'}</div>
      <div><h4>🎓 Escola</h4>${matriculasDe(p.id).length ? `<ul class="lista-p">${matriculasDe(p.id).map(m => `<li><span>${esc((m.modulo || '').split(' –')[0])}</span><span class="tag ${corTag(m.situacao)}">${esc(m.situacao || '')}</span></li>`).join('')}</ul>` : '<p class="desc-mod">Nenhuma matrícula.</p>'}</div>
      <div><h4>🎯 Serve em</h4>${(p.ministerios || []).length ? p.ministerios.map(id => `<span class="tag">${esc(nomeDe('ministerios', id))}</span>`).join(' ') : '<p class="desc-mod">Ainda não serve em um ministério.</p>'}</div>
    </div>
    ${pode('pessoas') ? `<p style="margin-top:1rem"><button class="btn" onclick="$('#ficha').close();editar('pessoas','${p.id}')">Editar cadastro</button></p>` : ''}`);
}

/* ---------- Configurações ---------- */
function renderConfig() {
  $('#conteudo').innerHTML = `
    <div class="paineis">
      <div class="painel"><h3>Perfis de acesso</h3><ul class="lista-p">
        ${Object.values(PERFIS).map(p => `<li><span>${p.icone} <b>${p.nome}</b><br><small style="color:var(--muted)">${p.desc}</small></span></li>`).join('')}</ul></div>
      ${Nuvem.ativa ? `<div class="painel" style="grid-column:1/-1"><h3>👤 Usuários do sistema</h3>
        <p class="desc-mod">Cada líder cria a própria conta em "Primeiro acesso" na tela de entrada. Depois, escolha aqui o perfil dele. Sem perfil, a pessoa não vê nada.</p>
        <div id="usuarios">Carregando…</div></div>` : ''}
      <div class="painel"><h3>Backup dos dados</h3>
        <p class="desc-mod">${Nuvem.ativa ? 'Os dados ficam no banco da igreja (Supabase, São Paulo). O plano gratuito não faz backup automático: baixe uma cópia toda semana e guarde no Drive da igreja.'
          : 'No protótipo os dados ficam só neste navegador. Faça backup com frequência.'}</p>
        <p><button class="btn" onclick="backup()">⬇ Baixar backup (JSON)</button></p>
        ${ehRede() ? `<p><label class="btn sec" style="display:inline-block">⬆ ${Nuvem.ativa ? 'Importar backup para a nuvem' : 'Restaurar backup'}<input type="file" accept=".json" hidden onchange="restaurar(this)"></label></p>
        <p><button class="btn perigo" onclick="zerar()">Apagar todos os dados</button></p>` : '<p class="desc-mod">Restaurar backup e apagar dados ficam com o pastor presidente, porque valem para a rede inteira.</p>'}</div>
      <div class="painel"><h3>📱 QR Code para as lives</h3>
        <p class="desc-mod">QR Codes e faixas prontas para colocar na transmissão: quem assiste de casa abre o cadastro ou o pedido de oração direto no celular.</p>
        <p><a class="btn" href="../qr-live.html" target="_blank" rel="noopener">Abrir QR Codes</a></p></div>
    </div>`;
  if (Nuvem.ativa) listarUsuarios();
}
async function listarUsuarios() {
  const { data, error } = await Nuvem.sb.from('erp_usuarios').select('*').order('criado_em');
  const el = $('#usuarios'); if (!el) return;
  if (error) { el.textContent = 'Erro ao ler usuários: ' + error.message; return; }
  const gcs = tabela('gcs').slice().sort((a, b) => a.nome.localeCompare(b.nome));
  /* Congregação: sem valor = sede (e, para o perfil Pastor, pastor presidente da rede inteira) */
  const rede = ehRede(), colF = rede ? variasFiliais() || data.some(u => u.filial) : true;
  const opsF = u => rede
    ? `<option value="" ${!u.filial ? 'selected' : ''}>${u.papel === 'pastor' ? '🏛️ Toda a rede (presidente)' : '⛪ ' + esc(nomeFilial(sedeId())) + ' (sede)'}</option>`
      + listaFiliais().map(f => `<option value="${esc(f.id)}" ${u.filial === f.id ? 'selected' : ''}>⛪ ${esc(nomeFilial(f.id))}</option>`).join('')
    : `<option value="${esc(minhaFilial())}">⛪ ${esc(nomeFilial(minhaFilial()))}</option>`;
  el.innerHTML = `${rede && colF ? '<p class="desc-mod">Um usuário com perfil <b>Pastor</b> e congregação "Toda a rede" é pastor presidente: vê e altera todas as congregações. Com uma congregação escolhida, é o pastor local dela.</p>' : ''}
    <div class="tabela-wrap"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th>${colF ? '<th>Congregação</th>' : ''}<th>GC (só líder de GC)</th><th></th></tr></thead><tbody>
    ${data.map(u => `<tr data-u="${u.user_id}">
      <td><input class="u-nome" value="${esc(u.nome || '')}" placeholder="Nome"></td>
      <td>${esc(u.email || '')}</td>
      <td><select class="u-papel"><option value="">⛔ Sem acesso</option>${Object.entries(PERFIS).filter(([k]) => rede || k !== 'pastor' || u.papel === 'pastor').map(([k, p]) => `<option value="${k}" ${u.papel === k ? 'selected' : ''}>${p.icone} ${p.nome}</option>`).join('')}</select></td>
      ${colF ? `<td><select class="u-filial" ${rede ? '' : 'disabled'}>${opsF(u)}</select></td>` : ''}
      <td><select class="u-gc"><option value="">—</option>${gcs.map(g => `<option value="${g.id}" ${u.gc === g.id ? 'selected' : ''}>${esc(g.nome)}</option>`).join('')}</select></td>
      <td style="white-space:nowrap"><button class="btn peq" onclick="salvarUsuario('${u.user_id}')">Salvar</button>
        ${u.user_id === usuario.user_id ? '' : `<button class="btn peq perigo" onclick="removerUsuario('${u.user_id}')">Remover</button>`}</td></tr>`).join('')}
    </tbody></table></div>`;
}
async function salvarUsuario(id) {
  const tr = document.querySelector(`tr[data-u="${id}"]`);
  const papel = tr.querySelector('.u-papel').value || null, gc = tr.querySelector('.u-gc').value || null;
  if (papel === 'gc' && !gc) return alert('Escolha o GC que este líder vai acompanhar.');
  // Pastor local só cadastra gente na própria congregação; o presidente escolhe qualquer uma
  const filial = ehRede() ? (tr.querySelector('.u-filial')?.value || null) : minhaFilial();
  if (!ehRede() && papel === 'pastor' && id !== usuario.user_id) return alert('Só o pastor presidente define quem é pastor de uma congregação.');
  if (id === usuario.user_id && ehRede() && filial) return alert('Você é o pastor presidente: a sua conta precisa continuar em "Toda a rede".');
  const { error } = await Nuvem.sb.from('erp_usuarios').update({ nome: tr.querySelector('.u-nome').value.trim(), papel, gc: papel === 'gc' ? gc : null, filial }).eq('user_id', id);
  if (error) return alert('Não foi possível salvar: ' + error.message);
  alert('Usuário atualizado. A mudança vale a partir do próximo login dele.');
  listarUsuarios();
}
async function removerUsuario(id) {
  if (!confirm('Remover o acesso desta pessoa ao sistema? A conta de login continua existindo, mas sem perfil.')) return;
  const { error } = await Nuvem.sb.from('erp_usuarios').update({ papel: null, gc: null, ...(ehRede() ? {} : { filial: minhaFilial() }) }).eq('user_id', id);
  if (error) return alert('Não foi possível remover: ' + error.message);
  listarUsuarios();
}
function backup() {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify((fundir(), dbTodo), null, 2)], { type: 'application/json' })), download: `conectar-backup-${hojeISO()}.json` });
  a.click();
}
function restaurar(inp) {
  const f = inp.files[0]; if (!f) return;
  f.text().then(t => {
    let novo;
    try { novo = JSON.parse(t); } catch { return alert('Arquivo inválido: não é um JSON.'); }
    const tabelas = ['pessoas', 'ministerios', 'visitantes', 'financeiro', 'gcs', 'cultos'];
    if (!novo || typeof novo !== 'object' || Array.isArray(novo) || !tabelas.some(k => Array.isArray(novo[k]))
        || Object.entries(novo).some(([k, v]) => !k.startsWith('_') && !Array.isArray(v)))
      return alert('Este arquivo não é um backup do sistema da Conectar. Nada foi alterado.');
    if (!confirm('Substituir TODOS os dados atuais por este backup?')) return;
    definirDados(novo); salvar(); migrar(); migrarFiliais(); alert('Backup restaurado.'); montarMenu(); rota();
  });
  inp.value = '';
}
function zerar() {
  if (Nuvem.ativa) {
    if (prompt('Isto apaga TODOS os dados da igreja no banco, para todos os usuários. Baixe um backup antes.\nPara confirmar, digite APAGAR:') !== 'APAGAR') return;
    definirDados({}); semear(); migrarFiliais(); salvar(); montarMenu(); rota(); return;
  }
  if (!confirm('Apagar TODOS os dados do sistema neste navegador? Faça um backup antes. Esta ação não pode ser desfeita.')) return;
  localStorage.removeItem(DB_KEY); definirDados({}); semear(); migrarFiliais(); montarMenu(); rota();
}

/* ---------- Início ---------- */
montarLogin();
if (Nuvem.ativa) {
  // link de "Esqueci a senha": o Supabase abre a página já logado para trocar a senha
  Nuvem.sb.auth.onAuthStateChange(async ev => {
    if (ev !== 'PASSWORD_RECOVERY') return;
    const nova = prompt('Digite a nova senha (mínimo 8 caracteres):');
    if (!nova || nova.length < 8) return alert('Senha não alterada: use pelo menos 8 caracteres.');
    const { error } = await Nuvem.sb.auth.updateUser({ password: nova });
    alert(error ? 'Não foi possível trocar a senha: ' + error.message : 'Senha alterada!');
  });
  Nuvem.sb.auth.getSession().then(({ data }) => { if (data.session) entrarNuvem(); });
} else if (perfil && PERFIS[perfil]) iniciar();

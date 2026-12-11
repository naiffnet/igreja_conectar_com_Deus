/* =========================================================
   Documentos-base do Acervo: um "Propósito e processo" para cada setor.
   São RASCUNHOS para a liderança revisar, completar e aprovar.
   Onde a igreja ainda não definiu algo, o texto diz "a definir".
   Base bíblica: referências para conferir na Bíblia usada pela igreja.
   ========================================================= */

const ACERVO_BASE_AVISO = 'Documento-base criado automaticamente para a liderança revisar, completar e aprovar.';

/* Modelo de conteúdo de cada área: o roteiro do manual a ser preenchido */
const ACERVO_BASE_MODELO = {
  escola: {
    processo: `1. Abertura da turma: o coordenador da Escola define professor, datas e local.
2. Matrícula no ERP (Escola – Alunos), conferindo o pré-requisito do módulo anterior.
3. Aulas com chamada; quem faltar recebe contato do professor na mesma semana.
4. Avaliação ao fim do módulo (forma a definir pela coordenação).
5. Conclusão registrada no ERP; o aluno é convidado para o próximo passo da Trilha de Discipulado.`,
    conteudo: `# Ementa
(Assunto do módulo em um parágrafo: a preencher.)

# Objetivos
- Ao final, o aluno será capaz de: (a preencher)

# Aulas
1. Aula 1: (tema, texto bíblico, perguntas para conversa)
2. Aula 2:
3. Aula 3:

# Avaliação e conclusão
(Critério de aprovação e presença mínima: a definir.)

# Bibliografia de apoio
- (a preencher)` },
  faixas: {
    processo: `1. Equipe: líder da faixa e voluntários com cadastro e treinamento em dia.
2. Planejamento: plano de encontros do trimestre aprovado pela coordenação de Novas Gerações.
3. Encontro: acolhida, tempo de Palavra na linguagem da idade, atividade, oração e despedida.
4. Cuidado: presença registrada no ERP; quem faltar duas vezes recebe contato da equipe.
5. Família: os pais ou responsáveis recebem o tema do encontro para continuar em casa.
6. Passagem: a mudança para a faixa seguinte é celebrada no culto.`,
    conteudo: `# Quem atendemos
(Idade, características e necessidades desta fase: a preencher.)

# O que queremos que aprendam
- Sobre Deus:
- Sobre si mesmos:
- Sobre o próximo:

# Como é um encontro
(Duração, momentos, materiais: a preencher.)

# Equipe e funções
- Líder:
- Auxiliares:

# Cuidado e segurança
(Regras de proteção: a preencher. Ver o documento "Ética, cuidado e proteção".)

# Parceria com a família
(Como os pais participam: a preencher.)` },
  ministerios: {
    processo: `1. Chamado e entrada: a pessoa demonstra interesse (pelo site ou pelo líder) e conversa com o líder do ministério.
2. Pré-requisitos: frequentar a igreja e um GC e ter feito o Módulo 1 da Escola (a confirmar pela liderança).
3. Treinamento inicial com o líder antes de servir sozinho.
4. Escala organizada no ERP, respeitando as indisponibilidades de cada voluntário.
5. Encontro periódico da equipe para oração, alinhamento e avaliação.
6. Cuidado: o líder acompanha cada voluntário e informa o pastor sobre necessidades.`,
    conteudo: `# O que este ministério faz
(Descrição das atividades: a preencher.)

# Funções da equipe
- Líder:
- Auxiliar:
- Voluntários:

# Requisitos para servir
(a definir pela liderança)

# Treinamento
(Conteúdo e duração do treinamento inicial: a preencher.)

# Rotina
- Antes do culto:
- Durante:
- Depois:

# Como medimos se está dando certo
(a preencher)` },
  gcs: {
    processo: `1. Abertura: o pastor aprova o líder, o anfitrião e o bairro do novo GC.
2. Encontro semanal: acolhida, louvor, Palavra (roteiro do acervo), oração e comunhão.
3. Relatório do encontro no ERP (presentes, visitantes, pedidos).
4. Visitantes do GC são acompanhados no funil de Novos Conectados.
5. Formação: o líder prepara um auxiliar desde o início.
6. Multiplicação: quando o grupo cresce, o auxiliar assume um novo GC.`,
    conteudo: `# Visão
(Por que existimos como GCs: a preencher.)

# Estrutura do encontro
1. Quebra-gelo (10 min)
2. Louvor (10 min)
3. Palavra e conversa (30 min)
4. Oração (15 min)
5. Comunhão (lanche)

# Papéis
- Líder:
- Auxiliar:
- Anfitrião:

# Regras de cuidado
- O endereço da casa nunca é divulgado publicamente.
- (outras: a preencher)` },
  processos: {
    processo: `1. Pedido ou necessidade: quem pede, por onde chega (secretaria, site, líder).
2. Conversa ou preparo com o responsável.
3. Realização, seguindo o passo a passo deste documento.
4. Registro no ERP (pessoa, data, documento emitido quando houver).
5. Acompanhamento depois: quem faz o contato seguinte e quando.`,
    conteudo: `# Quem pode participar
(Requisitos: a definir.)

# Responsáveis
- Quem conduz:
- Quem apoia:

# Passo a passo detalhado
1.
2.
3.

# Documentos e registros
(Certificado, ata, ficha: a preencher.)

# Perguntas frequentes
- (a preencher)` },
  lideranca: {
    processo: `1. Identificação: líderes indicam pessoas com fidelidade, caráter e disponibilidade.
2. Formação: a pessoa completa a Escola e os treinamentos deste acervo.
3. Acompanhamento: cada líder tem um líder acima dele que cuida e orienta.
4. Avaliação periódica com o pastor.
5. Reconhecimento ou ajuste do caminho, com cuidado e transparência.`,
    conteudo: `# Texto principal
(a preencher pela liderança)

# Como aplicar no dia a dia
- (a preencher)

# Perguntas para conversa com a equipe
1.
2.
3.` }
};

/* Propósito e base bíblica de cada coleção */
const ACERVO_BASE_COL = {
  escola: {
    'Módulo 1': ['Firmar as bases da fé: quem é Jesus, a salvação, a Palavra, a oração e a vida na igreja. É o alicerce para quem acabou de chegar ou quer recomeçar.', 'Colossenses 2.6-7; 1 Coríntios 3.11'],
    'Módulo 2': ['Formar o caráter de Cristo na vida e na prática diária do discípulo: identidade, família, trabalho, santidade e relacionamentos.', 'Gênesis 1.27; Romanos 8.29; 2 Coríntios 3.18'],
    'Módulo 3': ['Ajudar cada discípulo a identificar o seu chamado e os seus dons, e a obedecer, indo ao encontro das pessoas.', 'Mateus 28.19-20; Efésios 2.10; 1 Pedro 4.10'],
    'Módulo 4': ['Colocar em prática o que foi aprendido, servindo ao próximo em um ministério da igreja com acompanhamento de um líder.', 'Marcos 10.45; Gálatas 5.13'],
    'Módulo 5': ['Reconhecer e consagrar ao ministério quem completou a formação e deu bom testemunho no serviço.', 'Atos 13.2-3; 1 Timóteo 4.14; 2 Timóteo 2.2']
  },
  faixas: {
    'Berçário': ['Receber os bebês com amor e segurança, para que os pais participem do culto em paz, e apresentar Deus como Pai que cuida.', 'Salmos 127.3; Marcos 10.14'],
    'Maternal': ['Ensinar às crianças pequenas, com histórias, músicas e brincadeiras, que Deus as ama e que Jesus é amigo delas.', 'Marcos 10.14; Deuteronômio 6.6-7'],
    'Kids': ['Levar as crianças a conhecer as histórias da Bíblia, entender o Evangelho e dar os primeiros passos de fé.', 'Provérbios 22.6; 2 Timóteo 3.15'],
    'Juniores': ['Ajudar os pré-adolescentes a firmar a fé pessoal, conhecer a Bíblia por si mesmos e começar a servir.', '2 Timóteo 3.14-15; Salmos 119.9'],
    'Expedição 2:52': ['Clube de pré-adolescentes (10 a 13 anos) para crescer como Jesus em quatro áreas: sabedoria, estatura, graça com Deus e graça com os outros, com níveis (Bússola, Mapa, Trilha, Guia) e especialidades.', 'Lucas 2.52'],
    'Adolescentes': ['Caminhar com os adolescentes numa fase de decisões, ajudando cada um a ter fé própria, amizades saudáveis e propósito. Encontro na segunda quinta-feira do mês, às 20h, além dos retiros.', '1 Timóteo 4.12; Eclesiastes 12.1'],
    'Jovens': ['Formar jovens firmes na Palavra, que vivem a fé nos estudos, no trabalho e nos relacionamentos, e que lideram e servem.', '1 João 2.14; Salmos 119.9'],
    'Adultos e famílias': ['Fortalecer adultos e famílias para viverem a fé em casa, no trabalho e na cidade, discipulando os filhos e servindo na igreja.', 'Josué 24.15; Deuteronômio 6.6-7'],
    'Casais': ['Fortalecer namoros, noivados e casamentos em Cristo, com ensino, amizade entre casais e cuidado nos momentos difíceis.', 'Gênesis 2.24; Eclesiastes 4.12; Efésios 5.25,33'],
    'Melhor idade': ['Valorizar e cuidar das pessoas com 60 anos ou mais, com comunhão, Palavra e espaço para transmitirem a sua experiência às novas gerações.', 'Salmos 92.14; Salmos 71.18; Tito 2.2-4']
  },
  gcs: {
    'Visão dos GCs': ['Ser igreja nas casas: um lugar onde cada pessoa é conhecida, cuidada e cresce perto de quem caminha junto.', 'Atos 2.46-47; Hebreus 10.24-25'],
    'Roteiros de estudo': ['Oferecer aos líderes roteiros prontos para os encontros, ligados à mensagem e à visão da igreja.', 'Colossenses 3.16; Atos 2.42'],
    'Formação de líderes de GC': ['Preparar novos líderes de GC, do auxiliar ao líder, com caráter, Palavra e cuidado com as pessoas.', '2 Timóteo 2.2; Marcos 3.14'],
    'Multiplicação': ['Fazer os GCs crescerem e se multiplicarem, abrindo novos grupos em novos bairros.', 'Atos 2.47; João 15.8']
  },
  processos: {
    'Acolhimento e consolidação': ['Receber bem quem chega e acompanhar cada pessoa até ela estar conectada a Jesus, a um GC e à igreja (funil de Novos Conectados).', 'Romanos 15.7; Hebreus 13.2'],
    'Cultos': ['Reunir a igreja para adorar a Deus, ouvir a Palavra e ter comunhão. Cultos regulares: domingo às 19h (Céus e Terra) e quarta às 20h (Aviva-nos).', 'João 4.23-24; Hebreus 10.25; 1 Coríntios 14.40'],
    'Batismo': ['Batizar nas águas quem creu em Jesus, como testemunho público da nova vida em Cristo.', 'Mateus 28.19; Romanos 6.3-4; Atos 2.38,41'],
    'Santa Ceia': ['Celebrar a Ceia do Senhor em memória da morte de Jesus, com exame de si mesmo e comunhão da igreja.', '1 Coríntios 11.23-29; Lucas 22.19-20'],
    'Apresentação de crianças': ['Apresentar as crianças ao Senhor com os pais, que assumem diante da igreja o compromisso de criá-las no caminho de Deus.', 'Lucas 2.22; Marcos 10.16; 1 Samuel 1.27-28'],
    'Casamento': ['Preparar e celebrar casamentos segundo a Palavra, com aconselhamento pré-nupcial e acompanhamento depois.', 'Gênesis 2.24; Mateus 19.6; Efésios 5.31-33'],
    'Membresia e transferência': ['Receber novos membros (por batismo, transferência ou aclamação), registrar e acompanhar a sua integração.', 'Atos 2.41-42; 1 Coríntios 12.27'],
    'Aconselhamento e visitas': ['Cuidar das pessoas em momentos de crise, doença ou decisão, com escuta, oração e orientação pela Palavra, sempre com sigilo.', 'Gálatas 6.1-2; Tiago 5.14'],
    'Assembleias': ['Conduzir as assembleias da igreja conforme o estatuto, com edital, pauta, quórum e ata.', 'Atos 6.2-6; Atos 15.6,22; 1 Coríntios 14.40']
  },
  lideranca: {
    'Visão, missão e valores': ['Deixar clara a visão da Conectar com Deus: conectados com Deus, com pessoas e para servir, para que todos caminhem na mesma direção.', 'Habacuque 2.2; Mateus 22.37-39; Mateus 28.19-20'],
    'Credo e doutrina': ['Ensinar o que cremos: reformada na doutrina, pentecostal na experiência. Base para todo ensino da igreja.', '2 Timóteo 3.16-17; Tito 1.9; Judas 3'],
    'Formação de líderes': ['Levantar e formar líderes servos, com caráter, Palavra e cuidado, que formam outros líderes.', '2 Timóteo 2.2; Marcos 10.43-45; Efésios 4.11-12'],
    'Ética, cuidado e proteção': ['Proteger as pessoas, especialmente crianças, e cuidar dos dados de todos: conduta dos líderes, proteção infantil (check-in com código, entrega só aos responsáveis, dois adultos por sala) e LGPD.', '1 Timóteo 3.1-7; Mateus 18.6; Filipenses 4.8']
  }
};

function acervoDocumentosBase() {
  const lista = [];
  const add = (area, colecao, proposito, base) => {
    const mod = ACERVO_BASE_MODELO[area];
    lista.push({ area, colecao, tipo: 'Propósito e processo', titulo: `Propósito e processo – ${colecao}`,
      resumo: ACERVO_BASE_AVISO, proposito, base_biblica: base, processo: mod.processo, conteudo: mod.conteudo,
      publico: 'Líderes', ordem: 0, status: 'Rascunho' });
  };
  for (const a of ACERVO_AREAS) {
    for (const col of a.colecoes) {
      if (/ – Ano \d+$/.test(col)) continue;   // coleções de ano de GC vêm por importação, com o próprio guia
      if (a.k === 'ministerios') {
        const m = MINISTERIOS_BASE.find(x => x.nome === col) || {};
        const prop = [m.desc, m.pensamos, m.atua ? `**Onde atua:** ${m.atua}` : ''].filter(Boolean).join('\n\n');
        add(a.k, col, prop || '(a preencher)', m.verso ? `> ${m.verso} (${m.ref})` : '(referências a definir)');
        continue;
      }
      const chave = a.k === 'escola' ? col.split(' –')[0] : col;
      const [p, ref] = ACERVO_BASE_COL[a.k]?.[chave] || ['(a preencher)', ''];
      add(a.k, col, p, ref ? ref.split('; ').map(r => `> ${r}`).join('\n') : '(referências a definir)');
    }
  }
  return lista;
}

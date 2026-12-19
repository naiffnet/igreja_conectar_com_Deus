/* Dados compartilhados entre o site público e o ERP. */
export const DB_KEY = 'conectar_erp_v1';

export const SEDE_PADRAO = {
  id: 'eldoradodosul',
  nome: 'Conectar com Deus · Eldorado do Sul',
  cidade: 'Eldorado do Sul',
  uf: 'RS',
  endereco: 'Av. Alvício Heller, 265',
  bairro: 'Itaí',
  whatsapp: '51986110176',
  sede: 'Sim',
  status: 'Ativa',
  financas: 'Próprias',
  ceia: '1º domingo do mês',
  pagina: 'Rascunho',
  capa: 'hero.jpg',
  cultos: 'Domingo 19:00 Culto Céus e Terra\nQuarta 20:00 Culto Aviva-nos',
  email: 'conectar.igrejas@gmail.com',
  youtube: 'https://www.youtube.com/@igrejaconectarcomdeus-eldo3079',
  facebook: 'https://www.facebook.com/conectar.oficial'
};

export const MINISTERIOS_BASE = [
  /* pensamos = como a Conectar enxerga o ministério; verso/ref = base bíblica (textos a revisar pela liderança) */
  {
    nome: 'Apostólico', icone: '🧭', desc: 'Visão, governo e expansão da igreja: cobertura de líderes e plantação de novas igrejas.',
    pensamos: 'Governo na igreja é serviço, não posição. Cuidamos de quem lidera, alinhamos a casa à visão e enviamos gente para abrir novos lugares onde Jesus seja anunciado.',
    verso: 'E ele designou alguns para apóstolos, outros para profetas, outros para evangelistas, e outros para pastores e mestres, com o fim de preparar os santos para a obra do ministério.', ref: 'Efésios 4.11-12',
    atua: 'No Conselho Ministerial, na formação e cobertura dos líderes de cada área e no envio de pessoas para abrir novos trabalhos e igrejas.', foto: 'assets/fotos/assembleia.jpg'
  },
  {
    nome: 'Profético', icone: '🕊️', desc: 'Sensibilidade à voz de Deus, edificação e encorajamento da igreja.',
    pensamos: 'Deus ainda fala. Buscamos ouvir a voz d’Ele com humildade, sempre conferindo tudo com a Palavra, para levantar, encorajar e consolar as pessoas.',
    verso: 'Quem profetiza o faz para edificação, encorajamento e consolação dos homens.', ref: '1 Coríntios 14.3',
    atua: 'Nos cultos e nos momentos de ministração, sempre junto com a Intercessão e sob a cobertura pastoral.', foto: 'assets/fotos/ministerio-profetico.jpg'
  },
  {
    nome: 'Evangelismo', icone: '📣', desc: 'Levar o Evangelho às ruas, casas e bairros de cada cidade onde a Conectar está.',
    pensamos: 'A igreja não cabe dentro do templo. Saímos ao encontro das pessoas onde elas estão, com amor e sem julgamento, para que cada cidade conheça a Jesus.',
    verso: 'Vão pelo mundo todo e preguem o evangelho a todas as pessoas.', ref: 'Marcos 16.15',
    atua: 'Nas ruas, praças e bairros, nas visitas às casas e nas ações da igreja na cidade.', foto: 'assets/fotos/ministerio-evangelismo.jpg'
  },
  {
    nome: 'Ensino', icone: '📖', desc: 'Discipulado e Escola Fundamentados no Propósito: firmar as bases da fé.',
    pensamos: 'Não queremos só fãs de Jesus, mas discípulos. Ensinamos a Palavra de forma simples e prática, para que cada pessoa tenha raízes firmes e ensine outros.',
    verso: 'Ensinando-os a obedecer a tudo o que eu ordenei a vocês. E eu estarei sempre com vocês, até o fim dos tempos.', ref: 'Mateus 28.20',
    atua: 'No Seminário Fundamentados no Propósito, no discipulado de novos convertidos e no preparo dos professores.', foto: 'assets/fotos/discipulado.jpg'
  },
  {
    nome: 'Pastoral', icone: '🤝', desc: 'Cuidado das ovelhas: aconselhamento, visitas e acompanhamento.',
    pensamos: 'Ninguém deve caminhar sozinho. Estamos perto nos dias bons e nos difíceis: ouvimos, visitamos, aconselhamos e acompanhamos cada pessoa pelo nome.',
    verso: 'Pastoreiem o rebanho de Deus que está aos seus cuidados, olhando por ele não por obrigação, mas de livre vontade.', ref: '1 Pedro 5.2',
    atua: 'No aconselhamento, nas visitas a casas e hospitais e no acompanhamento de quem chega pela primeira vez.', foto: 'assets/fotos/abraco.jpg'
  },
  {
    nome: 'Intercessão', icone: '🙏', desc: 'Oração contínua pela igreja, pela cidade e pelos pedidos recebidos.',
    pensamos: 'Antes de qualquer ação, oramos. Cada pedido que chega é levado a Deus com carinho e sigilo, e a cidade está sempre no nosso clamor.',
    verso: 'Antes de tudo, recomendo que se façam súplicas, orações, intercessões e ações de graças por todos os homens.', ref: '1 Timóteo 2.1',
    atua: 'Nas reuniões de oração, antes de cada culto e no cuidado com os pedidos que chegam pelo site e pelas lives.', foto: 'assets/fotos/intercessao.jpg'
  },
  {
    nome: "GC's – Grupos de Conexão", icone: '🏠', desc: 'Pequenos grupos nas casas para comunhão, Palavra e cuidado.',
    pensamos: 'A igreja é família, e família se encontra em casa. No GC você é conhecido, cuidado e cresce perto de gente que caminha junto.',
    verso: 'Partiam o pão em casa e juntos participavam das refeições, com alegria e sinceridade de coração.', ref: 'Atos 2.46',
    atua: 'Nas casas, durante a semana, em vários bairros: cada GC tem líder, anfitrião e um tempo de Palavra, oração e comunhão.', foto: 'assets/fotos/gc.jpg'
  },
  {
    nome: 'Artes', icone: '🎭', desc: 'Dança, teatro e expressões artísticas para adorar e comunicar.',
    pensamos: 'Toda criatividade vem do Criador. Usamos dança, teatro e arte para adorar a Deus e contar a história d’Ele de um jeito que toca o coração.',
    verso: 'Louvem-no com tamborins e danças, louvem-no com instrumentos de cordas e com flautas.', ref: 'Salmos 150.4',
    atua: 'Nas apresentações dos cultos, nas datas especiais (Páscoa, Natal) e nos eventos e ações evangelísticas.', foto: 'assets/fotos/ministerio-artes.jpg'
  },
  {
    nome: 'Louvor', icone: '🎸', desc: 'Conduzir a igreja à presença de Deus por meio da música.',
    pensamos: 'Adoração é estilo de vida antes de ser música. No altar e fora dele, buscamos excelência e coração sincero para levar a igreja à presença de Deus.',
    verso: 'Prestem culto ao Senhor com alegria; entrem na sua presença com cânticos alegres.', ref: 'Salmos 100.2',
    atua: 'Nos cultos de domingo e quarta, na Santa Ceia e nos eventos, com músicos, cantores e equipe de som.', foto: 'assets/fotos/louvor.jpg'
  },
  {
    nome: 'Missões', icone: '🌎', desc: 'Apoio a missionários e projetos no Brasil e no mundo.',
    pensamos: 'Missões começa na nossa rua e vai até os confins da terra. Oramos, contribuímos e enviamos, porque todo povo precisa ouvir de Jesus.',
    verso: 'Serão minhas testemunhas em Jerusalém, em toda a Judeia e Samaria, e até os confins da terra.', ref: 'Atos 1.8',
    atua: 'Na oração e oferta por missionários, nos projetos sociais e nas viagens missionárias da igreja.', foto: 'assets/fotos/ministerio-missoes.jpg'
  },
  {
    nome: 'Novas Gerações', icone: '🌱', desc: 'Crianças, adolescentes e jovens crescendo em Cristo.',
    pensamos: 'Crianças e jovens não são a igreja do futuro, são a igreja de hoje. Investimos neles com amor, ensino e espaço para servir.',
    verso: 'Uma geração contará à outra a grandiosidade dos teus feitos; eles anunciarão os teus atos poderosos.', ref: 'Salmos 145.4',
    atua: 'No Kids (ministério infantil) durante os cultos, nos encontros de adolescentes e jovens e nos eventos para as famílias.', foto: 'assets/fotos/criancas.jpg'
  },
  {
    nome: 'Esportes', icone: '⚽', desc: 'Esporte como ponte de amizade, saúde e evangelismo.',
    pensamos: 'Uma partida pode abrir portas que um convite não abre. Usamos o esporte para fazer amigos, cuidar da saúde e mostrar Jesus no dia a dia.',
    verso: 'Tornei-me tudo para com todos, para de alguma forma salvar alguns.', ref: '1 Coríntios 9.22',
    atua: 'Em partidas, campeonatos e encontros ao ar livre que aproximam amigos e vizinhos da igreja.', foto: 'assets/fotos/ministerio-esportes.jpg'
  },
  {
    nome: 'Casais e Família', icone: '💍', desc: 'Fortalecer casamentos e famílias.',
    pensamos: 'Casamentos firmes em Cristo fazem famílias firmes. Caminhamos ao lado dos casais, dos noivos aos que têm muitos anos juntos, com ensino, amizade e cuidado.',
    verso: 'O cordão de três dobras não se rompe com facilidade.', ref: 'Eclesiastes 4.12',
    atua: 'No encontro mensal de casais, no curso de noivos, nos casais mentores, no retiro anual e no aconselhamento pastoral.', foto: 'assets/fotos/casais.jpg'
  },
  /* Áreas de apoio sugeridas pela pesquisa (modelo de igreja moderna) */
  { nome: 'Recepção e Diaconia', icone: '👋', desc: 'Boas-vindas, portaria, organização do culto e Santa Ceia.', apoio: true },
  { nome: 'Mídia e Comunicação', icone: '🎥', desc: 'Transmissões, redes sociais, telão, som e fotografia.', apoio: true },
  { nome: 'Ação Social', icone: '🧺', desc: 'Cestas básicas, roupas e apoio a famílias em necessidade.', apoio: true }
];

/* Seminário Teológico CCD – Fundamentados no Propósito */
export const MODULOS_ESCOLA = [
  'Conhecendo a CRISTO – Bases da Fé',
  'À Sua Imagem e Semelhança – Vida e Prática da Fé Cristã',
  'INDO – Identificando e Obedecendo o Chamado',
  'Estágio Ministerial – Servindo ao Próximo',
  'Reconhecimento Ministerial – Consagração Ministerial'
];

export function dbLer() {
  try { return JSON.parse(localStorage.getItem(DB_KEY)) || {}; } catch { return {}; }
}

export function dbSalvar(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

export function novoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/* Data local (Brasil), não UTC: com toISOString o dia virava às 21h. */
export function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

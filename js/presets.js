// Exemplos dos outros módulos (treinos em casa, metas, estudos, biblioteca e anotações).
// Ponto de partida editável: tudo pode ser alterado ou excluído nas próprias telas.
import { MOVES } from './home-workouts.js';

const mv = (key, seconds) => ({ ...MOVES[key], ...(seconds ? { seconds } : {}) });
const custom = (name, how, seconds) => ({ name, how, ...(seconds ? { seconds } : {}) });

// Nomes iguais aos hábitos de treino da rotina, para ligar o hábito à sessão guiada.
export const ROUTINE_NAMES = {
  forcaA: 'Força A: superiores',
  cardio: 'Cardio leve sem pulos',
  forcaB: 'Força B: inferiores + core',
  mobilidade: 'Descanso ativo: mobilidade',
  forcaC: 'Força C: corpo inteiro',
};

function homeRoutines(uid) {
  const r = (name, moves, cfg) => ({ id: uid(), name, moves, bpm: 0, custom: true, ...cfg });
  return [
    r(ROUTINE_NAMES.forcaA, [
      mv('bracos', 30), mv('flexaoJoelho'),
      custom('Tríceps na cadeira', 'Mãos na borda de uma cadeira firme, desça dobrando os cotovelos e suba.'),
      mv('flexao'), custom('Flexão inclinada na mesa', 'Mãos na mesa ou bancada, corpo reto, desça o peito e empurre.'),
      mv('superman'), mv('prancha'),
    ], { met: 5, work: 40, rest: 20, roundRest: 60, rounds: 3 }),
    r(ROUTINE_NAMES.cardio, [
      mv('marcha'), mv('passo'), mv('polichineloLeve'), mv('boxe'), mv('giro'), mv('agachamentoBracos'),
    ], { met: 4.5, work: 50, rest: 10, roundRest: 30, rounds: 5 }),
    r(ROUTINE_NAMES.forcaB, [
      mv('agachamento'), mv('afundo'), mv('ponte'),
      custom('Agachamento isométrico na parede', 'Costas na parede, joelhos a 90 graus, segure a posição.', 30),
      custom('Elevação de panturrilha', 'Em pé, suba na ponta dos pés devagar e desça controlando.'),
      mv('prancha'), mv('bicicleta'), mv('perdigueiro'),
    ], { met: 5, work: 40, rest: 20, roundRest: 60, rounds: 3 }),
    r(ROUTINE_NAMES.mobilidade, [
      mv('marcha', 60), mv('bracos'), mv('rotacao'), mv('gatoVaca'), mv('posterior', 45),
      custom('Alongamento de quadril', 'Em afundo baixo, joelho de trás no chão, empurre o quadril à frente. Troque de lado.', 45),
    ], { met: 2.5, work: 40, rest: 10, roundRest: 20, rounds: 2 }),
    r(ROUTINE_NAMES.forcaC, [
      mv('agachamento'), mv('flexaoJoelho'), mv('afundo'), mv('escalador', 30),
      mv('superman'), mv('burpee', 30), mv('prancha'),
    ], { met: 6, work: 40, rest: 20, roundRest: 60, rounds: 3 }),
  ];
}


// Último dia do mês e do ano da data de hoje (AAAA-MM-DD), para prazos de exemplo.
const endOfMonth = (today) => {
  const [y, m] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
const endOfYear = (today) => `${today.slice(0, 4)}-12-31`;

function goals(uid, today) {
  const g = (title, metric, target, area, deadline, extra = {}) => ({
    id: uid(), title, metric, target, unit: '', area, start: today, deadline,
    manual: 0, completedAt: null, createdAt: today, ...extra,
  });
  const month = endOfMonth(today);
  return [
    g('Cumprir 400 hábitos no mês', 'habits', 400, 'pessoal', month),
    g('16 treinos guiados no mês', 'workouts', 16, 'treino', month),
    g('16 horas de estudo no mês', 'studyHours', 16, 'estudos', month),
    g('Ler 250 páginas no mês', 'pages', 250, 'leitura', month),
    g('4 pesagens no mês', 'weighIns', 4, 'saude', month),
    g('Ler 6 livros no ano', 'books', 6, 'leitura', endOfYear(today)),
  ];
}

const STUDY_PLAN = {
  'JavaScript e TypeScript': ['Closures e escopo', 'Promises e async/await', 'Generics e inferência', 'Narrowing e type guards'],
  'Web e HTTP': ['Ciclo de requisição e resposta', 'Cache e cabeçalhos HTTP', 'Autenticação (sessões, tokens, OAuth)', 'Segurança (OWASP Top 10)'],
  'Banco de dados': ['SQL: joins e agregações', 'Índices e EXPLAIN', 'Transações e isolamento', 'Modelagem relacional'],
  'Algoritmos e estruturas de dados': ['Arrays, hash maps e dois ponteiros', 'Recursão e árvores', 'Complexidade (Big O)', 'Grafos e busca'],
  'Arquitetura de software': ['Cache, filas e mensageria', 'Escalabilidade horizontal', 'Observabilidade (logs, métricas, traces)', 'Testes automatizados'],
};

function study(uid, today) {
  const subjects = [];
  const topics = [];
  for (const [name, list] of Object.entries(STUDY_PLAN)) {
    const subjectId = uid();
    subjects.push({ id: subjectId, name, createdAt: today });
    for (const topic of list) {
      topics.push({ id: uid(), subjectId, name: topic, stage: 0, studied: false, questions: 0, correct: 0, createdAt: today });
    }
  }
  return { subjects, topics };
}

function books(uid, today) {
  const b = (title, author, pages, status = 'quero') => ({
    id: uid(), title, author, pages, status, pagesRead: 0, finishedAt: null, createdAt: today,
  });
  return [
    b('Meditações', 'Marco Aurélio', 192, 'lendo'),
    b('A Arte da Guerra', 'Sun Tzu', 160),
    b('Dom Casmurro', 'Machado de Assis', 256),
    b('Walden', 'Henry David Thoreau', 352),
    b('Sobre a Brevidade da Vida', 'Sêneca', 96),
  ];
}

const NOTES = [
  ['Como usar o Foco', 'pessoal', ['guia'], `HÁBITOS
- Marque os hábitos do dia em Hoje; cada um rende XP
- Hábitos de quantidade (como Água) têm um contador: o hábito conclui ao bater a meta
- Edite horários, dias, XP e textos em Hábitos

SEQUÊNCIA
- Bata a meta mínima diária de XP para manter a sequência
- Dias de descanso e dias de evento não quebram a sequência
- A cada 7 dias seguidos você ganha um escudo, que recupera um dia perdido

ESTUDOS
- Registre cada sessão em Estudos: testar a memória e espaçar as revisões rende mais que reler
- Os tópicos voltam para revisão em intervalos crescentes

DADOS
- Tudo fica salvo neste aparelho; faça backup em Perfil > Seus dados`],
  ['Boas práticas de foco e sono', 'pessoal', ['guia', 'rotina'], `Sono
- Horário regular para acordar e dormir, inclusive no fim de semana
- Meta: 7 a 8 h; sem tela na última meia hora

Foco
- Antes do primeiro bloco, definir 1 a 3 prioridades
- Blocos de 50 a 90 min sem notificação, com pausa real
- Estudo é um bloco próprio, não a sobra do dia; estude praticando

Ergonomia
- Tela na altura dos olhos, pés no chão, costas apoiadas
- Regra 20-20-20: a cada 20 min, 20 s olhando a 6 m
- Levantar e mexer o corpo a cada bloco`],
];

function notes(uid, today) {
  return NOTES.map(([title, area, tags, body]) => ({
    id: uid(), title, body, tags, area, pinned: true, createdAt: today, updatedAt: today,
  }));
}

export function modulePresets({ uid, today }) {
  return { homeRoutines: homeRoutines(uid), goals: goals(uid, today), ...study(uid, today), books: books(uid, today), notes: notes(uid, today) };
}

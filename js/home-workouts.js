// Treinos em casa: catálogo de movimentos sem aparelho, rotinas ritmadas e cronômetro guiado.
export const PREP_SECONDS = 10;
export const MIN_SAVE_SECONDS = 60;

export const MOVES = {
  marcha: { name: 'Marcha com joelho alto', how: 'Marche no lugar subindo os joelhos e balançando os braços.' },
  passo: { name: 'Passo lateral', how: 'Dê um passo para o lado e junte os pés, no ritmo, abrindo os braços.' },
  polichinelo: { name: 'Polichinelo', how: 'Salte abrindo pernas e braços. Volte com os pés juntos.' },
  polichineloLeve: { name: 'Polichinelo sem salto', how: 'Abra uma perna de cada vez, levando os braços acima da cabeça.' },
  corrida: { name: 'Corrida parada', how: 'Corra no lugar, pisando leve na ponta dos pés.' },
  giro: { name: 'Giro de quadril', how: 'Gire o tronco para os lados com os joelhos soltos, no ritmo.' },
  boxe: { name: 'Socos no ar', how: 'Base firme e socos alternados, girando o quadril a cada golpe.' },
  chute: { name: 'Chute frontal', how: 'Alterne chutes baixos à frente, com o abdômen contraído.' },
  patinador: { name: 'Salto do patinador', how: 'Salte de um lado para o outro, cruzando a perna de trás.' },
  escalador: { name: 'Escalador', how: 'Em prancha alta, puxe os joelhos ao peito alternando rápido.' },
  burpee: { name: 'Burpee sem flexão', how: 'Agache, leve os pés para trás, volte e fique em pé.' },
  agachamento: { name: 'Agachamento', how: 'Pés na largura dos ombros. Desça como se fosse sentar e suba.' },
  agachamentoBracos: { name: 'Agachamento com braços', how: 'Desça com os braços baixos e suba elevando-os acima da cabeça.' },
  afundo: { name: 'Afundo alternado', how: 'Dê um passo à frente, desça o joelho de trás e volte.' },
  flexaoJoelho: { name: 'Flexão com joelhos no chão', how: 'Corpo reto do joelho à cabeça. Desça o peito e empurre.' },
  flexao: { name: 'Flexão', how: 'Corpo reto, cotovelos a 45 graus. Desça o peito e empurre.' },
  prancha: { name: 'Prancha', how: 'Apoie antebraços e pés. Mantenha o corpo reto, sem soltar o quadril.' },
  ponte: { name: 'Ponte de glúteo', how: 'Deitado, joelhos dobrados. Suba o quadril e contraia o glúteo.' },
  abdominal: { name: 'Abdominal curto', how: 'Tire só os ombros do chão, sem puxar o pescoço.' },
  bicicleta: { name: 'Abdominal bicicleta', how: 'Leve o cotovelo ao joelho oposto, alternando devagar.' },
  perdigueiro: { name: 'Perdigueiro', how: 'De quatro, estenda braço e perna opostos e alterne.' },
  superman: { name: 'Superman', how: 'De bruços, tire braços e pernas do chão por um instante.' },
  bracos: { name: 'Círculos com os braços', how: 'Braços abertos fazendo círculos, para frente e para trás.' },
  rotacao: { name: 'Rotação de tronco', how: 'Em pé, gire o tronco devagar de um lado para o outro.' },
  gatoVaca: { name: 'Gato e vaca', how: 'De quatro, arredonde e arqueie as costas com a respiração.' },
  posterior: { name: 'Alongamento de posterior', how: 'Pernas estendidas, leve as mãos em direção aos pés sem forçar.' },
};

export const ROUTINES = [
  { id: 'despertar', name: 'Despertar', level: 'Leve', note: 'Mobilidade para soltar o corpo', quiet: true, met: 3, bpm: 0, work: 40, rest: 10, roundRest: 20, rounds: 2,
    moves: ['marcha', 'bracos', 'rotacao', 'gatoVaca', 'agachamento', 'posterior'] },
  { id: 'ritmo1', name: 'Ritmo iniciante', level: 'Iniciante', note: 'Ginástica ritmada para pegar o embalo', quiet: false, met: 5, bpm: 110, work: 30, rest: 15, roundRest: 30, rounds: 3,
    moves: ['marcha', 'passo', 'polichineloLeve', 'giro', 'agachamentoBracos', 'boxe'] },
  { id: 'silencioso', name: 'Sem pulos', level: 'Iniciante', note: 'Para o quarto ou apartamento, sem barulho', quiet: true, met: 4.5, bpm: 100, work: 40, rest: 15, roundRest: 30, rounds: 3,
    moves: ['polichineloLeve', 'agachamento', 'passo', 'afundo', 'boxe', 'ponte'] },
  { id: 'forca', name: 'Força no quarto', level: 'Intermediário', note: 'Só com o peso do corpo', quiet: true, met: 5, bpm: 0, work: 40, rest: 20, roundRest: 45, rounds: 3,
    moves: ['agachamento', 'flexaoJoelho', 'afundo', 'prancha', 'ponte', 'superman'] },
  { id: 'core', name: 'Abdômen e postura', level: 'Intermediário', note: 'Curto, para encaixar em qualquer dia', quiet: true, met: 4, bpm: 0, work: 35, rest: 15, roundRest: 30, rounds: 2,
    moves: ['prancha', 'abdominal', 'perdigueiro', 'bicicleta', 'ponte'] },
  { id: 'ritmo2', name: 'Ritmo intenso', level: 'Avançado', note: 'Queima alta, com saltos', quiet: false, met: 8, bpm: 130, work: 40, rest: 15, roundRest: 40, rounds: 4,
    moves: ['polichinelo', 'corrida', 'agachamentoBracos', 'patinador', 'escalador', 'burpee'] },
];

export const allRoutines = (s) => [...ROUTINES, ...s.homeRoutines];
export const findRoutine = (s, id) => allRoutines(s).find((r) => r.id === id);

const resolve = (move) => (typeof move === 'string' ? MOVES[move] : move);

export function buildTimeline(routine) {
  const list = routine.moves.map(resolve).filter(Boolean);
  const steps = [{ kind: 'prep', name: 'Prepare-se', how: list[0]?.how || '', seconds: PREP_SECONDS, round: 1 }];
  for (let round = 1; round <= routine.rounds; round += 1) {
    list.forEach((move, i) => {
      steps.push({ kind: 'work', name: move.name, how: move.how || '', seconds: move.seconds || routine.work, round });
      const lastMove = i === list.length - 1;
      if (lastMove && round === routine.rounds) return;
      const seconds = lastMove ? routine.roundRest : routine.rest;
      if (seconds > 0) steps.push({ kind: 'rest', name: lastMove ? 'Descanso da rodada' : 'Descanso', how: '', seconds, round });
    });
  }
  return steps;
}

export const totalSeconds = (timeline) => timeline.reduce((a, x) => a + x.seconds, 0);
export const routineMinutes = (routine) => Math.round(totalSeconds(buildTimeline(routine)) / 60);

export function stepAt(timeline, elapsedMs) {
  let acc = 0;
  for (let i = 0; i < timeline.length; i += 1) {
    acc += timeline[i].seconds * 1000;
    if (elapsedMs < acc) return { index: i, leftMs: acc - elapsedMs, done: false };
  }
  return { index: timeline.length - 1, leftMs: 0, done: true };
}

export const nextWork = (timeline, index) => timeline.slice(index + 1).find((x) => x.kind === 'work') || null;

// Tempo de relógio com pausas descontadas. Pular etapas avança a sessão, mas não conta como treino.
export function trainedMs(session, now = Date.now()) {
  const until = session.pausedAt || now;
  return Math.max(0, until - session.startedAt - (session.pausedMs || 0));
}
export const sessionMs = (session, now = Date.now()) => trainedMs(session, now) + (session.skippedMs || 0);

export function completion(session, timeline, now = Date.now()) {
  return Math.min(1, trainedMs(session, now) / (totalSeconds(timeline) * 1000));
}

// "Polichinelo 40s" vira { name, seconds }. Sem tempo, usa o padrão da rotina.
export function parseMove(line) {
  const text = line.trim();
  if (!text) return null;
  const m = text.match(/^(.+?)\s+(\d+)\s*s(?:eg(?:undos)?)?$/i);
  return m ? { name: m[1].trim(), seconds: Number(m[2]) } : { name: text };
}

// Sugere a rotina feita há mais tempo, para variar os estímulos ao longo da semana.
export function suggestRoutine(s) {
  const last = new Map();
  for (const x of s.sessions) if (x.routineId) last.set(x.routineId, x.date > (last.get(x.routineId) || '') ? x.date : last.get(x.routineId));
  return [...allRoutines(s)].sort((a, b) => (last.get(a.id) || '').localeCompare(last.get(b.id) || ''))[0];
}

// Método de estudo: blocos com recuperação ativa, questões e revisão espaçada adaptativa.
import { addDays, todayKey, weekday } from './store.js';

// Dias até a próxima revisão em cada estágio de domínio do tópico.
export const INTERVALS = [1, 3, 7, 16, 35, 90];
export const MIN_PER_QUESTION = 2;
export const ACCURACY_ADVANCE = 0.85;
export const ACCURACY_KEEP = 0.6;
export const BLOCKS = [25, 50, 90];

const PHASES = {
  novo: [
    { id: 'recall', label: 'Lembrar sem consultar', share: 0.1, hint: 'Escreva de memória o que você já sabe do tema. Errar aqui ajuda a fixar.' },
    { id: 'teoria', label: 'Teoria ativa', share: 0.35, hint: 'Leia ou assista resumindo com suas palavras. Evite só grifar.' },
    { id: 'questoes', label: 'Questões', share: 0.4, hint: 'Resolva sem olhar o material. Marque as que acertou por sorte.' },
    { id: 'erros', label: 'Corrigir os erros', share: 0.15, hint: 'Entenda cada erro e anote a regra que faltou.' },
  ],
  revisao: [
    { id: 'recall', label: 'Lembrar sem consultar', share: 0.15, hint: 'Escreva tudo o que lembrar antes de abrir qualquer material.' },
    { id: 'questoes', label: 'Questões', share: 0.7, hint: 'Priorize questões inéditas e os tipos que você mais erra.' },
    { id: 'erros', label: 'Corrigir os erros', share: 0.15, hint: 'Volte à teoria apenas nos pontos que errou.' },
  ],
};

export function buildPlan(minutes, kind = 'novo') {
  const base = PHASES[kind] || PHASES.novo;
  // Arredonda para baixo e entrega a sobra às questões, que é onde mais se aprende.
  const phases = base.map((p) => ({ ...p, minutes: Math.max(1, Math.floor(minutes * p.share)) }));
  const drift = minutes - phases.reduce((a, p) => a + p.minutes, 0);
  const practice = phases.find((p) => p.id === 'questoes');
  practice.minutes += drift;
  return { minutes, kind, phases, questions: Math.max(1, Math.floor(practice.minutes / MIN_PER_QUESTION)) };
}

// Em qual fase a sessão está, dado o tempo decorrido.
export function phaseAt(plan, elapsedMs) {
  let acc = 0;
  for (let i = 0; i < plan.phases.length; i += 1) {
    acc += plan.phases[i].minutes * 60000;
    if (elapsedMs < acc) return { index: i, leftMs: acc - elapsedMs, done: false };
  }
  return { index: plan.phases.length - 1, leftMs: 0, done: true };
}

// Passa de estágio com 85% ou mais, mantém entre 60% e 84% e recomeça abaixo de 60%.
export function nextStage(stage, accuracy) {
  if (accuracy >= ACCURACY_ADVANCE) return Math.min(stage + 1, INTERVALS.length - 1);
  if (accuracy >= ACCURACY_KEEP) return stage;
  return 0;
}

export function applyResult(topic, { date, questions, correct }) {
  const accuracy = questions > 0 ? correct / questions : null;
  const stage = accuracy === null ? topic.stage : nextStage(topic.stage, accuracy);
  return {
    ...topic,
    stage,
    studied: true,
    lastDate: date,
    lastAccuracy: accuracy ?? topic.lastAccuracy ?? null,
    questions: (topic.questions || 0) + questions,
    correct: (topic.correct || 0) + correct,
    nextReview: addDays(date, INTERVALS[stage]),
  };
}

export const mastery = (topic) => (topic.studied ? (topic.stage + 1) / INTERVALS.length : 0);
export const topicAccuracy = (t) => (t.questions ? t.correct / t.questions : null);

export const dueTopics = (s, date = todayKey()) => s.topics
  .filter((t) => t.studied && t.nextReview && t.nextReview <= date)
  .sort((a, b) => a.nextReview.localeCompare(b.nextReview) || (topicAccuracy(a) ?? 1) - (topicAccuracy(b) ?? 1));

// Próximo bloco: revisão vencida, depois tópico novo, depois o tópico mais fraco.
export function nextBlock(s, date = todayKey()) {
  const due = dueTopics(s, date);
  if (due.length) return { topic: due[0], kind: 'revisao', reason: 'Revisão vencida' };
  const lastSubject = [...s.studySessions].sort((a, b) => (b.ts || 0) - (a.ts || 0))[0]?.subjectId;
  const fresh = s.topics.filter((t) => !t.studied);
  const pick = fresh.find((t) => t.subjectId !== lastSubject) || fresh[0];
  if (pick) return { topic: pick, kind: 'novo', reason: 'Tópico novo' };
  const weak = s.topics.filter((t) => topicAccuracy(t) !== null)
    .sort((a, b) => topicAccuracy(a) - topicAccuracy(b))[0];
  return weak ? { topic: weak, kind: 'revisao', reason: 'Seu tópico mais fraco' } : null;
}

export function studyWeek(s, date = todayKey()) {
  const monday = addDays(date, -((weekday(date) + 6) % 7));
  const week = s.studySessions.filter((x) => x.date >= monday && x.date <= date);
  const questions = week.reduce((a, x) => a + x.questions, 0);
  const correct = week.reduce((a, x) => a + x.correct, 0);
  return {
    minutes: week.reduce((a, x) => a + x.minutes, 0),
    questions,
    accuracy: questions ? correct / questions : null,
    reviews: week.filter((x) => x.kind === 'revisao').length,
  };
}

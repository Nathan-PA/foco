// Motor de gamificação: XP, níveis, sequência (streak), escudos, missões e conquistas.
import { todayKey, addDays, weekday, uid } from './store.js';

export const XP = {
  taskBaixa: 5, taskMedia: 10, taskAlta: 20,
  lesson: 15, bookFinished: 50, workout: 40, cardioPerMin: 0.5,
  focusPerMin: 1, note: 3, goalStep: 5, goalDone: 100, achievement: 25,
};

const TITLES = [
  [1, 'Iniciante'], [3, 'Aprendiz'], [6, 'Constante'], [10, 'Disciplinado'],
  [15, 'Focado'], [20, 'Implacável'], [30, 'Mestre'], [45, 'Lenda'],
];

// ---------- XP ----------
export const totalXp = (s) => s.xpLog.reduce((a, e) => a + e.xp, 0);
export const dayXp = (s, date) => s.xpLog.reduce((a, e) => (e.date === date ? a + e.xp : a), 0);

export function xpByDay(s) {
  const map = new Map();
  for (const e of s.xpLog) map.set(e.date, (map.get(e.date) || 0) + e.xp);
  return map;
}

export function multiplier(streak) {
  return 1 + Math.min(streak, 50) / 100;
}

export function grantXp(s, { base, label, kind, refId, date = todayKey() }) {
  const { current } = streakInfo(s);
  const xp = Math.max(1, Math.round(base * multiplier(current)));
  s.xpLog.push({ id: uid(), refId: refId || uid(), date, xp, base, label, kind, ts: Date.now() });
  return xp;
}

export function revokeXp(s, refId) {
  s.xpLog = s.xpLog.filter((e) => e.refId !== refId);
}

export const hasXp = (s, refId) => s.xpLog.some((e) => e.refId === refId);

// ---------- Níveis ----------
const levelCost = (lvl) => 100 + (lvl - 1) * 50;

export function levelInfo(total) {
  let level = 1;
  let remaining = total;
  while (remaining >= levelCost(level)) {
    remaining -= levelCost(level);
    level += 1;
  }
  const need = levelCost(level);
  const title = TITLES.filter(([min]) => level >= min).pop()[1];
  return { level, title, into: remaining, need, pct: remaining / need };
}

// ---------- Sequência ----------
// Descanso (dia da semana configurado) e dia de evento não cobram a meta; só valem a partir do início da rotina.
export function isFreeDay(s, date) {
  if (s.eventDays?.includes(date)) return true;
  const start = s.profile.startedAt || '0000-00-00';
  return date >= start && (s.profile.restDays || []).includes(weekday(date));
}

export function isDayKept(s, date, map = xpByDay(s)) {
  return (map.get(date) || 0) >= s.profile.dailyMin || s.frozenDays.includes(date) || isFreeDay(s, date);
}

export function streakInfo(s) {
  const map = xpByDay(s);
  const today = todayKey();
  const todayDone = isDayKept(s, today, map);
  let cursor = todayDone ? today : addDays(today, -1);
  let current = 0;
  while (isDayKept(s, cursor, map)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  const runStart = addDays(cursor, 1);
  const yesterday = addDays(today, -1);
  const brokenYesterday = !isDayKept(s, yesterday, map) && isDayKept(s, addDays(today, -2), map);
  return {
    current,
    runStart,
    todayDone,
    atRisk: !todayDone && current > 0,
    brokenYesterday,
    best: Math.max(current, bestStreak(s, map)),
  };
}

// Percorre dia a dia do primeiro registro até hoje (descanso sem XP também conta).
function bestStreak(s, map) {
  const marks = [...map.keys(), ...s.frozenDays, ...(s.eventDays || [])].sort();
  if (!marks.length) return 0;
  const today = todayKey();
  let best = 0;
  let run = 0;
  for (let d = marks[0]; d <= today; d = addDays(d, 1)) {
    run = isDayKept(s, d, map) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export const MAX_SHIELDS = 3;
export const shieldsAvailable = (s) => Math.max(0, s.shieldsEarned - s.frozenDays.length);

// ---------- Hábitos ----------
// Sem horário primeiro (ex.: água ao longo do dia), depois em ordem de horário.
export const byTime = (a, b) => (a.time || '00:00').localeCompare(b.time || '00:00');

export const habitsForDay = (s, date) =>
  s.habits.filter((h) => !h.archived && h.days.includes(weekday(date))).sort(byTime);

export const habitCount = (s, habitId, date) => s.habitCounts?.[date]?.[habitId] || 0;

// Hábito de quantidade: ajusta o contador e marca/desmarca ao cruzar a meta. Devolve 'done' | 'undone' | null.
export function setHabitCount(s, habit, date, value) {
  const target = Math.max(1, habit.target || 1);
  const next = Math.max(0, Math.min(target * 3, value));
  s.habitCounts = { ...s.habitCounts, [date]: { ...(s.habitCounts?.[date] || {}), [habit.id]: next } };
  const list = s.habitChecks[date] || [];
  const was = list.includes(habit.id);
  if (next >= target && !was) { s.habitChecks[date] = [...list, habit.id]; return 'done'; }
  if (next < target && was) { s.habitChecks[date] = list.filter((x) => x !== habit.id); return 'undone'; }
  return null;
}

export const isHabitDone = (s, habitId, date) => (s.habitChecks[date] || []).includes(habitId);

export function habitStreak(s, habit) {
  let cursor = todayKey();
  if (!isHabitDone(s, habit.id, cursor)) cursor = addDays(cursor, -1);
  let count = 0;
  for (let i = 0; i < 400; i += 1) {
    if (habit.days.includes(weekday(cursor))) {
      if (!isHabitDone(s, habit.id, cursor)) break;
      count += 1;
    }
    cursor = addDays(cursor, -1);
    if (cursor < habit.createdAt) break;
  }
  return count;
}

// ---------- Métricas usadas por metas, missões e conquistas ----------
export function metricCount(s, metric, from = '0000-00-00', to = '9999-99-99') {
  const inRange = (d) => d >= from && d <= to;
  switch (metric) {
    case 'books': return s.books.filter((b) => b.status === 'lido' && b.finishedAt && inRange(b.finishedAt)).length;
    case 'lessons': return s.lessonLog.filter((l) => inRange(l.date)).length;
    case 'workouts': return s.sessions.filter((x) => inRange(x.date)).length;
    case 'focus': return Math.round(s.focusLog.filter((f) => inRange(f.date)).reduce((a, f) => a + f.minutes, 0) / 60);
    case 'pages': return s.readLog.filter((r) => inRange(r.date)).reduce((a, r) => a + r.pages, 0);
    case 'tasks': return s.tasks.filter((t) => t.done && t.doneAt && inRange(t.doneAt)).length;
    case 'habits': return Object.entries(s.habitChecks).filter(([d]) => inRange(d)).reduce((a, [, v]) => a + v.length, 0);
    case 'questions': return s.studySessions.filter((x) => inRange(x.date)).reduce((a, x) => a + x.questions, 0);
    case 'reviews': return s.studySessions.filter((x) => x.kind === 'revisao' && inRange(x.date)).length;
    case 'studyHours': return Math.round(s.studySessions.filter((x) => inRange(x.date)).reduce((a, x) => a + x.minutes, 0) / 60);
    case 'mealDays': return new Set(s.foodLog.filter((f) => inRange(f.date)).map((f) => f.date)).size;
    case 'meals': return new Set(s.foodLog.filter((f) => inRange(f.date)).map((f) => f.date + ':' + f.meal)).size;
    case 'weighIns': return s.weights.filter((w) => inRange(w.date)).length;
    default: return 0;
  }
}

export function goalProgress(s, goal) {
  if (goal.metric === 'manual') return goal.manual || 0;
  return metricCount(s, goal.metric, goal.start, goal.deadline || '9999-99-99');
}

// ---------- Missões diárias ----------
const QUEST_POOL = [
  { id: 'habits3', label: 'Conclua 3 hábitos', xp: 20, target: 3, metric: 'habits' },
  { id: 'focus25', label: 'Faça 25 min de foco', xp: 20, target: 25, metric: 'focusMin' },
  { id: 'task2', label: 'Conclua 2 tarefas', xp: 15, target: 2, metric: 'tasks' },
  { id: 'pages10', label: 'Leia 10 páginas', xp: 15, target: 10, metric: 'pages' },
  { id: 'lesson1', label: 'Assista 1 aula', xp: 15, target: 1, metric: 'lessons' },
  { id: 'workout1', label: 'Registre 1 treino', xp: 20, target: 1, metric: 'workouts' },
  { id: 'focus50', label: 'Acumule 50 min de foco', xp: 30, target: 50, metric: 'focusMin' },
  { id: 'allhabits', label: 'Dia perfeito: todos os hábitos', xp: 40, target: 1, metric: 'perfect' },
  { id: 'note1', label: 'Escreva 1 anotação', xp: 10, target: 1, metric: 'notes' },
  { id: 'q10', label: 'Resolva 10 questões', xp: 25, target: 10, metric: 'questions' },
  { id: 'q20', label: 'Resolva 20 questões', xp: 35, target: 20, metric: 'questions' },
  { id: 'review1', label: 'Faça 1 revisão', xp: 20, target: 1, metric: 'reviews' },
  { id: 'meals3', label: 'Registre 3 refeições', xp: 20, target: 3, metric: 'meals' },
  { id: 'weigh1', label: 'Registre seu peso', xp: 10, target: 1, metric: 'weighIns' },
];

function seeded(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function questValue(s, q, date) {
  switch (q.metric) {
    case 'focusMin': return s.focusLog.filter((f) => f.date === date).reduce((a, f) => a + f.minutes, 0);
    case 'notes': return s.notes.filter((n) => n.createdAt === date).length;
    case 'perfect': {
      const list = habitsForDay(s, date);
      return list.length > 0 && list.every((h) => isHabitDone(s, h.id, date)) ? 1 : 0;
    }
    default: return metricCount(s, q.metric, date, date);
  }
}

export function dailyQuests(s, date = todayKey()) {
  const rand = seeded(`quest:${date}`);
  const pool = [...QUEST_POOL];
  const picked = [];
  while (picked.length < 3 && pool.length) picked.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return picked.map((q) => {
    const value = Math.min(questValue(s, q, date), q.target);
    return { ...q, value, done: value >= q.target, refId: `quest:${date}:${q.id}` };
  });
}

// ---------- Conquistas ----------
export const ACHIEVEMENTS = [
  { id: 'first-step', name: 'Primeiro passo', desc: 'Ganhe seus primeiros XP', check: (s) => s.xpLog.length > 0 },
  { id: 'streak3', name: 'Aquecendo', desc: '3 dias seguidos', check: (s, c) => c.streak.best >= 3 },
  { id: 'streak7', name: 'Semana blindada', desc: '7 dias seguidos', check: (s, c) => c.streak.best >= 7 },
  { id: 'streak30', name: 'Hábito formado', desc: '30 dias seguidos', check: (s, c) => c.streak.best >= 30 },
  { id: 'streak100', name: 'Inquebrável', desc: '100 dias seguidos', check: (s, c) => c.streak.best >= 100 },
  { id: 'lvl5', name: 'Nível 5', desc: 'Alcance o nível 5', check: (s, c) => c.level >= 5 },
  { id: 'lvl10', name: 'Nível 10', desc: 'Alcance o nível 10', check: (s, c) => c.level >= 10 },
  { id: 'lvl20', name: 'Nível 20', desc: 'Alcance o nível 20', check: (s, c) => c.level >= 20 },
  { id: 'book1', name: 'Leitor', desc: 'Termine 1 livro', check: (s) => metricCount(s, 'books') >= 1 },
  { id: 'book12', name: 'Biblioteca viva', desc: 'Termine 12 livros', check: (s) => metricCount(s, 'books') >= 12 },
  { id: 'lesson10', name: 'Estudante', desc: '10 aulas concluídas', check: (s) => metricCount(s, 'lessons') >= 10 },
  { id: 'lesson100', name: 'Acadêmico', desc: '100 aulas concluídas', check: (s) => metricCount(s, 'lessons') >= 100 },
  { id: 'workout10', name: 'Em movimento', desc: '10 treinos registrados', check: (s) => metricCount(s, 'workouts') >= 10 },
  { id: 'workout50', name: 'Atleta', desc: '50 treinos registrados', check: (s) => metricCount(s, 'workouts') >= 50 },
  { id: 'focus10h', name: 'Deep work', desc: '10 horas de foco', check: (s) => metricCount(s, 'focus') >= 10 },
  { id: 'tasks50', name: 'Executor', desc: '50 tarefas concluídas', check: (s) => metricCount(s, 'tasks') >= 50 },
  { id: 'notes10', name: 'Segundo cérebro', desc: '10 anotações', check: (s) => s.notes.length >= 10 },
  { id: 'goal1', name: 'Meta batida', desc: 'Conclua 1 meta', check: (s) => s.goals.some((g) => g.completedAt) },
  { id: 'q100', name: 'Cem questões', desc: 'Resolva 100 questões', check: (s) => metricCount(s, 'questions') >= 100 },
  { id: 'q1000', name: 'Mil questões', desc: 'Resolva 1.000 questões', check: (s) => metricCount(s, 'questions') >= 1000 },
  { id: 'review10', name: 'Memória de elefante', desc: 'Faça 10 revisões', check: (s) => metricCount(s, 'reviews') >= 10 },
  { id: 'study50h', name: 'Cinquenta horas', desc: '50 horas de estudo', check: (s) => metricCount(s, 'studyHours') >= 50 },
  { id: 'meal7', name: 'Diário alimentar', desc: 'Registre a comida em 7 dias', check: (s) => metricCount(s, 'mealDays') >= 7 },
  { id: 'meal30', name: 'Nutrição no controle', desc: 'Registre a comida em 30 dias', check: (s) => metricCount(s, 'mealDays') >= 30 },
  { id: 'weigh10', name: 'Dados na balança', desc: 'Registre o peso 10 vezes', check: (s) => metricCount(s, 'weighIns') >= 10 },
];

// Reconcilia recompensas derivadas (missões, metas, conquistas, escudos) após cada ação.
export function reconcile(s) {
  const events = [];
  const today = todayKey();

  for (const q of dailyQuests(s, today)) {
    const has = hasXp(s, q.refId);
    if (q.done && !has) {
      grantXp(s, { base: q.xp, label: `Missão: ${q.label}`, kind: 'quest', refId: q.refId });
      events.push({ type: 'quest', label: q.label });
    } else if (!q.done && has) revokeXp(s, q.refId);
  }

  for (const g of s.goals) {
    const done = goalProgress(s, g) >= g.target;
    const ref = `goal-done:${g.id}`;
    if (done && !g.completedAt) {
      g.completedAt = today;
      grantXp(s, { base: XP.goalDone, label: `Meta concluída: ${g.title}`, kind: 'goal', refId: ref });
      events.push({ type: 'goal', label: g.title });
    } else if (!done && g.completedAt) {
      g.completedAt = null;
      revokeXp(s, ref);
    }
  }

  const streak = streakInfo(s);
  if (streak.current >= 7 && streak.current % 7 === 0) {
    const key = `${streak.runStart}:${streak.current}`;
    if (!s.shieldKeys.includes(key) && shieldsAvailable(s) < MAX_SHIELDS) {
      s.shieldKeys.push(key);
      s.shieldsEarned += 1;
      events.push({ type: 'shield' });
    }
  }

  const ctx = { streak, level: levelInfo(totalXp(s)).level };
  for (const a of ACHIEVEMENTS) {
    if (!s.achievements[a.id] && a.check(s, ctx)) {
      s.achievements[a.id] = today;
      grantXp(s, { base: XP.achievement, label: `Conquista: ${a.name}`, kind: 'achievement', refId: `ach:${a.id}` });
      events.push({ type: 'achievement', label: a.name });
    }
  }
  return events;
}

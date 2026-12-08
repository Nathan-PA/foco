// Testes da rotina inicial, dias livres (descanso/evento), hábitos de quantidade e migração.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, migrate, todayKey, addDays, weekday } from '../js/store.js';
import { streakInfo, isFreeDay, habitsForDay, setHabitCount, habitCount, isHabitDone } from '../js/game.js';

const giveDay = (s, date, xp) => s.xpLog.push({ id: date, refId: `t:${date}`, date, xp, label: 't', ts: 0 });
const nextWeekday = (from, wd) => { let d = from; while (weekday(d) !== wd) d = addDays(d, 1); return d; };

test('estado inicial já traz a rotina, sem tarefas únicas e sem nome', () => {
  const s = defaultState();
  assert.ok(s.habits.length >= 15 && s.habits.length <= 20);
  assert.equal(s.tasks.length, 0);
  assert.ok(s.habits.some((h) => h.name === 'Água' && h.target === 8));
  assert.ok(s.habits.some((h) => h.name === 'Sem delivery hoje'));
  assert.equal(s.profile.name, '');
  assert.equal(s.profile.onboarded, false);
  assert.equal(s.version, 1);
  assert.deepEqual(s.profile.restDays, [0]);
});

test('domingo não tem trabalho, estudo, treino nem leitura', () => {
  const s = defaultState();
  const sunday = nextWeekday(todayKey(), 0);
  const areas = new Set(habitsForDay(s, sunday).map((h) => h.area));
  for (const a of ['trabalho', 'estudos', 'treino', 'leitura']) assert.ok(!areas.has(a), a);
});

test('hábitos do dia saem em ordem de horário, sem horário primeiro', () => {
  const list = habitsForDay(defaultState(), nextWeekday(todayKey(), 1));
  assert.equal(list[0].name, 'Água');
  assert.equal(list[0].time, '');
  const times = list.slice(1).map((h) => h.time);
  assert.ok(times.every((t) => t));
  assert.deepEqual(times, [...times].sort());
});

test('um treino por dia útil, de segunda a sábado', () => {
  const s = defaultState();
  for (let wd = 1; wd <= 6; wd += 1) {
    const treinos = habitsForDay(s, nextWeekday(todayKey(), wd)).filter((h) => h.area === 'treino');
    assert.equal(treinos.length, 1, `dia ${wd}`);
  }
});

test('domingo é descanso depois do início da rotina', () => {
  const s = defaultState();
  const sunday = nextWeekday(addDays(todayKey(), 1), 0);
  assert.ok(isFreeDay(s, sunday));
  assert.ok(!isFreeDay(s, addDays(sunday, 1)));
});

test('descanso e evento mantêm a sequência sem XP', () => {
  const s = defaultState();
  const t = todayKey();
  s.profile.startedAt = addDays(t, -30);
  s.profile.restDays = [];
  giveDay(s, addDays(t, -3), 60);
  s.eventDays = [addDays(t, -2)];
  giveDay(s, addDays(t, -1), 60);
  assert.equal(streakInfo(s).current, 3);
  s.eventDays = [];
  assert.equal(streakInfo(s).current, 1);
});

test('descanso antes do início da rotina não conta', () => {
  const s = defaultState();
  const t = todayKey();
  s.profile.restDays = [0, 1, 2, 3, 4, 5, 6];
  s.profile.startedAt = t;
  assert.ok(!isFreeDay(s, addDays(t, -1)));
  assert.ok(isFreeDay(s, t));
});

test('contador marca o hábito ao bater a meta e desmarca ao voltar', () => {
  const s = defaultState();
  const t = todayKey();
  const agua = s.habits.find((h) => h.name === 'Água');
  for (let i = 1; i < 8; i += 1) assert.equal(setHabitCount(s, agua, t, i), null);
  assert.equal(isHabitDone(s, agua.id, t), false);
  assert.equal(setHabitCount(s, agua, t, 8), 'done');
  assert.equal(isHabitDone(s, agua.id, t), true);
  assert.equal(setHabitCount(s, agua, t, 7), 'undone');
  assert.equal(habitCount(s, agua.id, t), 7);
  assert.equal(setHabitCount(s, agua, t, -5), null);
  assert.equal(habitCount(s, agua.id, t), 0);
});

test('migrate mantém progresso e normaliza hábitos sem campos opcionais', () => {
  const s = defaultState();
  s.xpLog.push({ id: 'k', refId: 'k', date: todayKey(), xp: 10, label: 'x', ts: 0 });
  s.habits.push({ id: 'h1', name: 'Antigo', area: 'pessoal', xp: 5, days: [1], archived: false, createdAt: '2026-01-01' });
  s.profile.name = 'Ana';
  const m = migrate(JSON.parse(JSON.stringify(s)));
  const h = m.habits.find((x) => x.id === 'h1');
  assert.equal(h.target, 1);
  assert.equal(h.time, '');
  assert.equal(h.howto, '');
  assert.equal(m.xpLog.length, 1);
  assert.equal(m.profile.name, 'Ana');
  assert.equal(m.version, 1);
});

test('migrate completa chaves ausentes e aceita entrada inválida', () => {
  const parcial = migrate({ xpLog: [], habits: [], profile: {} });
  assert.deepEqual(Object.keys(parcial).sort(), Object.keys(defaultState()).sort());
  assert.equal(parcial.habits.length, 0);
  assert.deepEqual(parcial.profile.restDays, [0]);
  assert.equal(migrate(null).habits.length, defaultState().habits.length);
});

test('estado inicial traz presets consistentes em treinos, metas, estudos, livros e notas', async () => {
  const { buildTimeline } = await import('../js/home-workouts.js');
  const s = defaultState();
  assert.equal(s.homeRoutines.length, 5);
  for (const r of s.homeRoutines) assert.ok(buildTimeline(r).length > 5, r.name);
  assert.ok(s.homeRoutines.every((r) => r.moves.every((m) => typeof m.name === 'string')));
  assert.ok(s.goals.length >= 5);
  assert.ok(s.goals.every((g) => g.deadline >= g.start));
  assert.ok(s.subjects.length >= 5);
  assert.ok(s.topics.every((t) => s.subjects.some((x) => x.id === t.subjectId)));
  assert.equal(s.books.filter((b) => b.status === 'lendo').length, 1);
  assert.ok(s.notes.length >= 1 && s.notes.every((n) => n.title && n.body));
  const ids = [...s.habits, ...s.goals, ...s.books, ...s.notes, ...s.homeRoutines].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
});

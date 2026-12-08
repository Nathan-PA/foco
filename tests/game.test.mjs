// Testes da lógica pura (node --test tests/)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, todayKey, addDays, migrate, parseBackup } from '../js/store.js';
import {
  levelInfo, streakInfo, grantXp, revokeXp, totalXp, dailyQuests, reconcile,
  shieldsAvailable, habitStreak, goalProgress, multiplier,
} from '../js/game.js';
import { parseExercise } from '../js/views/training.js';

const fresh = () => ({ ...defaultState(), profile: { name: 'T', dailyMin: 60, onboarded: true } });
const giveDay = (s, date, xp) => s.xpLog.push({ id: date, refId: `t:${date}`, date, xp, label: 't', ts: 0 });

test('níveis: custo cresce 50 XP por nível', () => {
  assert.equal(levelInfo(0).level, 1);
  assert.equal(levelInfo(99).level, 1);
  assert.equal(levelInfo(100).level, 2);
  assert.equal(levelInfo(250).level, 3);
  assert.equal(levelInfo(250).into, 0);
});

test('sequência conta dias que batem a meta mínima', () => {
  const s = fresh();
  const t = todayKey();
  giveDay(s, addDays(t, -1), 60);
  giveDay(s, addDays(t, -2), 80);
  giveDay(s, addDays(t, -3), 10);
  let st = streakInfo(s);
  assert.equal(st.current, 2);
  assert.equal(st.atRisk, true);
  giveDay(s, t, 60);
  st = streakInfo(s);
  assert.equal(st.current, 3);
  assert.equal(st.todayDone, true);
});

test('escudo recupera dia perdido ontem', () => {
  const s = fresh();
  const t = todayKey();
  giveDay(s, addDays(t, -2), 60);
  giveDay(s, addDays(t, -3), 60);
  assert.equal(streakInfo(s).brokenYesterday, true);
  s.shieldsEarned = 1;
  s.frozenDays.push(addDays(t, -1));
  assert.equal(shieldsAvailable(s), 0);
  assert.equal(streakInfo(s).current, 3);
});

test('grant/revoke de XP é reversível e aplica bônus de sequência', () => {
  const s = fresh();
  grantXp(s, { base: 10, label: 'x', kind: 'habit', refId: 'h1' });
  assert.equal(totalXp(s), 10);
  revokeXp(s, 'h1');
  assert.equal(totalXp(s), 0);
  assert.equal(multiplier(10), 1.1);
  assert.equal(multiplier(500), 1.5);
});

test('missões são determinísticas por dia e 3 por dia', () => {
  const s = fresh();
  const a = dailyQuests(s, '2026-11-02').map((q) => q.id);
  const b = dailyQuests(s, '2026-11-02').map((q) => q.id);
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, 3);
});

test('reconcile desbloqueia conquista e conclui meta automática', () => {
  const s = { ...fresh(), goals: [], books: [] };
  s.goals.push({ id: 'g', title: 'Ler 1', metric: 'books', target: 1, start: '2026-01-01', deadline: '2026-12-31', completedAt: null });
  s.books.push({ id: 'b', title: 'L', pages: 10, pagesRead: 10, status: 'lido', finishedAt: todayKey() <= '2026-12-31' ? todayKey() : '2026-06-01' });
  grantXp(s, { base: 5, label: 'x', kind: 'x' });
  const events = reconcile(s);
  assert.ok(s.achievements['first-step']);
  assert.ok(s.achievements.book1);
  assert.equal(goalProgress(s, s.goals[0]), 1);
  assert.ok(s.goals[0].completedAt);
  assert.ok(events.some((e) => e.type === 'goal'));
});

test('sequência por hábito respeita dias agendados', () => {
  const s = fresh();
  const t = todayKey();
  const h = { id: 'h', name: 'x', area: 'pessoal', xp: 5, days: [0, 1, 2, 3, 4, 5, 6], createdAt: addDays(t, -10) };
  s.habits = [h];
  s.habitChecks[addDays(t, -1)] = ['h'];
  s.habitChecks[addDays(t, -2)] = ['h'];
  assert.equal(habitStreak(s, h), 2);
});

test('parser de exercício', () => {
  assert.deepEqual(parseExercise('Supino reto 4x10 60kg'), { name: 'Supino reto', sets: 4, reps: 10, load: 60 });
  assert.deepEqual(parseExercise('Prancha 3x1'), { name: 'Prancha', sets: 3, reps: 1, load: 0 });
  assert.deepEqual(parseExercise('Agachamento livre 5 x 5 102,5kg'), { name: 'Agachamento livre', sets: 5, reps: 5, load: 102.5 });
  assert.equal(parseExercise('   '), null);
});

test('backup: migração e validação', () => {
  const m = migrate({ profile: { name: 'X' }, xpLog: [], habits: [] });
  assert.equal(m.profile.dailyMin, 60);
  assert.ok(Array.isArray(m.sessions));
  assert.throws(() => parseBackup('{"foo":1}'));
  assert.ok(parseBackup(JSON.stringify({ app: 'foco', data: m })));
});

// Testes dos motores de estudo e saúde (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, migrate, addDays, todayKey } from '../js/store.js';
import { buildPlan, phaseAt, nextStage, applyResult, dueTopics, nextBlock, studyWeek, mastery } from '../js/study.js';
import {
  bmr, ageOn, dayBalance, sessionKcal, compareWeights, searchFoods, portion, etaToTarget,
  macroTargets, movingAverage, bmi, periodBalance, weightOn,
} from '../js/health.js';
import { metricCount, dailyQuests, ACHIEVEMENTS } from '../js/game.js';
import {
  MOVES, ROUTINES, buildTimeline, totalSeconds, stepAt, nextWork, parseMove, trainedMs, sessionMs, completion, suggestRoutine, routineMinutes,
} from '../js/home-workouts.js';

const person = () => {
  const s = defaultState();
  s.body = { sex: 'm', birth: '2004-01-01', height: 180, activity: 1.2, goal: 'perder', targetWeight: 75 };
  s.weights = [{ id: 'w', date: addDays(todayKey(), -1), kg: 80 }];
  return s;
};

test('plano soma exatamente o tempo do bloco', () => {
  for (const m of [25, 50, 90]) for (const k of ['novo', 'revisao']) {
    assert.equal(buildPlan(m, k).phases.reduce((a, p) => a + p.minutes, 0), m);
  }
  assert.equal(buildPlan(50).questions, 10);
  assert.ok(buildPlan(50, 'revisao').questions > buildPlan(50).questions);
});

test('fase atual pelo tempo decorrido', () => {
  const plan = buildPlan(50);
  assert.equal(phaseAt(plan, 0).index, 0);
  assert.equal(phaseAt(plan, plan.phases[0].minutes * 60000).index, 1);
  assert.equal(phaseAt(plan, 50 * 60000).done, true);
});

test('revisão espaçada: avança, mantém e recomeça', () => {
  assert.equal(nextStage(1, 0.9), 2);
  assert.equal(nextStage(1, 0.7), 1);
  assert.equal(nextStage(3, 0.4), 0);
  assert.equal(nextStage(5, 1), 5);
  const t = applyResult({ stage: 0 }, { date: '2026-11-04', questions: 10, correct: 9 });
  assert.equal(t.stage, 1);
  assert.equal(t.nextReview, '2026-11-07');
  assert.equal(applyResult({ stage: 2 }, { date: '2026-11-04', questions: 0, correct: 0 }).stage, 2);
});

test('próximo bloco prioriza revisão vencida, depois tópico novo', () => {
  const s = defaultState();
  const today = todayKey();
  s.subjects = [{ id: 'x', name: 'X' }];
  s.topics = [
    { id: 'a', subjectId: 'x', stage: 0, studied: false },
    { id: 'b', subjectId: 'x', stage: 1, studied: true, nextReview: addDays(today, -1), questions: 10, correct: 5 },
  ];
  assert.equal(nextBlock(s).topic.id, 'b');
  assert.equal(dueTopics(s).length, 1);
  s.topics[1].nextReview = addDays(today, 3);
  assert.equal(nextBlock(s).kind, 'novo');
  assert.equal(nextBlock({ ...defaultState(), subjects: [], topics: [] }), null);
  assert.equal(mastery({ studied: false, stage: 0 }), 0);
});

test('semana de estudo soma questões e acerto', () => {
  const s = defaultState();
  s.studySessions = [{ date: todayKey(), minutes: 50, questions: 10, correct: 8, kind: 'revisao' }];
  const w = studyWeek(s);
  assert.equal(w.accuracy, 0.8);
  assert.equal(w.reviews, 1);
  assert.equal(metricCount(s, 'questions'), 10);
});

test('gasto basal por Mifflin-St Jeor', () => {
  assert.equal(bmr({ sex: 'm', kg: 80, cm: 180, age: 22 }), 1820);
  assert.equal(bmr({ sex: 'f', kg: 60, cm: 165, age: 30 }), 1320);
  assert.equal(ageOn('2004-06-10', '2026-06-09'), 21);
  assert.equal(ageOn('2004-06-10', '2026-06-10'), 22);
});

test('saldo do dia: comeu menos gasto, com treino somado', () => {
  const s = person();
  const date = todayKey();
  s.foodLog = [{ date, kcal: 1500, p: 100, c: 150, f: 50 }];
  s.sessions = [{ date, kind: 'forca', minutes: 60 }];
  const b = dayBalance(s, date);
  assert.equal(b.exercise, 320);
  assert.equal(b.burn, b.basal + b.routine + 320);
  assert.equal(b.balance, 1500 - b.burn);
  assert.equal(b.target, b.burn - 500);
  assert.equal(b.left, b.target - 1500);
});

test('meta nunca fica abaixo do piso de segurança', () => {
  const s = person();
  s.body.sex = 'f';
  s.weights = [{ id: 'w', date: todayKey(), kg: 45 }];
  s.body.height = 150;
  assert.ok(dayBalance(s).target >= 1200);
});

test('calorias informadas têm prioridade sobre a estimativa', () => {
  assert.equal(sessionKcal({ kcal: 410, minutes: 30, met: 9 }, 80), 410);
  assert.equal(sessionKcal({ minutes: 30, met: 9 }, 80), 320);
});

test('comparação de peso entre duas datas', () => {
  const s = defaultState();
  s.weights = [{ date: '2026-10-01', kg: 90 }, { date: '2026-10-15', kg: 88 }];
  const c = compareWeights(s, '2026-10-01', '2026-10-15');
  assert.equal(c.diff, -2);
  assert.equal(c.days, 14);
  assert.equal(c.perWeek, -1);
  assert.equal(compareWeights(s, '2026-01-01', '2026-10-15'), null);
  assert.equal(weightOn(s, '2026-10-10'), 90);
  assert.deepEqual(movingAverage([{ kg: 90 }, { kg: 88 }]), [90, 89]);
  assert.equal(Math.round(bmi(81, 180)), 25);
});

test('previsão do peso-alvo só com tendência a favor', () => {
  const s = defaultState();
  s.body.targetWeight = 80;
  s.weights = [{ date: '2026-10-01', kg: 90 }, { date: '2026-10-21', kg: 88 }];
  assert.equal(etaToTarget(s, '2026-10-21').days, 80);
  s.body.targetWeight = 95;
  assert.equal(etaToTarget(s), null);
});

test('busca de alimentos ignora acentos e aceita vários termos', () => {
  const foods = [{ name: 'Pão, trigo, francês' }, { name: 'Arroz, tipo 1, cozido' }, { name: 'Bolo de arroz' }];
  assert.equal(searchFoods(foods, 'pao frances')[0].name, 'Pão, trigo, francês');
  assert.equal(searchFoods(foods, 'arroz')[0].name, 'Arroz, tipo 1, cozido');
  assert.deepEqual(searchFoods(foods, '   '), []);
  const meat = [{ name: 'Frango, coração, grelhado' }, { name: 'Frango, peito, sem pele, grelhado' }];
  assert.equal(searchFoods(meat, 'frango grelhado')[0].name, 'Frango, peito, sem pele, grelhado');
  assert.deepEqual(portion({ kcal: 128, p: 2.5, c: 28, f: 0.2 }, 150), { kcal: 192, p: 3.8, c: 42, f: 0.3 });
});

test('macros e saldo do período', () => {
  assert.deepEqual(macroTargets(2000, 80), { p: 144, f: 72, c: 194 });
  assert.equal(macroTargets(2400, 120, 85).p, 153);
  assert.equal(macroTargets(2400, 120, 85).f, 108);
  assert.equal(macroTargets(2400, 70, 80).p, 126);
  assert.equal(macroTargets(2400, 120, '').p, 216);
  const s = person();
  s.foodLog = [{ date: todayKey(), kcal: 1000, p: 1, c: 1, f: 1 }];
  const p = periodBalance(s);
  assert.equal(p.logged, 1);
  assert.equal(p.list.length, 7);
});

test('backup incompleto ganha os módulos que faltam sem perder dados', () => {
  const m = migrate({ version: 1, profile: { name: 'X' }, xpLog: [], habits: [], notes: [{ id: 'n' }], topics: [] });
  // A nota do backup fica; a v5 só acrescenta o guia de evidências.
  assert.equal(m.notes[0].id, 'n');
  assert.equal(m.notes.length, 1);
  assert.deepEqual(m.topics, []);
  assert.ok(Array.isArray(m.goals));
  assert.equal(m.body.activity, 1.3);
  assert.equal(migrate({ version: 1, body: { height: 170 } }).body.goal, 'manter');
});

test('missões e conquistas novas funcionam com estado vazio', () => {
  const s = defaultState();
  assert.equal(dailyQuests(s, '2026-11-04').length, 3);
  const ctx = { streak: { best: 0 }, level: 1 };
  assert.ok(ACHIEVEMENTS.every((a) => a.check(s, ctx) === false));
});

test('rotinas usam movimentos do catálogo e têm duração coerente', () => {
  for (const r of ROUTINES) {
    assert.ok(r.moves.every((m) => MOVES[m]), r.id);
    assert.ok(routineMinutes(r) >= 5 && routineMinutes(r) <= 30, r.id);
    if (r.quiet) assert.ok(!r.moves.some((m) => ['polichinelo', 'patinador', 'burpee', 'corrida'].includes(m)), r.id);
  }
});

test('linha do tempo alterna movimento e descanso e termina em movimento', () => {
  const r = { moves: ['marcha', 'passo'], work: 30, rest: 10, roundRest: 20, rounds: 2 };
  const t = buildTimeline(r);
  assert.deepEqual(t.map((x) => x.kind), ['prep', 'work', 'rest', 'work', 'rest', 'work', 'rest', 'work']);
  assert.equal(t[4].seconds, 20);
  assert.equal(totalSeconds(t), 10 + 30 * 4 + 10 * 2 + 20);
  assert.equal(stepAt(t, 0).index, 0);
  assert.equal(stepAt(t, 10000).index, 1);
  assert.equal(stepAt(t, totalSeconds(t) * 1000).done, true);
  assert.equal(nextWork(t, 7), null);
});

test('pausa não conta e pular avança sem virar tempo de treino', () => {
  const a = { startedAt: 0, pausedMs: 5000, skippedMs: 30000, pausedAt: null };
  assert.equal(trainedMs(a, 65000), 60000);
  assert.equal(sessionMs(a, 65000), 90000);
  assert.equal(trainedMs({ ...a, pausedAt: 25000 }, 65000), 20000);
  const t = buildTimeline({ moves: ['marcha'], work: 50, rest: 0, roundRest: 0, rounds: 2 });
  assert.equal(completion({ startedAt: 0, pausedMs: 0, skippedMs: 0, pausedAt: null }, t, 55000), 0.5);
});

test('rotina própria aceita tempo por movimento', () => {
  assert.deepEqual(parseMove('Polichinelo 40s'), { name: 'Polichinelo', seconds: 40 });
  assert.deepEqual(parseMove('Prancha 30 segundos'), { name: 'Prancha', seconds: 30 });
  assert.deepEqual(parseMove('Agachamento'), { name: 'Agachamento' });
  assert.equal(parseMove('   '), null);
  const t = buildTimeline({ moves: [{ name: 'A', seconds: 12 }, { name: 'B' }], work: 30, rest: 0, roundRest: 0, rounds: 1 });
  assert.deepEqual(t.filter((x) => x.kind === 'work').map((x) => x.seconds), [12, 30]);
});

test('sugestão troca para a rotina feita há mais tempo', () => {
  const s = defaultState();
  const first = suggestRoutine(s).id;
  s.sessions = [{ routineId: first, date: todayKey() }];
  assert.notEqual(suggestRoutine(s).id, first);
});

test('treino em casa entra no gasto do dia pelo MET da rotina', () => {
  const s = person();
  s.sessions = [{ date: todayKey(), kind: 'casa', met: 5, minutes: 30 }];
  assert.equal(dayBalance(s).exercise, 160);
});

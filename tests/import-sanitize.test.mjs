// Backup malicioso (self-XSS): migrate deve coagir ou descartar campos perigosos (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate, defaultState } from '../js/store.js';

const XSS = '<img src=x onerror=alert(1)>';

const evil = () => ({
  profile: { name: XSS, dailyMin: XSS, lastBackup: XSS, restDays: [XSS, 1, 99] },
  weights: [{ id: 'a', date: XSS, kg: 80 }, { id: 'b', date: '2026-01-02', kg: XSS, waist: XSS }],
  goals: [{ id: 'g', title: XSS, target: XSS, completedAt: XSS, deadline: XSS }],
  books: [{ id: 'b', title: XSS, pages: XSS, pagesRead: XSS, status: 'lendo', finishedAt: XSS }],
  readLog: [{ id: 'r', bookId: 'b', date: XSS, pages: 5 }],
  habits: [{ id: 'h', name: XSS, target: XSS, xp: XSS, days: [XSS, 2] }],
  habitChecks: { [XSS]: ['h'], '2026-01-02': ['h', 5] },
  habitCounts: { '2026-01-02': { h: XSS } },
  eventDays: [XSS, '2026-01-03'],
});

test('importação maliciosa é neutralizada em datas, números e textos', () => {
  const s = migrate(evil());
  assert.equal(s.weights.length, 1, 'registro com data inválida é descartado');
  assert.equal(s.weights[0].kg, 0);
  assert.equal(s.weights[0].waist, 0);
  assert.equal(s.readLog.length, 0);
  assert.equal(s.profile.dailyMin, 0);
  assert.equal(s.profile.lastBackup, undefined, 'data inválida some');
  assert.equal(s.goals[0].completedAt, undefined);
  assert.equal(s.goals[0].deadline, undefined);
  assert.equal(s.goals[0].target, 0);
  assert.equal(s.books[0].pages, 0);
  assert.equal(s.books[0].pagesRead, 0);
  assert.equal(s.books[0].finishedAt, undefined);
  assert.equal(s.habits[0].target, 1);
  assert.equal(s.habits[0].xp, 0);
  assert.deepEqual(s.habits[0].days, [2]);
  assert.deepEqual(s.profile.restDays, [1]);
  assert.deepEqual(s.eventDays, ['2026-01-03']);
  assert.deepEqual(Object.keys(s.habitChecks), ['2026-01-02']);
  assert.deepEqual(s.habitChecks['2026-01-02'], ['h', '5']);
  assert.equal(s.habitCounts['2026-01-02'].h, 0);
});

test('campos de data, número e id nunca carregam marcação HTML (campos de texto ficam como texto, escapados na tela)', () => {
  const s = migrate(evil());
  const hasTag = (v) => (typeof v === 'string' ? v.includes('<') : v && typeof v === 'object' ? Object.entries(v).some(([k, x]) => k.includes('<') || hasTag(x)) : false);
  const textOnly = (o) => JSON.stringify(o, (k, v) => (['name', 'title'].includes(k) ? undefined : v));
  assert.equal(hasTag(JSON.parse(textOnly(s))), false);
});

test('estruturas inválidas viram o estado padrão', () => {
  assert.deepEqual(Object.keys(migrate('x')), Object.keys(defaultState()));
  assert.deepEqual(Object.keys(migrate([1])), Object.keys(defaultState()));
  const s = migrate({ profile: 'x', body: 5, tasks: 'y', __proto__: { polluted: 1 } });
  assert.ok(Array.isArray(s.tasks));
  assert.equal(typeof s.profile, 'object');
});

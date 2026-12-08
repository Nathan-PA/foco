// Cálculos de corpo: gasto calórico, saldo do dia, macros e evolução de peso. São estimativas.
import { addDays, diffDays, todayKey } from './store.js';

export const KCAL_PER_KG = 7700;
export const STRENGTH_MET = 5;
export const MIN_KCAL = { m: 1500, f: 1200 };

export const ACTIVITY_LEVELS = [
  { value: 1.2, label: 'Sentado quase o dia todo' },
  { value: 1.3, label: 'Sentado, com algumas caminhadas' },
  { value: 1.4, label: 'Em pé boa parte do dia' },
  { value: 1.55, label: 'Trabalho físico' },
];

export const GOALS = {
  perder: { label: 'Perder gordura', delta: -500 },
  manter: { label: 'Manter o peso', delta: 0 },
  ganhar: { label: 'Ganhar massa', delta: 300 },
};

export const CARDIO = [
  { id: 'caminhada', label: 'Caminhada', met: 3.5 },
  { id: 'corrida', label: 'Corrida', met: 9.8 },
  { id: 'bike', label: 'Bicicleta', met: 7.5 },
  { id: 'natacao', label: 'Natação', met: 6 },
  { id: 'futebol', label: 'Futebol', met: 7 },
  { id: 'luta', label: 'Luta ou artes marciais', met: 10 },
  { id: 'hiit', label: 'HIIT', met: 8 },
  { id: 'outro', label: 'Outra atividade', met: 5 },
];

export const MEALS = {
  cafe: 'Café da manhã',
  almoco: 'Almoço',
  lanche: 'Lanches',
  jantar: 'Jantar',
};

export function ageOn(birth, date = todayKey()) {
  if (!birth) return 0;
  const years = Number(date.slice(0, 4)) - Number(birth.slice(0, 4));
  return date.slice(5) < birth.slice(5) ? years - 1 : years;
}

// Mifflin-St Jeor: a fórmula de gasto basal mais precisa para adultos sem medir composição corporal.
export function bmr({ sex, kg, cm, age }) {
  return Math.round(10 * kg + 6.25 * cm - 5 * age + (sex === 'f' ? -161 : 5));
}

export const sortedWeights = (s) => [...s.weights].sort((a, b) => a.date.localeCompare(b.date));

// Peso vigente na data: o último registro até aquele dia ou, se não houver, o primeiro.
export function weightOn(s, date = todayKey()) {
  const list = sortedWeights(s);
  return list.filter((w) => w.date <= date).at(-1)?.kg ?? list[0]?.kg ?? 0;
}

export function bodyReady(s) {
  const b = s.body;
  return Boolean(b.sex && b.birth && b.height > 0 && weightOn(s) > 0);
}

// Desconta 1 MET porque o gasto em repouso daquele tempo já está no basal.
export function sessionKcal(session, kg) {
  if (session.kcal > 0) return session.kcal;
  const met = session.met || (session.kind === 'forca' ? STRENGTH_MET : 5);
  return Math.round((met - 1) * kg * ((session.minutes || 0) / 60));
}

export function dayIntake(s, date) {
  const items = s.foodLog.filter((f) => f.date === date);
  const sum = (k) => items.reduce((a, f) => a + f[k], 0);
  return { items, kcal: Math.round(sum('kcal')), p: Math.round(sum('p')), c: Math.round(sum('c')), f: Math.round(sum('f')) };
}

export function dayBalance(s, date = todayKey()) {
  const kg = weightOn(s, date);
  const basal = bmr({ sex: s.body.sex, kg, cm: s.body.height, age: ageOn(s.body.birth, date) });
  const routine = Math.round(basal * (s.body.activity - 1));
  const exercise = s.sessions.filter((x) => x.date === date).reduce((a, x) => a + sessionKcal(x, kg), 0);
  const burn = basal + routine + exercise;
  const intake = dayIntake(s, date);
  const floor = MIN_KCAL[s.body.sex] ?? MIN_KCAL.m;
  const target = Math.max(floor, burn + (GOALS[s.body.goal]?.delta ?? 0));
  const balance = intake.kcal - burn;
  return {
    basal, routine, exercise, burn, target, intake, balance,
    left: target - intake.kcal,
    fatGrams: Math.round((Math.abs(balance) / KCAL_PER_KG) * 1000),
    macros: macroTargets(target, kg, s.body.targetWeight),
  };
}

// Proteína: 1,8 g por kg. Para quem vai emagrecer (peso-alvo abaixo do atual), a conta usa o peso-alvo,
// para a meta não inflar com o peso atual (120 kg com alvo de 85 kg: 153 g, e não 216 g).
export function macroTargets(kcal, kg, targetKg = 0) {
  const goalKg = Number(targetKg) || 0;
  const proteinKg = goalKg > 0 && goalKg < kg ? goalKg : kg;
  const p = Math.round(proteinKg * 1.8);
  const f = Math.round(kg * 0.9);
  return { p, f, c: Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4)) };
}

export function periodBalance(s, end = todayKey(), days = 7) {
  const list = Array.from({ length: days }, (_, i) => addDays(end, i - days + 1)).map((date) => {
    const b = dayBalance(s, date);
    return { date, eaten: b.intake.kcal, burn: b.burn, balance: b.balance, logged: b.intake.items.length > 0 };
  });
  const logged = list.filter((d) => d.logged);
  const total = logged.reduce((a, d) => a + d.balance, 0);
  return { list, logged: logged.length, total, kg: total / KCAL_PER_KG };
}

export function compareWeights(s, from, to) {
  const list = sortedWeights(s);
  const a = list.find((w) => w.date === from);
  const b = list.find((w) => w.date === to);
  if (!a || !b) return null;
  const days = diffDays(a.date, b.date);
  const diff = b.kg - a.kg;
  return { a, b, days, diff, pct: (diff / a.kg) * 100, perWeek: days ? (diff / days) * 7 : 0 };
}

export function movingAverage(list, size = 7) {
  return list.map((_, i) => {
    const part = list.slice(Math.max(0, i - size + 1), i + 1);
    return part.reduce((a, w) => a + w.kg, 0) / part.length;
  });
}

export const bmi = (kg, cm) => (kg > 0 && cm > 0 ? kg / (cm / 100) ** 2 : 0);

// Dias até o peso-alvo no ritmo dos últimos 28 dias. Retorna null sem tendência a favor.
export function etaToTarget(s, date = todayKey()) {
  const target = s.body.targetWeight;
  const list = sortedWeights(s);
  if (!target || list.length < 2) return null;
  const last = list.at(-1);
  const first = list.find((w) => w.date >= addDays(last.date, -28)) || list[0];
  const days = diffDays(first.date, last.date);
  if (days < 7) return null;
  const perDay = (last.kg - first.kg) / days;
  const gap = target - last.kg;
  if (perDay === 0 || Math.sign(perDay) !== Math.sign(gap)) return null;
  return { days: Math.ceil(gap / perDay), date: addDays(date, Math.ceil(gap / perDay)) };
}

// Busca: ignora acentos e exige todos os termos, priorizando quem começa pelo termo.
export const normalize = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Empurra para cima os cortes do dia a dia e para baixo os miúdos.
const COMMON = /peito|file|tipo 1|integral|inteiro/;
const RARE = /coracao|figado|moela|rim |lingua|miudos|tripa|bucho|pescoco|sobrecoxa/;
const rank = (name, first) => (name.startsWith(first) ? 0 : 2) + (COMMON.test(name) ? -1 : 0) + (RARE.test(name) ? 3 : 0);

export function searchFoods(foods, query, limit = 40) {
  const terms = normalize(query).split(/[\s,]+/).filter(Boolean);
  if (!terms.length) return [];
  return foods
    .map((food) => ({ food, name: food.norm || normalize(food.name) }))
    .filter(({ name }) => terms.every((t) => name.includes(t)))
    .sort((a, b) => rank(a.name, terms[0]) - rank(b.name, terms[0]) || a.name.length - b.name.length)
    .slice(0, limit)
    .map(({ food }) => food);
}

export function portion(food, grams) {
  const k = grams / 100;
  const r = (n) => Math.round(n * k * 10) / 10;
  return { kcal: Math.round(food.kcal * k), p: r(food.p), c: r(food.c), f: r(food.f) };
}

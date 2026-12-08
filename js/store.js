// Estado do app: persistido no localStorage do navegador (cache local, sem servidor).
import { defaultRoutine } from './routine.js';
import { modulePresets } from './presets.js';

const STORAGE_KEY = 'foco:v1';
const SCHEMA_VERSION = 1;
const TZ = 'America/Sao_Paulo';

export const AREAS = {
  estudos: { label: 'Estudos', icon: 'book' },
  trabalho: { label: 'Trabalho', icon: 'briefcase' },
  treino: { label: 'Treino', icon: 'dumbbell' },
  leitura: { label: 'Leitura', icon: 'library' },
  pessoal: { label: 'Pessoal', icon: 'user' },
  saude: { label: 'Saúde', icon: 'heart' },
  cuidados: { label: 'Cuidados', icon: 'drop' },
  alimentacao: { label: 'Alimentação', icon: 'apple' },
  financas: { label: 'Finanças', icon: 'coin' },
};

// ---------- Datas sempre no fuso de Brasília ----------
const dayFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ });
export const todayKey = () => dayFmt.format(new Date());
export const toKey = (date) => dayFmt.format(date);
export function addDays(key, n) {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekday = (key) => new Date(`${key}T12:00:00Z`).getUTCDay();
export function formatDay(key, opts = { day: '2-digit', month: 'short' }) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString('pt-BR', { ...opts, timeZone: 'UTC' });
}
export function diffDays(a, b) {
  return Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 86400000);
}

export function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID().slice(0, 12);
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Hábito com campos opcionais preenchidos (horário, guia, meta de quantidade).
export function normalizeHabit(h) {
  return { time: '', howto: '', target: 1, unit: '', ...h, target: Math.max(1, Number(h.target) || 1) };
}

export function defaultState() {
  const today = todayKey();
  const routine = defaultRoutine({ uid, today });
  const presets = modulePresets({ uid, today });
  return {
    version: SCHEMA_VERSION,
    // restDays: dias da semana que não cobram a meta mínima; startedAt: antes disso descanso não conta.
    profile: { name: '', dailyMin: 60, onboarded: false, restDays: [0], startedAt: today },
    xpLog: [],
    habits: routine.habits,
    habitChecks: {},
    habitCounts: {},
    eventDays: [],
    tasks: routine.tasks,
    goals: presets.goals,
    books: presets.books,
    readLog: [],
    courses: [],
    lessonLog: [],
    focusLog: [],
    focusTimer: null,
    workouts: [],
    sessions: [],
    activeSession: null,
    homeRoutines: presets.homeRoutines,
    activeHome: null,
    notes: presets.notes,
    subjects: presets.subjects,
    topics: presets.topics,
    studySessions: [],
    activeStudy: null,
    foodLog: [],
    customFoods: [],
    weights: [],
    body: { sex: '', birth: '', height: 0, activity: 1.3, goal: 'manter', targetWeight: 0 },
    achievements: {},
    frozenDays: [],
    shieldKeys: [],
    shieldsEarned: 0,
  };
}

// ---------- Saneamento de dados importados (backup não é confiável) ----------
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const NUM_KEYS = new Set(['xp', 'base', 'ts', 'target', 'pages', 'pagesRead', 'total', 'kg', 'waist', 'minutes', 'questions',
  'correct', 'stage', 'kcal', 'grams', 'p', 'c', 'f', 'met', 'work', 'rest', 'rounds', 'roundRest', 'bpm', 'volume', 'setsDone',
  'setsTotal', 'manual', 'sets', 'reps', 'load', 'seconds', 'height', 'activity', 'targetWeight', 'dailyMin', 'shieldsEarned']);
const DATE_KEYS = new Set(['date', 'start', 'deadline', 'completedAt', 'createdAt', 'updatedAt', 'finishedAt', 'due', 'doneAt',
  'nextReview', 'birth', 'startedAt', 'lastBackup']);
const STR_KEYS = new Set(['id', 'name', 'title', 'label', 'author', 'unit', 'howto', 'time', 'area', 'status', 'kind', 'priority',
  'level', 'note', 'body', 'platform', 'refId', 'bookId', 'courseId', 'subjectId', 'topicId', 'routineId', 'meal', 'sex', 'goal', 'how']);
const DATE_LISTS = new Set(['eventDays', 'frozenDays']);
const plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const finite = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// Devolve o valor limpo; DROP indica que o registro inteiro deve ser descartado (data inválida).
const DROP = Symbol('drop');
function cleanValue(key, v) {
  if (NUM_KEYS.has(key) && v !== null && typeof v !== 'object') return finite(v);
  if (DATE_KEYS.has(key) && (typeof v === 'string' || v === null || v === undefined)) {
    if (v === null || v === undefined || v === '' || DATE_RE.test(v)) return key === 'date' && !v ? DROP : v;
    return key === 'date' ? DROP : undefined;
  }
  if (DATE_KEYS.has(key) && typeof v !== 'number') return key === 'date' ? DROP : undefined;
  if (STR_KEYS.has(key) && typeof v !== 'string' && v !== null && v !== undefined) return typeof v === 'object' ? '' : String(v);
  if (key === 'tags' && Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : String(x ?? '')));
  if ((key === 'days' || key === 'restDays') && Array.isArray(v)) return v.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  if (DATE_LISTS.has(key) && Array.isArray(v)) return v.filter((x) => typeof x === 'string' && DATE_RE.test(x));
  if (typeof v === 'number') return finite(v);
  if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') return undefined;
  if (v && typeof v === 'object') return cleanTree(v, key);
  return v;
}

export function cleanTree(node, parentKey = '') {
  if (Array.isArray(node)) {
    return node.map((x) => cleanValue(parentKey, x)).filter((x) => x !== DROP && x !== undefined);
  }
  if (!node || typeof node !== 'object') return node;
  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const c = cleanValue(k, v);
    if (c === DROP) return DROP;
    if (c !== undefined) out[k] = c;
  }
  return out;
}

// Mapas indexados por data: descarta chaves que não são datas.
const mapByDate = (obj, fn) => Object.fromEntries(Object.entries(obj && typeof obj === 'object' ? obj : {})
  .filter(([d]) => DATE_RE.test(d)).map(([d, v]) => [d, fn(v)]));

// Garante que estados antigos/importados tenham todas as chaves e hábitos normalizados.
export function migrate(input) {
  const base = defaultState();
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const raw = cleanTree(input);
  if (raw === DROP) return base;
  raw.habitChecks = mapByDate(input.habitChecks, (v) => (Array.isArray(v) ? v.map(String) : []));
  raw.habitCounts = mapByDate(input.habitCounts, (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {})
    .filter(([id]) => id !== '__proto__').map(([id, n]) => [id, finite(n)])));
  const merged = {
    ...base, ...raw,
    profile: { ...base.profile, ...plain(raw.profile) },
    body: { ...base.body, ...plain(raw.body) },
  };
  for (const k of Object.keys(base)) {
    if (Array.isArray(base[k]) && !Array.isArray(merged[k])) merged[k] = base[k];
    if (Array.isArray(base[k])) merged[k] = merged[k].filter((x) => x && typeof x === 'object' || typeof x === 'string');
  }
  if (!merged.habitCounts || typeof merged.habitCounts !== 'object') merged.habitCounts = {};
  if (!Array.isArray(merged.profile.restDays)) merged.profile.restDays = base.profile.restDays;
  merged.habits = merged.habits.map(normalizeHabit);
  merged.version = SCHEMA_VERSION;
  return merged;
}

let state = null;
const listeners = new Set();

export const getState = () => state;
export const subscribe = (fn) => listeners.add(fn);

export function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state = raw ? migrate(JSON.parse(raw)) : defaultState();
  } catch (err) {
    console.error('Falha ao ler dados locais', err);
    state = defaultState();
  }
  return state;
}

function persist(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch (err) {
    console.error('Falha ao salvar', err);
    return false;
  }
}

// Recebe uma função que trabalha sobre uma CÓPIA do estado e devolve o novo estado.
export function update(mutator) {
  const draft = structuredClone(state);
  const next = mutator(draft) || draft;
  const saved = persist(next);
  state = next;
  listeners.forEach((fn) => fn(state, { saved }));
  return state;
}

export function replaceAll(next) {
  state = migrate(next);
  persist(state);
  listeners.forEach((fn) => fn(state, { saved: true }));
}

export function exportJSON() {
  return JSON.stringify({ app: 'foco', exportedAt: new Date().toISOString(), data: state });
}

export function parseBackup(text) {
  const parsed = JSON.parse(text);
  const data = parsed?.app === 'foco' ? parsed.data : parsed;
  if (!data || !Array.isArray(data.xpLog) || !Array.isArray(data.habits)) {
    throw new Error('Arquivo de backup inválido');
  }
  return data;
}

// Treinos: fichas (exercícios x séries x reps x carga), sessão ao vivo, cardio rápido e histórico.
import { getState, todayKey, addDays, weekday, uid, formatDay } from '../store.js';
import { grantXp, revokeXp, XP } from '../game.js';
import { esc, icon, empty, openForm, rerender, toast } from '../ui.js';
import { act } from '../core.js';
import { CARDIO } from '../health.js';
import { homeTab, liveHome, actions as homeActions, tickHome } from './home-workout.js';

let tab = 'casa';

// "Supino reto 4x10 60kg" -> { name, sets, reps, load }
export function parseExercise(line) {
  const m = line.trim().match(/^(.+?)\s+(\d+)\s*[xX×]\s*(\d+)(?:\s*[@-]?\s*(\d+(?:[.,]\d+)?)\s*kg)?\s*$/);
  if (!m) return line.trim() ? { name: line.trim(), sets: 3, reps: 10, load: 0 } : null;
  return { name: m[1].trim(), sets: Number(m[2]), reps: Number(m[3]), load: Number((m[4] || '0').replace(',', '.')) };
}

const toLines = (ex) => ex.map((e) => `${e.name} ${e.sets}x${e.reps}${e.load ? ` ${e.load}kg` : ''}`).join('\n');

function openWorkoutForm(w) {
  openForm({
    title: w ? 'Editar ficha' : 'Nova ficha de treino',
    fields: [
      { name: 'name', label: 'Nome da ficha', required: true, value: w?.name, placeholder: 'Ex.: Treino A, Peito e tríceps' },
      { name: 'exercises', label: 'Exercícios (um por linha)', type: 'textarea', rows: 8, required: true,
        value: w ? toLines(w.exercises) : '', placeholder: 'Supino reto 4x10 60kg\nCrucifixo 3x12 14kg\nTríceps corda 3x15 25kg',
        hint: 'Formato: nome séries x repetições carga. A carga é opcional.' },
    ],
    danger: w ? { label: 'Excluir', confirm: 'Excluir esta ficha? O histórico continua salvo.', onClick: () => act((s) => {
      s.workouts = s.workouts.filter((x) => x.id !== w.id);
    }) } : null,
    onSubmit: (v) => {
      const exercises = v.exercises.split('\n').map(parseExercise).filter(Boolean);
      if (!exercises.length) { toast('Adicione ao menos um exercício', 'warn'); return false; }
      act((s) => {
        if (w) s.workouts = s.workouts.map((x) => (x.id === w.id ? { ...x, name: v.name, exercises } : x));
        else s.workouts.push({ id: uid(), name: v.name, exercises, createdAt: todayKey() });
      });
      return true;
    },
  });
}

function openCardioForm() {
  openForm({
    title: 'Cardio ou atividade rápida',
    fields: [
      { name: 'activity', label: 'Atividade', type: 'select', value: 'corrida', options: CARDIO.map((c) => ({ value: c.id, label: c.label })) },
      { name: 'minutes', label: 'Minutos', type: 'number', min: 1, value: 30, required: true },
      { name: 'kcal', label: 'Calorias do relógio (opcional)', type: 'number', min: 0, hint: 'Sem esse dado, o gasto é estimado pelo seu peso.' },
    ],
    submitLabel: 'Registrar',
    onSubmit: (v) => act((s) => {
      const id = uid();
      const item = CARDIO.find((c) => c.id === v.activity) || CARDIO.at(-1);
      s.sessions.push({ id, kind: 'cardio', name: item.label, met: item.met, kcal: v.kcal, date: todayKey(), minutes: v.minutes, setsDone: 0, setsTotal: 0, volume: 0 });
      grantXp(s, { base: 10 + Math.round(v.minutes * XP.cardioPerMin), label: `${item.label} ${v.minutes} min`, kind: 'workout', refId: `session:${id}` });
    }, { label: 'Treino' }),
  });
}

function weekStats(s) {
  const today = todayKey();
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  const week = s.sessions.filter((x) => x.date >= monday);
  const volume = week.reduce((a, x) => a + (x.volume || 0), 0);
  return `<div class="kpis"><div><strong>${esc(week.length)}</strong><span>treinos na semana</span></div>
    <div><strong>${esc(week.reduce((a, x) => a + (x.minutes || 0), 0))}</strong><span>minutos</span></div>
    <div><strong>${esc(Math.round(volume).toLocaleString('pt-BR'))}</strong><span>kg de volume</span></div></div>`;
}

function liveSession(s) {
  const a = s.activeSession;
  const done = a.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);
  const total = a.exercises.reduce((n, e) => n + e.sets.length, 0);
  return `
  <header class="page-head"><div><p class="eyebrow">Sessão ao vivo</p><h1>${esc(a.name)}</h1></div>
    <span class="tag">${esc(done)}/${esc(total)} séries</span></header>
  <ul class="exercises">${a.exercises.map((e, ei) => `
    <li class="card"><h3>${esc(e.name)}</h3>
      <div class="sets">${e.sets.map((set, si) => `
        <div class="set ${set.done ? 'on' : ''}">
          <button class="set-btn" data-act="set-toggle" data-e="${ei}" data-s="${si}" aria-pressed="${set.done}">
            <span>${si + 1}</span>${set.done ? icon('check') : ''}</button>
          <span class="set-info">${esc(set.reps)} reps</span>
          <label class="set-load"><input type="number" inputmode="decimal" min="0" step="0.5" value="${esc(set.load)}" data-input="set-load" data-e="${ei}" data-s="${si}" aria-label="Carga em kg">kg</label>
        </div>`).join('')}</div></li>`).join('')}</ul>
  <div class="row gap sticky-actions">
    <button class="btn btn-ghost" data-act="session-cancel">Descartar</button>
    <button class="btn btn-primary grow" data-act="session-finish">${icon('check')} Finalizar treino</button></div>`;
}

export function render(s) {
  if (s.activeHome) return liveHome(s);
  if (s.activeSession) return liveSession(s);
  const history = [...s.sessions].sort((a, b) => b.date.localeCompare(a.date) || 0).slice(0, 40);
  return `
  <header class="page-head"><div><p class="eyebrow">Corpo</p><h1>Treinos</h1></div>
    <button class="btn" data-act="cardio-new">${icon('timer')} Registrar atividade</button></header>
  ${weekStats(s)}
  <div class="tabs"><button class="${tab === 'casa' ? 'on' : ''}" data-act="train-tab" data-t="casa">Em casa</button>
    <button class="${tab === 'fichas' ? 'on' : ''}" data-act="train-tab" data-t="fichas">Academia</button>
    <button class="${tab === 'historico' ? 'on' : ''}" data-act="train-tab" data-t="historico">Histórico</button></div>
  ${tab === 'casa' ? homeTab(s) : tab === 'fichas'
    ? (s.workouts.length ? `<ul class="cards">${s.workouts.map((w) => `
      <li class="card"><div class="card-top"><span class="tag">${icon('dumbbell')}${esc(w.exercises.length)} exercícios</span>
        <button class="icon-btn" data-act="workout-edit" data-id="${esc(w.id)}" aria-label="Editar">${icon('edit')}</button></div>
        <h3>${esc(w.name)}</h3>
        <p class="muted small">${esc(w.exercises.map((e) => e.name).join(' · '))}</p>
        <button class="btn btn-primary btn-block" data-act="session-start" data-id="${esc(w.id)}">${icon('play')} Iniciar treino</button></li>`).join('')}</ul>`
      : empty('Monte uma ficha quando for para a academia: um exercício por linha.', '<button class="btn btn-sm" data-act="workout-new">Criar ficha</button>'))
    : (history.length ? `<ul class="feed history">${history.map((x) => `
      <li><span><strong>${esc(x.name)}</strong><small>${esc(formatDay(x.date))} · ${x.kind === 'forca' ? `${esc(x.setsDone)}/${esc(x.setsTotal)} séries · ${esc(Math.round(x.volume))} kg` : `${esc(x.minutes)} min`}</small></span>
      <button class="icon-btn" data-act="session-delete" data-id="${esc(x.id)}" aria-label="Excluir">${icon('trash')}</button></li>`).join('')}</ul>`
      : empty('Nenhum treino registrado ainda.'))}`;
}

export { tickHome };

export const actions = {
  ...homeActions,
  'train-tab': (el) => { tab = el.dataset.t; rerender(); },
  'workout-new': () => openWorkoutForm(),
  'workout-edit': (el) => openWorkoutForm(getState().workouts.find((w) => w.id === el.dataset.id)),
  'cardio-new': () => openCardioForm(),
  'session-start': (el) => act((s) => {
    const w = s.workouts.find((x) => x.id === el.dataset.id);
    s.activeSession = {
      workoutId: w.id, name: w.name, startedAt: Date.now(),
      exercises: w.exercises.map((e) => ({ name: e.name, sets: Array.from({ length: e.sets }, () => ({ reps: e.reps, load: e.load, done: false })) })),
    };
  }),
  'set-toggle': (el) => act((s) => {
    const set = s.activeSession.exercises[el.dataset.e].sets[el.dataset.s];
    set.done = !set.done;
  }),
  'session-cancel': () => { if (confirm('Descartar este treino?')) act((s) => { s.activeSession = null; }); },
  'session-finish': () => act((s) => {
    const a = s.activeSession;
    const sets = a.exercises.flatMap((e) => e.sets);
    const done = sets.filter((x) => x.done);
    const id = uid();
    s.sessions.push({
      id, kind: 'forca', name: a.name, workoutId: a.workoutId, date: todayKey(),
      minutes: Math.max(1, Math.round((Date.now() - a.startedAt) / 60000)),
      setsDone: done.length, setsTotal: sets.length, volume: done.reduce((v, x) => v + x.reps * x.load, 0),
    });
    // Atualiza a ficha com as últimas cargas usadas (progressão de carga).
    s.workouts = s.workouts.map((w) => (w.id !== a.workoutId ? w : {
      ...w, exercises: w.exercises.map((e, i) => ({ ...e, load: a.exercises[i]?.sets.at(-1)?.load ?? e.load })),
    }));
    s.activeSession = null;
    const base = Math.max(10, Math.round(XP.workout * (done.length / Math.max(1, sets.length))));
    grantXp(s, { base, label: `Treino: ${a.name}`, kind: 'workout', refId: `session:${id}` });
  }, { label: 'Treino concluído' }),
  'session-delete': (el) => {
    if (!confirm('Excluir este registro e o XP dele?')) return;
    act((s) => {
      s.sessions = s.sessions.filter((x) => x.id !== el.dataset.id);
      revokeXp(s, `session:${el.dataset.id}`);
    });
  },
};

export const inputs = {
  'set-load': (el) => act((s) => {
    const set = s.activeSession?.exercises[el.dataset.e]?.sets[el.dataset.s];
    if (set) set.load = Math.max(0, Number(el.value) || 0);
  }),
};

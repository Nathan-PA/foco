// Metas: numéricas, com prazo. Podem ser automáticas (livros, aulas, treinos, horas de foco...) ou manuais.
import { getState, todayKey, AREAS, uid, diffDays, formatDay } from '../store.js';
import { goalProgress, grantXp, XP } from '../game.js';
import { esc, icon, bar, empty, openForm } from '../ui.js';
import { act } from '../core.js';

export const METRICS = {
  manual: { label: 'Manual (eu marco o progresso)', unit: '' },
  books: { label: 'Livros lidos', unit: 'livros' },
  lessons: { label: 'Aulas concluídas', unit: 'aulas' },
  workouts: { label: 'Treinos registrados', unit: 'treinos' },
  focus: { label: 'Horas de foco', unit: 'h' },
  pages: { label: 'Páginas lidas', unit: 'páginas' },
  tasks: { label: 'Tarefas concluídas', unit: 'tarefas' },
  habits: { label: 'Hábitos cumpridos', unit: 'check-ins' },
  questions: { label: 'Questões resolvidas', unit: 'questões' },
  reviews: { label: 'Revisões feitas', unit: 'revisões' },
  studyHours: { label: 'Horas de estudo', unit: 'h' },
  weighIns: { label: 'Pesagens registradas', unit: 'pesagens' },
};

const yearEnd = () => `${todayKey().slice(0, 4)}-12-31`;

function openGoalForm(goal) {
  openForm({
    title: goal ? 'Editar meta' : 'Nova meta',
    fields: [
      { name: 'title', label: 'Meta', required: true, value: goal?.title, placeholder: 'Ex.: Ler 12 livros em 2026' },
      { name: 'metric', label: 'Como medir', type: 'select', value: goal?.metric || 'books',
        options: Object.entries(METRICS).map(([value, m]) => ({ value, label: m.label })) },
      { name: 'target', label: 'Alvo', type: 'number', min: 1, required: true, value: goal?.target ?? 12 },
      { name: 'unit', label: 'Unidade (só para metas manuais)', value: goal?.unit, placeholder: 'Ex.: km, R$, clientes' },
      { name: 'area', label: 'Área', type: 'select', value: goal?.area || 'pessoal',
        options: Object.entries(AREAS).map(([value, a]) => ({ value, label: a.label })) },
      { name: 'start', label: 'Contar a partir de', type: 'date', value: goal?.start || todayKey() },
      { name: 'deadline', label: 'Prazo', type: 'date', value: goal?.deadline || yearEnd() },
    ],
    danger: goal ? { label: 'Excluir', confirm: 'Excluir esta meta?', onClick: () => act((s) => {
      s.goals = s.goals.filter((g) => g.id !== goal.id);
    }) } : null,
    onSubmit: (v) => act((s) => {
      const clean = { ...v, target: Math.max(1, v.target) };
      if (goal) s.goals = s.goals.map((g) => (g.id === goal.id ? { ...g, ...clean } : g));
      else s.goals.push({ id: uid(), ...clean, manual: 0, completedAt: null, createdAt: todayKey() });
    }),
  });
}

function pace(goal, progress) {
  if (!goal.deadline || goal.completedAt) return '';
  const total = Math.max(1, diffDays(goal.start, goal.deadline));
  const elapsed = Math.min(total, Math.max(0, diffDays(goal.start, todayKey())));
  const expected = (goal.target * elapsed) / total;
  const left = diffDays(todayKey(), goal.deadline);
  if (left < 0) return '<span class="tag late">prazo vencido</span>';
  const ahead = progress - expected;
  return `<span class="tag ${ahead >= 0 ? 'ok' : 'late'}">${ahead >= 0 ? 'no ritmo' : `atrás ${esc(Math.ceil(-ahead))}`}</span>
    <span class="muted small">${esc(left)} dias restantes</span>`;
}

export function render(s) {
  const active = s.goals.filter((g) => !g.completedAt);
  const done = s.goals.filter((g) => g.completedAt);
  const card = (g) => {
    const p = goalProgress(s, g);
    const unit = g.metric === 'manual' ? g.unit : METRICS[g.metric].unit;
    return `<li class="card goal-card ${g.completedAt ? 'complete' : ''}">
      <div class="card-top"><span class="tag">${icon(AREAS[g.area]?.icon || 'flag')}${esc(AREAS[g.area]?.label || '')}</span>
        <button class="icon-btn" data-act="goal-edit" data-id="${esc(g.id)}" aria-label="Editar">${icon('edit')}</button></div>
      <h3>${esc(g.title)}</h3>
      <p class="goal-num"><strong>${esc(p)}</strong> / ${esc(g.target)} ${esc(unit || '')}</p>
      ${bar(p / g.target, g.completedAt ? 'done' : '')}
      <div class="row gap wrap goal-foot">${g.completedAt ? `<span class="tag ok">${icon('trophy')} concluída em ${esc(formatDay(g.completedAt))}</span>` : pace(g, p)}
        ${g.metric === 'manual' && !g.completedAt ? `<span class="spacer"></span>
          <button class="btn btn-sm btn-ghost" data-act="goal-dec" data-id="${esc(g.id)}">-1</button>
          <button class="btn btn-sm btn-primary" data-act="goal-inc" data-id="${esc(g.id)}">+1</button>` : ''}
      </div></li>`;
  };
  return `
  <header class="page-head"><div><p class="eyebrow">Direção</p><h1>Metas</h1></div>
    <button class="btn btn-primary" data-act="goal-new">${icon('plus')} Nova</button></header>
  <p class="lead">Metas automáticas sobem sozinhas quando você registra livros, aulas, treinos e foco. Concluir uma meta vale ${XP.goalDone} XP.</p>
  ${active.length ? `<ul class="cards">${active.map(card).join('')}</ul>` : empty('Nenhuma meta ativa. Defina pelo menos uma para o ano.', `<button class="btn btn-sm" data-act="goal-new">Criar meta</button>`)}
  ${done.length ? `<h2 class="section-title">Concluídas</h2><ul class="cards">${done.map(card).join('')}</ul>` : ''}`;
}

export const actions = {
  'goal-new': () => openGoalForm(),
  'goal-edit': (el) => openGoalForm(getState().goals.find((g) => g.id === el.dataset.id)),
  'goal-inc': (el) => act((s) => {
    const g = s.goals.find((x) => x.id === el.dataset.id);
    g.manual = (g.manual || 0) + 1;
    grantXp(s, { base: XP.goalStep, label: g.title, kind: 'goal-step', refId: `goalstep:${g.id}:${g.manual}` });
  }),
  'goal-dec': (el) => act((s) => {
    const g = s.goals.find((x) => x.id === el.dataset.id);
    if (!g.manual) return;
    s.xpLog = s.xpLog.filter((e) => e.refId !== `goalstep:${g.id}:${g.manual}`);
    g.manual -= 1;
  }),
};

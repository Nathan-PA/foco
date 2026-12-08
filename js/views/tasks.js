// Tela de tarefas: criar, concluir (ganha XP por prioridade), filtrar e excluir.
import { getState, todayKey, AREAS, uid, formatDay } from '../store.js';
import { grantXp, revokeXp, XP } from '../game.js';
import { esc, icon, empty, openForm, rerender } from '../ui.js';
import { act } from '../core.js';

const PRIORITY = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };
const PRIORITY_XP = { alta: XP.taskAlta, media: XP.taskMedia, baixa: XP.taskBaixa };
const areaOptions = () => Object.entries(AREAS).map(([value, a]) => ({ value, label: a.label }));

let filter = 'abertas';

export function taskRow(t) {
  const today = todayKey();
  const late = !t.done && t.due && t.due < today;
  return `<li><div class="check-row ${t.done ? 'on' : ''}">
    <button class="box" data-act="task-toggle" data-id="${esc(t.id)}" aria-label="Concluir">${t.done ? icon('check') : ''}</button>
    <button class="row-main plain" data-act="task-edit" data-id="${esc(t.id)}">
      <span class="row-title">${esc(t.title)}</span>
      <span class="row-meta">
        <span class="prio prio-${esc(t.priority)}">${esc(PRIORITY[t.priority])}</span>
        <span class="tag">${icon(AREAS[t.area]?.icon || 'user')}${esc(AREAS[t.area]?.label || '')}</span>
        ${t.due ? `<span class="tag ${late ? 'late' : ''}">${icon('calendar')}${t.due === today ? 'hoje' : esc(formatDay(t.due))}</span>` : ''}
      </span>
    </button>
    <span class="row-xp">+${esc(PRIORITY_XP[t.priority])}</span></div></li>`;
}

export function openTaskForm(task) {
  openForm({
    title: task ? 'Editar tarefa' : 'Nova tarefa',
    fields: [
      { name: 'title', label: 'O que precisa ser feito?', required: true, value: task?.title, placeholder: 'Ex.: Revisar proposta do cliente' },
      { name: 'area', label: 'Área', type: 'select', options: areaOptions(), value: task?.area || 'trabalho' },
      { name: 'priority', label: 'Prioridade', type: 'select', value: task?.priority || 'media',
        options: Object.entries(PRIORITY).map(([value, label]) => ({ value, label: `${label} (+${PRIORITY_XP[value]} XP)` })) },
      { name: 'due', label: 'Prazo', type: 'date', value: task?.due || todayKey() },
    ],
    danger: task ? { label: 'Excluir', confirm: 'Excluir esta tarefa?', onClick: () => act((s) => {
      s.tasks = s.tasks.filter((t) => t.id !== task.id);
      revokeXp(s, `task:${task.id}`);
    }) } : null,
    onSubmit: (v) => act((s) => {
      if (task) {
        s.tasks = s.tasks.map((t) => (t.id === task.id ? { ...t, ...v } : t));
      } else {
        s.tasks.push({ id: uid(), ...v, done: false, doneAt: null, createdAt: todayKey() });
      }
    }),
  });
}

export function render(s) {
  const today = todayKey();
  const lists = {
    abertas: s.tasks.filter((t) => !t.done),
    hoje: s.tasks.filter((t) => !t.done && t.due && t.due <= today),
    concluidas: s.tasks.filter((t) => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).slice(0, 60),
  };
  const order = { alta: 0, media: 1, baixa: 2 };
  const list = filter === 'concluidas' ? lists.concluidas
    : [...lists[filter]].sort((a, b) => order[a.priority] - order[b.priority] || (a.due || '9').localeCompare(b.due || '9'));
  const tabs = [['abertas', 'Abertas'], ['hoje', 'Hoje'], ['concluidas', 'Concluídas']];
  return `
  <header class="page-head"><div><p class="eyebrow">Execução</p><h1>Tarefas</h1></div>
    <button class="btn btn-primary" data-act="task-new">${icon('plus')} Nova</button></header>
  <div class="tabs">${tabs.map(([k, l]) => `<button class="${filter === k ? 'on' : ''}" data-act="task-filter" data-f="${k}">${l} <span>${lists[k].length}</span></button>`).join('')}</div>
  ${list.length ? `<ul class="checklist">${list.map(taskRow).join('')}</ul>` : empty(filter === 'concluidas' ? 'Nenhuma tarefa concluída ainda.' : 'Sem tarefas aqui. Bom sinal, ou hora de planejar.')}`;
}

export const actions = {
  'task-new': () => openTaskForm(),
  'task-edit': (el) => openTaskForm(getState().tasks.find((t) => t.id === el.dataset.id)),
  'task-filter': (el) => { filter = el.dataset.f; rerender(); },
  'task-toggle': (el) => {
    const id = el.dataset.id;
    act((s) => {
      const t = s.tasks.find((x) => x.id === id);
      if (!t) return;
      t.done = !t.done;
      t.doneAt = t.done ? todayKey() : null;
      if (t.done) grantXp(s, { base: PRIORITY_XP[t.priority], label: t.title, kind: 'task', refId: `task:${id}` });
      else revokeXp(s, `task:${id}`);
    });
  },
};

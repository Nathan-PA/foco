// Gerência de hábitos recorrentes: dias da semana, XP, sequência por hábito e últimos 14 dias.
import { getState, todayKey, addDays, weekday, AREAS, uid } from '../store.js';
import { habitStreak, isHabitDone, byTime } from '../game.js';
import { esc, icon, empty, openForm } from '../ui.js';
import { act } from '../core.js';

const DAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const areaOptions = () => Object.entries(AREAS).map(([value, a]) => ({ value, label: a.label }));

function daysText(days) {
  if (days.length === 7) return 'Todos os dias';
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return 'Dias úteis';
  return days.map((d) => DAY_LABELS[d]).join(', ');
}

function last14(s, h) {
  const today = todayKey();
  return Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)).map((d) => {
    const scheduled = h.days.includes(weekday(d)) && d >= h.createdAt;
    const done = isHabitDone(s, h.id, d);
    return `<i class="dot ${done ? 'on' : scheduled ? 'miss' : 'off'}" title="${esc(d)}"></i>`;
  }).join('');
}

function openHabitForm(habit) {
  openForm({
    title: habit ? 'Editar hábito' : 'Novo hábito',
    fields: [
      { name: 'name', label: 'Hábito', required: true, value: habit?.name, placeholder: 'Ex.: Estudar inglês 20 min' },
      { name: 'area', label: 'Área', type: 'select', options: areaOptions(), value: habit?.area || 'estudos' },
      { name: 'xp', label: 'XP por conclusão', type: 'number', min: 1, value: habit?.xp ?? 10, hint: 'Hábitos difíceis merecem mais XP.' },
      { name: 'days', label: 'Dias da semana', type: 'days', value: habit?.days || [0, 1, 2, 3, 4, 5, 6], required: true },
      { name: 'time', label: 'Horário (opcional)', type: 'time', value: habit?.time || '', hint: 'Ordena a lista do dia. Vazio = aparece no topo.' },
      { name: 'target', label: 'Meta de quantidade', type: 'number', min: 1, value: habit?.target ?? 1, hint: '1 = marcar feito. Mais de 1 vira contador (ex.: 10 copos de água).' },
      { name: 'unit', label: 'Unidade do contador (opcional)', value: habit?.unit || '', placeholder: 'Ex.: copos' },
      { name: 'howto', label: 'Como fazer (opcional)', type: 'textarea', rows: 6, value: habit?.howto || '', placeholder: 'Passo a passo que aparece no botão de informação.' },
    ],
    danger: habit ? { label: 'Arquivar', confirm: 'Arquivar este hábito? O histórico e o XP ficam salvos.', onClick: () => act((s) => {
      s.habits = s.habits.map((h) => (h.id === habit.id ? { ...h, archived: true } : h));
    }) } : null,
    onSubmit: (v) => act((s) => {
      const clean = { ...v, xp: Math.max(1, Math.min(100, v.xp || 10)), target: Math.max(1, Math.min(100, v.target || 1)) };
      if (habit) s.habits = s.habits.map((h) => (h.id === habit.id ? { ...h, ...clean } : h));
      else s.habits.push({ id: uid(), ...clean, archived: false, createdAt: todayKey() });
    }),
  });
}

export function render(s) {
  const list = s.habits.filter((h) => !h.archived).sort(byTime);
  return `
  <header class="page-head"><div><p class="eyebrow">Sistema</p><h1>Hábitos</h1></div>
    <button class="btn btn-primary" data-act="habit-new">${icon('plus')} Novo</button></header>
  <p class="lead">Hábitos pequenos e diários vencem metas grandes. Comece com o mínimo que você faria até num dia ruim.</p>
  ${list.length ? `<ul class="cards">${list.map((h) => {
    const streak = habitStreak(s, h);
    return `<li class="card habit-card"><button class="plain card-btn" data-act="habit-edit" data-id="${esc(h.id)}">
      <div class="card-top"><span class="tag">${icon(AREAS[h.area]?.icon || 'user')}${esc(AREAS[h.area]?.label || '')}</span>
      <span class="streak-chip">${icon('bolt')} ${esc(streak)}</span></div>
      <h3>${esc(h.name)}</h3>
      <p class="muted small">${h.time ? `${esc(h.time)} · ` : ''}${esc(daysText(h.days))}${h.target > 1 ? ` · meta ${esc(h.target)} ${esc(h.unit)}` : ''} · +${esc(h.xp)} XP</p>
      <div class="dots">${last14(s, h)}</div></button></li>`;
  }).join('')}</ul>` : empty('Nenhum hábito ativo.')}`;
}

export const actions = {
  'habit-new': () => openHabitForm(),
  'habit-edit': (el) => openHabitForm(getState().habits.find((h) => h.id === el.dataset.id)),
};

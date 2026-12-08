// Tela "Hoje": painel de progresso, missões, hábitos do dia, tarefas e timer de foco.
import { getState, todayKey, addDays, AREAS, formatDay, uid } from '../store.js';
import {
  totalXp, levelInfo, streakInfo, dayXp, multiplier, dailyQuests, habitsForDay,
  isHabitDone, grantXp, revokeXp, shieldsAvailable, xpByDay, XP, isFreeDay, habitCount, setHabitCount,
} from '../game.js';
import { esc, icon, ring, bar, empty, toast, openModal } from '../ui.js';
import { act } from '../core.js';
import { taskRow, openTaskForm } from './tasks.js';
import { dueTopics, nextBlock } from '../study.js';
import { bodyReady, dayBalance } from '../health.js';

const greeting = () => {
  const h = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date()));
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
};

function hero(s) {
  const total = totalXp(s);
  const lvl = levelInfo(total);
  const st = streakInfo(s);
  const today = dayXp(s, todayKey());
  const min = s.profile.dailyMin;
  return `
  <section class="hero">
    <div class="hero-level">
      ${ring(lvl.pct, 92, 8, `<span class="ring-num">${lvl.level}</span><span class="ring-lbl">nível</span>`)}
      <div>
        <p class="eyebrow">${esc(lvl.title)}</p>
        <p class="hero-xp"><strong>${esc(total.toLocaleString('pt-BR'))}</strong> XP</p>
        <p class="muted">${esc(lvl.need - lvl.into)} XP para o nível ${esc(lvl.level + 1)}</p>
      </div>
    </div>
    <div class="hero-stats">
      <div class="stat ${st.atRisk ? 'risk' : ''} ${st.todayDone ? 'lit' : ''}">${icon('bolt')}<strong>${st.current}</strong><span>dias seguidos</span></div>
      <div class="stat">${icon('star')}<strong>x${multiplier(st.current).toFixed(2)}</strong><span>bônus de XP</span></div>
      <div class="stat">${icon('shield')}<strong>${shieldsAvailable(s)}</strong><span>escudos</span></div>
    </div>
    <div class="daily">
      <div class="daily-head"><span>Meta mínima do dia</span><strong>${esc(today)} / ${esc(min)} XP</strong></div>
      ${bar(today / min, today >= min ? 'done' : '')}
      <p class="muted small">${freeDayText(s) || (st.todayDone ? 'Dia garantido. Tudo a partir daqui é lucro.' : `Faltam ${esc(min - today)} XP para manter a sequência.`)}</p>
    </div>
  </section>`;
}

function freeDayText(s) {
  const date = todayKey();
  if (s.eventDays.includes(date)) return 'Dia de evento: a sequência está garantida. O que fizer ainda vale XP.';
  if (isFreeDay(s, date)) return 'Dia de descanso: a sequência está garantida. Só os cuidados do dia.';
  return '';
}

function banners(s) {
  const st = streakInfo(s);
  if (st.brokenYesterday && shieldsAvailable(s) > 0) {
    return `<div class="banner">${icon('shield')}<div><strong>Sua sequência quebrou ontem.</strong> Use um escudo para recuperá-la.</div>
      <button class="btn btn-sm btn-primary" data-act="use-shield">Usar escudo</button></div>`;
  }
  if (st.atRisk) {
    return `<div class="banner warn">${icon('bolt')}<div><strong>${esc(st.current)} dias em jogo.</strong> Faça o mínimo hoje e não perca a sequência.</div></div>`;
  }
  return '';
}

// Atalhos para o que move o dia: próximo estudo e saldo de calorias.
function pulse(s) {
  const due = dueTopics(s).length;
  const next = nextBlock(s);
  const b = bodyReady(s) ? dayBalance(s) : null;
  return `<div class="pulse">
    <a class="pulse-card" href="#/estudos">${icon('brain')}<span class="row-main"><strong>${next ? esc(next.topic.name) : 'Monte seu plano de estudos'}</strong>
      <span class="muted small">${next ? (due ? `${esc(due)} ${due === 1 ? 'revisão' : 'revisões'} para hoje` : esc(next.reason)) : 'Crie matérias e tópicos'}</span></span>${icon('right')}</a>
    <a class="pulse-card" href="#/corpo">${icon('flame')}<span class="row-main"><strong>${b ? `${esc(Math.abs(b.left).toLocaleString('pt-BR'))} kcal ${b.left < 0 ? 'acima' : 'restantes'}` : 'Configure calorias e peso'}</strong>
      <span class="muted small">${b ? `Comeu ${esc(b.intake.kcal.toLocaleString('pt-BR'))} de ${esc(b.target.toLocaleString('pt-BR'))} kcal` : 'Descubra quanto seu corpo gasta'}</span></span>${icon('right')}</a>
  </div>`;
}

function quests(s) {
  return `<section class="block"><div class="block-head"><h2>Missões do dia</h2><span class="muted small">renovam à meia-noite</span></div>
    <ul class="quests">${dailyQuests(s).map((q) => `
      <li class="${q.done ? 'done' : ''}">
        <span class="q-check">${q.done ? icon('check') : ''}</span>
        <div class="q-main"><span>${esc(q.label)}</span>${bar(q.value / q.target)}</div>
        <span class="q-xp">+${esc(q.xp)}</span>
      </li>`).join('')}</ul></section>`;
}

const habitMeta = (h) => `<span class="row-meta">
  ${h.time ? `<span class="tag time">${icon('timer')}${esc(h.time)}</span>` : ''}
  <span class="tag">${icon(AREAS[h.area]?.icon || 'user')}${esc(AREAS[h.area]?.label || '')}</span></span>`;

const howtoBtn = (h) => (h.howto
  ? `<button class="icon-btn howto" data-act="habit-howto" data-id="${esc(h.id)}" aria-label="Como fazer: ${esc(h.name)}">${icon('info')}</button>` : '');

function counterRow(s, h, date) {
  const n = habitCount(s, h.id, date);
  const on = n >= h.target;
  return `<li><div class="check-row counter ${on ? 'on' : ''}">
    <span class="box">${on ? icon('check') : ''}</span>
    <span class="row-main"><span class="row-title">${esc(h.name)} <span class="count">${esc(n)}/${esc(h.target)} ${esc(h.unit)}</span></span>
      ${bar(n / h.target, on ? 'done' : '')}</span>
    ${howtoBtn(h)}
    <button class="icon-btn" data-act="habit-dec" data-id="${esc(h.id)}" aria-label="Menos um">${icon('minus')}</button>
    <button class="icon-btn plus" data-act="habit-inc" data-id="${esc(h.id)}" aria-label="Mais um">${icon('plus')}</button>
  </div></li>`;
}

function checkRow(s, h, date) {
  const on = isHabitDone(s, h.id, date);
  return `<li><div class="check-row ${on ? 'on' : ''}">
    <button class="plain row-hit" data-act="habit-toggle" data-id="${esc(h.id)}" aria-pressed="${on}">
      <span class="box">${on ? icon('check') : ''}</span>
      <span class="row-main"><span class="row-title">${esc(h.name)}</span>${habitMeta(h)}</span>
      <span class="row-xp">+${esc(h.xp)}</span></button>
    ${howtoBtn(h)}</div></li>`;
}

function habits(s) {
  const date = todayKey();
  const list = habitsForDay(s, date);
  const done = list.filter((h) => isHabitDone(s, h.id, date)).length;
  const isEvent = s.eventDays.includes(date);
  return `<section class="block"><div class="block-head"><h2>Hábitos</h2>
      <span class="muted small">${esc(done)}/${esc(list.length)}</span>
      <a class="link" href="#/habitos">gerenciar</a></div>
    <button class="btn btn-sm ${isEvent ? 'btn-primary' : 'btn-ghost'} event-btn" data-act="event-toggle" aria-pressed="${isEvent}">
      ${icon('calendar')} ${isEvent ? 'Dia de evento (toque para desfazer)' : 'Hoje é dia de evento'}</button>
    ${list.length ? `<ul class="checklist">${list.map((h) => (h.target > 1 ? counterRow(s, h, date) : checkRow(s, h, date))).join('')}</ul>`
      : empty('Nenhum hábito para hoje.', '<a class="btn btn-sm" href="#/habitos">Criar hábito</a>')}
  </section>`;
}

function stepHabit(id, delta) {
  const date = todayKey();
  act((s) => {
    const habit = s.habits.find((h) => h.id === id);
    if (!habit) return;
    const result = setHabitCount(s, habit, date, habitCount(s, id, date) + delta);
    const ref = `habit:${id}:${date}`;
    if (result === 'done') grantXp(s, { base: habit.xp, label: habit.name, kind: 'habit', refId: ref });
    if (result === 'undone') revokeXp(s, ref);
  });
}

function tasksBlock(s) {
  const today = todayKey();
  const list = s.tasks
    .filter((t) => !t.done && ((t.due && t.due <= today) || t.priority === 'alta'))
    .sort((a, b) => (a.due || '9') .localeCompare(b.due || '9'));
  return `<section class="block"><div class="block-head"><h2>Tarefas para hoje</h2>
      <button class="link" data-act="task-new">${icon('plus')} nova</button></div>
    ${list.length ? `<ul class="checklist">${list.map((t) => taskRow(t)).join('')}</ul>` : empty('Nada urgente. Defina a próxima tarefa importante.')}
  </section>`;
}

export function focusRemaining(timer) {
  if (!timer) return 0;
  return Math.max(0, timer.startedAt + timer.minutes * 60000 - Date.now());
}

const fmtClock = (ms) => {
  const t = Math.ceil(ms / 1000);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

function focus(s) {
  const t = s.focusTimer;
  const todayMin = s.focusLog.filter((f) => f.date === todayKey()).reduce((a, f) => a + f.minutes, 0);
  if (t) {
    return `<section class="block focus running"><div class="block-head"><h2>Foco em andamento</h2><span class="tag">${esc(AREAS[t.area]?.label || '')}</span></div>
      <div class="focus-clock" data-timer>${fmtClock(focusRemaining(t))}</div>
      <div class="row gap"><button class="btn" data-act="focus-stop">${icon('stop')} Encerrar e salvar</button>
      <button class="btn btn-ghost" data-act="focus-cancel">Cancelar</button></div></section>`;
  }
  return `<section class="block focus"><div class="block-head"><h2>Modo foco</h2><span class="muted small">${esc(todayMin)} min hoje · 1 XP/min</span></div>
    <div class="row gap wrap">
      ${[25, 50, 90].map((m) => `<button class="btn" data-act="focus-start" data-min="${m}">${icon('play')} ${m} min</button>`).join('')}
    </div></section>`;
}

function heatmap(s) {
  const map = xpByDay(s);
  const today = todayKey();
  const weeks = 17;
  const start = addDays(today, -(weeks * 7 - 1));
  const min = s.profile.dailyMin;
  const cells = [];
  for (let i = 0; i < weeks * 7; i += 1) {
    const d = addDays(start, i);
    const v = map.get(d) || 0;
    const lvl = v === 0 ? 0 : v < min / 2 ? 1 : v < min ? 2 : v < min * 2 ? 3 : 4;
    const frozen = s.frozenDays.includes(d) ? ' frozen' : '';
    cells.push(`<i class="hm l${lvl}${frozen}${d === today ? ' today' : ''}" title="${esc(formatDay(d))}: ${esc(v)} XP"></i>`);
  }
  return `<section class="block"><div class="block-head"><h2>Constância</h2><span class="muted small">últimas ${weeks} semanas</span></div>
    <div class="heatmap">${cells.join('')}</div></section>`;
}

function feed(s) {
  const last = [...s.xpLog].sort((a, b) => b.ts - a.ts).slice(0, 6);
  if (!last.length) return '';
  return `<section class="block"><div class="block-head"><h2>Últimos ganhos</h2></div>
    <ul class="feed">${last.map((e) => `<li><span>${esc(e.label)}</span><strong>+${esc(e.xp)}</strong></li>`).join('')}</ul></section>`;
}

export function render(s) {
  return `
  <header class="page-head">
    <div><p class="eyebrow">${esc(formatDay(todayKey(), { weekday: 'long', day: '2-digit', month: 'long' }))}</p>
    <h1>${greeting()}${s.profile.name ? `, ${esc(s.profile.name)}` : ""}.</h1></div>
  </header>
  ${banners(s)}
  ${hero(s)}
  ${pulse(s)}
  <div class="grid-2">
    <div>${habits(s)}${tasksBlock(s)}</div>
    <div>${quests(s)}${focus(s)}${heatmap(s)}${feed(s)}</div>
  </div>`;
}

export const actions = {
  'habit-toggle': (el) => {
    const id = el.dataset.id;
    const date = todayKey();
    act((s) => {
      const habit = s.habits.find((h) => h.id === id);
      const list = s.habitChecks[date] || [];
      const ref = `habit:${id}:${date}`;
      if (list.includes(id)) {
        s.habitChecks[date] = list.filter((x) => x !== id);
        revokeXp(s, ref);
      } else {
        s.habitChecks[date] = [...list, id];
        grantXp(s, { base: habit.xp, label: habit.name, kind: 'habit', refId: ref });
      }
    });
  },
  'habit-inc': (el) => stepHabit(el.dataset.id, 1),
  'habit-dec': (el) => stepHabit(el.dataset.id, -1),
  'habit-howto': (el) => {
    const h = getState().habits.find((x) => x.id === el.dataset.id);
    if (h) openModal(h.name, `<p class="howto-text">${esc(h.howto)}</p>`);
  },
  'event-toggle': () => {
    const date = todayKey();
    const on = getState().eventDays.includes(date);
    act((s) => { s.eventDays = on ? s.eventDays.filter((d) => d !== date) : [...s.eventDays, date]; });
    toast(on ? 'Dia de evento desfeito' : 'Dia de evento: sequência garantida', 'good');
  },
  'task-new': () => openTaskForm(),
  'use-shield': () => {
    act((s) => { s.frozenDays.push(addDays(todayKey(), -1)); });
    toast('Sequência recuperada com escudo', 'good');
  },
  'focus-start': (el) => {
    const minutes = Number(el.dataset.min);
    act((s) => { s.focusTimer = { startedAt: Date.now(), minutes, area: 'estudos' }; });
  },
  'focus-stop': () => finishFocus(false),
  'focus-cancel': () => {
    if (confirm('Cancelar a sessão sem salvar?')) act((s) => { s.focusTimer = null; });
  },
};

export function finishFocus(completed) {
  act((s) => {
    const t = s.focusTimer;
    if (!t) return;
    const elapsed = completed ? t.minutes : Math.floor((Date.now() - t.startedAt) / 60000);
    s.focusTimer = null;
    if (elapsed < 1) return;
    const id = uid();
    s.focusLog.push({ id, date: todayKey(), minutes: elapsed, area: t.area });
    grantXp(s, { base: elapsed * XP.focusPerMin, label: `Foco: ${elapsed} min`, kind: 'focus', refId: `focus:${id}` });
  }, { label: 'Sessão de foco' });
}

export function tickTimer(s) {
  const el = document.querySelector('[data-timer]');
  if (!s.focusTimer) return;
  const left = focusRemaining(s.focusTimer);
  if (el) el.textContent = fmtClock(left);
  if (left <= 0) {
    finishFocus(true);
    try { new Notification('Foco', { body: 'Sessão de foco concluída.' }); } catch { /* sem permissão */ }
  }
}

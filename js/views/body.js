// Corpo: saldo calórico do dia, refeições, atividades e evolução do peso.
import { getState, todayKey, addDays, formatDay, uid } from '../store.js';
import { grantXp, revokeXp } from '../game.js';
import { esc, icon, ring, bar, empty, openForm, rerender, toast } from '../ui.js';
import { act } from '../core.js';
import {
  ACTIVITY_LEVELS, GOALS, MEALS, bmi, bodyReady, compareWeights, dayBalance, dayIntake, etaToTarget,
  movingAverage, periodBalance, sessionKcal, sortedWeights, weightOn,
} from '../health.js';
import { openFoodPicker } from '../food-picker.js';

export const WEIGHT_XP = 5;

let tab = 'dia';
let date = todayKey();
let fromDate = '';
let toDate = '';

const n0 = (v) => Math.round(v).toLocaleString('pt-BR');
const n1 = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const signed = (v, fmt = n1) => `${v > 0 ? '+' : ''}${fmt(v)}`;

function dayNav() {
  const today = todayKey();
  const label = date === today ? 'Hoje' : formatDay(date, { weekday: 'short', day: '2-digit', month: 'short' });
  return `<div class="day-nav"><button class="icon-btn" data-act="body-day" data-d="-1" aria-label="Dia anterior">${icon('left')}</button>
    <strong>${esc(label)}</strong>
    <button class="icon-btn" data-act="body-day" data-d="1" aria-label="Próximo dia" ${date >= today ? 'disabled' : ''}>${icon('right')}</button></div>`;
}

function balanceLine(b) {
  if (!b.intake.items.length) return 'Registre o que comeu para ver o saldo do dia.';
  if (b.balance === 0) return 'Comeu exatamente o que gastou.';
  const word = b.balance < 0 ? 'a menos' : 'a mais';
  return `Saldo de ${signed(b.balance, n0)} kcal: cerca de ${n0(b.fatGrams)} g de gordura ${word} no corpo.`;
}

function hero(b) {
  const over = b.left < 0;
  return `<section class="hero body-hero">
    ${ring(b.intake.kcal / b.target, 148, 11, `<span class="ring-num">${esc(n0(Math.abs(b.left)))}</span><span class="ring-lbl">kcal ${over ? 'acima' : 'restantes'}</span>`)}
    <div class="burn">
      <div><span>Basal do corpo</span><strong>${esc(n0(b.basal))}</strong></div>
      <div><span>Rotina</span><strong>${esc(n0(b.routine))}</strong></div>
      <div><span>Treino</span><strong>${esc(n0(b.exercise))}</strong></div>
      <div class="sum"><span>Gasto previsto</span><strong>${esc(n0(b.burn))}</strong></div>
      <div><span>Comeu</span><strong>${esc(n0(b.intake.kcal))}</strong></div>
      <div class="sum"><span>Saldo</span><strong>${esc(signed(b.balance, n0))}</strong></div>
    </div>
    <p class="body-note">${esc(balanceLine(b))}</p>
    <div class="macros">${[['Proteína', 'p'], ['Carboidrato', 'c'], ['Gordura', 'f']].map(([l, k]) => `
      <div><div class="daily-head"><span>${l}</span><strong>${esc(b.intake[k])} / ${esc(b.macros[k])} g</strong></div>${bar(b.intake[k] / Math.max(1, b.macros[k]))}</div>`).join('')}</div>
  </section>`;
}

function meals(s) {
  const { items } = dayIntake(s, date);
  return Object.entries(MEALS).map(([key, label]) => {
    const list = items.filter((f) => f.meal === key);
    const kcal = list.reduce((a, f) => a + f.kcal, 0);
    return `<section class="meal"><div class="block-head"><h2>${esc(label)}</h2><span class="muted small">${esc(n0(kcal))} kcal</span>
        <button class="link" data-act="food-add" data-meal="${esc(key)}">${icon('plus')} adicionar</button></div>
      ${list.length ? `<ul class="food-items">${list.map((f) => `<li><span class="row-main"><span class="row-title">${esc(f.name)}</span><span class="muted small">${esc(n0(f.grams))} g · P ${esc(f.p)} · C ${esc(f.c)} · G ${esc(f.f)}</span></span>
        <strong>${esc(n0(f.kcal))}</strong><button class="icon-btn" data-act="food-del" data-id="${esc(f.id)}" aria-label="Remover ${esc(f.name)}">${icon('x')}</button></li>`).join('')}</ul>` : ''}
    </section>`;
  }).join('');
}

function activities(s) {
  const kg = weightOn(s, date);
  const list = s.sessions.filter((x) => x.date === date);
  return `<section class="block"><div class="block-head"><h2>Atividades</h2>
      ${date === todayKey() ? `<button class="link" data-act="cardio-new">${icon('plus')} registrar</button>` : ''}<a class="link" href="#/treinos">treinos</a></div>
    ${list.length ? `<ul class="feed">${list.map((x) => `<li><span>${esc(x.name)} · ${esc(x.minutes)} min</span><strong>${esc(n0(sessionKcal(x, kg)))} kcal</strong></li>`).join('')}</ul>`
    : '<p class="muted small">Nenhum treino neste dia. O gasto do treino entra sozinho no saldo.</p>'}</section>`;
}

function week(s) {
  const p = periodBalance(s, date);
  const peak = Math.max(1, ...p.list.flatMap((d) => [d.eaten, d.burn]));
  return `<section class="block"><div class="block-head"><h2>Últimos 7 dias</h2><span class="muted small">${esc(p.logged)} ${p.logged === 1 ? 'dia registrado' : 'dias registrados'}</span></div>
    <div class="week-bars">${p.list.map((d) => `<div class="wb ${d.logged ? '' : 'off'}" title="${esc(formatDay(d.date))}: ${esc(n0(d.eaten))} de ${esc(n0(d.burn))} kcal">
      <i style="height:${Math.round((d.burn / peak) * 100)}%"></i><b style="height:${Math.round((d.eaten / peak) * 100)}%"></b>
      <span>${esc(formatDay(d.date, { weekday: 'narrow' }))}</span></div>`).join('')}</div>
    ${p.logged ? `<p class="muted small week-note">Saldo somado: ${esc(signed(p.total, n0))} kcal, cerca de ${esc(signed(p.kg, (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })))} kg.</p>` : ''}</section>`;
}

function dayTab(s) {
  if (!bodyReady(s)) {
    return `${empty('Informe seus dados e seu peso para calcular quanto seu corpo gasta por dia.', '<button class="btn btn-sm btn-primary" data-act="body-setup">Configurar meu corpo</button>')}`;
  }
  const b = dayBalance(s, date);
  return `${dayNav()}${hero(b)}<div class="grid-2"><div>${meals(s)}</div><div>${activities(s)}${week(s)}</div></div>
    <p class="muted small disclaimer">Gasto por Mifflin-St Jeor e MET. São estimativas, e a tendência do peso é o que confirma o resultado. Alimentos: tabela TACO (UNICAMP), por 100 g.</p>`;
}

function chart(list) {
  if (list.length < 2) return '<p class="muted small">Registre pelo menos dois pesos para ver o gráfico.</p>';
  const W = 640;
  const H = 220;
  const pad = 30;
  const avg = movingAverage(list);
  const values = list.map((w) => w.kg);
  const min = Math.min(...values) - 0.5;
  const max = Math.max(...values) + 0.5;
  const x = (i) => pad + (i * (W - pad * 2)) / (list.length - 1);
  const y = (v) => H - pad - ((v - min) * (H - pad * 2)) / (max - min);
  const line = (arr) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução do peso">
    <text x="${pad}" y="16">${esc(n1(max))} kg</text><text x="${pad}" y="${H - 8}">${esc(n1(min))} kg</text>
    <path class="chart-raw" d="${line(values)}"/><path class="chart-avg" d="${line(avg)}"/>
    ${list.map((w, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(w.kg).toFixed(1)}" r="3"><title>${esc(formatDay(w.date))}: ${esc(n1(w.kg))} kg</title></circle>`).join('')}
  </svg><p class="muted small">Linha forte: média dos últimos 7 registros. Ela ignora as oscilações de água do dia a dia.</p>`;
}

function compare(s, list) {
  if (list.length < 2) return '';
  const from = list.some((w) => w.date === fromDate) ? fromDate : list[0].date;
  const to = list.some((w) => w.date === toDate) ? toDate : list.at(-1).date;
  const c = compareWeights(s, from, to);
  const options = (sel) => list.map((w) => `<option value="${esc(w.date)}" ${w.date === sel ? 'selected' : ''}>${esc(formatDay(w.date, { day: '2-digit', month: 'short', year: 'numeric' }))} · ${esc(n1(w.kg))} kg</option>`).join('');
  return `<section class="block"><div class="block-head"><h2>Comparar datas</h2></div>
    <div class="compare"><label>De<select data-input="w-from">${options(from)}</select></label>
      <label>Até<select data-input="w-to">${options(to)}</select></label></div>
    <div class="kpis"><div><strong>${esc(signed(c.diff))} kg</strong><span>em ${esc(c.days)} dias</span></div>
      <div><strong>${esc(signed(c.pct))}%</strong><span>do peso inicial</span></div>
      <div><strong>${esc(signed(c.perWeek))} kg</strong><span>por semana</span></div></div></section>`;
}

function weightTab(s) {
  const list = sortedWeights(s);
  if (!list.length) return empty('Registre seu peso de hoje para começar a comparar.', '<button class="btn btn-sm btn-primary" data-act="weight-new">Registrar peso</button>');
  const last = list.at(-1);
  const eta = etaToTarget(s);
  const target = s.body.targetWeight;
  return `<div class="kpis"><div><strong>${esc(n1(last.kg))}</strong><span>kg atuais</span></div>
      <div><strong>${esc(signed(last.kg - list[0].kg))}</strong><span>kg desde o início</span></div>
      <div><strong>${esc(s.body.height ? n1(bmi(last.kg, s.body.height)) : '--')}</strong><span>IMC</span></div></div>
    ${target ? `<div class="banner">${icon('target')}<div><strong>Alvo: ${esc(n1(target))} kg.</strong> ${eta ? `No ritmo atual, chega em ${esc(formatDay(eta.date, { day: '2-digit', month: 'short', year: 'numeric' }))}.` : 'Registre por mais tempo para prever a data.'}</div></div>` : ''}
    <section class="block"><div class="block-head"><h2>Evolução</h2></div>${chart(list)}</section>
    ${compare(s, list)}
    <section class="block"><div class="block-head"><h2>Registros</h2></div>
    <ul class="feed history">${[...list].reverse().slice(0, 30).map((w) => `<li><span><strong>${esc(n1(w.kg))} kg</strong><small>${esc(formatDay(w.date, { day: '2-digit', month: 'short', year: 'numeric' }))}${w.waist ? ` · cintura ${esc(n1(w.waist))} cm` : ''}</small></span>
      <button class="icon-btn" data-act="weight-del" data-id="${esc(w.id)}" aria-label="Excluir registro">${icon('trash')}</button></li>`).join('')}</ul></section>`;
}

export function render(s) {
  return `<header class="page-head"><div><p class="eyebrow">Corpo</p><h1>Calorias e peso</h1></div>
      <div class="row gap"><button class="btn" data-act="body-setup">${icon('user')} Meus dados</button>
      <button class="btn btn-primary" data-act="weight-new">${icon('plus')} Peso</button></div></header>
    <div class="tabs"><button class="${tab === 'dia' ? 'on' : ''}" data-act="body-tab" data-t="dia">Calorias</button>
      <button class="${tab === 'peso' ? 'on' : ''}" data-act="body-tab" data-t="peso">Peso</button></div>
    ${tab === 'dia' ? dayTab(s) : weightTab(s)}`;
}

function openBodyForm() {
  const b = getState().body;
  openForm({
    title: 'Meus dados',
    fields: [
      { name: 'sex', label: 'Sexo biológico', type: 'select', value: b.sex, required: true, hint: 'Usado apenas na fórmula de gasto basal.',
        options: [{ value: '', label: 'Selecione' }, { value: 'm', label: 'Masculino' }, { value: 'f', label: 'Feminino' }] },
      { name: 'birth', label: 'Data de nascimento', type: 'date', value: b.birth, required: true },
      { name: 'height', label: 'Altura em cm', type: 'number', min: 100, value: b.height || '', required: true },
      { name: 'weight', label: 'Peso atual em kg', type: 'number', min: 30, step: 0.1, value: weightOn(getState()) || '', required: true },
      { name: 'activity', label: 'Sua rotina fora do treino', type: 'select', value: b.activity, options: ACTIVITY_LEVELS,
        hint: 'Não conte o treino aqui: ele entra separado no saldo.' },
      { name: 'goal', label: 'Objetivo', type: 'select', value: b.goal,
        options: Object.entries(GOALS).map(([value, g]) => ({ value, label: `${g.label} (${g.delta > 0 ? '+' : ''}${g.delta} kcal)` })) },
      { name: 'targetWeight', label: 'Peso-alvo em kg (opcional)', type: 'number', min: 0, step: 0.1, value: b.targetWeight || '' },
    ],
    onSubmit: (v) => {
      if (v.height < 100 || v.weight < 30) { toast('Confira altura e peso', 'warn'); return false; }
      act((s) => {
        s.body = { sex: v.sex, birth: v.birth, height: v.height, activity: Number(v.activity), goal: v.goal, targetWeight: v.targetWeight };
        if (weightOn(s) !== v.weight) saveWeight(s, todayKey(), v.weight);
      }, { label: 'Peso registrado' });
      return true;
    },
  });
}

function saveWeight(s, day, kg, waist = 0) {
  const old = s.weights.find((w) => w.date === day);
  s.weights = s.weights.filter((w) => w.date !== day);
  s.weights.push({ id: old?.id || uid(), date: day, kg, waist });
  const ref = `weight:${day}`;
  if (day === todayKey() && !s.xpLog.some((e) => e.refId === ref)) grantXp(s, { base: WEIGHT_XP, label: 'Peso registrado', kind: 'weight', refId: ref });
}

function openWeightForm() {
  const s = getState();
  openForm({
    title: 'Registrar peso',
    fields: [
      { name: 'date', label: 'Data', type: 'date', value: todayKey(), required: true },
      { name: 'kg', label: 'Peso em kg', type: 'number', min: 30, step: 0.1, value: weightOn(s) || '', required: true, hint: 'Compare melhor pesando em jejum, sempre no mesmo horário.' },
      { name: 'waist', label: 'Cintura em cm (opcional)', type: 'number', min: 0, step: 0.5 },
    ],
    onSubmit: (v) => {
      if (v.kg < 30 || v.date > todayKey()) { toast('Confira a data e o peso', 'warn'); return false; }
      act((d) => { saveWeight(d, v.date, v.kg, v.waist); }, { label: 'Peso registrado' });
      return true;
    },
  });
}

export const actions = {
  'body-tab': (el) => { tab = el.dataset.t; rerender(); },
  'body-day': (el) => {
    const next = addDays(date, Number(el.dataset.d));
    if (next <= todayKey()) { date = next; rerender(); }
  },
  'body-setup': () => openBodyForm(),
  'weight-new': () => openWeightForm(),
  'weight-del': (el) => {
    if (!confirm('Excluir este registro de peso?')) return;
    act((s) => {
      const w = s.weights.find((x) => x.id === el.dataset.id);
      s.weights = s.weights.filter((x) => x.id !== el.dataset.id);
      if (w) revokeXp(s, `weight:${w.date}`);
    });
  },
  'food-add': (el) => openFoodPicker(el.dataset.meal || currentMeal(), date),
  'food-del': (el) => act((s) => {
    const f = s.foodLog.find((x) => x.id === el.dataset.id);
    s.foodLog = s.foodLog.filter((x) => x.id !== el.dataset.id);
    if (f && !s.foodLog.some((x) => x.date === f.date && x.meal === f.meal)) revokeXp(s, `meal:${f.date}:${f.meal}`);
  }),
};

export const inputs = {
  'w-from': (el) => { fromDate = el.value; rerender(); },
  'w-to': (el) => { toDate = el.value; rerender(); },
};

function currentMeal() {
  const h = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date()));
  if (h < 11) return 'cafe';
  if (h < 15) return 'almoco';
  if (h < 18) return 'lanche';
  return 'jantar';
}


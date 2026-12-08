// Seletor de alimentos: base TACO offline, recentes, cadastro próprio e porção em gramas.
import { getState, uid, todayKey } from './store.js';
import { grantXp } from './game.js';
import { esc, icon, openModal, closeModal, openForm, toast } from './ui.js';
import { act } from './core.js';
import { MEALS, normalize, portion, searchFoods } from './health.js';

export const MEAL_XP = 3;
const QUICK_GRAMS = [50, 100, 150, 200, 300];

let cache = null;

export function loadFoods() {
  if (!cache) {
    cache = fetch('data/foods.json')
      .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
      .then((data) => data.foods.map(([name, kcal, p, c, f, cat]) => ({ name, kcal, p, c, f, cat: data.cats[cat], norm: normalize(name) })))
      .catch((err) => { cache = null; throw err; });
  }
  return cache;
}

function recentFoods(s) {
  const seen = new Map();
  for (const item of [...s.foodLog].reverse()) {
    if (!seen.has(item.name) && item.per100) seen.set(item.name, { name: item.name, ...item.per100, lastGrams: item.grams });
  }
  return [...seen.values()].slice(0, 12);
}

const row = (food, i) => `<li><button class="food-row" data-food="${i}"><span class="row-main"><span class="row-title">${esc(food.name)}</span>
  <span class="muted small">P ${esc(food.p)} · C ${esc(food.c)} · G ${esc(food.f)}</span></span><strong>${esc(food.kcal)}<small> kcal/100 g</small></strong></button></li>`;

function addFood(food, grams, meal, date) {
  act((s) => {
    const amount = portion(food, grams);
    s.foodLog.push({
      id: uid(), date, meal, name: food.name, grams, ...amount,
      per100: { kcal: food.kcal, p: food.p, c: food.c, f: food.f },
    });
    const ref = `meal:${date}:${meal}`;
    if (date === todayKey() && !s.xpLog.some((e) => e.refId === ref)) {
      grantXp(s, { base: MEAL_XP, label: `Refeição registrada: ${MEALS[meal]}`, kind: 'food', refId: ref });
    }
  }, { label: 'Alimentação' });
}

function openPortion(food, meal, date) {
  const start = food.lastGrams || 100;
  openModal(food.name, `<div class="form">
    <div class="portion-preview" data-preview></div>
    <div class="field"><label for="grams">Quantidade em gramas</label>
      <input id="grams" type="number" inputmode="decimal" min="1" step="1" value="${esc(start)}"></div>
    <div class="chips">${QUICK_GRAMS.map((g) => `<button type="button" class="chip-btn" data-g="${g}">${g} g</button>`).join('')}</div>
    <button class="btn btn-primary btn-block" data-add>${icon('plus')} Adicionar em ${esc(MEALS[meal])}</button></div>`, {
    onMount(sheet) {
      const input = sheet.querySelector('#grams');
      const preview = sheet.querySelector('[data-preview]');
      const paint = () => {
        const a = portion(food, Number(input.value) || 0);
        preview.innerHTML = `<strong>${esc(a.kcal)} kcal</strong><span>P ${esc(a.p)} g · C ${esc(a.c)} g · G ${esc(a.f)} g</span>`;
      };
      paint();
      input.addEventListener('input', paint);
      sheet.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.g; paint(); }));
      sheet.querySelector('[data-add]').addEventListener('click', () => {
        const grams = Number(input.value);
        if (!(grams > 0)) { toast('Informe a quantidade em gramas', 'warn'); return; }
        closeModal();
        addFood(food, grams, meal, date);
      });
    },
  });
}

function openCustomFood(meal, date, name = '') {
  openForm({
    title: 'Cadastrar alimento',
    fields: [
      { name: 'name', label: 'Nome', required: true, value: name, placeholder: 'Ex.: Marmita da empresa' },
      { name: 'kcal', label: 'Calorias em 100 g', type: 'number', step: 1, required: true },
      { name: 'p', label: 'Proteína em 100 g', type: 'number', step: 0.1 },
      { name: 'c', label: 'Carboidrato em 100 g', type: 'number', step: 0.1 },
      { name: 'f', label: 'Gordura em 100 g', type: 'number', step: 0.1, hint: 'Use os valores da tabela nutricional do rótulo.' },
    ],
    submitLabel: 'Salvar e continuar',
    onSubmit: (v) => {
      const food = { id: uid(), name: v.name, kcal: v.kcal, p: v.p, c: v.c, f: v.f };
      act((s) => { s.customFoods.push(food); });
      setTimeout(() => openPortion(food, meal, date), 0);
      return true;
    },
  });
}

export function openFoodPicker(meal = 'almoco', date = todayKey()) {
  const s = getState();
  let shown = [...s.customFoods, ...recentFoods(s)];
  openModal(`Adicionar em ${MEALS[meal]}`, `<label class="search">${icon('search')}<input id="food-q" type="search" placeholder="Busque: arroz, frango, banana" autocomplete="off" aria-label="Buscar alimento"></label>
    <p class="muted small" data-hint>${shown.length ? 'Recentes e cadastrados' : 'Base TACO com mais de 600 alimentos brasileiros.'}</p>
    <ul class="food-list" data-list>${shown.map(row).join('')}</ul>
    <button class="btn btn-block" data-custom>${icon('plus')} Cadastrar alimento próprio</button>`, {
    async onMount(sheet) {
      const input = sheet.querySelector('#food-q');
      const list = sheet.querySelector('[data-list]');
      const hint = sheet.querySelector('[data-hint]');
      input.focus();
      list.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-food]');
        if (btn) openPortion(shown[Number(btn.dataset.food)], meal, date);
      });
      sheet.querySelector('[data-custom]').addEventListener('click', () => openCustomFood(meal, date, input.value.trim()));
      let foods = [];
      try {
        foods = await loadFoods();
      } catch (err) {
        console.error('Base de alimentos indisponível', err);
        hint.textContent = 'Base indisponível agora. Conecte-se uma vez para baixar, ou cadastre o alimento.';
      }
      input.addEventListener('input', () => {
        const q = input.value.trim();
        shown = q ? searchFoods([...s.customFoods, ...foods], q) : [...s.customFoods, ...recentFoods(s)];
        hint.textContent = q ? `${shown.length} resultados · valores por 100 g` : 'Recentes e cadastrados';
        list.innerHTML = shown.map(row).join('');
      });
    },
  });
}

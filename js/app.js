// Entrada do app: rotas por hash, navegação, ações delegadas, timer, PWA.
import { load, subscribe, getState, todayKey } from './store.js';
import { reconcile, totalXp, levelInfo, streakInfo, dayXp } from './game.js';
import { icon, openModal, closeModal, toast, esc, ring } from './ui.js';
import { update } from './store.js';
import * as today from './views/today.js';
import * as tasks from './views/tasks.js';
import * as habits from './views/habits.js';
import * as goals from './views/goals.js';
import * as library from './views/library.js';
import * as training from './views/training.js';
import * as notes from './views/notes.js';
import * as profile from './views/profile.js';
import * as study from './views/study.js';
import * as body from './views/body.js';

const ROUTES = {
  hoje: { view: today, label: 'Hoje', icon: 'home' },
  tarefas: { view: tasks, label: 'Tarefas', icon: 'list' },
  habitos: { view: habits, label: 'Hábitos', icon: 'check' },
  estudos: { view: study, label: 'Estudos', icon: 'brain' },
  corpo: { view: body, label: 'Corpo', icon: 'flame' },
  treinos: { view: training, label: 'Treinos', icon: 'dumbbell' },
  metas: { view: goals, label: 'Metas', icon: 'target' },
  biblioteca: { view: library, label: 'Biblioteca', icon: 'book' },
  notas: { view: notes, label: 'Anotações', icon: 'note' },
  perfil: { view: profile, label: 'Perfil', icon: 'user' },
};
const MOBILE_NAV = ['hoje', 'tarefas', 'estudos', 'corpo'];

const ACTIONS = Object.assign({}, ...Object.values(ROUTES).map((r) => r.view.actions || {}));
const INPUTS = Object.assign({}, ...Object.values(ROUTES).map((r) => r.view.inputs || {}));
const LIVE = Object.assign({}, ...Object.values(ROUTES).map((r) => r.view.live || {}));

const currentRoute = () => {
  const key = location.hash.replace('#/', '');
  return ROUTES[key] ? key : 'hoje';
};

function renderNav(s) {
  const route = currentRoute();
  const lvl = levelInfo(totalXp(s));
  const st = streakInfo(s);
  document.getElementById('sidebar').innerHTML = `
    <a class="brand" href="#/hoje"><img src="icons/icon-192.png" alt="" width="36" height="36"><span><strong>Foco</strong></span></a>
    <div class="side-level"><div><span class="muted small">Nível ${esc(lvl.level)}</span><strong>${esc(lvl.title)}</strong></div>
      <span class="streak-chip ${st.todayDone ? 'lit' : ''}">${icon('bolt')} ${esc(st.current)}</span></div>
    <nav>${Object.entries(ROUTES).map(([k, r]) => `<a href="#/${k}" class="${k === route ? 'on' : ''}">${icon(r.icon)}<span>${r.label}</span></a>`).join('')}</nav>
    <button class="btn btn-primary btn-block" data-act="quick-add">${icon('plus')} Registrar</button>`;
  document.getElementById('topbar').innerHTML = `
    <a class="brand" href="#/hoje"><img src="icons/icon-192.png" alt="" width="32" height="32"><span><strong>Foco</strong></span></a>
    <span class="spacer"></span>
    <span class="streak-chip ${st.todayDone ? 'lit' : ''}">${icon('bolt')} ${esc(st.current)}</span>
    <a class="level-chip" href="#/perfil" aria-label="Nível ${esc(lvl.level)}">${ring(lvl.pct, 34, 3, `<strong>${esc(lvl.level)}</strong>`)}</a>`;
  const moreOn = !MOBILE_NAV.includes(route);
  document.getElementById('tabbar').innerHTML = `
    ${MOBILE_NAV.slice(0, 2).map((k) => tabLink(k, route)).join('')}
    <button class="fab" data-act="quick-add" aria-label="Registrar">${icon('plus')}</button>
    ${MOBILE_NAV.slice(2).map((k) => tabLink(k, route)).join('')}
    <button class="${moreOn ? 'on' : ''}" data-act="more">${icon('more')}<span>Mais</span></button>`;
}

const tabLink = (k, route) => `<a href="#/${k}" class="${k === route ? 'on' : ''}">${icon(ROUTES[k].icon)}<span>${ROUTES[k].label}</span></a>`;

let shownRoute = null;

function render() {
  const s = getState();
  renderNav(s);
  const view = document.getElementById('view');
  const route = currentRoute();
  // A animação de entrada roda só ao trocar de tela, nunca ao marcar um item.
  view.classList.toggle('enter', route !== shownRoute);
  shownRoute = route;
  view.innerHTML = ROUTES[route].view.render(s);
  document.title = `${ROUTES[currentRoute()].label} · Foco`;
}

function quickAdd() {
  const items = [
    ['food-add', 'flame', 'Comida', 'corpo'], ['weight-new', 'target', 'Peso', 'corpo'],
    ['study-quick', 'brain', 'Estudar', 'estudos'], ['cardio-new', 'dumbbell', 'Cardio', 'corpo'],
    ['task-new', 'list', 'Tarefa', 'tarefas'], ['habit-new', 'check', 'Hábito', 'habitos'],
    ['focus-start', 'timer', 'Foco 25 min', 'hoje'], ['lesson-pick', 'book', 'Aula assistida', 'biblioteca'],
    ['book-new', 'library', 'Livro', 'biblioteca'], ['note-new', 'note', 'Anotação', 'notas'],
    ['goal-new', 'flag', 'Meta', 'metas'],
  ];
  openModal('Registrar', `<div class="quick-grid">${items.map(([a, ic, l, r]) =>
    `<button class="quick" data-quick="${a}" data-route="${r}">${icon(ic)}<span>${l}</span></button>`).join('')}</div>`, {
    onMount(sheet) {
      sheet.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => {
        closeModal();
        const a = b.dataset.quick;
        if (a === 'lesson-pick') { location.hash = '#/biblioteca'; return; }
        if (location.hash !== `#/${b.dataset.route}` && a !== 'focus-start') location.hash = `#/${b.dataset.route}`;
        const fake = document.createElement('button');
        fake.dataset.min = '25';
        setTimeout(() => ACTIONS[a]?.(fake), 30);
      }));
    },
  });
}

function moreMenu() {
  const keys = Object.keys(ROUTES).filter((k) => !MOBILE_NAV.includes(k));
  openModal('Mais', `<nav class="more-list">${keys.map((k) =>
    `<a href="#/${k}" data-close>${icon(ROUTES[k].icon)}<span>${ROUTES[k].label}</span></a>`).join('')}</nav>`, {
    onMount(sheet) { sheet.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeModal)); },
  });
}

// Destaca só o item tocado, já que a tela é redesenhada a cada ação.
function popPressed(name, el) {
  const key = el.dataset.id ? `[data-id="${esc(CSS.escape(el.dataset.id))}"]` : el.dataset.e ? `[data-e="${el.dataset.e}"][data-s="${el.dataset.s}"]` : '';
  if (key) document.querySelector(`[data-act="${name}"]${key}`)?.classList.add('pop');
}

function bindEvents() {
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const name = el.dataset.act;
    if (name === 'quick-add') return quickAdd();
    if (name === 'more') return moreMenu();
    const fn = ACTIONS[name];
    if (fn) {
      ev.preventDefault();
      fn(el, ev);
      popPressed(name, el);
    }
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target.closest('[data-input]');
    if (el && INPUTS[el.dataset.input]) INPUTS[el.dataset.input](el);
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target.closest('[data-live]');
    if (el && LIVE[el.dataset.live]) LIVE[el.dataset.live](el);
  });
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  window.addEventListener('foco:render', render);
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeModal(); });
}

// Virou o dia com o app aberto (ou voltou de segundo plano): reconcilia e redesenha.
let lastDay = todayKey();
function onTick() {
  const s = getState();
  today.tickTimer(s);
  study.tickStudy(s);
  training.tickHome(s);
  if (todayKey() !== lastDay) {
    lastDay = todayKey();
    update((d) => { reconcile(d); return d; });
  }
}

function setupPwa() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch((err) => console.error('SW falhou', err));
  }
  let deferred = null;
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    deferred = ev;
    if (localStorage.getItem('foco:install-dismissed')) return;
    const bar = document.createElement('div');
    bar.className = 'install';
    bar.innerHTML = `<span>Instale o Foco na tela inicial</span><button class="btn btn-sm btn-primary">Instalar</button><button class="icon-btn" aria-label="Agora não">${icon('x')}</button>`;
    document.body.appendChild(bar);
    bar.querySelector('.btn').addEventListener('click', async () => { bar.remove(); deferred.prompt(); });
    bar.querySelector('.icon-btn').addEventListener('click', () => {
      bar.remove();
      localStorage.setItem('foco:install-dismissed', '1');
    });
  });
}

function boot() {
  load();
  update((d) => { reconcile(d); return d; });
  subscribe((s, { saved }) => {
    if (!saved) toast('Armazenamento cheio: faça um backup e limpe dados antigos.', 'warn');
    render();
  });
  bindEvents();
  render();
  setInterval(onTick, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) onTick(); });
  setupPwa();
  if ('Notification' in window && Notification.permission === 'default') {
    document.addEventListener('click', function ask(ev) {
      if (ev.target.closest('[data-act="focus-start"]')) { Notification.requestPermission(); document.removeEventListener('click', ask); }
    });
  }
  if (dayXp(getState(), todayKey()) === 0 && !getState().profile.onboarded) {
    update((d) => { d.profile.onboarded = true; return d; });
    openModal('Bem-vindo ao Foco', `<div class="levelup">
      <div class="levelup-badge">${icon('bolt')}<strong>1</strong></div>
      <h3>Seu sistema de constância</h3>
      <p>Marque hábitos, estude em blocos guiados, registre comida, peso e treinos. Tudo vira XP. Bata a meta mínima diária para manter a sequência e aumentar o bônus.</p>
      <p class="muted small">Seus dados ficam salvos neste aparelho. Defina seu nome em Perfil &gt; Ajustes e use Perfil &gt; Seus dados para levar a outro aparelho.</p>
      <button class="btn btn-primary" data-close>Começar</button></div>`, {
      onMount(sheet) { sheet.querySelector('.btn').addEventListener('click', closeModal); },
    });
  }
}

boot();

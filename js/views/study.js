// Estudos: matérias, tópicos, bloco guiado, questões e revisão espaçada.
import { getState, todayKey, formatDay, uid, diffDays } from '../store.js';
import { grantXp } from '../game.js';
import { esc, icon, bar, ring, empty, openForm, openModal, closeModal, rerender, toast, haptic } from '../ui.js';
import { act } from '../core.js';
import {
  BLOCKS, INTERVALS, buildPlan, phaseAt, applyResult, dueTopics, nextBlock, studyWeek, mastery, topicAccuracy,
} from '../study.js';

export const STUDY_XP = { perMinute: 1, perQuestion: 1, highAccuracy: 10 };

let tab = 'hoje';
let lastPhase = -1;
let resultOpen = false;
let autoEnded = false;

const pct = (n) => (n === null || n === undefined ? 'sem dados' : `${Math.round(n * 100)}%`);
const clock = (ms) => {
  const t = Math.ceil(ms / 1000);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
const subjectName = (s, id) => s.subjects.find((x) => x.id === id)?.name || 'Sem matéria';
const elapsed = (a) => Date.now() - a.startedAt + (a.offsetMs || 0);

function reviewLabel(t, today) {
  if (!t.studied) return 'Ainda não estudado';
  const d = diffDays(today, t.nextReview);
  if (d < 0) return `Revisão atrasada ${-d} ${-d === 1 ? 'dia' : 'dias'}`;
  if (d === 0) return 'Revisar hoje';
  return `Revisar em ${formatDay(t.nextReview)}`;
}

function nextCard(s) {
  const next = nextBlock(s);
  if (!next) return '';
  const plan = buildPlan(50, next.kind);
  return `<section class="hero study-next">
    <div><p class="eyebrow">${esc(next.reason)}</p>
      <h2 class="hero-title">${esc(next.topic.name)}</h2>
      <p class="muted">${esc(subjectName(s, next.topic.subjectId))} · bloco de 50 min com ${esc(plan.questions)} questões</p></div>
    <button class="btn btn-primary" data-act="study-pick" data-id="${esc(next.topic.id)}" data-kind="${esc(next.kind)}">${icon('play')} Começar agora</button>
  </section>`;
}

function topicRow(s, t, today) {
  const late = t.studied && t.nextReview <= today;
  return `<li class="card topic">
    <div class="card-top"><span class="tag ${late ? 'late' : ''}">${icon('calendar')}${esc(reviewLabel(t, today))}</span>
      <button class="icon-btn" data-act="topic-edit" data-id="${esc(t.id)}" aria-label="Editar tópico">${icon('edit')}</button></div>
    <h3>${esc(t.name)}</h3>
    <p class="muted small">${esc(subjectName(s, t.subjectId))} · acerto ${esc(pct(topicAccuracy(t)))} · ${esc(t.questions || 0)} questões</p>
    <div class="mastery"><span class="small muted">Domínio</span>${bar(mastery(t))}</div>
    <div class="row gap"><button class="btn btn-sm btn-primary grow" data-act="study-pick" data-id="${esc(t.id)}" data-kind="${esc(t.studied ? 'revisao' : 'novo')}">${icon('play')} Estudar</button>
      <button class="btn btn-sm" data-act="study-log" data-id="${esc(t.id)}">Registrar questões</button></div></li>`;
}

function todayTab(s) {
  const today = todayKey();
  const due = dueTopics(s, today);
  return `${nextCard(s)}
    <section class="block"><div class="block-head"><h2>Revisões de hoje</h2><span class="muted small">${esc(due.length)}</span></div>
    ${due.length ? `<ul class="cards">${due.map((t) => topicRow(s, t, today)).join('')}</ul>`
    : empty(s.topics.length ? 'Nenhuma revisão vencida. Avance em um tópico novo.' : 'Crie uma matéria e seus tópicos para receber o plano do dia.',
      s.topics.length ? '' : '<button class="btn btn-sm btn-primary" data-act="subject-new">Criar matéria</button>')}</section>`;
}

function subjectsTab(s) {
  const today = todayKey();
  if (!s.subjects.length) return empty('Comece pela matéria. Exemplo: Inglês, AWS, Matemática.', '<button class="btn btn-sm btn-primary" data-act="subject-new">Criar matéria</button>');
  return s.subjects.map((sub) => {
    const topics = s.topics.filter((t) => t.subjectId === sub.id);
    const avg = topics.length ? topics.reduce((a, t) => a + mastery(t), 0) / topics.length : 0;
    return `<section class="block"><div class="block-head"><h2>${esc(sub.name)}</h2>
        <span class="muted small">${esc(Math.round(avg * 100))}% de domínio</span>
        <button class="link" data-act="topic-new" data-id="${esc(sub.id)}">${icon('plus')} tópico</button>
        <button class="icon-btn" data-act="subject-edit" data-id="${esc(sub.id)}" aria-label="Editar matéria">${icon('edit')}</button></div>
      ${topics.length ? `<ul class="cards">${topics.map((t) => topicRow(s, t, today)).join('')}</ul>` : empty('Quebre a matéria em tópicos pequenos: algo que caiba em um bloco.')}</section>`;
  }).join('');
}

function methodTab() {
  const rows = BLOCKS.map((m) => {
    const p = buildPlan(m, 'novo');
    const r = buildPlan(m, 'revisao');
    return `<tr><td><strong>${m} min</strong></td><td>${p.phases.map((x) => `${x.minutes}`).join(' + ')}</td><td>${p.questions}</td><td>${r.questions}</td></tr>`;
  }).join('');
  return `<section class="method">
    <p class="lead">O Foco usa as duas técnicas com maior evidência em aprendizagem: testar a memória e espaçar as revisões. Reler e grifar dão sensação de domínio, mas rendem pouco.</p>
    <ol class="steps">
      <li><strong>Lembre antes de ler.</strong> Tentar recuperar o conteúdo, mesmo errando, prepara o cérebro para reter.</li>
      <li><strong>40% teoria, 60% prática.</strong> Cada bloco termina em questões e correção de erros, sem consulta.</li>
      <li><strong>2 minutos por questão.</strong> O plano calcula quantas questões cabem no seu tempo.</li>
      <li><strong>Revise em intervalos crescentes.</strong> ${INTERVALS.join(', ')} dias. O acerto define o próximo intervalo.</li>
      <li><strong>Alterne matérias.</strong> Trocar de tema entre blocos dá mais trabalho e fixa melhor do que repetir o mesmo assunto.</li>
    </ol>
    <div class="table-wrap"><table><thead><tr><th>Bloco</th><th>Lembrar + teoria + questões + erros</th><th>Questões (novo)</th><th>Questões (revisão)</th></tr></thead><tbody>${rows}</tbody></table></div>
    <ul class="feed rules">
      <li><span>Acerto de 85% ou mais</span><strong>próximo intervalo</strong></li>
      <li><span>Acerto de 60% a 84%</span><strong>repete o intervalo</strong></li>
      <li><span>Acerto abaixo de 60%</span><strong>volta para 1 dia</strong></li>
    </ul>
    <p class="muted small">Base: Dunlosky et al. (2013), Roediger e Karpicke (2006), Cepeda et al. (2008) e Rohrer e Taylor (2007).</p>
  </section>`;
}

function liveSession(s) {
  const a = s.activeStudy;
  const plan = buildPlan(a.minutes, a.kind);
  const now = phaseAt(plan, elapsed(a));
  const phase = plan.phases[now.index];
  const topic = s.topics.find((t) => t.id === a.topicId);
  const total = elapsed(a) / (a.minutes * 60000);
  return `<header class="page-head"><div><p class="eyebrow">Bloco em andamento</p><h1>${esc(topic?.name || 'Estudo')}</h1></div>
      <span class="tag">${a.kind === 'revisao' ? 'Revisão' : 'Conteúdo novo'}</span></header>
    <section class="hero live-study">
      ${ring(total, 148, 10, `<span class="ring-num" data-study-timer>${clock(now.leftMs)}</span><span class="ring-lbl">fase</span>`)}
      <div><p class="eyebrow">Fase ${esc(now.index + 1)} de ${esc(plan.phases.length)}</p><h2 class="hero-title">${esc(phase.label)}</h2><p class="muted">${esc(phase.hint)}</p></div>
    </section>
    <ol class="phases">${plan.phases.map((p, i) => `<li class="${i < now.index ? 'done' : i === now.index ? 'on' : ''}"><span>${esc(p.label)}</span><strong>${esc(p.minutes)} min</strong></li>`).join('')}</ol>
    <p class="muted small">Meta deste bloco: ${esc(plan.questions)} questões.</p>
    <div class="row gap wrap session-actions">
      <button class="btn btn-ghost" data-act="study-cancel">Descartar</button>
      <button class="btn" data-act="study-skip">Próxima fase</button>
      <button class="btn btn-primary grow" data-act="study-end">${icon('check')} Encerrar e lançar questões</button></div>`;
}

export function render(s) {
  if (s.activeStudy) return liveSession(s);
  const w = studyWeek(s);
  const tabs = [['hoje', 'Hoje'], ['materias', 'Matérias'], ['metodo', 'Método']];
  return `<header class="page-head"><div><p class="eyebrow">Mente</p><h1>Estudos</h1></div>
      <button class="btn btn-primary" data-act="subject-new">${icon('plus')} Matéria</button></header>
    <div class="kpis"><div><strong>${esc(w.minutes)}</strong><span>minutos na semana</span></div>
      <div><strong>${esc(w.questions)}</strong><span>questões na semana</span></div>
      <div><strong>${esc(w.accuracy === null ? '--' : pct(w.accuracy))}</strong><span>acerto na semana</span></div></div>
    <div class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="study-tab" data-t="${k}">${l}</button>`).join('')}</div>
    ${tab === 'hoje' ? todayTab(s) : tab === 'materias' ? subjectsTab(s) : methodTab()}`;
}

function openSubjectForm(sub) {
  openForm({
    title: sub ? 'Editar matéria' : 'Nova matéria',
    fields: [{ name: 'name', label: 'Nome', required: true, value: sub?.name, placeholder: 'Ex.: Inglês, AWS, Matemática' }],
    danger: sub ? { label: 'Excluir', confirm: 'Excluir a matéria e os tópicos dela? O histórico de XP continua.', onClick: () => act((s) => {
      s.subjects = s.subjects.filter((x) => x.id !== sub.id);
      s.topics = s.topics.filter((t) => t.subjectId !== sub.id);
    }) } : null,
    onSubmit: (v) => act((s) => {
      if (sub) s.subjects = s.subjects.map((x) => (x.id === sub.id ? { ...x, name: v.name } : x));
      else s.subjects.push({ id: uid(), name: v.name, createdAt: todayKey() });
    }),
  });
}

function openTopicForm(subjectId, topic) {
  openForm({
    title: topic ? 'Editar tópico' : 'Novo tópico',
    fields: [{ name: 'name', label: 'Tópico', required: true, value: topic?.name, placeholder: 'Ex.: Present perfect, IAM, Funções' }],
    danger: topic ? { label: 'Excluir', confirm: 'Excluir este tópico?', onClick: () => act((s) => {
      s.topics = s.topics.filter((t) => t.id !== topic.id);
    }) } : null,
    onSubmit: (v) => act((s) => {
      if (topic) s.topics = s.topics.map((t) => (t.id === topic.id ? { ...t, name: v.name } : t));
      else s.topics.push({ id: uid(), subjectId, name: v.name, stage: 0, studied: false, questions: 0, correct: 0, createdAt: todayKey() });
    }),
  });
}

function saveResult({ topicId, minutes, kind, questions, correct }) {
  const date = todayKey();
  const safeCorrect = Math.min(correct, questions);
  act((s) => {
    const id = uid();
    const topic = s.topics.find((t) => t.id === topicId);
    s.topics = s.topics.map((t) => (t.id === topicId ? applyResult(t, { date, questions, correct: safeCorrect }) : t));
    s.studySessions.push({ id, date, ts: Date.now(), topicId, subjectId: topic?.subjectId, minutes, questions, correct: safeCorrect, kind });
    if (minutes > 0) s.focusLog.push({ id, date, minutes, area: 'estudos' });
    const bonus = questions >= 5 && safeCorrect / questions >= 0.8 ? STUDY_XP.highAccuracy : 0;
    const base = minutes * STUDY_XP.perMinute + questions * STUDY_XP.perQuestion + bonus;
    if (base > 0) grantXp(s, { base, label: `Estudo: ${topic?.name || ''}`, kind: 'study', refId: `study:${id}` });
    s.activeStudy = null;
  }, { label: 'Bloco de estudo' });
  const next = getState().topics.find((t) => t.id === topicId);
  if (next?.nextReview) toast(`Próxima revisão: ${formatDay(next.nextReview)}`, 'good');
}

function openResultForm(defaults) {
  resultOpen = true;
  openForm({
    title: defaults.minutes ? 'Como foi o bloco?' : 'Registrar questões',
    fields: [
      ...(defaults.manual ? [{ name: 'minutes', label: 'Minutos estudados', type: 'number', min: 0, value: 30 }] : []),
      { name: 'questions', label: 'Questões feitas', type: 'number', min: 0, value: defaults.questions, required: true },
      { name: 'correct', label: 'Questões certas', type: 'number', min: 0, value: 0, hint: 'O acerto define quando este tópico volta para revisão.' },
    ],
    submitLabel: 'Salvar resultado',
    onClose: () => { resultOpen = false; },
    onSubmit: (v) => {
      if (v.correct > v.questions) { toast('Os acertos não podem passar do total', 'warn'); return false; }
      saveResult({ ...defaults, minutes: defaults.manual ? v.minutes : defaults.minutes, questions: v.questions, correct: v.correct });
      return true;
    },
  });
}

function pickBlock(topicId, kind) {
  const topic = getState().topics.find((t) => t.id === topicId);
  openModal(`Estudar: ${topic.name}`, `<div class="pick-blocks">${BLOCKS.map((m) => {
    const p = buildPlan(m, kind);
    return `<button class="pick" data-act="study-start" data-id="${esc(topicId)}" data-kind="${esc(kind)}" data-min="${m}">
      <strong>${m} min</strong><span>${p.questions} questões</span></button>`;
  }).join('')}</div><p class="muted small pick-note">${kind === 'revisao' ? 'Revisão: mais questões, quase sem teoria.' : 'Conteúdo novo: teoria curta e questões logo em seguida.'}</p>`);
}

function endBlock() {
  const a = getState().activeStudy;
  if (!a || resultOpen) return;
  const plan = buildPlan(a.minutes, a.kind);
  const minutes = Math.min(a.minutes, Math.max(1, Math.round(elapsed(a) / 60000)));
  openResultForm({ topicId: a.topicId, kind: a.kind, minutes, questions: plan.questions });
}

export const actions = {
  'study-tab': (el) => { tab = el.dataset.t; rerender(); },
  'subject-new': () => openSubjectForm(),
  'subject-edit': (el) => openSubjectForm(getState().subjects.find((x) => x.id === el.dataset.id)),
  'topic-new': (el) => openTopicForm(el.dataset.id),
  'topic-edit': (el) => {
    const t = getState().topics.find((x) => x.id === el.dataset.id);
    openTopicForm(t.subjectId, t);
  },
  'study-pick': (el) => pickBlock(el.dataset.id, el.dataset.kind),
  'study-start': (el) => {
    closeModal();
    lastPhase = -1;
    autoEnded = false;
    act((s) => { s.activeStudy = { topicId: el.dataset.id, kind: el.dataset.kind, minutes: Number(el.dataset.min), startedAt: Date.now(), offsetMs: 0 }; });
    location.hash = '#/estudos';
  },
  'study-skip': () => act((s) => {
    const a = s.activeStudy;
    const now = phaseAt(buildPlan(a.minutes, a.kind), elapsed(a));
    a.offsetMs = (a.offsetMs || 0) + now.leftMs + 1;
  }),
  'study-end': () => endBlock(),
  'study-cancel': () => { if (confirm('Descartar este bloco sem salvar?')) act((s) => { s.activeStudy = null; }); },
  'study-log': (el) => {
    const t = getState().topics.find((x) => x.id === el.dataset.id);
    openResultForm({ topicId: t.id, kind: t.studied ? 'revisao' : 'novo', minutes: 0, questions: 10, manual: true });
  },
  'study-quick': () => {
    const next = nextBlock(getState());
    location.hash = '#/estudos';
    if (next) pickBlock(next.topic.id, next.kind);
    else openSubjectForm();
  },
};

export function tickStudy(s) {
  const a = s.activeStudy;
  if (!a) return;
  const plan = buildPlan(a.minutes, a.kind);
  const now = phaseAt(plan, elapsed(a));
  const el = document.querySelector('[data-study-timer]');
  if (el) el.textContent = clock(now.leftMs);
  if (now.done) {
    if (!autoEnded) { autoEnded = true; haptic([40, 80, 40]); endBlock(); }
    return;
  }
  if (lastPhase !== -1 && now.index !== lastPhase) {
    haptic([30, 60, 30]);
    toast(`Agora: ${plan.phases[now.index].label}`, 'good');
    rerender();
  }
  lastPhase = now.index;
}


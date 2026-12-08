// Treino em casa: lista de rotinas e sessão guiada com cronômetro, sinais sonoros e ritmo.
import { getState, todayKey, uid } from '../store.js';
import { grantXp, XP } from '../game.js';
import { esc, icon, bar, ring, openForm, openModal, closeModal, rerender, toast, haptic } from '../ui.js';
import { act } from '../core.js';
import {
  MIN_SAVE_SECONDS, allRoutines, buildTimeline, completion, findRoutine, nextWork, parseMove,
  routineMinutes, sessionMs, stepAt, suggestRoutine, trainedMs,
} from '../home-workouts.js';

let audio = null;
let beatTimer = null;
let wakeLock = null;
let lockPending = false;
let lockFailed = false;
let lastStep = -1;
let lastCount = -1;
let finishing = false;

const secs = (ms) => String(Math.ceil(ms / 1000));

function tone(freq, ms = 90, volume = 0.12) {
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = freq;
  gain.gain.value = volume;
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + ms / 1000);
}

function startAudio() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
  } catch (err) {
    console.error('Áudio indisponível', err);
  }
}

function stopBeat() {
  clearInterval(beatTimer);
  beatTimer = null;
}

function syncBeat(session, step, routine) {
  const on = session.rhythm && routine.bpm > 0 && step.kind === 'work' && !session.pausedAt;
  if (!on) { stopBeat(); return; }
  if (!beatTimer) beatTimer = setInterval(() => tone(880, 40, 0.06), 60000 / routine.bpm);
}

async function keepAwake(wanted) {
  if (!wanted) {
    wakeLock?.release().catch(() => {});
    wakeLock = null;
    return;
  }
  if (wakeLock || lockPending || lockFailed || document.hidden || !navigator.wakeLock) return;
  lockPending = true;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch (err) {
    // Sem permissão o treino segue normalmente; tenta de novo só na próxima sessão.
    lockFailed = true;
    console.warn('Tela não pôde ficar acesa', err.name);
  } finally {
    lockPending = false;
  }
}

function routineCard(r, featured = false) {
  return `<li class="card routine ${featured ? 'featured' : ''}">
    <div class="card-top"><span class="tag">${icon('timer')}${esc(routineMinutes(r))} min</span>
      <span class="row gap">${r.quiet ? '<span class="tag ok">Sem pulos</span>' : ''}
      ${r.custom ? `<button class="icon-btn" data-act="home-edit" data-id="${esc(r.id)}" aria-label="Editar rotina">${icon('edit')}</button>` : ''}</span></div>
    <h3>${esc(r.name)}</h3>
    <p class="muted small">${esc(r.note || 'Rotina própria')} · ${esc(r.level || 'Personalizada')}</p>
    <button class="btn btn-block ${featured ? 'btn-primary' : ''}" data-act="home-preview" data-id="${esc(r.id)}">${icon('play')} Ver e começar</button></li>`;
}

export function homeTab(s) {
  const pick = suggestRoutine(s);
  const others = allRoutines(s).filter((r) => r.id !== pick.id);
  return `<section class="block home-pick"><div class="block-head"><h2>Sugestão de hoje</h2></div><ul class="cards">${routineCard(pick, true)}</ul></section>
    <section class="block"><div class="block-head"><h2>Rotinas sem aparelho</h2>
      <button class="link" data-act="home-new">${icon('plus')} criar rotina</button></div>
    <ul class="cards">${others.map((r) => routineCard(r)).join('')}</ul></section>
    <p class="muted small disclaimer">Faça em piso firme, com espaço para abrir os braços. Pare se sentir dor. Tontura ou dor no peito pedem avaliação médica.</p>`;
}

export function liveHome(s) {
  const a = s.activeHome;
  const routine = findRoutine(s, a.routineId);
  const timeline = buildTimeline(routine);
  const now = stepAt(timeline, sessionMs(a));
  const step = timeline[now.index];
  const next = nextWork(timeline, now.index);
  const label = step.kind === 'work' ? 'Vai!' : step.kind === 'rest' ? 'Respire' : 'Em posição';
  return `<div class="home-live ${step.kind} ${a.pausedAt ? 'paused' : ''}">
    <header class="page-head"><div><p class="eyebrow">${esc(routine.name)}</p>
      <h1>${a.pausedAt ? 'Pausado' : esc(label)}</h1></div>
      <span class="tag">Rodada ${esc(step.round)} de ${esc(routine.rounds)}</span></header>
    <section class="hero home-stage">
      ${ring(now.leftMs / (step.seconds * 1000), 190, 12, `<span class="ring-num home-clock" data-home-timer>${secs(now.leftMs)}</span><span class="ring-lbl">segundos</span>`)}
      <div class="home-text"><h2 class="hero-title">${esc(step.name)}</h2>
        <p class="muted">${esc(step.how)}</p>
        ${next ? `<p class="small home-next">A seguir: <strong>${esc(next.name)}</strong></p>` : '<p class="small home-next">Último movimento</p>'}</div>
    </section>
    <div data-home-bar>${bar(now.index / timeline.length)}</div>
    <div class="row gap wrap session-actions">
      <button class="btn btn-ghost" data-act="home-end">Encerrar</button>
      ${routine.bpm ? `<button class="btn ${a.rhythm ? 'on' : ''}" data-act="home-rhythm" aria-pressed="${Boolean(a.rhythm)}">${icon('bolt')} Ritmo ${esc(routine.bpm)} bpm</button>` : ''}
      <button class="btn" data-act="home-skip">Pular</button>
      <button class="btn btn-primary grow" data-act="home-pause">${icon(a.pausedAt ? 'play' : 'stop')} ${a.pausedAt ? 'Continuar' : 'Pausar'}</button></div></div>`;
}

function preview(id) {
  const r = findRoutine(getState(), id);
  const moves = buildTimeline(r).filter((x) => x.kind === 'work' && x.round === 1);
  openModal(r.name, `<p class="muted">${esc(routineMinutes(r))} min · ${esc(r.rounds)} rodadas · ${esc(r.work)}s de movimento e ${esc(r.rest)}s de descanso</p>
    <ol class="moves">${moves.map((m) => `<li><strong>${esc(m.name)}</strong>${m.how ? `<span>${esc(m.how)}</span>` : ''}</li>`).join('')}</ol>
    <button class="btn btn-primary btn-block" data-act="home-start" data-id="${esc(r.id)}">${icon('play')} Começar treino</button>`);
}

function openRoutineForm(r) {
  openForm({
    title: r ? 'Editar rotina' : 'Criar rotina',
    fields: [
      { name: 'name', label: 'Nome', required: true, value: r?.name, placeholder: 'Ex.: Manhã no quarto' },
      { name: 'moves', label: 'Movimentos (um por linha)', type: 'textarea', rows: 7, required: true,
        value: r ? r.moves.map((m) => (m.seconds ? `${m.name} ${m.seconds}s` : m.name)).join('\n') : '',
        placeholder: 'Polichinelo 40s\nAgachamento 30s\nPrancha 30s', hint: 'O tempo é opcional. Sem ele, vale o tempo padrão abaixo.' },
      { name: 'work', label: 'Tempo padrão de movimento (segundos)', type: 'number', min: 5, value: r?.work ?? 40, required: true },
      { name: 'rest', label: 'Descanso entre movimentos (segundos)', type: 'number', value: r?.rest ?? 15 },
      { name: 'roundRest', label: 'Descanso entre rodadas (segundos)', type: 'number', value: r?.roundRest ?? 30 },
      { name: 'rounds', label: 'Rodadas', type: 'number', min: 1, value: r?.rounds ?? 3, required: true },
    ],
    danger: r ? { label: 'Excluir', confirm: 'Excluir esta rotina? O histórico continua salvo.', onClick: () => act((s) => {
      s.homeRoutines = s.homeRoutines.filter((x) => x.id !== r.id);
    }) } : null,
    onSubmit: (v) => {
      const moves = v.moves.split('\n').map(parseMove).filter(Boolean);
      if (!moves.length || v.work < 5 || v.rounds < 1) { toast('Confira movimentos, tempo e rodadas', 'warn'); return false; }
      const data = { name: v.name, moves, work: v.work, rest: v.rest, roundRest: v.roundRest, rounds: v.rounds, met: 5, bpm: 0, custom: true };
      act((s) => {
        if (r) s.homeRoutines = s.homeRoutines.map((x) => (x.id === r.id ? { ...x, ...data } : x));
        else s.homeRoutines.push({ id: uid(), ...data });
      });
      return true;
    },
  });
}

function reset() {
  stopBeat();
  keepAwake(false);
  lastStep = -1;
  lastCount = -1;
  finishing = false;
  lockFailed = false;
}

function finish() {
  const a = getState().activeHome;
  if (!a) return;
  const routine = findRoutine(getState(), a.routineId);
  const timeline = buildTimeline(routine);
  const trained = trainedMs(a);
  if (trained < MIN_SAVE_SECONDS * 1000) {
    reset();
    act((s) => { s.activeHome = null; });
    toast('Treino com menos de 1 minuto não foi salvo', 'warn');
    return;
  }
  const part = completion(a, timeline);
  reset();
  act((s) => {
    const id = uid();
    const minutes = Math.max(1, Math.round(trained / 60000));
    s.sessions.push({ id, kind: 'casa', routineId: routine.id, name: routine.name, met: routine.met, date: todayKey(), minutes, setsDone: 0, setsTotal: 0, volume: 0 });
    s.activeHome = null;
    grantXp(s, { base: Math.max(10, Math.round(XP.workout * part)), label: `Treino: ${routine.name}`, kind: 'workout', refId: `session:${id}` });
  }, { label: 'Treino concluído' });
}

export const actions = {
  'home-preview': (el) => preview(el.dataset.id),
  'home-new': () => openRoutineForm(),
  'home-edit': (el) => openRoutineForm(findRoutine(getState(), el.dataset.id)),
  'home-start': (el) => {
    closeModal();
    startAudio();
    reset();
    act((s) => { s.activeHome = { routineId: el.dataset.id, startedAt: Date.now(), pausedMs: 0, skippedMs: 0, pausedAt: null, rhythm: true }; });
    window.scrollTo(0, 0);
  },
  'home-pause': () => {
    startAudio();
    act((s) => {
      const a = s.activeHome;
      if (a.pausedAt) { a.pausedMs += Date.now() - a.pausedAt; a.pausedAt = null; } else a.pausedAt = Date.now();
    });
  },
  'home-skip': () => act((s) => {
    const a = s.activeHome;
    const now = stepAt(buildTimeline(findRoutine(s, a.routineId)), sessionMs(a));
    a.skippedMs += now.leftMs + 1;
  }),
  'home-rhythm': () => act((s) => { s.activeHome.rhythm = !s.activeHome.rhythm; }),
  'home-end': () => { if (confirm('Encerrar e salvar o treino até aqui?')) finish(); },
};

export function tickHome(s) {
  const a = s.activeHome;
  if (!a) return;
  const routine = findRoutine(s, a.routineId);
  if (!routine) { reset(); act((d) => { d.activeHome = null; }); return; }
  const timeline = buildTimeline(routine);
  const now = stepAt(timeline, sessionMs(a));
  const step = timeline[now.index];
  syncBeat(a, step, routine);
  keepAwake(!a.pausedAt);
  if (now.done) {
    if (!finishing) { finishing = true; tone(1320, 400); haptic([60, 80, 60]); finish(); }
    return;
  }
  const el = document.querySelector('[data-home-timer]');
  const count = Math.ceil(now.leftMs / 1000);
  if (el) el.textContent = String(count);
  document.querySelector('.home-stage .ring-fg')?.setAttribute('stroke-dashoffset', String(ringOffset(now.leftMs / (step.seconds * 1000))));
  if (!a.pausedAt && count !== lastCount && count <= 3 && count > 0) tone(660);
  lastCount = count;
  if (lastStep !== -1 && now.index !== lastStep) {
    tone(step.kind === 'work' ? 1040 : 520, 180);
    haptic(step.kind === 'work' ? [40, 40, 40] : 40);
    rerender();
  }
  lastStep = now.index;
}

function ringOffset(pct) {
  const circumference = 2 * Math.PI * ((190 - 12) / 2);
  return circumference * (1 - Math.max(0, Math.min(1, pct)));
}

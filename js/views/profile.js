// Perfil: conquistas, estatísticas, ajustes e backup (transferir dados entre celular e PC).
import { getState, todayKey, exportJSON, parseBackup, replaceAll, defaultState } from '../store.js';
import { totalXp, levelInfo, streakInfo, metricCount, ACHIEVEMENTS, shieldsAvailable } from '../game.js';
import { esc, icon, openForm, openModal, closeModal, toast } from '../ui.js';
import { act } from '../core.js';

function download(name, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function importText(text) {
  try {
    const data = parseBackup(text);
    if (!confirm('Substituir TODOS os dados deste aparelho pelo backup?')) return;
    replaceAll(data);
    toast('Backup restaurado', 'good');
  } catch (err) {
    toast(err.message || 'Backup inválido', 'warn');
  }
}

export function render(s) {
  const total = totalXp(s);
  const lvl = levelInfo(total);
  const st = streakInfo(s);
  const unlocked = Object.keys(s.achievements).length;
  const stats = [
    ['Nível', lvl.level], ['XP total', total.toLocaleString('pt-BR')], ['Maior sequência', `${st.best} dias`],
    ['Escudos', shieldsAvailable(s)], ['Livros lidos', metricCount(s, 'books')], ['Aulas', metricCount(s, 'lessons')],
    ['Treinos', metricCount(s, 'workouts')], ['Horas de foco', metricCount(s, 'focus')], ['Tarefas feitas', metricCount(s, 'tasks')],
  ];
  return `
  <header class="page-head"><div><p class="eyebrow">${esc(lvl.title)} · nível ${lvl.level}</p><h1>${esc(s.profile.name || "Seu perfil")}</h1></div>
    <button class="btn" data-act="profile-edit">${icon('edit')} Ajustes</button></header>
  <div class="kpis kpis-9">${stats.map(([l, v]) => `<div><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join('')}</div>

  <h2 class="section-title">Conquistas <span class="muted">${unlocked}/${ACHIEVEMENTS.length}</span></h2>
  <ul class="badges">${ACHIEVEMENTS.map((a) => {
    const on = s.achievements[a.id];
    return `<li class="badge ${on ? 'on' : ''}">${icon('trophy')}<strong>${esc(a.name)}</strong><span>${esc(a.desc)}</span></li>`;
  }).join('')}</ul>

  <h2 class="section-title">Seus dados</h2>
  <p class="lead">Tudo fica salvo neste aparelho, sem servidor. Para usar no celular e no PC, exporte aqui e importe no outro aparelho. Faça backup toda semana.</p>
  <div class="row gap wrap">
    <button class="btn" data-act="backup-download">${icon('download')} Baixar backup</button>
    <button class="btn" data-act="backup-upload">${icon('upload')} Importar arquivo</button>
    <button class="btn" data-act="backup-copy">${icon('copy')} Copiar código</button>
    <button class="btn" data-act="backup-paste">${icon('upload')} Colar código</button>
  </div>
  <input type="file" accept="application/json,.json" id="backup-file" hidden>
  <p class="muted small">Último backup: ${esc(s.profile.lastBackup || 'nunca')}</p>

  <h2 class="section-title">Como funciona o XP</h2>
  <ul class="feed rules">
    <li><span>Bater a meta mínima diária mantém a sequência</span><strong>${esc(s.profile.dailyMin)} XP</strong></li>
    <li><span>Dias de descanso (não cobram a meta)</span><strong>${restText(s)}</strong></li>
    <li><span>Dias de evento neste mês</span><strong>${eventsThisMonth(s)}</strong></li>
    <li><span>Cada dia de sequência aumenta o bônus de XP</span><strong>+1% (até 50%)</strong></li>
    <li><span>A cada 7 dias seguidos você ganha um escudo (máx. 3)</span><strong>${icon('shield')}</strong></li>
    <li><span>Escudo recupera um dia perdido</span><strong>ontem</strong></li>
    <li><span>3 missões novas por dia</span><strong>até +40</strong></li>
    <li><span>Estudo: por minuto e por questão</span><strong>+1 cada</strong></li>
    <li><span>Bloco com 80% de acerto (5 questões ou mais)</span><strong>+10</strong></li>
    <li><span>Primeira anotação de cada refeição do dia</span><strong>+3</strong></li>
    <li><span>Peso registrado no dia</span><strong>+5</strong></li>
  </ul>
  <div class="row gap wrap danger-zone"><button class="btn btn-ghost danger" data-act="reset-all">${icon('trash')} Apagar todos os dados</button></div>`;
}

const DAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const restText = (s) => (s.profile.restDays || []).map((d) => DAY_SHORT[d]).join(', ') || 'nenhum';
const eventsThisMonth = (s) => s.eventDays.filter((d) => d.slice(0, 7) === todayKey().slice(0, 7)).length;

const markBackup = () => act((s) => { s.profile.lastBackup = todayKey(); });

export const actions = {
  'profile-edit': () => openForm({
    title: 'Ajustes',
    fields: [
      { name: 'name', label: 'Seu nome', value: getState().profile.name },
      { name: 'dailyMin', label: 'Meta mínima diária (XP)', type: 'number', min: 10, step: 5, value: getState().profile.dailyMin,
        hint: 'O mínimo que mantém a sequência. Algo que você cumpre até em dia ruim (sugestão: 60).' },
      { name: 'restDays', label: 'Dias de descanso', type: 'days', value: getState().profile.restDays || [0],
        hint: 'Nesses dias a meta mínima não é cobrada e a sequência não quebra.' },
    ],
    onSubmit: (v) => act((s) => {
      s.profile.name = v.name;
      s.profile.dailyMin = Math.max(10, v.dailyMin);
      s.profile.restDays = v.restDays;
    }),
  }),
  'backup-download': () => {
    download(`foco-backup-${todayKey()}.json`, exportJSON());
    markBackup();
  },
  'backup-upload': () => {
    const input = document.getElementById('backup-file');
    input.onchange = async () => {
      const file = input.files?.[0];
      if (file) importText(await file.text());
      input.value = '';
    };
    input.click();
  },
  'backup-copy': async () => {
    try {
      await navigator.clipboard.writeText(exportJSON());
      toast('Código copiado. Cole no outro aparelho em Perfil > Colar código.', 'good');
      markBackup();
    } catch {
      toast('Não foi possível copiar. Use "Baixar backup".', 'warn');
    }
  },
  'backup-paste': () => openModal('Colar código de backup', `
    <form class="form" id="paste-form"><div class="field"><label for="paste-code">Código</label>
    <textarea id="paste-code" rows="8" required placeholder="Cole aqui o código copiado no outro aparelho"></textarea></div>
    <div class="form-actions"><button class="btn btn-primary" type="submit">Restaurar</button></div></form>`, {
    onMount(sheet) {
      sheet.querySelector('form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const text = sheet.querySelector('textarea').value.trim();
        closeModal();
        if (text) importText(text);
      });
    },
  }),
  'reset-all': () => {
    if (!confirm('Apagar todos os dados deste aparelho? Isso não pode ser desfeito.')) return;
    if (prompt('Digite APAGAR para confirmar') !== 'APAGAR') return;
    replaceAll(defaultState());
    toast('Dados apagados');
  },
};

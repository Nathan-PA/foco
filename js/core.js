// Executa ações do usuário: aplica a mudança, reconcilia recompensas e dá feedback visual.
import { update, getState } from './store.js';
import { reconcile, totalXp, levelInfo } from './game.js';
import { xpBurst, toast, confetti, haptic, openModal, esc, icon } from './ui.js';

export function act(mutator, { label = '' } = {}) {
  const xpBefore = totalXp(getState());
  const lvlBefore = levelInfo(xpBefore).level;
  let events = [];
  update((s) => {
    mutator(s);
    events = reconcile(s);
    return s;
  });
  const xpAfter = totalXp(getState());
  const gained = xpAfter - xpBefore;
  if (gained > 0) {
    xpBurst(gained, label);
    haptic(15);
  }
  for (const e of events) {
    if (e.type === 'achievement') toast(`Conquista desbloqueada: ${e.label}`, 'gold');
    if (e.type === 'quest') toast(`Missão cumprida: ${e.label}`, 'good');
    if (e.type === 'goal') { toast(`Meta concluída: ${e.label}`, 'gold'); confetti(); }
    if (e.type === 'shield') toast('Você ganhou um escudo de sequência', 'good');
  }
  const info = levelInfo(xpAfter);
  if (info.level > lvlBefore) celebrateLevel(info);
}

function celebrateLevel(info) {
  haptic([20, 60, 20, 60, 40]);
  confetti();
  openModal('Subiu de nível', `
    <div class="levelup">
      <div class="levelup-badge">${icon('bolt')}<strong>${info.level}</strong></div>
      <h3>Nível ${info.level}: ${esc(info.title)}</h3>
      <p>Constância vence intensidade. Próximo nível em ${info.need} XP.</p>
      <button class="btn btn-primary" data-close>Continuar</button>
    </div>`, {
    onMount(sheet) { sheet.querySelector('.btn[data-close]').addEventListener('click', () => document.querySelector('.sheet-head [data-close]').click()); },
  });
}

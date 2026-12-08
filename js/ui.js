// Helpers de interface: escape, ícones, toasts, modais/formulários, confete e vibração.

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

const PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  library: '<path d="M4 4v16M8 4v16M12 4l4 16M17 4l3 16"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  pin: '<path d="M12 17v5M5 17h14l-2-4V4H7v9z"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  flag: '<path d="M4 22V4M4 4h12l-2 4 2 4H4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  brain: '<path d="M9 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 1 5 3 3 0 0 0 4 4 2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM15 3a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-1 5 3 3 0 0 1-4 4 2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  minus: '<path d="M5 12h14"/>',
  heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  apple: '<path d="M12 7c-2-2-7-1.5-7 4 0 5 3 9 5 9 1 0 1.5-.5 2-.5s1 .5 2 .5c2 0 5-4 5-9 0-5.5-5-6-7-4z"/><path d="M12 7c0-2 1-3.5 3-4"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
  flame: '<path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-3 1-4 4-4 6-1-1-2-2-2-3-2 2-4 4-4 7a7 7 0 0 0 7 7z"/>',
};

export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;
}

export function haptic(pattern = 12) {
  try { navigator.vibrate?.(pattern); } catch { /* sem suporte */ }
}

// ---------- Toasts ----------
export function toast(message, kind = 'info') {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3000);
}

export function xpBurst(amount, label = '') {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = 'xp-burst';
  el.innerHTML = `<strong>+${esc(amount)} XP</strong>${label ? `<span>${esc(label)}</span>` : ''}`;
  root.appendChild(el);
  setTimeout(() => el.remove(), 1800);
}

// ---------- Modal e formulário genérico ----------
let modalClose = null;

export function closeModal() {
  const root = document.getElementById('modal-root');
  root.innerHTML = '';
  root.classList.remove('open');
  document.body.classList.remove('locked');
  if (modalClose) modalClose();
  modalClose = null;
}

export function openModal(title, bodyHtml, { onMount, onClose } = {}) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="sheet-backdrop" data-close></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <header class="sheet-head"><h2>${esc(title)}</h2>
        <button class="icon-btn" data-close aria-label="Fechar">${icon('x')}</button></header>
      <div class="sheet-body">${bodyHtml}</div>
    </section>`;
  root.classList.add('open');
  document.body.classList.add('locked');
  root.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closeModal));
  modalClose = onClose || null;
  if (onMount) onMount(root.querySelector('.sheet'));
}

function fieldHtml(f) {
  const id = `f-${f.name}`;
  const req = f.required ? 'required' : '';
  const val = f.value ?? '';
  let control;
  if (f.type === 'select') {
    control = `<select id="${id}" name="${f.name}" ${req}>${f.options.map((o) =>
      `<option value="${esc(o.value)}" ${String(o.value) === String(val) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  } else if (f.type === 'textarea') {
    control = `<textarea id="${id}" name="${f.name}" rows="${f.rows || 5}" placeholder="${esc(f.placeholder || '')}" ${req}>${esc(val)}</textarea>`;
  } else if (f.type === 'days') {
    const labels = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    control = `<div class="days-pick">${labels.map((l, i) =>
      `<label><input type="checkbox" name="${f.name}" value="${i}" ${val.includes(i) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
  } else {
    const extra = f.type === 'number' ? `min="${f.min ?? 0}" step="${f.step ?? 1}" inputmode="${f.step && f.step < 1 ? 'decimal' : 'numeric'}"` : '';
    control = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(val)}" placeholder="${esc(f.placeholder || '')}" ${extra} ${req} autocomplete="off">`;
  }
  return `<div class="field"><label for="${id}">${esc(f.label)}</label>${control}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</div>`;
}

export function openForm({ title, fields, submitLabel = 'Salvar', onSubmit, danger, onClose }) {
  const body = `<form class="form" novalidate>
    ${fields.map(fieldHtml).join('')}
    <div class="form-actions">
      ${danger ? `<button type="button" class="btn btn-ghost danger" data-danger>${icon('trash')} ${esc(danger.label)}</button>` : ''}
      <button type="submit" class="btn btn-primary">${esc(submitLabel)}</button>
    </div></form>`;
  openModal(title, body, {
    onClose,
    onMount(sheet) {
      const form = sheet.querySelector('form');
      form.querySelector('input,textarea,select')?.focus();
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const values = {};
        for (const f of fields) {
          if (f.type === 'days') {
            values[f.name] = [...form.querySelectorAll(`input[name="${f.name}"]:checked`)].map((i) => Number(i.value));
          } else {
            const raw = form.elements[f.name].value.trim();
            values[f.name] = f.type === 'number' ? Number(raw || 0) : raw;
          }
          if (f.required && (values[f.name] === '' || (Array.isArray(values[f.name]) && !values[f.name].length))) {
            toast(`Preencha: ${f.label}`, 'warn');
            return;
          }
        }
        // Só fecha se o envio não abriu outro modal (como a celebração de nível).
        if (onSubmit(values) !== false && document.querySelector('.sheet') === sheet) closeModal();
      });
      sheet.querySelector('[data-danger]')?.addEventListener('click', () => {
        if (confirm(danger.confirm || 'Tem certeza?')) { danger.onClick(); closeModal(); }
      });
    },
  });
}

// ---------- Confete (família azul) ----------
export function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.scale(dpr, dpr);
  const colors = ['#f5b83d', '#33DCFF', '#0EA5E9', '#2563EB', '#F7F9FC'];
  const parts = Array.from({ length: 120 }, () => ({
    x: innerWidth / 2, y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 14, vy: Math.random() * -14 - 4,
    r: Math.random() * 5 + 3, c: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
  }));
  const start = performance.now();
  function frame(t) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.38; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.vx *= 0.99;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      ctx.restore();
    }
    if (t - start < 2400) requestAnimationFrame(frame); else canvas.remove();
  }
  requestAnimationFrame(frame);
}

export function ring(pct, size = 64, stroke = 6, inner = '') {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, pct)));
  return `<div class="ring" style="width:${size}px;height:${size}px;--c:${c}">
    <svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" class="ring-bg"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${off}"/></svg>
    <div class="ring-in">${inner}</div></div>`;
}

export function bar(pct, cls = '') {
  return `<div class="bar ${cls}"><span style="width:${Math.round(Math.max(0, Math.min(1, pct)) * 100)}%"></span></div>`;
}

export function empty(text, cta = '') {
  return `<div class="empty"><p>${esc(text)}</p>${cta}</div>`;
}

// Pede ao app para redesenhar a tela atual (sem gravar estado).
export function rerender() {
  window.dispatchEvent(new Event('foco:render'));
}

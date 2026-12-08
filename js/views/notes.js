// Anotações rápidas com busca, tags e fixação.
import { getState, todayKey, AREAS, uid, formatDay } from '../store.js';
import { grantXp, XP } from '../game.js';
import { esc, icon, empty, openForm } from '../ui.js';
import { act } from '../core.js';

let query = '';

function openNoteForm(note) {
  openForm({
    title: note ? 'Editar anotação' : 'Nova anotação',
    fields: [
      { name: 'title', label: 'Título', required: true, value: note?.title, placeholder: 'Ex.: Insight do livro, ideia de produto' },
      { name: 'body', label: 'Conteúdo', type: 'textarea', rows: 9, value: note?.body },
      { name: 'tags', label: 'Tags', value: note?.tags?.join(', '), placeholder: 'separadas por vírgula' },
      { name: 'area', label: 'Área', type: 'select', value: note?.area || 'estudos',
        options: Object.entries(AREAS).map(([value, a]) => ({ value, label: a.label })) },
    ],
    danger: note ? { label: 'Excluir', confirm: 'Excluir esta anotação?', onClick: () => act((s) => {
      s.notes = s.notes.filter((n) => n.id !== note.id);
    }) } : null,
    onSubmit: (v) => act((s) => {
      const tags = v.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
      if (note) {
        s.notes = s.notes.map((n) => (n.id === note.id ? { ...n, ...v, tags, updatedAt: todayKey() } : n));
      } else {
        const id = uid();
        s.notes.push({ id, ...v, tags, pinned: false, createdAt: todayKey(), updatedAt: todayKey() });
        grantXp(s, { base: XP.note, label: 'Anotação', kind: 'note', refId: `note:${id}` });
      }
    }),
  });
}

function listHtml(s) {
  const q = query.toLowerCase();
  const list = s.notes
    .filter((n) => !q || `${n.title} ${n.body} ${n.tags.join(' ')}`.toLowerCase().includes(q))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  if (!list.length) return empty(q ? 'Nada encontrado.' : 'Capture ideias, aprendizados e resumos aqui.');
  return `<ul class="cards notes">${list.map((n) => `
    <li class="card note ${n.pinned ? 'pinned' : ''}">
      <div class="card-top"><span class="tag">${icon(AREAS[n.area]?.icon || 'note')}${esc(AREAS[n.area]?.label || '')}</span>
        <button class="icon-btn ${n.pinned ? 'on' : ''}" data-act="note-pin" data-id="${esc(n.id)}" aria-label="Fixar">${icon('pin')}</button></div>
      <button class="plain card-btn" data-act="note-edit" data-id="${esc(n.id)}">
        <h3>${esc(n.title)}</h3><p class="note-body">${esc(n.body)}</p></button>
      <div class="row gap wrap">${n.tags.map((t) => `<span class="chip">#${esc(t)}</span>`).join('')}
        <span class="spacer"></span><span class="muted small">${esc(formatDay(n.updatedAt))}</span></div>
    </li>`).join('')}</ul>`;
}

export function render(s) {
  return `
  <header class="page-head"><div><p class="eyebrow">Segundo cérebro</p><h1>Anotações</h1></div>
    <button class="btn btn-primary" data-act="note-new">${icon('plus')} Nova</button></header>
  <label class="search">${icon('search')}<input type="search" placeholder="Buscar por título, texto ou #tag" value="${esc(query)}" data-live="note-search" aria-label="Buscar anotações"></label>
  <div id="notes-list">${listHtml(s)}</div>`;
}

export const actions = {
  'note-new': () => openNoteForm(),
  'note-edit': (el) => openNoteForm(getState().notes.find((n) => n.id === el.dataset.id)),
  'note-pin': (el) => act((s) => {
    s.notes = s.notes.map((n) => (n.id === el.dataset.id ? { ...n, pinned: !n.pinned } : n));
  }),
};

export const live = {
  'note-search': (el) => {
    query = el.value;
    document.getElementById('notes-list').innerHTML = listHtml(getState());
  },
};

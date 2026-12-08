// Biblioteca: livros (páginas lidas, concluídos) e cursos (aulas concluídas).
import { getState, todayKey, uid, formatDay } from '../store.js';
import { grantXp, revokeXp, XP } from '../game.js';
import { esc, icon, bar, empty, openForm, rerender } from '../ui.js';
import { act } from '../core.js';

let tab = 'livros';
const STATUS = { lendo: 'Lendo', quero: 'Quero ler', lido: 'Lido' };

function openBookForm(book) {
  openForm({
    title: book ? 'Editar livro' : 'Novo livro',
    fields: [
      { name: 'title', label: 'Título', required: true, value: book?.title },
      { name: 'author', label: 'Autor', value: book?.author },
      { name: 'pages', label: 'Total de páginas', type: 'number', min: 1, value: book?.pages ?? 200 },
      { name: 'status', label: 'Status', type: 'select', value: book?.status || 'lendo',
        options: Object.entries(STATUS).filter(([k]) => k !== 'lido' || book).map(([value, label]) => ({ value, label })) },
    ],
    danger: book ? { label: 'Excluir', confirm: 'Excluir este livro e o XP dele?', onClick: () => act((s) => {
      s.books = s.books.filter((b) => b.id !== book.id);
      s.readLog.filter((r) => r.bookId === book.id).forEach((r) => revokeXp(s, `read:${r.id}`));
      s.readLog = s.readLog.filter((r) => r.bookId !== book.id);
      revokeXp(s, `book:${book.id}`);
    }) } : null,
    onSubmit: (v) => act((s) => {
      if (book) s.books = s.books.map((b) => (b.id === book.id ? { ...b, ...v } : b));
      else s.books.push({ id: uid(), ...v, pagesRead: 0, finishedAt: null, createdAt: todayKey() });
    }),
  });
}

function openReadForm(book) {
  openForm({
    title: `Leitura: ${book.title}`,
    fields: [{ name: 'page', label: 'Parei na página', type: 'number', min: 0, value: book.pagesRead, required: true,
      hint: `1 XP a cada 2 páginas. Terminar o livro vale +${XP.bookFinished} XP.` }],
    submitLabel: 'Registrar',
    onSubmit: (v) => act((s) => {
      const b = s.books.find((x) => x.id === book.id);
      const page = Math.min(b.pages, Math.max(0, v.page));
      const delta = page - b.pagesRead;
      if (delta > 0) {
        const id = uid();
        s.readLog.push({ id, bookId: b.id, date: todayKey(), pages: delta });
        grantXp(s, { base: Math.ceil(delta / 2), label: `${delta} páginas de ${b.title}`, kind: 'read', refId: `read:${id}` });
      }
      b.pagesRead = page;
      if (b.status === 'quero') b.status = 'lendo';
      if (page >= b.pages) finishBook(s, b);
    }, { label: 'Leitura' }),
  });
}

function finishBook(s, b) {
  if (b.status === 'lido') return;
  b.status = 'lido';
  b.pagesRead = b.pages;
  b.finishedAt = todayKey();
  grantXp(s, { base: XP.bookFinished, label: `Livro concluído: ${b.title}`, kind: 'book', refId: `book:${b.id}` });
}

function openCourseForm(course) {
  openForm({
    title: course ? 'Editar curso' : 'Novo curso / estudo',
    fields: [
      { name: 'title', label: 'Curso ou assunto', required: true, value: course?.title, placeholder: 'Ex.: AWS Solutions Architect' },
      { name: 'platform', label: 'Plataforma', value: course?.platform, placeholder: 'Ex.: Udemy, YouTube, faculdade' },
      { name: 'total', label: 'Total de aulas', type: 'number', min: 1, value: course?.total ?? 30 },
    ],
    danger: course ? { label: 'Excluir', confirm: 'Excluir este curso e o XP das aulas?', onClick: () => act((s) => {
      s.courses = s.courses.filter((c) => c.id !== course.id);
      s.lessonLog.filter((l) => l.courseId === course.id).forEach((l) => revokeXp(s, `lesson:${l.id}`));
      s.lessonLog = s.lessonLog.filter((l) => l.courseId !== course.id);
    }) } : null,
    onSubmit: (v) => act((s) => {
      if (course) s.courses = s.courses.map((c) => (c.id === course.id ? { ...c, ...v } : c));
      else s.courses.push({ id: uid(), ...v, createdAt: todayKey() });
    }),
  });
}

function books(s) {
  const order = { lendo: 0, quero: 1, lido: 2 };
  const list = [...s.books].sort((a, b) => order[a.status] - order[b.status]);
  const read = s.books.filter((b) => b.status === 'lido').length;
  const year = todayKey().slice(0, 4);
  const yearRead = s.books.filter((b) => b.finishedAt?.startsWith(year)).length;
  return `<div class="kpis"><div><strong>${esc(yearRead)}</strong><span>lidos em ${esc(year)}</span></div>
    <div><strong>${esc(read)}</strong><span>lidos no total</span></div>
    <div><strong>${esc(s.readLog.reduce((a, r) => a + r.pages, 0))}</strong><span>páginas registradas</span></div></div>
  ${list.length ? `<ul class="cards">${list.map((b) => `
    <li class="card ${b.status === 'lido' ? 'complete' : ''}">
      <div class="card-top"><span class="tag">${esc(STATUS[b.status])}</span>
        <button class="icon-btn" data-act="book-edit" data-id="${esc(b.id)}" aria-label="Editar">${icon('edit')}</button></div>
      <h3>${esc(b.title)}</h3><p class="muted small">${esc(b.author || 'Autor não informado')}</p>
      ${bar(b.pagesRead / b.pages, b.status === 'lido' ? 'done' : '')}
      <div class="row gap goal-foot"><span class="muted small">${esc(b.pagesRead)}/${esc(b.pages)} páginas${b.finishedAt ? ` · ${esc(formatDay(b.finishedAt))}` : ''}</span>
      ${b.status !== 'lido' ? `<span class="spacer"></span>
        <button class="btn btn-sm btn-ghost" data-act="book-finish" data-id="${esc(b.id)}">Terminei</button>
        <button class="btn btn-sm btn-primary" data-act="book-read" data-id="${esc(b.id)}">Registrar</button>` : ''}</div>
    </li>`).join('')}</ul>` : empty('Adicione o livro que você está lendo agora.')}`;
}

function courses(s) {
  const total = s.lessonLog.length;
  const week = s.lessonLog.filter((l) => l.date >= todayKey().slice(0, 8) + '01').length;
  return `<div class="kpis"><div><strong>${esc(total)}</strong><span>aulas no total</span></div>
    <div><strong>${esc(week)}</strong><span>aulas neste mês</span></div>
    <div><strong>${esc(s.courses.length)}</strong><span>cursos</span></div></div>
  ${s.courses.length ? `<ul class="cards">${s.courses.map((c) => {
    const done = s.lessonLog.filter((l) => l.courseId === c.id).length;
    const complete = done >= c.total;
    return `<li class="card ${complete ? 'complete' : ''}">
      <div class="card-top"><span class="tag">${icon('book')}${esc(c.platform || 'Estudo')}</span>
        <button class="icon-btn" data-act="course-edit" data-id="${esc(c.id)}" aria-label="Editar">${icon('edit')}</button></div>
      <h3>${esc(c.title)}</h3>
      ${bar(done / c.total, complete ? 'done' : '')}
      <div class="row gap goal-foot"><span class="muted small">${esc(done)}/${esc(c.total)} aulas</span><span class="spacer"></span>
        <button class="btn btn-sm btn-ghost" data-act="lesson-undo" data-id="${esc(c.id)}" aria-label="Desfazer última aula">${icon('undo')}</button>
        <button class="btn btn-sm btn-primary" data-act="lesson-add" data-id="${esc(c.id)}">+1 aula</button></div>
    </li>`;
  }).join('')}</ul>` : empty('Cadastre um curso para registrar aulas e ganhar XP.')}`;
}

export function render(s) {
  return `
  <header class="page-head"><div><p class="eyebrow">Conhecimento</p><h1>Biblioteca</h1></div>
    <button class="btn btn-primary" data-act="${tab === 'livros' ? 'book-new' : 'course-new'}">${icon('plus')} ${tab === 'livros' ? 'Livro' : 'Curso'}</button></header>
  <div class="tabs"><button class="${tab === 'livros' ? 'on' : ''}" data-act="lib-tab" data-t="livros">Livros</button>
    <button class="${tab === 'cursos' ? 'on' : ''}" data-act="lib-tab" data-t="cursos">Cursos e aulas</button></div>
  ${tab === 'livros' ? books(s) : courses(s)}`;
}

const findBook = (el) => getState().books.find((b) => b.id === el.dataset.id);

export const actions = {
  'lib-tab': (el) => { tab = el.dataset.t; rerender(); },
  'book-new': () => openBookForm(),
  'book-edit': (el) => openBookForm(findBook(el)),
  'book-read': (el) => openReadForm(findBook(el)),
  'book-finish': (el) => act((s) => {
    const b = s.books.find((x) => x.id === el.dataset.id);
    const delta = b.pages - b.pagesRead;
    if (delta > 0) {
      const id = uid();
      s.readLog.push({ id, bookId: b.id, date: todayKey(), pages: delta });
      grantXp(s, { base: Math.ceil(delta / 2), label: `${delta} páginas de ${b.title}`, kind: 'read', refId: `read:${id}` });
    }
    finishBook(s, b);
  }, { label: 'Livro concluído' }),
  'course-new': () => openCourseForm(),
  'course-edit': (el) => openCourseForm(getState().courses.find((c) => c.id === el.dataset.id)),
  'lesson-add': (el) => act((s) => {
    const c = s.courses.find((x) => x.id === el.dataset.id);
    const id = uid();
    s.lessonLog.push({ id, courseId: c.id, date: todayKey() });
    grantXp(s, { base: XP.lesson, label: `Aula: ${c.title}`, kind: 'lesson', refId: `lesson:${id}` });
  }),
  'lesson-undo': (el) => act((s) => {
    const mine = s.lessonLog.filter((l) => l.courseId === el.dataset.id);
    const last = mine[mine.length - 1];
    if (!last) return;
    s.lessonLog = s.lessonLog.filter((l) => l.id !== last.id);
    revokeXp(s, `lesson:${last.id}`);
  }),
};

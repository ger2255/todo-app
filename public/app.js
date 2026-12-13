import { getTodos, addTodo, updateTodo, deleteTodo } from './api.js';
import { applyView, categoriesOf, paginate } from './view.js';

const PAGE_SIZE = 10;

const CATEGORY_LABELS = { personal: 'אישי', work: 'עבודה', home: 'בית', study: 'לימודים' };
const PRIORITY_LABELS = { high: 'גבוהה', medium: 'בינונית', low: 'נמוכה' };
const SORT_DIR_LABELS = {
  dueDate: { asc: 'מהמוקדם למאוחר', desc: 'מהמאוחר למוקדם' },
  createdAt: { asc: 'מהישן לחדש', desc: 'מהחדש לישן' },
  priority: { asc: 'מגבוהה לנמוכה', desc: 'מנמוכה לגבוהה' },
};

const listEl = document.getElementById('todo-list');
const statusEl = document.getElementById('status');
const summaryEl = document.getElementById('summary');
const errorEl = document.getElementById('form-error');
const form = document.getElementById('add-form');

const toolbarEl = document.getElementById('toolbar');
const searchEl = document.getElementById('search');
const categoryEl = document.getElementById('category-filter');
const sortByEl = document.getElementById('sort-by');
const sortDirEl = document.getElementById('sort-dir');
const matchCountEl = document.getElementById('match-count');

const pagerEl = document.getElementById('pager');
const pagePrevEl = document.getElementById('page-prev');
const pageNextEl = document.getElementById('page-next');
const pageNumbersEl = document.getElementById('page-numbers');
const pageInfoEl = document.getElementById('page-info');

let todos = [];

// Current filter/sort/page choices. Changing them only re-renders; no requests are sent.
const view = { status: 'all', category: 'all', search: '', by: 'dueDate', dir: 'asc', page: 1 };

// ---------- helpers ----------

function showError(message) {
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function clearError() {
  errorEl.hidden = true;
  errorEl.textContent = '';
}

function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function replaceTodo(updated) {
  todos = todos.map((t) => (t.id === updated.id ? updated : t));
}

// ---------- rendering ----------

// Rebuild the category options only when the set of categories changes,
// so an open dropdown or the current choice is not disturbed.
function syncCategoryOptions() {
  const cats = categoriesOf(todos);
  const current = [...categoryEl.options].slice(1).map((o) => o.value);
  if (cats.join('|') !== current.join('|')) {
    categoryEl.replaceChildren(new Option('הכול', 'all'));
    for (const c of cats) categoryEl.append(new Option(CATEGORY_LABELS[c] ?? c, c));
  }
  if (view.category !== 'all' && !cats.includes(view.category)) view.category = 'all';
  categoryEl.value = view.category;
}

function syncSortDirButton() {
  const arrow = view.dir === 'asc' ? '↑' : '↓';
  const label = SORT_DIR_LABELS[view.by][view.dir];
  sortDirEl.textContent = `${arrow} ${label}`;
  sortDirEl.setAttribute('aria-label', `כיוון המיון: ${label}. לחצו להיפוך`);
}

function render() {
  listEl.replaceChildren();

  const open = todos.filter((t) => !t.done).length;
  summaryEl.textContent = todos.length
    ? `${open} פתוחות מתוך ${todos.length}`
    : '';

  if (todos.length === 0) {
    toolbarEl.hidden = true;
    pagerEl.hidden = true;
    statusEl.textContent = 'אין משימות עדיין. הוסיפו משימה למעלה.';
    statusEl.className = 'message message-empty';
    return;
  }

  toolbarEl.hidden = false;
  syncCategoryOptions();
  syncSortDirButton();

  const visible = applyView(todos, view);
  matchCountEl.textContent = `${visible.length} מתוך ${todos.length}`;

  if (visible.length === 0) {
    view.page = 1;
    pagerEl.hidden = true;
    statusEl.replaceChildren('אין משימות שמתאימות לסינון. ');
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'link-btn';
    reset.textContent = 'ניקוי הסינון';
    reset.addEventListener('click', resetFilters);
    statusEl.append(reset);
    statusEl.className = 'message message-empty';
    return;
  }
  statusEl.textContent = '';
  statusEl.className = 'message';

  // paginate() clamps the page, so if the current page became empty
  // (e.g. its last todo was deleted) we land on the page before it.
  const { items, page, pageCount } = paginate(visible, view.page, PAGE_SIZE);
  view.page = page;

  const today = todayISO();
  for (const todo of items) {
    listEl.append(renderCard(todo, today));
  }
  renderPager(page, pageCount);
}

// Page numbers to show: all of them when there are few, otherwise
// first, last and the neighbours of the current page, with gaps as "…".
function pageNumbers(current, count) {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const nums = new Set([1, count, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((n) => nums.add(n));
  if (current >= count - 2) [count - 3, count - 2, count - 1].forEach((n) => nums.add(n));
  const sorted = [...nums].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push('…');
    out.push(n);
  });
  return out;
}

function renderPager(page, pageCount) {
  pagerEl.hidden = false;
  pagePrevEl.disabled = page <= 1;
  pageNextEl.disabled = page >= pageCount;
  pageInfoEl.textContent = `עמוד ${page} מתוך ${pageCount}`;

  pageNumbersEl.replaceChildren();
  for (const n of pageNumbers(page, pageCount)) {
    if (n === '…') {
      const gap = document.createElement('span');
      gap.className = 'pager-gap';
      gap.textContent = '…';
      pageNumbersEl.append(gap);
      continue;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pager-btn pager-num';
    btn.textContent = n;
    btn.dataset.page = n;
    btn.setAttribute('aria-label', `עמוד ${n}`);
    if (n === page) btn.setAttribute('aria-current', 'page');
    pageNumbersEl.append(btn);
  }
}

function goToPage(n) {
  view.page = n;
  render();
  // Bring the top of the list into view if the user scrolled down to the pager.
  const top = listEl.getBoundingClientRect().top;
  if (top < 0) toolbarEl.scrollIntoView({ block: 'start' });
}

pagePrevEl.addEventListener('click', () => goToPage(view.page - 1));
pageNextEl.addEventListener('click', () => goToPage(view.page + 1));
pageNumbersEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-page]');
  if (btn) goToPage(Number(btn.dataset.page));
});

// ---------- toolbar ----------
// Any change to the filters, the search or the sort goes back to page 1.

function resetFilters() {
  view.status = 'all';
  view.category = 'all';
  view.search = '';
  view.page = 1;
  searchEl.value = '';
  toolbarEl.querySelector('input[name="status"][value="all"]').checked = true;
  render();
}

searchEl.addEventListener('input', () => {
  view.search = searchEl.value;
  view.page = 1;
  render();
});

toolbarEl.addEventListener('change', (e) => {
  if (e.target.name === 'status') view.status = e.target.value;
  else if (e.target === categoryEl) view.category = categoryEl.value;
  else if (e.target === sortByEl) view.by = sortByEl.value;
  else return;
  view.page = 1;
  render();
});

sortDirEl.addEventListener('click', () => {
  view.dir = view.dir === 'asc' ? 'desc' : 'asc';
  view.page = 1;
  render();
});

function renderCard(todo, today) {
  const li = document.createElement('li');
  li.className = 'card' + (todo.done ? ' is-done' : '');
  li.dataset.id = todo.id;

  // Done checkbox
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'card-check';
  checkbox.checked = todo.done;
  checkbox.setAttribute('aria-label', `סימון "${todo.title}" כבוצעה`);
  checkbox.addEventListener('change', () => toggleDone(todo, checkbox));

  // Body: title + meta
  const body = document.createElement('div');
  body.className = 'card-body';

  const title = document.createElement('button');
  title.type = 'button';
  title.className = 'card-title';
  title.textContent = todo.title;
  title.title = 'לחצו לעריכה';
  title.addEventListener('click', () => startEdit(todo, title));

  const meta = document.createElement('div');
  meta.className = 'card-meta';

  const badge = document.createElement('span');
  badge.className = `badge badge-${todo.priority}`;
  badge.textContent = PRIORITY_LABELS[todo.priority] ?? todo.priority;

  const category = document.createElement('span');
  category.className = 'chip';
  category.textContent = CATEGORY_LABELS[todo.category] ?? todo.category;

  meta.append(badge, category);

  if (todo.dueDate) {
    const due = document.createElement('span');
    const overdue = !todo.done && todo.dueDate < today;
    due.className = 'due' + (overdue ? ' is-overdue' : '');
    due.textContent = (overdue ? 'באיחור · ' : '') + formatDate(todo.dueDate);
    meta.append(due);
  }

  body.append(title, meta);

  // Delete
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'btn-icon';
  del.setAttribute('aria-label', `מחיקת "${todo.title}"`);
  del.textContent = '✕';
  del.addEventListener('click', () => removeTodo(todo));

  li.append(checkbox, body, del);
  return li;
}

// ---------- actions ----------

async function load() {
  statusEl.textContent = 'טוען משימות…';
  statusEl.className = 'message message-loading';
  try {
    todos = await getTodos();
    render();
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.className = 'message message-error';
  }
}

async function toggleDone(todo, checkbox) {
  clearError();
  checkbox.disabled = true;
  try {
    replaceTodo(await updateTodo(todo.id, { done: checkbox.checked }));
    render();
  } catch (err) {
    checkbox.checked = !checkbox.checked;
    checkbox.disabled = false;
    showError(err.message);
  }
}

function startEdit(todo, titleEl) {
  clearError();
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'card-title-input';
  input.value = todo.title;
  input.setAttribute('aria-label', 'עריכת כותרת');

  let finished = false;
  const finish = async (save) => {
    if (finished) return;
    finished = true;
    const newTitle = input.value.trim();
    if (!save || newTitle === todo.title) {
      render();
      return;
    }
    if (!newTitle) {
      showError('הכותרת לא יכולה להיות ריקה.');
      render();
      return;
    }
    input.disabled = true;
    try {
      replaceTodo(await updateTodo(todo.id, { title: newTitle }));
    } catch (err) {
      showError(err.message);
    }
    render();
  };

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));

  titleEl.replaceWith(input);
  input.focus();
  input.select();
}

async function removeTodo(todo) {
  clearError();
  if (!confirm(`למחוק את המשימה "${todo.title}"?`)) return;
  try {
    await deleteTodo(todo.id);
    todos = todos.filter((t) => t.id !== todo.id);
    render();
  } catch (err) {
    showError(err.message);
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();

  const data = new FormData(form);
  const title = data.get('title').trim();
  if (!title) {
    showError('יש לכתוב כותרת למשימה.');
    form.title.focus();
    return;
  }

  const newTodo = {
    title,
    priority: data.get('priority'),
    category: data.get('category'),
  };
  if (data.get('dueDate')) newTodo.dueDate = data.get('dueDate');

  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    todos.push(await addTodo(newTodo));
    render();
    form.title.value = '';
    form.dueDate.value = '';
    form.title.focus();
  } catch (err) {
    showError(err.message);
  } finally {
    submit.disabled = false;
  }
});

load();

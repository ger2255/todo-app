import { getTodos, addTodo, updateTodo, deleteTodo } from './api.js';

const CATEGORY_LABELS = { personal: 'אישי', work: 'עבודה', home: 'בית', study: 'לימודים' };
const PRIORITY_LABELS = { high: 'גבוהה', medium: 'בינונית', low: 'נמוכה' };
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

const listEl = document.getElementById('todo-list');
const statusEl = document.getElementById('status');
const summaryEl = document.getElementById('summary');
const errorEl = document.getElementById('form-error');
const form = document.getElementById('add-form');

let todos = [];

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

function sortTodos(list) {
  // Open first, then by due date (no date last), then by priority.
  return [...list].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const da = a.dueDate || '9999-99-99';
    const db = b.dueDate || '9999-99-99';
    if (da !== db) return da < db ? -1 : 1;
    return (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
  });
}

function replaceTodo(updated) {
  todos = todos.map((t) => (t.id === updated.id ? updated : t));
}

// ---------- rendering ----------

function render() {
  listEl.replaceChildren();

  const open = todos.filter((t) => !t.done).length;
  summaryEl.textContent = todos.length
    ? `${open} פתוחות מתוך ${todos.length}`
    : '';

  if (todos.length === 0) {
    statusEl.textContent = 'אין משימות עדיין. הוסיפו משימה למעלה.';
    statusEl.className = 'message message-empty';
    return;
  }
  statusEl.textContent = '';
  statusEl.className = 'message';

  const today = todayISO();
  for (const todo of sortTodos(todos)) {
    listEl.append(renderCard(todo, today));
  }
}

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

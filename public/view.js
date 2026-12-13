// Pure view helpers: each takes a list and the current choices and returns a NEW list.
// They never change the list they are given and never talk to the server.

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

/**
 * @param {Array} todos
 * @param {{ status?: 'all'|'open'|'done', category?: string, search?: string }} choices
 */
export function filterTodos(todos, { status = 'all', category = 'all', search = '' } = {}) {
  const query = search.trim().toLowerCase();
  return todos.filter((t) => {
    if (status === 'open' && t.done) return false;
    if (status === 'done' && !t.done) return false;
    if (category !== 'all' && t.category !== category) return false;
    if (query && !String(t.title).toLowerCase().includes(query)) return false;
    return true;
  });
}

// Returns the comparable value for a sort key, or null when the todo has none.
function sortValue(todo, by) {
  switch (by) {
    case 'priority':
      return PRIORITY_RANK[todo.priority] ?? null;
    case 'createdAt':
      return todo.createdAt || null;
    case 'dueDate':
    default:
      return todo.dueDate || null;
  }
}

/**
 * @param {Array} todos
 * @param {{ by?: 'dueDate'|'priority'|'createdAt', dir?: 'asc'|'desc' }} choices
 * Ascending means: earliest date first, or high priority first.
 * Todos without a value (e.g. no due date) always go last. Ties keep a stable order by id.
 */
export function sortTodos(todos, { by = 'dueDate', dir = 'asc' } = {}) {
  const sign = dir === 'desc' ? -1 : 1;
  return [...todos].sort((a, b) => {
    const va = sortValue(a, by);
    const vb = sortValue(b, by);
    if (va === null && vb !== null) return 1;
    if (vb === null && va !== null) return -1;
    if (va !== null && vb !== null && va !== vb) return (va < vb ? -1 : 1) * sign;
    return a.id - b.id;
  });
}

/** Filter, then sort. */
export function applyView(todos, choices) {
  return sortTodos(filterTodos(todos, choices), choices);
}

/**
 * Returns one page of a list.
 * @param {Array} todos   the (already filtered and sorted) list
 * @param {number} page   1-based page number; clamped to 1..pageCount
 * @param {number} pageSize
 * @returns {{ items: Array, page: number, pageCount: number }}
 *   pageCount is at least 1, so an empty list is "page 1 of 1" with no items.
 *   If `page` is past the end (e.g. the last page was emptied), the last page is returned.
 */
export function paginate(todos, page, pageSize) {
  const size = Math.max(1, Math.floor(pageSize) || 1);
  const pageCount = Math.max(1, Math.ceil(todos.length / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const start = (current - 1) * size;
  return { items: todos.slice(start, start + size), page: current, pageCount };
}

/** Distinct categories in the data, in first-seen order. */
export function categoriesOf(todos) {
  return [...new Set(todos.map((t) => t.category).filter(Boolean))];
}

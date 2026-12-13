// The only module that talks to the server.
const BASE = '/api/todos';

async function request(url, options = {}) {
  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    });
  } catch {
    throw new Error('השרת לא עונה. ודאו שהוא פועל ונסו שוב.');
  }

  if (!res.ok) {
    let message = `שגיאה מהשרת (${res.status})`;
    try {
      const data = await res.json();
      if (data && data.error) message = data.error;
    } catch {
      // Body was not JSON; keep the generic message.
    }
    throw new Error(message);
  }

  return res.status === 204 ? null : res.json();
}

export function getTodos() {
  return request(BASE);
}

export function addTodo(todo) {
  return request(BASE, { method: 'POST', body: JSON.stringify(todo) });
}

export function updateTodo(id, changes) {
  return request(`${BASE}/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
}

export function deleteTodo(id) {
  return request(`${BASE}/${id}`, { method: 'DELETE' });
}

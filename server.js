const fs = require('fs');
const path = require('path');
const express = require('express');

const PORT = 3000;
const ALLOWED_PATCH_FIELDS = ['title', 'done', 'priority', 'category', 'dueDate'];

// Loaded once at startup; changes live in memory only and are never written back.
let todos = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'todos.json'), 'utf8')
);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function findTodo(req) {
  const id = Number(req.params.id);
  return todos.find((t) => t.id === id);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

app.get('/api/todos', (req, res) => {
  res.json(todos);
});

app.get('/api/todos/:id', (req, res) => {
  const todo = findTodo(req);
  if (!todo) return res.status(404).json({ error: 'Todo not found' });
  res.json(todo);
});

app.post('/api/todos', (req, res) => {
  const body = req.body || {};
  if (!isNonEmptyString(body.title)) {
    return res.status(400).json({ error: 'title is required' });
  }

  const nextId = todos.reduce((max, t) => Math.max(max, t.id), 0) + 1;
  const todo = {
    id: nextId,
    title: body.title,
    done: false,
    priority: body.priority ?? 'medium',
    category: body.category ?? 'personal',
    dueDate: body.dueDate ?? null,
    createdAt: new Date().toISOString(),
  };
  todos.push(todo);
  res.status(201).json(todo);
});

app.patch('/api/todos/:id', (req, res) => {
  const todo = findTodo(req);
  if (!todo) return res.status(404).json({ error: 'Todo not found' });

  const body = req.body || {};
  if ('title' in body && !isNonEmptyString(body.title)) {
    return res.status(400).json({ error: 'title must be a non-empty string' });
  }
  if ('done' in body && typeof body.done !== 'boolean') {
    return res.status(400).json({ error: 'done must be a boolean' });
  }

  for (const field of ALLOWED_PATCH_FIELDS) {
    if (field in body) todo[field] = body[field];
  }
  res.json(todo);
});

app.delete('/api/todos/:id', (req, res) => {
  const index = todos.findIndex((t) => t.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({ error: 'Todo not found' });
  todos.splice(index, 1);
  res.status(204).end();
});

// Unknown routes.
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Errors, including malformed JSON bodies.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Express 5 passes listen errors (e.g. port in use) to this callback.
app.listen(PORT, (err) => {
  if (err) {
    console.error(`Could not start server on port ${PORT}: ${err.message}`);
    process.exit(1);
  }
  console.log(`Server listening on http://localhost:${PORT}`);
});

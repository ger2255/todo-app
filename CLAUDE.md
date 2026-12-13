# Todos API

A small REST API for todos, under `/api/todos`. Run it with `npm start`; it listens on port 3000.

## Rules
- **Express only.** Do not add any other npm packages.
- **Data is in memory.** `server.js` loads `data/todos.json` into an array once at startup. Changes live only in that array, so a restart brings the mock data back. Never write to `data/todos.json`.
- **Every answer is JSON with the right status code:**
  - 200 OK, 201 Created, 400 for bad input, 404 when not found.
  - Errors use the shape `{"error": "..."}`.
  - The only exception is 204 (successful DELETE), which has no body.

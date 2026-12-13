# Todos app

A small REST API for todos under `/api/todos`, plus a Hebrew (RTL) front end in `public/`. The same Express server serves both through `express.static`. Run it with `npm start` and open http://localhost:3000.

## Rules
- **Express only.** Do not add any other npm packages.
- **Data is in memory.** `server.js` loads `data/todos.json` into an array once at startup. Changes live only in that array, so a restart brings the mock data back. Never write to `data/todos.json`.
- **Every API answer is JSON with the right status code:**
  - 200 OK, 201 Created, 400 for bad input, 404 when not found.
  - Errors use the shape `{"error": "..."}`.
  - The only exception is 204 (successful DELETE), which has no body.
- **Front end:**
  - Plain HTML, CSS and JavaScript modules: no framework and no build step.
  - The page reaches the server only through `public/api.js`. No other file calls `fetch`.
  - `public/app.js` handles the UI.
  - Filtering, sorting and paging (10 per page) happen in the browser only, through the pure functions in `public/view.js`. They return a new list, never change the one they get, and send no requests.
  - The page must not scroll sideways at 360px width.

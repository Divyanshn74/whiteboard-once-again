# Visual Whiteboard — Frontend (Sprint 2)

The interactive React client for the **Visual Whiteboard** application.
It connects to the secure Spring Boot backend (Sprint 1) and provides an
interactive drawing surface powered by **Fabric.js**.

> **Sprint 2** — The Interactive Client & UI.

---

## Tech Stack

| Layer        | Technology                                   |
|--------------|----------------------------------------------|
| Framework    | React 18 (Vite 5)                            |
| Styling      | Tailwind CSS 3                               |
| Drawing      | Fabric.js 5 (`fabric.Canvas`)                |
| HTTP client  | Axios (with JWT request interceptor)         |
| Routing      | react-router-dom 6                           |

---

## Project Structure

```
frontend/
├── index.html
├── package.json
├── vite.config.js            # dev server + /api proxy to Spring Boot
├── tailwind.config.js
├── postcss.config.js
├── .env.example
└── src/
    ├── main.jsx              # app entry (BrowserRouter + AuthProvider)
    ├── App.jsx               # route definitions + auth guards
    ├── index.css            # Tailwind directives + global styles
    ├── api/
    │   ├── axiosClient.js    # Axios instance + JWT interceptor (401 handler)
    │   ├── authApi.js        # POST /api/auth/register, /login
    │   └── boardApi.js       # CRUD /api/boards
    ├── context/
    │   └── AuthContext.jsx   # app-wide auth state (login/register/logout)
    ├── components/
    │   ├── Navbar.jsx
    │   ├── ProtectedRoute.jsx
    │   ├── Toolbar.jsx       # Rect / Circle / Text / Color / Delete / Clear / Save
    │   └── WhiteboardComponent.jsx  # fabric.Canvas init + loadFromJSON + toJSON save
    └── pages/
        ├── Auth.jsx          # Login / Register (toggled by route)
        ├── Dashboard.jsx     # list + create boards
        └── Whiteboard.jsx    # board editor page (fetches board by id)
```

---

## Setup & Run

### Prerequisites
- Node.js 18+ and npm
- The Spring Boot backend running on `http://localhost:8080`
  (see the root `README.md` for backend setup)

### Install & start

```bash
cd frontend
npm install
npm run dev      # starts Vite on http://localhost:5173
```

The dev server proxies any `/api/**` request to `http://localhost:8080`
(see `vite.config.js`), so no CORS issues during development.

### Production build

```bash
npm run build    # outputs to frontend/dist
npm run preview  # preview the production build locally
```

### Environment variables

Copy `.env.example` to `.env`. In development you can leave
`VITE_API_BASE_URL` empty (the Vite proxy handles routing). For a deployed
frontend, set it to the absolute backend URL, e.g.

```
VITE_API_BASE_URL=https://api.your-domain.com
```

---

## Architecture Notes

### JWT Interceptor (`src/api/axiosClient.js`)
- A single Axios instance is shared by `authApi` and `boardApi`.
- A **request interceptor** reads `localStorage.getItem('token')` and
  attaches `Authorization: Bearer <token>` to every outgoing request.
- A **response interceptor** catches `401` responses, clears the stale
  token/user from local storage, and redirects to `/login` (skipping the
  redirect when already on a public route to avoid loops).

### Auth State (`src/context/AuthContext.jsx`)
- Hydrates the current user from `localStorage` on mount (so a hard refresh
  keeps you logged in).
- Exposes `login()`, `register()`, `logout()`, `isAuthenticated`, `loading`.
- `ProtectedRoute` uses `loading` to avoid a login-redirect flash on refresh.

### Drawing Engine (`WhiteboardComponent.jsx`)
- Creates a `new fabric.Canvas(canvasEl)` once on mount.
- Loads an existing board's `canvasState` via `canvas.loadFromJSON()` inside
  a `useEffect` keyed on the `board` prop.
- Toolbar adds `fabric.Rect`, `fabric.Circle`, and `fabric.IText`.
- **Save** serialises with `canvas.toJSON()`, `JSON.stringify`s it, and
  sends `PUT /api/boards/:id` with `{ title, canvasState }`.

---

## Manual UI Testing Protocol

> **Goal:** verify registration, board creation, drawing, and saving
> end-to-end through the UI. Requires the backend running on
> `http://localhost:8080` and the frontend on `http://localhost:5173`.
>
> Open the browser DevTools **Network** tab and **Console** while testing.

### Phase 0 — Pre-flight
- [ ] **0.1** Backend is running: `curl http://localhost:8080/api/auth/login`
      returns `400`/`405` (route exists) — not a connection refused.
- [ ] **0.2** Frontend is running: open `http://localhost:5173` — the app
      loads without console errors (only the expected Google Fonts
      403s may appear in restricted networks).

---

### Phase 1 — Registration
- [ ] **1.1** Visit `http://localhost:5173` — you are redirected to
      `/login`.
- [ ] **1.2** Click the **Register** tab (or navigate to `/register`).
      The form shows **Username**, **Email**, and **Password** fields.
- [ ] **1.3** Submit with an empty form — inline validation errors appear
      ("Username must be at least 3 characters", "Please enter a valid
      email address", "Password must be at least 6 characters").
- [ ] **1.4** Enter a fresh username (e.g. `alice`), a valid email
      (`alice@example.com`), and a password (`secret123`), then click
      **Create account**.
- [ ] **1.5** The request `POST /api/auth/register` appears in the Network
      tab with status **201**, and you are redirected to `/dashboard`.
- [ ] **1.6** The Navbar shows "Signed in as alice".
- [ ] **1.7** In DevTools → Application → Local Storage → `localhost:5173`,
      the `token` and `user` keys are present.

---

### Phase 2 — Login (existing user)
- [ ] **2.1** Click **Logout** in the navbar — you are sent to `/login`
      and the `token`/`user` keys are removed from Local Storage.
- [ ] **2.2** On the **Login** tab, enter the username `alice` and
      password `secret123`, then click **Sign in**.
- [ ] **2.3** `POST /api/auth/login` returns **200** and you are redirected
      to `/dashboard`.
- [ ] **2.4** Log in with a wrong password — a red error banner shows
      "Invalid username or password." and you stay on `/login`.
- [ ] **2.5** Open `http://localhost:5173/dashboard` directly in a new tab
      while logged out — you are redirected to `/login` (protected route
      guard works). After logging in you return to `/dashboard`.

---

### Phase 3 — Board Creation & Listing (Dashboard)
- [ ] **3.1** On the Dashboard, the heading reads
      "Welcome back, alice 👋".
- [ ] **3.2** The empty-state card "No boards yet…" is shown initially.
- [ ] **3.3** Type "Sprint Planning" in the create input and click
      **+ New Board**. `POST /api/boards` returns **201** and a new board
      card appears at the top of the grid.
- [ ] **3.4** Create a second board "Retro Board" — two cards are now
      listed, each showing Created / Updated timestamps.
- [ ] **3.5** Click **↻ Refresh** — `GET /api/boards` returns the same
      list without duplicates.
- [ ] **3.6** Click **Delete** on a board, confirm the dialog — the card
      is removed and `DELETE /api/boards/:id` returns **204**.

---

### Phase 4 — Drawing on the Whiteboard
- [ ] **4.1** Click **Open** on a board card — you are routed to
      `/board/:id` and `GET /api/boards/:id` returns **200**.
- [ ] **4.2** The editor shows the toolbar (Select / Rectangle / Circle /
      Text / Fill color / Delete / Clear / Save) and a white canvas.
- [ ] **4.3** Click **Rectangle** — a blue rectangle appears on the canvas
      and is selected (corner handles visible).
- [ ] **4.4** Drag the rectangle to a new position; drag a corner handle
      to resize it.
- [ ] **4.5** Click **Circle** — a blue circle appears; move and resize it.
- [ ] **4.6** Click **Text** — a "Double-click to edit" text box appears.
      Double-click it, type "Hello Whiteboard", then click outside to
      confirm.
- [ ] **4.7** Pick a different color with the **Fill** picker, then click
      **Rectangle** again — the new rectangle uses the chosen color.
- [ ] **4.8** Select an existing shape, change the **Fill** color — the
      selected shape's fill updates immediately.
- [ ] **4.9** Select a shape and press the **Delete** key (or click the
      **Delete** button) — the shape is removed. Confirm that pressing
      Delete while editing text does **not** delete the text object.
- [ ] **4.10** Click **Clear** then **Confirm?** — the canvas is emptied.

---

### Phase 5 — Saving & Reloading Canvas State
- [ ] **5.1** Add a rectangle, a circle, and a text node to the canvas.
- [ ] **5.2** Click **Save**. The button shows "Saving…" then the status
      banner reads "Board saved successfully." and a "Saved HH:MM:SS"
      timestamp appears by the Save button.
- [ ] **5.3** In the Network tab, `PUT /api/boards/:id` returns **200**
      and the request payload's `canvasState` is a JSON string containing
      the `objects` array (rect / circle / i-text).
- [ ] **5.4** (Optional) Cross-check with the backend:
      `curl -H "Authorization: Bearer <JWT>" http://localhost:8080/api/boards/<id>`
      — the `canvasState` field matches the saved JSON.
- [ ] **5.5** Refresh the page (F5) while on `/board/:id` — after reload,
      `GET /api/boards/:id` runs and `canvas.loadFromJSON()` restores the
      exact same rectangles, circles, and text on the canvas.
- [ ] **5.6** Click **Back** to the Dashboard, then **Open** the same
      board again — the previously saved shapes are reloaded.
- [ ] **5.7** Modify the canvas (add another shape), click **Save**, then
      reload — the latest state is persisted.

---

### Phase 6 — Error & Edge Cases
- [ ] **6.1** While logged in, delete the `token` from Local Storage and
      perform an action that hits the API (e.g. click Save) — the 401
      response interceptor clears the session and redirects to `/login`.
- [ ] **6.2** Visit a non-existent board URL (`/board/000000000000`) —
      the "Board not found." message and a "Back to dashboard" button
      are shown.
- [ ] **6.3** Resize the browser window — the canvas width follows the
      container (responsive).
- [ ] **6.4** Run `npm run build` — it completes with no errors and
      produces `frontend/dist/`.

---

## Notes on the Vite Dev Proxy

`vite.config.js` proxies `/api` → `http://localhost:8080` so the SPA can
call relative paths in development. If your backend runs on a different
host/port, either adjust the proxy `target` or set `VITE_API_BASE_URL`
in `.env` to the absolute backend URL.

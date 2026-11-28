# Findwise frontend

React + Vite + TypeScript. Talks to the FastAPI backend in `../backend`.

## Run

Requires Node.js 20.19 or newer.

```powershell
# terminal 1, from the project root (knowledgeos)
.\.venv\Scripts\Activate.ps1
uvicorn backend.app.main:app --reload

# terminal 2
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. In development, `/api/*` is proxied to `http://127.0.0.1:8000`,
so the backend needs no CORS setup. For a deployed build, set `VITE_API_URL` to the backend's origin.

## Build and type-check

```powershell
npm run build      # type-checks, then builds to dist/
npm run typecheck
```

## Accounts and data

Everyone signs up with a name, email and password (at least 8 characters).
The backend stores accounts and documents in SQLite at `backend/findwise.db`
(override with the `FINDWISE_DB` environment variable). Passwords are hashed with
scrypt; sessions use an HttpOnly cookie. Each account only sees its own documents.

| Feature | Endpoint |
| --- | --- |
| Sign up, sign in, sign out, current account | `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout`, `GET/PATCH /auth/me` |
| Upload and text extraction | `POST /documents/upload` |
| Library | `GET /documents`, `GET /documents/{id}`, `DELETE /documents/{id}` |
| Connection status | `GET /health` |

Search, topics, the connections map and insights are computed in the browser from your
documents' text (`src/lib/text.ts`). Four sample documents (`src/lib/samples.ts`) are shown
alongside your own until you hide them in Settings.

In production, serve the frontend and API from the same site and set
`FINDWISE_COOKIE_SECURE=true` so the session cookie is only sent over HTTPS.

## Design system

- `src/styles/tokens.css` holds colour, type, spacing, radius and shadow tokens, with notes on each colour's job.
- `src/styles/base.css` holds typography, buttons, inputs, tags, the paper surface and toasts.
- `src/styles/app.css` holds the app shell, upload tray and document sheets.
- `src/styles/pages.css` holds covers, pins, colour blocks and per-page layouts.
- `src/lib/cover.ts` draws each document's illustrated cover from its id, so the same document always gets the same cover.

The fonts (Instrument Serif and DM Sans) are bundled through `@fontsource`, so nothing loads from third-party servers.
The 3D scene (`src/three/PaperScene.ts`) loads only on the landing page, pauses when off-screen,
and renders a single still frame when reduced motion is on.

# StagePass - Event Ticket Booking System

StagePass is a full-stack event discovery and ticket booking application. Users can search upcoming events, reserve tickets, and manage their bookings. Administrators can manage the event catalogue and venue capacity through a protected interface.

## Features

### Attendees

- Register as a user, sign in, and keep an authenticated session.
- Discover upcoming concerts, conferences, sports, and theatre events.
- Search by event name, venue, category, date range, and price range, with paginated results.
- Choose a ticket quantity, see the total before booking, and receive availability feedback.
- View booking history and cancel eligible bookings with confirmation.

### Administrators

- Create, edit, and delete events.
- Add seats to an event and review current availability.
- Use admin controls protected by the backend role authorization.

The responsive interface includes category-filtered event cards, advanced search controls, booking dialogs, ticket-style booking history, loading and empty states, and visible error and success feedback.

## Technology and architecture

This repository contains separate frontend and backend npm projects:

- **Frontend:** React, TypeScript, Vite, React Router, and Tailwind CSS.
- **Backend:** Node.js, TypeScript, Express, Zod validation, JWT authentication, and bcrypt password hashing.
- **Persistence:** Prisma ORM with SQLite; booking operations use database transactions.
- **Tests:** Vitest and React Testing Library on the frontend; Jest and Supertest on the backend.

The backend uses route, controller, service, and repository layers. The frontend calls the backend under `/api`; its API base is configurable with `VITE_API_URL`.

## Requirements

- Node.js and npm.
- No separate database service is needed for the default SQLite setup.

## Setup

### Backend

From the repository root:

```sh
cd backend
npm install
```

Copy `.env.example` to `.env`. Set a private, randomly generated `JWT_SECRET` and a local `ADMIN_PASSWORD` before seeding. Keep `.env` out of version control; do not use example placeholders as credentials.

Generate the Prisma client, apply the checked-in migration, seed an administrator, and start the API:

```sh
npm run prisma:generate
npm run prisma:migrate
npm run seed
npm run dev
```

The API defaults to port `4000`, SQLite at `file:./prisma/dev.db`, and CORS origin `http://localhost:5173`. Its health check is `GET http://localhost:4000/api/health`.

To load the 12 fixed-code demo events and a demo `USER`, set `DEMO_USER_PASSWORD` in `backend/.env` (at least six characters) and run:

```sh
npm run seed:demo
```

This seed can be rerun without duplicating its events. Never commit the local database or `.env` file.

### Frontend

In another terminal, from the repository root:

```sh
cd frontend
npm install
```

Copy `.env.example` to `.env` and set `VITE_API_URL` to the backend API base URL. The local default is `http://localhost:4000/api`; make sure the backend `CORS_ORIGIN` matches the frontend origin. Start Vite with:

```sh
npm run dev
```

Open the local address printed by Vite, normally `http://localhost:5173`.

### Environment variables

| Variable | Project | Purpose |
| --- | --- | --- |
| `PORT` | Backend | Express listening port (default `4000`) |
| `NODE_ENV` | Backend | Runtime environment label (default `development`) |
| `DATABASE_URL` | Backend | Prisma SQLite connection URL (example `file:./prod.db`) |
| `JWT_SECRET` | Backend | Secret used to sign and verify tokens; configure a private value |
| `JWT_EXPIRES_IN` | Backend | Token lifetime (default `1h`) |
| `CORS_ORIGIN` | Backend | Allowed frontend origin (default `http://localhost:5173`) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Backend seed | Local administrator account values |
| `DEMO_USER_PASSWORD` | Demo seed | Password for the demo user; at least six characters |
| `VITE_API_URL` | Frontend | Backend API base URL (default `http://localhost:4000/api`) |

The backend has a development fallback if `JWT_SECRET` is missing. Always set a private secret in local and deployed environments. The checked-in `.env.example` files are templates, not safe production credentials.

## Database migrations and seeds

The Prisma schema is `backend/prisma/schema.prisma`; migrations are stored in `backend/prisma/migrations/`. From `backend/`:

```sh
npm run prisma:generate
npm run prisma:migrate
npm run seed
```

`npm run seed` creates or updates the configured administrator. `npm run seed:demo` upserts 12 upcoming events across the four categories and a demo `USER`. SQLite database files are local development data and should remain untracked.

## Deployment

**Live demo:** https://event-ticket-booking-dun-delta.vercel.app

### Render backend

1. Create a Render Web Service from this repository and set its **Root Directory** to `backend`.
2. Use `npm install && npm run build` as the build command and `npm run start:prod` as the start command. The production start script applies deployed Prisma migrations, runs the idempotent admin and demo seeds, then starts the API. Render provides the `PORT` environment variable.
3. Configure `DATABASE_URL`, a private `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `DEMO_USER_PASSWORD`. The `.env.example` documents these variables. Add a persistent disk for SQLite and point `DATABASE_URL` at its mounted file path in production; the example `file:./prod.db` is suitable only when that path is persistent.
4. Set `CORS_ORIGIN` to the deployed Vercel origin. Multiple allowed origins can be comma-separated, for example the production URL and a preview URL. Set `JWT_EXPIRES_IN` if the default one-hour token lifetime is unsuitable.

### Vercel frontend

1. Import the repository into Vercel and set the **Root Directory** to `frontend`.
2. Use `npm run build` as the build command and `dist` as the output directory. `frontend/vercel.json` rewrites application routes to `index.html` for client-side routing.
3. Set `VITE_API_URL` to the Render API base URL ending in `/api` (for example, `https://<your-render-service>.onrender.com/api`). The frontend API client uses this variable as its only API base URL. Add the Vercel origin to the backend `CORS_ORIGIN` allow-list.

Do not put backend secrets in Vercel environment variables or in any `VITE_` variable; Vite variables are exposed to browser code.

## API reference

All routes use the `/api` prefix. Health, registration, and login are public. Event reads/search, booking, cancellation, and booking history require a bearer token. Event creation, editing, deletion, and adding seats require the `ADMIN` role. Registration always assigns the `USER` role.

| Method and path | Access | Body or query | Success |
| --- | --- | --- | --- |
| `GET /health` | Public | - | `200 { "status": "ok" }` |
| `POST /auth/register` | Public | `{ name, email, password }` | `201 { token, user }` |
| `POST /auth/login` | Public | `{ email, password }` | `200 { token, user }` |
| `GET /events?page=1&limit=10` | Authenticated | Pagination | `200 { items, total, page, limit, totalPages }` |
| `GET /events/search` | Authenticated | Filters and pagination below | `200 { items, total, page, limit, totalPages }` |
| `POST /events` | Admin | Full event object | `201` event object |
| `PUT /events/:id` | Admin | Non-empty partial event object | `200` updated event object |
| `DELETE /events/:id` | Admin | - | `200 { "message": "Event deleted" }` |
| `POST /events/:id/book` | Authenticated | `{ tickets }` (positive integer) | `201` booking object with event |
| `GET /bookings/me` | Authenticated | - | `200` array of the current user's bookings |
| `POST /bookings/:id/cancel` | Authenticated owner | - | `200` cancelled booking object |
| `POST /events/:id/add-seats` | Admin | `{ seats }` (positive integer) | `200` updated event object |

Search accepts `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice`, `page`, and `limit`. Price values are integer minor currency units. Dates must be parseable ISO date/time strings. Pagination defaults to page `1`, limit `10`; the maximum limit is `100`. Without date bounds the search returns upcoming events; supplied date bounds define the requested range.

An event contains `id`, `eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPriceMinor`, and `seatsAvailable` (plus timestamps). Categories are `concert`, `conference`, `sports`, and `theatre`. A booking contains `id`, `userId`, `eventId`, `tickets`, `totalPriceMinor`, `bookedAt`, `status`, and its event. Prices are represented in integer minor units throughout the API.

Request validation errors return `400`. Missing, invalid, or expired tokens return `401`; insufficient role or booking ownership returns `403`; missing resources return `404`; conflicts such as duplicate event codes or unavailable seats return `409`. Errors use a JSON `{ "error": "..." }` response, with validation details where applicable.

## Screenshots

The following images are the application screenshots present in `screenshots/`:

### Event discovery

![Discovery dashboard with hero and search controls](<screenshots/Screenshot 2026-12-11 203145.png>)

### Event cards and booking

![Responsive event card grid](<screenshots/Screenshot 2026-12-11 203452.png>)

![Ticket quantity and booking total dialog](<screenshots/Screenshot 2026-12-11 203538.png>)

### Booking history

![My Bookings page with a confirmed ticket](<screenshots/Screenshot 2026-12-11 203629.png>)

![Event discovery page with filters and event cards](<screenshots/Screenshot 2026-12-11 203701.png>)

### Admin Event Management

![Admin Event Management](screenshots/admin-event-management.png)

## Tests and builds

Verified on **2026-12-11**:

| Project | Tests | Build |
| --- | --- | --- |
| Backend | 9 suites passed; 78 tests passed | `npm run build` passed (`tsc`) |
| Frontend | 6 test files passed; 41 tests passed | `npm run build` passed (`tsc -b && vite build`) |

Run backend checks from `backend/`:

```sh
npm test
npm run build
```

Run frontend checks from `frontend/`:

```sh
npm test
npm run build
```

The frontend uses Vitest; the backend uses Jest. These results are test and build outcomes, not coverage measurements.

## Test-driven workflow

Git history records test-first RED commits followed by implementation GREEN commits and separate refactoring. For example, `0e5cf72` adds dashboard, booking, and filter tests before `3c22bd3` implements the experience; `e4df790` then extracts shared currency formatting. The date/time improvement follows the same sequence: `857368d` adds the regression tests before `29202e8` implements the default and inline validation.

## My AI Usage

Project records and commit history document assistance from Antigravity (Gemini 4 Hydrogen), OpenAI Codex, and ChatGPT. Antigravity appears in co-author trailers; the history also records Codex assessment-session and ChatGPT conversation references. In this documented workflow, AI assistance supported implementation planning, code changes, debugging, test design and execution, review, and README drafting. The human directed the milestone scope, reviewed and approved changes, and remains responsible for the project and the claims in this document.

Claude was also used during the assessment for reviewing and discussing implementation approaches. The project documentation and prompts folder include the available assessment conversation references.

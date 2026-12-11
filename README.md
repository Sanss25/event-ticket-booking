# StagePass — Event Ticket Booking System

StagePass is a full-stack event discovery and ticket booking application. Users can create an account, browse and filter upcoming events, book tickets, and manage their booking history. Administrators can create, edit, and delete events and increase event seat capacity.

## Features

- JWT-based registration and login. Public registration always creates a `USER` account.
- Authenticated upcoming-event listing and search by name, venue, category, date range, and price range.
- Paginated event results and prices represented in integer minor currency units by the API.
- Ticket booking with server-side seat availability and past-event checks.
- Booking history, owner-authorized cancellation, and seat restoration on cancellation.
- Admin-only event creation, editing, deletion, and adding seats.
- Responsive event discovery with category chips, advanced filters, availability meters, and a booking modal with live ticket totals.
- Ticket-style booking history and cancellation confirmation; admin event management in a dedicated table view.
- Loading skeletons, friendly empty/error states, toast feedback, and an adaptive navigation menu.

## Architecture and technology

The project is organized as a small monorepo:

- `backend/` — TypeScript, Express, Zod request validation, JWT authentication, bcrypt password hashing, and Prisma persistence with SQLite.
- `frontend/` — React, TypeScript, Vite, React Router, and Tailwind CSS.
- Backend tests use Jest and Supertest; frontend tests use Vitest and React Testing Library.

The backend follows route/controller/service/repository layers. Prisma owns persistence and transactional booking operations; the browser calls the `/api` routes and stores its session token and public user data in `sessionStorage`.

## Requirements

- Node.js and npm (use a current Node.js LTS release).
- No separate database server is required for the default SQLite configuration.

## Backend setup

From the repository root:

```sh
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env`. Replace `JWT_SECRET` with a private random value and set a non-placeholder `ADMIN_PASSWORD` before starting the application or seeding the admin account. Set `DEMO_USER_PASSWORD` if you plan to load the demo data. The defaults use port `4000`, SQLite, and frontend origin `http://localhost:5173`.

Then generate the Prisma client, apply the checked-in migration, seed the administrator, and start the API:

```sh
npm run prisma:generate
npm run prisma:migrate
npm run seed
npm run dev
```

The API health check is available at `GET http://localhost:4000/api/health`.

To populate the database with 12 upcoming sample events and a demo user, configure `DEMO_USER_PASSWORD` (at least six characters) and run:

```sh
npm run seed:demo
```

The demo user email is `demo.user@stagepass.local`; its password is the value configured in `DEMO_USER_PASSWORD`. The demo seed can be rerun safely and updates the fixed event codes instead of duplicating them.

## Frontend setup

In a second terminal, from the repository root:

```sh
cd frontend
npm install
```

Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL` to the backend API base URL (by default, `http://localhost:4000/api`). Start the Vite development server:

```sh
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`. The backend `CORS_ORIGIN` must match the frontend origin.

## Environment variables

| Variable | Used by | Purpose | Default in the checked-in example |
| --- | --- | --- | --- |
| `PORT` | Backend | Express listen port | `4000` |
| `NODE_ENV` | Backend | Runtime environment label | `development` |
| `DATABASE_URL` | Backend / Prisma | SQLite connection string | `file:./prisma/dev.db` |
| `JWT_SECRET` | Backend | Signs and verifies bearer tokens; set a private value | `replace-with-your-jwt-secret` |
| `JWT_EXPIRES_IN` | Backend | JWT expiration duration | `1h` |
| `CORS_ORIGIN` | Backend | Allowed browser origin | `http://localhost:5173` |
| `ADMIN_NAME` | Seed script | Seeded administrator name | `System Admin` |
| `ADMIN_EMAIL` | Seed script | Seeded administrator email | `admin@example.com` |
| `ADMIN_PASSWORD` | Seed script | Password used to create/update the seeded administrator; required | `replace-with-admin-password` |
| `DEMO_USER_PASSWORD` | Demo seed script | Password for the seeded USER account; at least 6 characters | `replace-with-demo-user-password` |
| `VITE_API_URL` | Frontend | API base URL used by the browser client | `http://localhost:4000/api` |

The `.env.example` files contain placeholders only. Do not use their placeholder secrets for a deployed environment. The backend currently falls back to the literal `dev-fallback-secret` when `JWT_SECRET` is missing, so always configure a private random value; that development fallback is not suitable for deployment. The seed command deliberately stops if `ADMIN_PASSWORD` is empty.

## Database migrations and seed

The Prisma schema is `backend/prisma/schema.prisma`; the initial migration is checked in under `backend/prisma/migrations/`. From `backend/`:

```sh
npm run prisma:generate
npm run prisma:migrate
npm run seed
```

`prisma:migrate` runs `prisma migrate dev` and creates/applies local development migrations. `npm run seed` upserts the configured administrator and assigns the `ADMIN` role. `npm run seed:demo` upserts the 12 fixed-code sample events and the `demo.user@stagepass.local` USER account. Keep the SQLite database local; database files are ignored by Git.

## API endpoints

All endpoints are rooted at `/api`. Except for health, registration, and login, endpoints require `Authorization: Bearer <token>`. Event read/search and booking routes require authentication; event administration and seat addition also require the `ADMIN` role. API errors use a JSON object with an `error` message (validation errors may include `details`).

| Method and path | Access | Request | Success response |
| --- | --- | --- | --- |
| `GET /health` | Public | — | `200 { "status": "ok" }` |
| `POST /auth/register` | Public | `{ name, email, password }` | `201 { token, user }`; new user role is `USER` |
| `POST /auth/login` | Public | `{ email, password }` | `200 { token, user }` |
| `GET /events?page=1&limit=10` | Authenticated | Optional pagination query | `200 { items, total, page, limit, totalPages }` |
| `GET /events/search` | Authenticated | Optional filters below plus pagination | `200 { items, total, page, limit, totalPages }` |
| `POST /events` | `ADMIN` | Full event object below | `201` event object |
| `PUT /events/:id` | `ADMIN` | Non-empty partial event object | `200` updated event object |
| `DELETE /events/:id` | `ADMIN` | — | `200 { "message": "Event deleted" }` |
| `POST /events/:id/book` | Authenticated | `{ tickets }` (positive integer) | `201` booking object with its event |
| `POST /bookings/:id/cancel` | Authenticated owner | — | `200` updated booking object |
| `GET /bookings/me` | Authenticated | — | `200` array of the current user's booking objects with event details |
| `POST /events/:id/add-seats` | `ADMIN` | `{ seats }` (positive integer) | `200` updated event object |

The `user` in an auth response has `id`, `name`, `email`, `role`, and `createdAt`; it does not contain a password or password hash. Invalid request bodies or query parameters return `400`. Missing, invalid, or expired credentials return `401`; insufficient role or booking ownership returns `403`; missing resources return `404`; duplicate resources and booking conflicts return `409`. Unexpected server errors return `500`.

An event object contains `id`, `eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPriceMinor`, and `seatsAvailable` (plus persistence timestamps). Event creation requires:

```json
{
  "eventCode": "JAZZ-2030",
  "name": "Summer Jazz Festival",
  "venue": "City Pavilion",
  "category": "concert",
  "dateTime": "2030-08-15T19:00:00.000Z",
  "ticketPriceMinor": 4999,
  "seatsAvailable": 50
}
```

Categories are `concert`, `conference`, `sports`, and `theatre`. Prices in API requests and responses use integer minor units (for example, `4999` represents 49.99 in the UI's currency display).

`GET /events/search` accepts `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice`, `page`, and `limit`. Price filters are integer minor units; dates must be parseable ISO date/time strings. With neither date bound supplied, search defaults to upcoming events. When a date bound is supplied, the provided range is honored. Pagination defaults to page 1 and limit 10; limit must be between 1 and 100.

A booking response includes `id`, `userId`, `eventId`, `tickets`, `totalPriceMinor`, `bookedAt`, `status`, and `event`. Insufficient seats and booking a past event return `409`; cancellation is limited to the booking owner and is rejected for started events or previously cancelled bookings.

## Tests, coverage, and builds

Results below were measured from the repository on **2026-12-11**. Coverage percentages are statement coverage unless otherwise specified.

| Area | Test result | Coverage | Build |
| --- | --- | --- | --- |
| Backend | 9 suites passed; 78 tests passed; 0 failed | 94.11% statements; 95.03% lines | `npm run build` passed (`tsc`) |
| Frontend | 5 test files passed; 38 tests passed; 0 failed | 94.20% statements across reported files; `frontend/src` 71.73%, components 100%, pages 98.09% | `npm run build` passed (`tsc -b && vite build`) |

Run backend verification from `backend/`:

```sh
npm test
npm run test:coverage
npm run build
```

Run frontend verification from `frontend/`:

```sh
npm test
npm run test:coverage
npm run build
```

The production TypeScript build excludes `src/__tests__`; Vitest runs those files separately. Coverage output includes frontend config, entrypoint, and type-only files, which are not directly executed by component tests.

## Screenshots

No real application screenshots are currently included in the repository.

## My AI Usage

I used OpenAI Codex to help inspect the existing implementation and API contracts, plan and review frontend work, improve responsive layouts, draft this documentation, and run the project checks. Earlier project commits also record Antigravity (Gemini 4 Hydrogen) as a co-author. AI assistance did not replace review of the backend contracts or execution of the test and build commands; the results above are from those actual runs. I reviewed the generated changes and remain responsible for the code and for validating it in the intended deployment environment.

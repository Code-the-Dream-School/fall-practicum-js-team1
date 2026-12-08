# Hand Me Down

A full-stack web app where families give away and claim free baby and toddler gear in their community. Owners post items, neighbors ask for them, the owner chooses who gets it, and the two chat to arrange the pickup.

Built by Team 1 for the Code the Dream Fall Practicum.

## Live Demo

- **Frontend:** [fall-practicum-js-team1.vercel.app](https://fall-practicum-js-team1.vercel.app) on Vercel (`frontend/vercel.json` sends `/api` calls to the backend)
- **Backend:** deployed on Render at `https://hand-me-down-thdo.onrender.com`
- **Database:** PostgreSQL (Neon)

## Problem Statement

Baby and toddler items are expensive and are used for only a short time. Hand Me Down lets families pass on what their children outgrew and lets other families find useful gear for free, which reduces waste and helps the community.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/home.jpeg" alt="Home page with search and filters" width="400"><br><sub><b>Home:</b> browse, search and filter</sub></td>
    <td align="center"><img src="docs/screenshots/item-details.jpeg" alt="Item details page" width="400"><br><sub><b>Item details</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/profile.jpeg" alt="Profile page with donations and stats" width="400"><br><sub><b>Profile:</b> donations and stats</sub></td>
    <td align="center"><img src="docs/screenshots/about.jpeg" alt="About page" width="400"><br><sub><b>About</b></sub></td>
  </tr>
</table>

## Features

- Register (with reCAPTCHA) and log in. The login is a secure cookie, and every change request also sends a CSRF token
- Post an item with up to 6 photos (uploaded to Cloudinary), a category, condition, child age range and a private pickup address
- Browse items with search, category, condition, age and city filters, and a "Load more" button
- Item details page with a photo gallery
- Claim an item. The owner approves or declines each request, and only one family is approved at a time
- The pickup address is shared only with the approved claimer
- Mark an item as picked up, mark a claimer as a no-show, cancel a claim
- Withdraw an item and restore it later
- Private messages between the owner and the claimer on each claim, encrypted in the database, with live updates through Socket.IO and unread counts
- Profile with My donations, My claims and stats
- Saved addresses: list them and add a new one
- Light and dark theme, and a layout that works on phones and desktops
- Mock mode so the frontend can run without the backend

## Tech Stack

### Frontend

- React 19 and TypeScript, built with Vite
- React Router
- Tailwind CSS 4 and shadcn/ui (Radix UI)
- TanStack Query for server data and Zustand for client state
- React Hook Form and Zod for forms and validation
- Axios, with `axios-mock-adapter` for mock mode
- Socket.IO client for live messages
- Vitest and React Testing Library for tests

### Backend

- Node.js and Express 5, written in TypeScript
- Prisma 7 with PostgreSQL
- Zod for request validation
- JWT in an httpOnly cookie, bcrypt for passwords, CSRF token header
- Socket.IO for live message updates
- Cloudinary for photo uploads
- Helmet, CORS and rate limiting (the limits are only on in production)
- Jest for tests

### Tooling

- Git and GitHub, with Jira for tickets
- GitHub Actions CI on pull requests to `dev` and `main`
- ESLint and Prettier

## Project Structure

```text
fall-practicum-js-team1/
├── .github/
│   ├── workflows/ci.yml
│   └── pull_request_template.md
├── docs/screenshots/
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── store/
│   │   └── types/
│   ├── .env.example
│   └── vite.config.ts
│
└── backend/
    ├── docs/api.md
    ├── prisma/
    │   ├── schema/
    │   ├── seed-data/
    │   └── seed.ts
    ├── src/
    │   ├── controllers/
    │   ├── routes/
    │   ├── middleware/
    │   ├── validator/
    │   ├── utils/
    │   ├── app.ts
    │   ├── server.ts
    │   └── socket.ts
    ├── tests/
    └── .env.example
```

## Setup and Installation

### Prerequisites

- [NVM](https://github.com/nvm-sh/nvm#installing-and-updating)
- Node.js 26 (the version is pinned in `backend/.nvmrc`)
- npm
- PostgreSQL 18, local, in Docker or hosted (for example Neon)

### 1. Clone the repo

```bash
git clone https://github.com/Code-the-Dream-School/fall-practicum-js-team1.git
cd fall-practicum-js-team1
```

### 2. Database

This app uses PostgreSQL 18. Pick one way to run it.

#### Natively hosted

Mac:

```bash
brew install postgresql@18
brew services start postgresql@18
```

Windows: download [PostgreSQL 18 from the official installer](https://www.postgresql.org/download/windows/) and check that the PostgreSQL service is "Running".

Linux:

```bash
sudo apt install postgresql
sudo service postgresql start
```

Start the `psql` shell.

- **Mac/Linux:** check your username with `whoami`, then run `psql` (or `psql -U postgres`).
- **Windows:** `"C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost`

Then create the database:

```sql
CREATE DATABASE hand_me_down OWNER <your-user>;
\q
```

If your user does not exist yet, run this first:

- **Mac/Linux:** `CREATE ROLE <your-user> LOGIN CREATEDB;`
- **Windows:** `CREATE ROLE mypguser LOGIN CREATEDB PASSWORD '<pg-password>';` (and use `mypguser` as the owner)

#### Docker hosted

See the [Postgres Docker Hub repo](https://hub.docker.com/_/postgres/) for available versions.

```bash
docker pull postgres:18
docker run --name ctd-psql-fall1-practicum -e POSTGRES_USER=<username> -e POSTGRES_PASSWORD=<password> -e POSTGRES_DB=hand_me_down -p 5432:5432 -v ctd-psql-fall1-practicum-data:/var/lib/postgresql/ -d postgres:18
```

#### Hosted (Neon)

Create a database on [Neon](https://neon.tech) and copy its connection string into `DATABASE_URL`.

### 3. Backend

```bash
cd backend
nvm install
npm install
cp .env.example .env
```

Fill in `backend/.env`. Every variable is listed in `backend/.env.example`:

| Variable                                                               | What it is                                                                                    |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `PORT`                                                                 | Port for the API, `3000` by default                                                           |
| `NODE_ENV`                                                             | `development` or `production`                                                                 |
| `CLIENT_URL`                                                           | The frontend address allowed to call the API, `http://localhost:5173` by default              |
| `DATABASE_URL`                                                         | PostgreSQL connection string (see below)                                                      |
| `JWT_SECRET`                                                           | Any long random string, used to sign login tokens                                             |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary account, needed to upload photos                                                   |
| `MESSAGE_ENCRYPTION_KEY`                                               | 64 hex characters that encrypt chat messages. Make one with `openssl rand -hex 32`            |
| `RECAPTCHA_SECRET`                                                     | reCAPTCHA v2 secret for the register page. Outside production the check is skipped without it |
| `RECAPTCHA_BYPASS`                                                     | Optional private value that lets scripts and tests skip reCAPTCHA                             |

`DATABASE_URL` examples:

- **Mac:** `postgresql://<username>@localhost/hand_me_down?host=/tmp`
- **Linux:** `postgresql://<username>@localhost/hand_me_down?host=/var/run/postgresql`
- **Windows:** `postgresql://mypguser:<pg-password>@localhost/hand_me_down`
- **Docker:** `postgresql://<username>:<pg-password>@localhost:<port>/hand_me_down`
- **Neon:** the connection string from your Neon dashboard

Keep the same `MESSAGE_ENCRYPTION_KEY` for a database. If you change it, old messages can no longer be read.

Create the tables, check the connection and (optionally) add test data:

```bash
npm run db:migrate
npm run db:check
npm run db:seed
```

`db:check` prints `Database connection successful` when it works. You can also run `npx prisma migrate status`, which should say `Database schema is up to date!`.

`db:seed` adds test users (with addresses), categories, items, photos and claims. It is idempotent, so running it again does not add the same data twice. The test accounts are `admin@example.com`, `fake_user1@example.com` and `fake_user2@example.com`, and all three use the password `Password123`.

Start the API:

```bash
npm run dev
```

The backend runs on `http://localhost:3000`, and `GET /api/health` tells you it is up.

### 4. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

The frontend runs on `http://localhost:5173`.

| Variable                    | What it is                                                                        |
| --------------------------- | --------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`         | Backend address, `http://localhost:3000` by default                               |
| `VITE_USE_MOCKED_API_CALLS` | `true` uses fake data and needs no backend. Set it to `false` to use the real API |
| `VITE_RECAPTCHA_SITE_KEY`   | Optional reCAPTCHA v2 site key. Leave it out to skip the box                      |
| `VITE_SOCKET_URL`           | Optional websocket address when it differs from the API address                   |

The `.env.example` file turns mock mode on. To work with the real backend, set `VITE_USE_MOCKED_API_CALLS=false` in `frontend/.env.local` and restart `npm run dev`. In mock mode you can log in as `jane@example.com` with the password `Password123`. A production build always ignores mock mode.

### How the frontend reaches the backend

In development the frontend calls the backend through a Vite proxy.

- In frontend code, use a relative path such as `/api/items`
- Vite forwards every `/api` request to `http://localhost:3000` (set in `frontend/vite.config.ts`, under `server.proxy`)
- Restart `npm run dev` after you change `vite.config.ts`
- In production, `frontend/vercel.json` forwards `/api` to the Render backend

## Scripts

### Backend (`cd backend`)

| Command                                   | What it does                                     |
| ----------------------------------------- | ------------------------------------------------ |
| `npm run dev`                             | Start the API with auto-reload                   |
| `npm run build`                           | Compile TypeScript to `dist/`                    |
| `npm start`                               | Run the compiled server                          |
| `npm test`                                | Run the Jest tests                               |
| `npm run lint`                            | Run ESLint                                       |
| `npm run typecheck`                       | Check types without building                     |
| `npm run format` / `npm run format:check` | Fix or check Prettier formatting                 |
| `npm run db:migrate`                      | Apply Prisma migrations                          |
| `npm run db:generate`                     | Regenerate the Prisma client                     |
| `npm run db:seed`                         | Add test data                                    |
| `npm run db:studio`                       | Open Prisma Studio to browse the data            |
| `npm run db:reset`                        | Drop and rebuild the database (deletes all data) |
| `npm run db:check`                        | Test the database connection                     |

### Frontend (`cd frontend`)

| Command                                   | What it does                        |
| ----------------------------------------- | ----------------------------------- |
| `npm run dev`                             | Start Vite                          |
| `npm run build`                           | Type-check and build for production |
| `npm run preview`                         | Preview the production build        |
| `npm test`                                | Run the Vitest tests once           |
| `npm run test:watch`                      | Run the tests in watch mode         |
| `npm run lint`                            | Run ESLint                          |
| `npm run typecheck`                       | Check types                         |
| `npm run format` / `npm run format:check` | Fix or check Prettier formatting    |

## Running Tests

```bash
cd backend && npm test
cd frontend && npm test
```

Backend tests are in `backend/tests`. Frontend tests sit next to the files they test.

## API Overview

Every path starts with `/api`, and every response is `{ "success": true, "data": ... }` or `{ "success": false, "message": ... }`. Requests that change data need the `X-CSRF-TOKEN` header. The full request and response details are in [`backend/docs/api.md`](backend/docs/api.md).

| Area       | Endpoints                                                                                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth       | `POST /users/register`, `POST /users/logon`, `POST /users/logoff`, `GET /users/me`, `GET /users/socket-token`                                        |
| Categories | `GET /categories`                                                                                                                                    |
| Addresses  | `GET /addresses`, `POST /addresses`                                                                                                                  |
| Items      | `GET /items`, `POST /items`, `GET /items/:id`, `PATCH /items/:id/withdraw`, `PATCH /items/:id/restore`, `PATCH /items/:id/picked-up`                 |
| Uploads    | `POST /uploads/signature` (signed Cloudinary upload)                                                                                                 |
| Claims     | `POST /items/:id/claims`, `GET /items/:id/claims`, `PATCH /claims/:id` (approve or decline), `PATCH /claims/:id/cancel`, `PATCH /claims/:id/no-show` |
| Messages   | `GET /claims/:id/messages`, `POST /claims/:id/messages`, `PATCH /claims/:id/messages/read`, `GET /claims/unread-counts`                              |
| Profile    | `GET /profile/items`, `GET /profile/requests`, `GET /profile/claims`, `GET /profile/stats`                                                           |
| Health     | `GET /health`                                                                                                                                        |

## Team and Collaboration

### Team Members

- Frank
- Lee
- Eriko
- Nasistu
- Yikalo

### Workflow

- Track tasks in Jira, one pull request per ticket
- Create feature branches from `dev`, for example `feature/JIRA-39-messages-api`
- Open pull requests that target `dev`, using the pull request template
- Get at least two approvals before merging, including at least one from a mentor
- Keep `main` for stable production code
- Use Conventional Commit messages, for example `feat(auth): add reCAPTCHA to registration`

CI runs on every pull request and checks formatting and the build for the backend, and lint, formatting and the build for the frontend.

## Development Process

- Agile, sprint-based workflow
- API documented first in `backend/docs/api.md`, then built on both sides
- Mock mode lets the frontend work before the backend endpoint is ready
- Small, incremental features

## Known Issues and Limitations

- The edit item page and changing or deleting a saved address work in mock mode only, because the backend does not have those endpoints yet
- Pickup is arranged by chat, there are no push notifications or emails yet
- Search is by keyword and filters only, with no nearby search
- Messages are encrypted in the database, but only the messages, not the other claim text
- Frontend test coverage is partial

## Future Improvements

If we had more time, we would add:

- **Real emails only:** check the email at sign-up and block fake addresses
- **Forgot or change password:** one flow, either an emailed reset link or a change in settings
- **Delete your account:** let people remove their account and their data
- **Nearby search:** find gear within a few miles of your ZIP code
- **Ratings:** thank and rate families after a pickup
- **Safety tools:** report items and users, with admin moderation

## Acknowledgments

- A special shoutout to Gina and Anastasia for their guidance and support throughout the practicum
- Open-source libraries and tools used in this project

## License

This project is for educational purposes only.

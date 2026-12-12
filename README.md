# EventPass — Event Ticket Booking System (Incubyte TDD Kata)

A full-stack **Event Ticket Booking System** built with **Node.js, Express, TypeScript, PostgreSQL 16, Prisma ORM, React, Vite, and Tailwind CSS**, developed using strict **Test-Driven Development (TDD)** and transactional concurrency control.

---

## 1. Problem Statement

Event organizers and attendees need a reliable platform to publish events, search upcoming shows, book tickets without overselling seats under concurrent load, and cancel eligible reservations with accurate seat restoration. Naive check-then-update booking logic causes race conditions, negative seat counts, and inconsistent financial records when ticket prices change after purchase.

---

## 2. Project Objectives

- Implement a RESTful backend API adhering strictly to the Incubyte assessment specification.
- Enforce role-based access control (`CUSTOMER` and `ADMIN`) using JWT authentication and `bcrypt` password hashing.
- Prevent overselling and double-cancellation using PostgreSQL row-level locks (`FOR UPDATE`), database transactions, and SQL `CHECK` constraints.
- Preserve historical booking totals (`ticketPrice * tickets`) at booking time using exact `DECIMAL(10, 2)` arithmetic.
- Deliver a responsive React + TypeScript + Tailwind CSS Single Page Application covering all customer and admin workflows.
- Maintain a clear TDD Red-Green-Refactor commit history across all implementation phases.

---

## 3. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Node.js, TypeScript, Express.js 5, Prisma ORM 6.19.3, PostgreSQL 16, JWT (`jsonwebtoken`), `bcrypt`, Zod, Helmet, CORS, Swagger/OpenAPI (`swagger-ui-express`) |
| **Frontend** | React 19, TypeScript, Vite 8, React Router 7, Axios, Tailwind CSS 4, Lucide React |
| **Testing & QA** | Jest 30, Supertest, `@swc/jest`, Vitest, React Testing Library, `oxlint` |
| **Infrastructure** | Docker Compose (`postgres:16-alpine`), Git & GitHub |

---

## 4. Features

### Customer Features
- **Account Registration & Login** with JWT session persistence and role badges.
- **Upcoming Events Dashboard** displaying event code, category, venue, date/time, price, and live available seats.
- **Multi-Criteria Search & Filtering** by event name, venue, category, date range (`startDate` / `endDate`), price range (`minPrice` / `maxPrice`), and optional past events toggle.
- **Ticket Booking** with quantity validation, real-time total preview, disabled states for sold-out and already-started events, and instant seat updates.
- **My Bookings & Cancellation** displaying booking status (`CONFIRMED` / `CANCELLED`), historical total paid, booking/cancellation timestamps, and one-click cancellation before event start.

### Admin Features
- **Protected Admin Dashboard** (`/admin`) restricted to authenticated `ADMIN` users.
- **Create, Edit & Delete Events** with duplicate `eventCode` protection and delete confirmation.
- **Add Seats** (`POST /api/events/:id/add-seats`) to atomically increase seat inventory.
- **Controlled Admin Provisioning** via `x-admin-setup-key` header (`POST /api/auth/register-admin`) and local seed script (`npm run seed`).

---

## 5. Architecture Overview

```text
event-ticket-booking/
├── compose.yaml               # PostgreSQL 16 Docker service (host port 5433)
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma      # User, Event, Booking models + PostgreSQL types
│   │   └── migrations/        # SQL migrations + CHECK constraints
│   ├── prisma.config.ts       # Prisma CLI config
│   └── src/
│       ├── config/            # Validated env, Prisma client singleton, OpenAPI spec
│       ├── controllers/       # HTTP request/response mapping
│       ├── middleware/        # JWT auth, role authorization, 404 & centralized error handler
│       ├── repositories/      # Prisma & transactional SQL row-locking queries
│       ├── routes/            # Express route modules mounted under /api
│       ├── scripts/           # Development DB seed script
│       ├── services/          # Business logic & DTO transformations
│       ├── tests/             # Jest + Supertest unit, integration & E2E tests
│       ├── types/             # Express Request augmentation
│       ├── utils/             # AppError, asyncHandler, JWT, bcrypt, validation
│       ├── validators/        # Zod request & query schemas
│       ├── app.ts             # Express app configuration
│       └── server.ts          # HTTP server entrypoint & graceful shutdown
├── frontend/
│   └── src/
│       ├── api/               # Axios client & typed endpoint modules
│       ├── components/        # Navbar, Layout, EventCard, ProtectedRoute, AdminRoute
│       ├── context/           # AuthContext & ToastContext
│       ├── pages/             # EventsPage, EventDetailsPage, BookingsPage, AdminPage, LoginPage, RegisterPage
│       ├── tests/             # Vitest + React Testing Library suites
│       ├── types/             # Shared TypeScript interfaces
│       └── utils/             # Currency, date, and past-event formatting helpers
├── screenshots/               # Verified UI screenshots
├── test-reports/              # Full QA & coverage report
└── prompts/                   # Unedited AI session transcript export
```

---

## 6. Database Design

Defined in [schema.prisma](backend/prisma/schema.prisma) and [migration.sql](backend/prisma/migrations/20261212132333_init/migration.sql):

- **`User`**: `id` (UUID PK), `name`, `email` (unique), `passwordHash`, `role` (`CUSTOMER` | `ADMIN`), `createdAt`, `updatedAt`.
- **`Event`**: `id` (UUID PK), `eventCode` (unique), `name`, `venue`, `category`, `dateTime`, `ticketPrice` (`DECIMAL(10, 2)`), `seatsAvailable` (`INTEGER`), `createdAt`, `updatedAt`.
- **`Booking`**: `id` (UUID PK), `userId` (FK -> `User`), `eventId` (FK -> `Event`, `ON DELETE CASCADE`), `tickets` (`INTEGER`), `totalPrice` (`DECIMAL(10, 2)`), `bookedAt`, `cancelledAt` (nullable), `status` (`CONFIRMED` | `CANCELLED`).

PostgreSQL `CHECK` constraints enforce `seatsAvailable >= 0`, `ticketPrice >= 0`, `tickets >= 1`, and `totalPrice >= 0` at the database layer.

---

## 7. API Endpoint Documentation

Interactive Swagger UI is available at `http://localhost:5000/api/docs` (OpenAPI JSON at `/api/docs.json`) when the backend is running.

### Authentication
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a `CUSTOMER` account (ignores any supplied `role`) |
| `POST` | `/api/auth/register-admin` | Setup Key | Register an `ADMIN` account (`x-admin-setup-key` header) |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT + user DTO |
| `GET` | `/api/auth/me` | Authenticated | Return current authenticated user profile |

### Events
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/events` | Public | List upcoming events (`?includePast=true` optional) |
| `GET` | `/api/events/search` | Public | Search by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `q` |
| `GET` | `/api/events/:id` | Public | Get event details by UUID |
| `POST` | `/api/events` | Admin | Create a new event (rejects duplicate `eventCode`) |
| `PUT` | `/api/events/:id` | Admin | Update an existing event (rejects duplicate `eventCode`) |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Atomically add seats (`{ "seats": 20 }`) |

### Bookings
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | Authenticated | Book tickets (`{ "tickets": 2 }`) inside a row-locked transaction |
| `GET` | `/api/bookings/me` | Authenticated | Retrieve current user's bookings with event details |
| `POST` | `/api/bookings/:id/cancel` | Authenticated (Owner) | Cancel booking before event start and restore seats once |

---

## 8. Prerequisites

- **Node.js** `>= 20` (developed and verified on Node `v24.18.0`)
- **npm** `>= 10`
- **Docker** & **Docker Compose**

---

## 9. Environment Configuration

Copy `backend/.env.example` to `backend/.env` and configure values for your environment:

```env
DATABASE_URL="postgresql://event_admin:dev_password_123@localhost:5433/event_booking?schema=public"
PORT=5000
NODE_ENV=development
JWT_SECRET="replace-with-a-secure-random-secret-at-least-32-characters"
JWT_EXPIRES_IN="7d"
ADMIN_SETUP_KEY="replace-with-a-secure-admin-provisioning-key"
CORS_ORIGIN="http://localhost:5173"
```

Optional frontend configuration (`frontend/.env.example`):
```env
VITE_API_BASE_URL=/api
```

---

## 10. PostgreSQL Docker Setup

Start the PostgreSQL 16 container from the repository root:

```bash
docker compose up -d
docker compose ps
```

PostgreSQL is exposed on host port `5433` (`event_booking` database, user `event_admin`).

---

## 11. Backend Installation, Migrations & Execution

```bash
cd backend
npm install
npx prisma migrate dev
npx prisma generate
npm run seed        # Optional: seeds demo admin, customer, and sample events
npm run dev         # Starts Express API on http://localhost:5000
```

Production build:
```bash
npm run build
npm start
```

---

## 12. Frontend Installation & Execution

```bash
cd frontend
npm install
npm run dev         # Starts Vite SPA on http://localhost:5173 (proxies /api -> localhost:5000)
```

Production build:
```bash
npm run build
```

---

## 13. Testing Instructions

### Backend Tests (Jest + Supertest against PostgreSQL)
```bash
cd backend
npm run typecheck
npm test
npm run test:coverage
```

### Frontend Tests (Vitest + React Testing Library)
```bash
cd frontend
npm run typecheck
npm run lint
npm test
```

> **Note:** Backend integration tests clean the `Booking`, `Event`, and `User` tables before/after execution. Re-run `npm run seed` in `backend/` if you want demo data in the database afterward.

---

## 14. Screenshots

| View | Screenshot |
| --- | --- |
| Upcoming Events & Search | ![Upcoming Events](screenshots/01-upcoming-events.png) |
| Sign In Page | ![Login Page](screenshots/02-login-page.png) |
| Booking Confirmation & Live Seat Update | ![Booking Confirmation](screenshots/03-booking-confirmation.png) |
| My Bookings (Confirmed) | ![My Bookings Confirmed](screenshots/04-my-bookings-confirmed.png) |
| My Bookings (Cancelled & Seats Restored) | ![My Bookings Cancelled](screenshots/05-my-bookings-cancelled.png) |
| Admin Event Management Dashboard | ![Admin Dashboard](screenshots/06-admin-dashboard.png) |
| Admin Add-Seats Inventory Update | ![Admin Add Seats](screenshots/07-admin-add-seats.png) |
| Mobile Responsive View (Admin & Events) | ![Mobile Admin](screenshots/08-mobile-responsive-admin.png) |

---

## 15. Test Report

Full test results and coverage metrics are documented in [test-reports/test-report.md](test-reports/test-report.md):

- **Backend (Jest + Supertest):** 10/10 suites passed, **69/69 tests passed**, 0 failed (90.40% statements, 95.34% functions, 89.69% lines).
- **Frontend (Vitest + RTL):** 4/4 suites passed, **15/15 tests passed**, 0 failed.
- **TypeScript & Lint:** 0 TypeScript errors across backend & frontend; 0 `oxlint` warnings/errors.

---

## 16. My AI Usage

### AI Tools Used
- **Google Antigravity AI coding assistant** (with automated terminal, file editing, and browser QA subagent tools) was used throughout the development lifecycle.

### How AI Assisted with Development
- Diagnosed the initial Prisma 6.19.3 schema validation failure (`Native type Uuid is not supported for Default connector`), identifying the missing `datasource db` and `generator client` blocks in `schema.prisma` alongside `prisma.config.ts`.
- Scaffolded the layered backend architecture (`controllers/`, `services/`, `repositories/`, `validators/`, `middleware/`) and React + Tailwind CSS frontend components.
- Guided strict Red-Green-Refactor TDD cycles by writing failing unit, integration, concurrency, and UI tests prior to each phase's implementation.
- Assisted in designing PostgreSQL `SELECT ... FOR UPDATE` row-locking transactions and database `CHECK` constraints for booking and cancellation concurrency safety.

### What Code & Tests Were AI-Assisted
- Backend Prisma schema updates, Express app setup, authentication, event management, transactional booking/cancellation services, OpenAPI spec, and seed script.
- Backend Jest + Supertest suites (`69` tests) and frontend Vitest + React Testing Library suites (`15` tests).
- Frontend React pages, context providers (`AuthContext`, `ToastContext`), route guards, and responsive Tailwind styling.

### What Was Reviewed, Modified & Verified
- Investigated and resolved TypeScript 7.0.2 compatibility constraints (`@swc/jest` instead of `ts-jest`, explicit `"types": ["node", "jest"]` in `tsconfig.json`, removing deprecated `moduleResolution: "Node"`).
- Fixed UX and lint edge cases surfaced by tests and `oxlint`, including `EventCard` ticket quantity input clearing behavior and `useEffect` state initialization patterns.
- Executed all `84` automated tests, TypeScript builds, `oxlint` checks, and a live end-to-end browser verification against Docker PostgreSQL 16.

### Reflection on Benefits and Limitations of AI
- **Benefits:** Accelerated boilerplate creation, consistent layered structure, comprehensive edge-case test generation (e.g., concurrent booking/cancellation race tests), and rapid root-cause debugging of toolchain incompatibilities.
- **Limitations:** Required careful human/tool verification against actual environment constraints (such as TypeScript 7's Go compiler API incompatibility with `ts-jest`, Windows Docker Desktop lifecycle behavior, and exact Testing Library query specificity when toast notifications duplicate text on screen). Automated tests and live browser verification remained essential to confirm real behavior.

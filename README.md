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
- Google Antigravity AI coding assistant.

### My Role and Project Ownership

I took ownership of the project planning and development direction from the beginning. Before implementation, I defined the application requirements, identified the necessary modules, planned customer and administrator workflows, and established the overall development approach.

My contributions included:

- **Product Planning:** Defined the EventPass concept, its objectives, target users, and expected functionality.
- **Feature and Module Planning:** Identified the required modules, including authentication, event management, event search, ticket booking, booking history, cancellation, and administration.
- **Frontend Planning:** Planned the application screens, navigation, customer workflows, administrator dashboard, responsive design direction, and user experience.
- **Backend Foundation:** Planned the backend responsibilities, API requirements, database requirements, authentication flow, and business logic.
- **Architecture Planning:** Established the application structure and the interaction between the React frontend, Express backend, and PostgreSQL database.
- **Technology Stack Decisions:** Selected the technologies used for the frontend, backend, database, testing, and development environment.
- **Development Planning:** Organized implementation into development phases and established the expected functionality and quality requirements.

### How AI Assisted Me

I used Google Antigravity as a development assistant throughout the project. Its assistance included:

- Generating initial code scaffolding and implementation suggestions based on the project requirements.
- Providing guidance while implementing backend APIs, database operations, authentication, and business logic.
- Assisting with React components, frontend integration, and responsive styling.
- Suggesting test cases for business rules, edge cases, and concurrent booking scenarios.
- Helping investigate technical errors, dependency compatibility issues, and debugging problems.
- Assisting with documentation and test-report preparation.

### Review, Integration and Verification

I remained responsible for reviewing the implementation against the planned requirements, guiding changes, integrating the frontend and backend, and evaluating the application through automated tests and browser-based verification.

AI-generated suggestions were treated as development assistance rather than automatically accepted as final solutions. The completed application was evaluated against the functional requirements and business rules of the assessment.

### Reflection

Using AI helped accelerate repetitive implementation work, explore technical solutions, and identify potential edge cases. However, defining the product requirements, deciding the application's functionality and development direction, and evaluating whether the final system met the intended requirements were important parts of my role.

This project helped me understand how to use AI as a software development assistant while maintaining responsibility for technical decisions, integration, and quality.

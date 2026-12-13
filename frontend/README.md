# Turnly

Turnly is a full-workflow academic coursework platform that connects **Students**, **Instructors**, and **Administrators** across course management, assignment submissions, rubric grading, and platform observability.

## Workspaces & Capabilities

### Student Workspace (`/student/*`)
- **Dashboard & Deadlines**: Upcoming coursework, submission progress ring, and recent rubric feedback.
- **Courses & Assignments**: Enrolled course syllabi, learning outcomes, and PDF/DOCX/ZIP submission uploads.
- **Submissions, Grades & Calendar**: Submission history, rubric criterion breakdowns, and deadline calendar.

### Instructor Workspace (`/instructor/*`)
- **Assigned Courses (`/instructor/mycourses`)**: View courses assigned by Administration, copy enrollment codes, and manage section student rosters.
- **Assignments & Rubrics**: Create, edit, and publish rubric-backed assignments mapped to course outcomes.
- **Submissions & GradeBook**: Review student PDFs inline, score rubrics, save drafts, publish grades, and export CSV gradebooks.

### Administrator Workspace (`/admin/*`)
- **Dashboard & Reports**: Platform-wide KPIs, submission rates, and academic analytics.
- **User Management (`/admin/users`)**: Create, edit, activate/deactivate, and manage student, instructor, and admin accounts.
- **Course Management (`/admin/courses`)**: Create courses and assign or reassign sections to workspace instructors.
- **Activity Logs (`/admin/transactions`)**: Track everyday user actions (`activity_logs`) with Table/Timeline views, `/` quick-search, filter chips, CSV export, and retention archiving.
- **Audit Logs (`/admin/auditlogs`)**: Separate security and administrative audit trail (`audit_logs`) with before/after field diffs and CSV export.

## Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@gmail.com` | `admin123` |
| **Instructor** | `instructor@turnly.com` | `instructor123` |
| **Student** | `student@turnly.com` | `student123` |

These credentials work only when matching users are present in PostgreSQL; the frontend no longer reads its legacy JSON fixture.

## Run Locally

Requirements: Node.js `>=22.22.3` (or Node `24+`) and `npm`.

```bash
npm install
npm --prefix ../backend install
npm run dev:all
```

Set `DATABASE_URL` and `JWT_SECRET` in `backend/.env`, apply the Prisma migrations, and then open `http://localhost:3000`. `npm run dev:all` runs Nuxt (`:3000`) and the NestJS API (`:3003`); Nuxt proxies `/api/*` to Nest.

Run database setup from the backend directory after installing dependencies:

```bash
npm run prisma:generate
npm run prisma:migrate
```

For production, set `NUXT_API_PROXY_TARGET` to the NestJS API origin (for example `https://api.example.com`). Frontend API requests use the same `/api/*` paths and are forwarded to that service.

## Unit & Component Testing

Turnly includes **16 Vitest + Vue Test Utils suites (173 test cases)** covering utilities, Zod validation schemas, SHA-256 audit hash-chain verification, composables, route middlewares, Pinia stores, and Vue UI components in an isolated `jsdom` environment.

```bash
npm test            # Run all unit and component test suites once
npm run test:watch  # Run Vitest in interactive watch mode
```

See [`docs/UNIT_TESTING.md`](docs/UNIT_TESTING.md) for the full testing architecture, suite inventory, defect log, and guidelines for authoring new tests.

## Production Build & Preview

In production, the frontend requires a separately deployed NestJS API and PostgreSQL database. Configure `NUXT_API_PROXY_TARGET` to the backend origin; Nitro forwards `/api/*` requests instead of reading frontend-local JSON data.

```bash
npm run build
npm run start
```

## Deploy on Render

The full stack (Nuxt frontend, NestJS API, and PostgreSQL database) is configured via the repository-root [`../render.yaml`](../render.yaml) Blueprint and [`.node-version`](.node-version).

### Option 1: Render Blueprint (Recommended)
1. Commit and push all changes to your GitHub or GitLab repository.
2. In the [Render Dashboard](https://dashboard.render.com/), click **New + → Blueprint** and select your repository.
3. Provide `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` when prompted to create your initial Administrator account, then click **Apply**. `NUXT_API_PROXY_TARGET` is automatically wired to `turnly-api`'s `RENDER_EXTERNAL_URL`.

### Option 2: Manual Render Web Service
If creating a **New + → Web Service** manually in Render (`Root Directory`: `frontend`):
- **Runtime**: `Node`
- **Build Command**: `npm ci --include=dev && npm run build`
- **Start Command**: `npm run start`
- **Health Check Path**: `/healthz` (and `/api/health` to verify backend proxy connectivity)
- **Environment Variables**:
  - `NODE_ENV` = `production`
  - `NODE_VERSION` = `22.22.3`
  - `NITRO_HOST` = `0.0.0.0`
  - `NUXT_PUBLIC_API_BASE` = `/api`
  - `NUXT_API_PROXY_TARGET` = your deployed NestJS API origin (evaluated at runtime; no rebuild required when updated)

> **Backend setup:**
> See the root [`../README.md`](../README.md) for full backend environment variables (`DATABASE_URL`, `JWT_SECRET`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`, and optional `UPLOADS_DIR`).

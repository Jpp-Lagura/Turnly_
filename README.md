# Turnly

Turnly is a full-stack academic coursework, rubric grading, and platform audit monorepo connecting **Students**, **Instructors**, and **Administrators**.

## Repository Structure

| Path | Stack | Description |
| :--- | :--- | :--- |
| [`frontend/`](./frontend) | Nuxt 4 · Vue 3 · Pinia · Tailwind CSS v4 | Web application & runtime Nitro `/api/*` reverse proxy |
| [`backend/`](./backend) | NestJS 12 · Prisma 7 · PostgreSQL | REST API, JWT authentication, rubric grading, and file uploads |
| [`render.yaml`](./render.yaml) | Render Blueprint | Infrastructure-as-Code deploying `turnly`, `turnly-api`, and `turnly-db` |

---

## Local Development

**Prerequisites:** Node.js `>=22.22.3` and PostgreSQL.

1. Configure backend environment variables:
   ```bash
   cp backend/.env.example backend/.env
   # Edit backend/.env with your PostgreSQL DATABASE_URL and JWT_SECRET
   ```
2. Install dependencies and apply Prisma migrations:
   ```bash
   npm --prefix backend install
   npm --prefix backend run prisma:generate
   npm --prefix backend run prisma:migrate
   npm --prefix frontend install
   ```
3. Start both frontend (`http://localhost:3000`) and backend (`http://localhost:3003`):
   ```bash
   npm --prefix frontend run dev:all
   ```

---

## Deploy to Render (Blueprint)

The root [`render.yaml`](./render.yaml) provisions the complete production stack in one step:

1. **`turnly-db`** — Managed PostgreSQL database (`ipAllowList: []` restricts access to Render internal services).
2. **`turnly-api`** — NestJS API (`rootDir: backend`), automatically running `prisma migrate deploy` before `node dist/main.js`, health-checked at `GET /health`.
3. **`turnly`** — Nuxt 4 web server (`rootDir: frontend`), health-checked at `GET /healthz`, with `NUXT_API_PROXY_TARGET` automatically wired to `turnly-api`'s `RENDER_EXTERNAL_URL` at runtime.

### Steps

1. Commit and push the repository to GitHub or GitLab.
2. In the [Render Dashboard](https://dashboard.render.com/), select **New + → Blueprint** and connect this repository.
3. When prompted for secret environment variables on `turnly-api`, enter:
   - `BOOTSTRAP_ADMIN_EMAIL` — email for your initial Administrator login (e.g. `admin@yourdomain.edu`).
   - `BOOTSTRAP_ADMIN_PASSWORD` — strong password (minimum 8 characters) for your initial Administrator login.
   *(Bootstrap is idempotent: once the Admin account exists, restarts will never overwrite its password.)*
4. Click **Apply**. Once both services are live:
   - Verify frontend readiness at `https://<your-frontend>.onrender.com/healthz`
   - Verify end-to-end frontend → backend API proxying at `https://<your-frontend>.onrender.com/api/health`

### Production Notes

- **Free Tier Caveats:** Render Free web services spin down after 15 minutes of inactivity and use ephemeral local storage; Render Free PostgreSQL instances expire after 30 days.
- **Persistent File Uploads:** Assignment attachments and student file submissions are stored under `backend/uploads` by default. On paid Render plans (or Docker/VM hosts), mount a persistent disk and set `UPLOADS_DIR=/var/data/uploads` on `turnly-api` so uploaded files persist across redeployments.
- **Swagger Docs:** Disabled in production by default; set `ENABLE_SWAGGER=true` on `turnly-api` only if you want Swagger UI exposed at `/api`.

---

## Pre-Deployment Verification

```bash
# Backend lint, unit tests, and production build
npm --prefix backend run lint
npm --prefix backend test
npm --prefix backend run build

# Frontend unit/component tests and production build
npm --prefix frontend test
npm --prefix frontend run build
```

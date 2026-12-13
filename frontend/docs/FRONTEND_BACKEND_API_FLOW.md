# Turnly Presentation Guide — How the Frontend Fetches Data from the Backend

This document is structured as a **presentation & defense reference** explaining how the **Nuxt 4 (Vue 3 + Pinia)** frontend communicates with the **NestJS 12 + Prisma 7 + PostgreSQL** backend across local development and production (Render).

---

## 1. 30-Second Presentation Summary

> **"In Turnly, Vue components never hardcode backend URLs or raw `fetch()` calls. Instead, pages read reactive state from modular Pinia stores, which call our centralized `apiFetch()` client (`app/utils/api.js`). `apiFetch()` attaches the user's JWT `Bearer` token and sends same-origin requests to `/api/*`. On the Nuxt server, our Nitro runtime reverse proxy (`server/api/[...].ts`) strips `/api` and streams the request directly to the NestJS REST API (`NUXT_API_PROXY_TARGET`), which validates the JWT and role guards, queries PostgreSQL through Prisma, and returns JSON back to Pinia."**

---

## 2. End-to-End Request Pipeline

```mermaid
flowchart LR
    UI["1. Vue Page / Component\n(e.g. dashboard.vue)"] --> Store["2. Pinia Store\n(app/stores/*.js)"]
    Store --> Helper["3. apiFetch() & fetchTables()\n(app/utils/api.js, db.js)"]
    Helper -->|"Same-origin HTTP\n/api/* + Bearer JWT"| Proxy["4. Nitro Runtime Proxy\n(server/api/[...].ts)"]
    Proxy -->|"Streamed proxyRequest()\n/* -> NUXT_API_PROXY_TARGET"| Guards["5. NestJS Guards & Pipes\n(JwtAuthGuard + RolesGuard)"]
    Guards --> Prisma["6. Prisma 7 Adapter\n(PrismaService)"]
    Prisma --> DB[("7. PostgreSQL\n(turnly-db)")]
```

### Layer-by-Layer Breakdown

| Layer | File(s) | Responsibility |
| :--- | :--- | :--- |
| **1. UI Layer** | `app/pages/**/*.vue`, `app/components/**/*.vue` | Triggers store actions (`await store.load()`, `store.createDepartment()`) and binds reactive state via `storeToRefs(store)`. |
| **2. State Layer** | `app/stores/*.js` (20 Pinia stores) | Owns loading/error flags, caches fetched collections, joins relational IDs into UI rows, and coordinates mutations + audit/activity logging. |
| **3. API Client Layer** | `app/utils/api.js`, `app/utils/db.js` | Normalizes `/api/<resource>` URLs, injects `Authorization: Bearer <token>`, wraps Nuxt `$fetch`, and batches parallel reads with `fetchTables()`. |
| **4. Server Proxy Layer** | `server/api/[...].ts`, `nuxt.config.ts` | Runtime Nitro catch-all route that forwards `/api/**` to `http://127.0.0.1:3003` locally or `NUXT_API_PROXY_TARGET` in production without browser CORS exposure. |
| **5. Backend API Layer** | `backend/src/**/*.controller.ts` | Authenticates JWTs (`Passport` + `@nestjs/jwt`), enforces `@Roles('Admin' \| 'Faculty' \| 'Student')`, validates DTOs, and queries PostgreSQL via Prisma. |

---

## 3. Step-by-Step Code Walkthrough (Slide-Ready)

### Step 1: Login Issues & Stores the JWT (`app/stores/auth.js`)

When a user signs in on `/auth`, `useAuthStore.login()` posts credentials to `POST /api/auth/login`. NestJS verifies the `bcrypt` password hash in PostgreSQL and returns `{ access_token, user }`.

```js
// frontend/app/stores/auth.js
const response = await apiFetch('auth/login', {
  method: 'POST',
  body: { email: emailLower, password: payload.password },
})

// Stored in localStorage ("Remember me") or sessionStorage (current tab session)
storage.setItem('turnly_user', JSON.stringify(safeUser))
storage.setItem('turnly_access_token', response.access_token)
```

---

### Step 2: `apiFetch()` Normalizes Paths & Attaches the JWT (`app/utils/api.js`)

Every subsequent API call goes through `apiFetch(resource, options)`. Components and stores only pass resource names like `'courses'` or `'users/4'`—never full hostnames.

```js
// frontend/app/utils/api.js
export function apiFetch(resource, options = {}) {
  const path = String(resource).replace(/^\/+/, '')
  const apiBase = (useRuntimeConfig().public.apiBase || '/api').replace(/\/+$/, '')
  const token = getAccessToken() // Reads turnly_access_token from localStorage / sessionStorage

  const requestOptions = token
    ? {
        ...options,
        headers: {
          ...(options.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      }
    : options

  return $fetch(`${apiBase}/${path}`, requestOptions)
}
```

**Why Nuxt `$fetch` (`ofetch`)?**
- Automatically serializes JavaScript objects to JSON and sets `Content-Type: application/json`.
- Automatically parses JSON responses and throws structured errors (`error.data.message`) on `4xx`/`5xx` HTTP statuses.
- Supports `{ responseType: 'blob' }` for binary PDF/ZIP submission downloads.

---

### Step 3: Parallel Relational Fetching with `fetchTables()` (`app/utils/db.js`)

Because Turnly uses normalized PostgreSQL tables (`courses`, `assignments`, `submissions`, `enrollments`, `students`, `faculty`, `feedback`), `fetchTables()` fetches all required collections **concurrently** using `Promise.all` and validates each payload shape with `ensureArray()`:

```js
// frontend/app/utils/db.js
export function ensureArray(value, name) {
  if (!Array.isArray(value)) {
    throw new TypeError(`The ${name} API response must be an array.`)
  }
  return value
}

export async function fetchTables(names) {
  const results = await Promise.all(names.map((name) => apiFetch(name)))
  return Object.fromEntries(names.map((name, index) => [name, ensureArray(results[index], name)]))
}
```

Inside a Pinia store (e.g. `app/stores/student-dashboard.js`):

```js
const tables = await fetchTables([
  'students',
  'enrollments',
  'courses',
  'assignments',
  'submissions',
  'feedback',
  'faculty',
])
```

---

### Step 4: Nitro Runtime Reverse Proxy (`server/api/[...].ts`)

Instead of exposing the backend directly to cross-origin browser requests, Nuxt's server engine (**Nitro**) intercepts `/api/**` on the server side and streams it to NestJS:

```ts
// frontend/server/api/[...].ts
export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event)
  const targetBase = resolveApiProxyTarget(config?.apiProxyTarget)

  if (!targetBase) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Service Unavailable',
      message: 'Backend API proxy target (NUXT_API_PROXY_TARGET) is not configured.',
    })
  }

  // Example: /api/users?role=student -> https://turnly-api.onrender.com/users?role=student
  const upstreamUrl = buildUpstreamUrl(targetBase, event.path || '/')
  return proxyRequest(event, upstreamUrl, { streamRequest: true })
})
```

```mermaid
sequenceDiagram
    participant B as Browser (Vue/Pinia)
    participant N as Nuxt / Nitro Server (:3000)
    participant A as NestJS API (:3003 / Render)
    participant P as PostgreSQL

    B->>N: GET /api/departments (Authorization: Bearer <JWT>)
    Note over N: server/api/[...].ts resolves NUXT_API_PROXY_TARGET<br/>and strips "/api" prefix
    N->>A: GET /departments (Authorization: Bearer <JWT>)
    Note over A: JwtAuthGuard + RolesGuard verify token & role
    A->>P: prisma.department.findMany(...)
    P-->>A: Rows from PostgreSQL
    A-->>N: 200 OK JSON [...]
    N-->>B: 200 OK JSON [...] (Cache-Control: no-store)
```

---

## 4. Common Mutation & Download Patterns

| Operation | Frontend Store Call | HTTP Request Sent | Backend Handler |
| :--- | :--- | :--- | :--- |
| **Read collection** | `apiFetch('departments')` | `GET /api/departments` | `DepartmentController` / `ResourceApiController` |
| **Create record** | `apiFetch('courses', { method: 'POST', body })` | `POST /api/courses` | Creates row in PostgreSQL via Prisma |
| **Partial update** | `apiFetch(\`submissions/\${id}\`, { method: 'PATCH', body })` | `PATCH /api/submissions/:id` | Updates draft/final grade or student resubmission |
| **Delete record** | `apiFetch(\`users/\${id}\`, { method: 'DELETE' })` | `DELETE /api/users/:id` | Removes record after admin role check |
| **Binary file download** | `apiFetch(\`assignments/\${aId}/submissions/\${id}/download\`, { responseType: 'blob' })` | `GET /api/assignments/:aId/submissions/:id/download` | Streams physical file via Express `res.download()` |

---

## 5. Local Development vs. Production Environment Mapping

| Setting | Local Development (`npm run dev:all`) | Production on Render (`render.yaml`) |
| :--- | :--- | :--- |
| **Browser Request URL** | `http://localhost:3000/api/*` | `https://<turnly-web>.onrender.com/api/*` |
| **`NUXT_PUBLIC_API_BASE`** | `/api` | `/api` |
| **`NUXT_API_PROXY_TARGET`** | Defaults to `http://127.0.0.1:3003` (`import.meta.dev`) | Auto-injected at runtime from `turnly-api`'s `RENDER_EXTERNAL_URL` |
| **Frontend Health Check** | `GET /healthz` → `{ ok: true, service: 'turnly-web' }` | `GET /healthz` (Render container readiness check) |
| **End-to-End API Health Check** | `GET /api/health` → `http://127.0.0.1:3003/health` | `GET /api/health` → `https://<turnly-api>.onrender.com/health` |

---

## 6. Panel Q&A Cheat Sheet

1. **Q: Why proxy `/api/*` through Nuxt instead of calling the NestJS URL directly from the browser?**
   - **A:** Keeping browser traffic same-origin (`/api/*`) eliminates cross-origin CORS preflight (`OPTIONS`) latency on every authenticated request, prevents exposing internal backend URLs to client bundles at build time, and lets us change `NUXT_API_PROXY_TARGET` at runtime without rebuilding the frontend.
2. **Q: How are unauthorized users prevented from calling admin or instructor endpoints?**
   - **A:** Two layers: Nuxt route middleware (`app/middleware/auth.js`) guards workspace pages on the client by role, while NestJS enforces security on every API endpoint via `JwtAuthGuard` (verifies signature & expiration using `JWT_SECRET`) and `RolesGuard` (`@Roles('Admin' | 'Faculty' | 'Student')`).
3. **Q: What happens if the backend API is unreachable or returns an error?**
   - **A:** If `NUXT_API_PROXY_TARGET` is missing, Nitro immediately returns a `503 Service Unavailable` JSON error instead of an HTML fallback. When an endpoint returns `4xx`/`5xx`, `$fetch` rejects with structured error metadata (`error.data.message`), which Pinia stores catch to populate reactive `error` banners with **Retry** buttons while keeping the UI responsive.

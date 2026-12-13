# Turnly — Complete System Flow Documentation

Turnly is a role-based coursework platform built with **Nuxt 4**, **Vue 3**, **Pinia**, **Tailwind CSS v4**, and a **NestJS REST API** backed by PostgreSQL through Prisma.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    Browser["Browser Client (Vue 3 SPA / SSR)"] --> Router["Nuxt Router + Middleware (auth.js / guest.js)"]
    Router --> Layouts["Layouts (landing.vue / default.vue)"]
    Layouts --> Shells["Role Shells (StudentSidebar / InstructorSidebar / AdminSidebar + Topbar)"]
    Shells --> Stores["Pinia Stores & Utils (auth, settings, student-*, instructor-*, admin-reports)"]
    Stores --> ApiFetch["apiFetch & fetchTables (/api/*)"]

    ApiFetch --> Proxy["Nuxt /api/** Proxy"]
    Proxy --> Nest["NestJS API (:3003 locally, NUXT_API_PROXY_TARGET in production)"]
    Nest --> Prisma["Prisma models and migrations"]
    Prisma --> PostgreSQL["PostgreSQL"]
```

### Rendering & Route Strategy ([nuxt.config.ts](../nuxt.config.ts))

| Route Pattern | Rendering Mode | Layout | Access Control |
| --- | --- | --- | --- |
| `/` | SSR enabled | [landing.vue](../app/layouts/landing.vue) | Public |
| `/auth` (`?mode=signup`) | SSR enabled | `layout: false` | [guest.js](../app/middleware/guest.js) (redirects signed-in users home) |
| `/student/**` | Client SPA (`ssr: false`) | [default.vue](../app/layouts/default.vue) → [StudentSidebar.vue](../app/components/layout/StudentSidebar.vue) | [auth.js](../app/middleware/auth.js) (`role: 'student'`) |
| `/instructor/**` | Client SPA (`ssr: false`) | [default.vue](../app/layouts/default.vue) → [InstructorSidebar.vue](../app/components/layout/InstructorSidebar.vue) | [auth.js](../app/middleware/auth.js) (`role: 'instructor'`) |
| `/admin/**` | Client SPA (`ssr: false`) | [default.vue](../app/layouts/default.vue) → [AdminSidebar.vue](../app/components/layout/AdminSidebar.vue) | [auth.js](../app/middleware/auth.js) (`role: 'admin'`) |
| `/api/health` | Proxied to NestJS `/health` | — | Public health check (`200 OK`) |
| `/api/:resource(/:id)` | Proxied to NestJS resource endpoints | — | Authenticated operations backed by PostgreSQL |

---

## 2. Application Boot, Shell & Theme Flow

1. **Root Shell ([app.vue](../app/app.vue))**: Renders `<NuxtLoadingIndicator>`, a brief `280ms` refresh splash overlay (`turnly-splash`), `<NuxtLayout>`, and `<NuxtPage>` wrapped in the `turnly-page` transition.
2. **Non-Blocking Theme Initialization ([theme.client.ts](../app/plugins/theme.client.ts))**: On client boot, triggers `void settings.load().catch(() => {})` without blocking hydration. [settings.js](../app/stores/settings.js) deduplicates concurrent calls via `pendingLoadPromise`, merges server `settings` + `localStorage` (`submithub:settings:<userId>`), and sets `document.documentElement.dataset.theme` (`light` or `dark`) and `dataset.themePref` (`light`, `dark`, or `system`).
3. **Role Layout Switching ([default.vue](../app/layouts/default.vue))**: Inspects `route.meta.role` (falling back to the route prefix `/student`, `/instructor`, `/admin`) and wraps the page in the corresponding sidebar + [Topbar.vue](../app/components/layout/Topbar.vue).
4. **Topbar & Notifications ([Topbar.vue](../app/components/layout/Topbar.vue), [NotificationModal.vue](../app/components/layout/NotificationModal.vue))**:
   - Clicking the bell opens `#notification-panel`, guarded against outside clicks via `event.composedPath()`.
   - Loads role-specific notifications dynamically on mount and on Refresh:
     - **Student**: Unsubmitted enrolled assignments, pending/overdue/needs-revision tasks, received submissions, graded scores, and instructor feedback.
     - **Instructor**: `needs-review` submissions and upcoming/past assignment deadlines across all courses matched by `filterInstructorCourses`.
     - **Admin**: Up to 40 most recent platform `transactions` mapped to `/admin/transactions`, `/admin/users`, and `/admin/settings`.

---

## 3. Authentication, Registration & Route Guard Flow

```mermaid
sequenceDiagram
    participant U as User
    participant LP as Landing (/index.vue)
    participant AC as AuthCard (/auth)
    participant AS as useAuthStore (auth.js)
    participant API as NestJS Auth API
    participant TX as /api/transactions
    participant MW as Middleware (auth.js / guest.js)

    U->>LP: Click Login or Sign Up
    LP->>AC: Navigate to /auth or /auth?mode=signup
    U->>AC: Submit credentials or signup form
    AC->>AC: Validate with Zod (loginSchema / signupSchema)

    alt Login Flow
        AC->>AS: auth.login(payload)
        AS->>API: POST /api/auth/login
        alt Invalid Credentials
            AS->>TX: POST /api/transactions (Failed sign-in)
            AS-->>AC: Throw Invalid credentials error
        else Valid Credentials
            AS->>AS: Receive JWT and frontend-shaped user profile
            AS->>AS: Persist safeUser in localStorage or sessionStorage
            AS->>TX: POST /api/transactions (Sign-in, Success)
            AS-->>AC: Return safeUser
            AC->>MW: navigateTo(auth.homeFor(role))
        end
    else Signup Flow
        AC->>AS: auth.signup(payload)
        AS->>API: POST /api/auth/register
        AS->>API: Receive JWT and create relational user/profile records
        AS->>AS: Persist safeUser in localStorage
        AS->>TX: POST /api/transactions (Sign-in, Success)
        AC->>MW: navigateTo(auth.homeFor(role))
    end

    MW->>AS: auth.initialize() on client navigation
    alt Missing session
        MW-->>U: Redirect to /auth
    else Wrong role for route
        MW-->>U: Redirect to auth.homeFor(auth.user.role)
    else Authorized
        MW-->>U: Render target workspace page
    end
```

### Logout Flow ([auth.js](../app/stores/auth.js))

1. Clears reactive `user.value` and removes `turnly_user` from both `localStorage` and `sessionStorage`.
2. Logs a `Sign-out` transaction via `recordTransaction`.
3. Redirects to `/auth`.

### Input Validation Rules ([auth-schemas.js](../app/utils/auth-schemas.js))

- **Login**: Requires a valid email address or the `admin` handle plus a non-empty password.
- **Sign Up**: Restricted to `student` or `instructor` roles; full name must be at least 2 characters and cannot contain `@`; password must be at least 8 characters; requires accepting Terms of Service.

---

## 4. End-to-End Coursework, Submission & Grading Flow

This is the core operational loop connecting instructors, students, rubrics, grades, and admin analytics.

```mermaid
sequenceDiagram
    participant I as Instructor
    participant S as Student
    participant API as /api/* REST Layer
    participant A as Admin Audit & Analytics

    I->>API: POST /api/courses (Create course + enrollmentCode)
    I->>API: POST /api/students & POST /api/enrollments (Enroll student)
    I->>API: POST /api/transactions (Enrollment)

    I->>API: POST /api/assignments (Title, dueDate, maxPoints, rubric CO criteria)
    S->>API: GET courses, enrollments, assignments, submissions
    Note over S: Views course details (/student/courses/:id) and due tasks

    S->>API: POST or PATCH /api/submissions (status: submitted, fileName, note)
    S->>API: POST /api/transactions (Submission)

    I->>API: PATCH /api/submissions/:id (Save draft: draftScore, draftRubricScores, draftFeedback)
    I->>API: POST /api/transactions (Grade, Pending)

    I->>API: PATCH /api/submissions/:id (Publish: status: graded, score, clear drafts)
    I->>API: DELETE + POST /api/rubricScores (syncSubmissionRubricScores)
    I->>API: PATCH or POST /api/feedback (syncSubmissionFeedback)
    I->>API: POST /api/transactions (Grade, Success)

    S->>API: GET submissions, rubricScores, feedback
    Note over S: Views published grade, rubric breakdown, CO mastery, and feedback
    A->>API: GET users, courses, assignments, submissions, rubricScores, transactions
    Note over A: Reviews live KPIs, CO attainment, audit timeline, and exports CSV
```

### Submission Status Lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending: Assignment published
    pending --> due_soon: Approaching due date
    pending --> submitted: Student submits on time
    due_soon --> submitted: Student submits on time
    pending --> late: Student submits after due date
    submitted --> needs_revision: Instructor requests revision
    late --> needs_revision: Instructor requests revision
    needs_revision --> submitted: Student resubmits work
    submitted --> graded: Instructor publishes rubric grade
    late --> graded: Instructor publishes rubric grade
    graded --> [*]
```

> **Note:** Inside Instructor views, `toInstructorSubmissionStatus` in [db.js](../app/utils/db.js) normalizes `submitted`, `late`, and `needs-revision` into the **`needs-review`** review queue, `graded` into **`graded`**, and everything else into **`missing`**.

---

## 5. Role-by-Role Workspace Flows

### A. Student Workspace (`/student/**`)

| Route | Store / Source | Key User Flows |
| --- | --- | --- |
| `/student/dashboard` | [student-dashboard.js](../app/stores/student-dashboard.js) | Displays enrolled coursework KPIs, upcoming deadlines, mini calendar, progress ring, recent feedback, and quick assignment submission modal (`submit` → `POST`/`PATCH submissions` + `recordTransaction`). |
| `/student/courses` | [students-courses.js](../app/stores/students-courses.js) | Lists enrolled courses filtered by semester, status (`All`, `In progress`, `Completed`), and search query. Clicking **View Course** navigates to `/student/courses/:id`. |
| `/student/courses/:id` | [students-courses.js](../app/stores/students-courses.js) | Displays full course description, credits, schedule, instructor metadata, learning outcomes, completion bar, and linked course assignments. |
| `/student/assignments` | [students-assignments.js](../app/stores/students-assignments.js) | Filterable assignment table (`All`, `Pending`, `Due soon`, `Submitted`, `Graded`, `Needs revision`) with detail panel showing rubric criteria, instructions, attachments, and submission upload. |
| `/student/submissions` | [students-submissions.js](../app/stores/students-submissions.js) | Paginated, sortable submission history with course/status filters, detail modal, rubric + instructor feedback modal, and PDF/file receipt download. |
| `/student/calendar` | [students-assignments.js](../app/stores/students-assignments.js) | Monthly deadline calendar highlighting due dates and assignment statuses across enrolled courses. |
| `/student/grades` | [students-grades.js](../app/stores/students-grades.js) | Term grade average, points earned vs. possible, per-course grade table, score trend chart, recent instructor feedback, and downloadable grade report. |
| `/student/settings` | [settings.js](../app/stores/settings.js) | Profile editing, avatar upload/crop, Light/Dark/System theme switching, timezone/date/time formatting, notification preferences, password change, 2FA toggle, and session management. |

### B. Instructor Workspace (`/instructor/**`)

| Route | Store / Source | Key User Flows |
| --- | --- | --- |
| `/instructor/dashboard` | [instructor-dashboard.js](../app/stores/instructor-dashboard.js) | Course overview banner, pending review queue, inline rubric grading (`saveDraft` / `publishGrade`), and monthly deadline calendar. |
| `/instructor/mycourses` | [instructor-courses.js](../app/stores/instructor-courses.js) | Create/archive courses (`POST`/`PATCH courses`), copy enrollment codes, enroll or remove students (`POST students`, `POST`/`DELETE enrollments` + `recordTransaction`), and review enrolled roster rows. |
| `/instructor/assignments` | [instructor-assignments.js](../app/stores/instructor-assignments.js) | Create, edit, and publish/unpublish assignments with Course Outcome (CO) rubrics (`POST`/`PATCH assignments`), inspect per-assignment submissions, and grade with rubric drafts or final publish. |
| `/instructor/submissions` | [instructor-submissions.js](../app/stores/instructor-submissions.js) | Split-view submission review queue with `RubricGrader.vue`, PDF viewer (`PdfViewerModal.vue`), draft saving, grade publishing (`syncSubmissionRubricScores` + `syncSubmissionFeedback`), student reminders, and CSV export. |
| `/instructor/calendar` | [instructor-calendar.js](../app/stores/instructor-calendar.js) | Month/week schedule of course assignments and custom instructor events (`createEvent`, `updateEvent`, `deleteEvent`). |
| `/instructor/gradebook` | [instructor-gradebook.js](../app/stores/instructor-gradebook.js) | Matrix gradebook across enrolled students and assignments, inline score/rubric editing (`saveStudentGrades`), bulk draft publishing (`publishAllDrafts`), and CSV export. |
| `/instructor/settings` | [settings.js](../app/stores/settings.js) | Shared account profile, appearance, notifications, and security settings synced to `/api/settings` and `/api/users/:id`. |

### C. Admin Workspace (`/admin/**`)

| Route | Data Source & Modules | Key User Flows |
| --- | --- | --- |
| `/admin/dashboard` | [dashboard.vue](../app/pages/admin/dashboard.vue) (`users`, `transactions`) | Real-time KPI grid (`Total Users`, `Active Users`, `Total Transactions`, `Transactions Today`), period selector (`Today`, `This Week`, `This Month`, `This Year`), interactive `TransactionGraph` spline chart (filterable by type & role), interactive `DashboardCalendar` with daily transaction/failure dots, and `DashboardAnalyticsCharts` (user growth spline + activity step bar chart). |
| `/admin/users` | [users.vue](../app/pages/admin/users.vue) (`users`, `students`) | User counts (`Total`, `Active`, `Inactive`), search/role/status filtering, pagination, Add/Edit/Delete user modals with validation (`isValidEmail`, `nextAutoId`), auto-provisioning `students` records for new students, one-click Active/Inactive toggle, and `User management` audit logging. |
| `/admin/transactions` | [transactions.vue](../app/pages/admin/transactions.vue) (`transactions`) | 5 summary metric cards, URL-synced search/type/status/date filters, responsive table (stacked cards on mobile), slide-over `TransactionsDrawer` showing metadata + chronological step timeline, and CSV export. |
| `/admin/reports` | [reports.vue](../app/pages/admin/reports.vue) + [admin-reports.js](../app/utils/admin-reports.js) | Cross-table analytics across 9 tables (`users`, `courses`, `faculty`, `students`, `enrollments`, `assignments`, `submissions`, `rubricScores`, `transactions`): term & range filters, 5 KPIs (`Submission Rate`, `Average Score`, `On-Time Rate`, `Active Courses`, `Audit Health`), combined Submission vs. Transaction trend spline, Submission Status / Course Outcome Attainment / Platform Activity Mix panels, tabbed report tables (`Course Analytics`, `User Activity`, `Security & Audit`), and per-tab CSV export. |
| `/admin/settings` | [settings.vue](../app/pages/admin/settings.vue) + [settings.js](../app/stores/settings.js) | Administrator profile, active term selector, Light/Dark/System theme persistence, notification delivery, password change, and security settings synced to `/api/settings` and `/api/users/:id` (live-updating `AdminSidebar` & `Topbar` avatar/name). |

---

## 6. Settings, Profile & Theme Persistence Flow

1. **Draft vs. Saved State ([settings.js](../app/stores/settings.js))**:
   - Edits modify `draft` while `saved` holds the last persisted configuration; `isDirty` enables Save/Cancel buttons and triggers browser/route leave confirmation if unsaved.
   - Selecting a theme (`setTheme`) applies immediately via `applyTheme(theme)` (setting `data-theme` and `data-theme-pref` on `<html>`), persists to `localStorage`, and `PATCH`es `/api/settings/:id`.
2. **Saving Changes (`store.save()`)**:
   - Validates fields (`errors` getter — permits the `admin` handle for Admin accounts and enforces valid emails otherwise).
   - Writes `saved` to `localStorage` (`submithub:settings:<userId>`).
   - Updates the active session via `auth.updateSessionUser({ name, email })` so the sidebar and topbar reflect the updated name immediately.
   - Syncs to server (`PATCH /api/settings/:id` or `POST /api/settings`, plus `PATCH /api/users/:id` for name/email) and records a `Settings` transaction.
3. **Password Change (`store.changePassword()`)**:
   - Fetches `/api/users`, verifies the current password, enforces strength rules (`>= 8` chars, upper, lower, digit), `PATCH`es `/api/users/:id` with the new password, updates `passwordChangedAt`, and logs a `Settings` transaction with a 2-step timeline.

---

## 7. Data Model & Entity Relationships

Resource data is stored in the relational Prisma schema in the backend. The frontend keeps the existing resource URLs and maps the records to its current view models; there is no frontend-local API database.

```mermaid
erDiagram
    USERS ||--o| STUDENTS : "userId"
    USERS ||--o| FACULTY : "userId"
    USERS ||--o| SETTINGS : "userId"
    USERS ||--o{ SESSIONS : "userId"

    FACULTY ||--o{ COURSES : "facultyId"
    FACULTY ||--o{ FEEDBACK : "facultyId"

    COURSES ||--o{ ENROLLMENTS : "courseId"
    STUDENTS ||--o{ ENROLLMENTS : "studentId"

    COURSES ||--o{ ASSIGNMENTS : "courseId"
    ASSIGNMENTS ||--o{ SUBMISSIONS : "assignmentId"
    STUDENTS ||--o{ SUBMISSIONS : "studentId"

    SUBMISSIONS ||--o{ RUBRIC_SCORES : "submissionId"
    SUBMISSIONS ||--o{ FEEDBACK : "submissionId"
```

| Resource | Primary Purpose | Key Fields |
| --- | --- | --- |
| `users` | Login credentials, RBAC role, presence status | `id`, `name`, `email`, `password`, `role`, `studentId`, `department`, `status` |
| `faculty` | Instructor directory & course ownership | `id`, `title`, `name`, `department`, `email`, `userId` |
| `students` | Student profile linked to user account | `id`, `userId`, `name` |
| `courses` | Course catalog, term, syllabus & outcomes | `id`, `code`, `name`, `facultyId`, `semester`, `section`, `enrollmentCode`, `archived`, `description`, `credits`, `schedule`, `outcomes` |
| `enrollments` | Many-to-many link between students and courses | `id`, `studentId`, `courseId` |
| `assignments` | Coursework definitions & CO rubric criteria | `id`, `courseId`, `title`, `description`, `dueDate`, `maxPoints`, `instructions`, `attachments`, `rubric[]` |
| `submissions` | Student uploads, draft scores & final grades | `id`, `studentId`, `assignmentId`, `status`, `submittedAt`, `fileName`, `score`, `draftScore`, `note` |
| `rubricScores` | Per-criterion published scores for CO attainment | `id`, `submissionId`, `criterionId`, `courseOutcome`, `criterion`, `score`, `maxScore` |
| `feedback` | Instructor written comments & revision requests | `id`, `submissionId`, `facultyId`, `comment`, `createdAt`, `source`, `revise` |
| `settings` | Saved user workspace, theme & notification prefs | `id`, `userId`, `profile`, `workspace`, `appearance`, `notifications`, `account`, `savedAt` |
| `sessions` | Active login device list displayed in Security | `id`, `userId`, `device`, `location`, `current`, `lastActive` |
| `transactions` | System-wide audit log & analytics time series | `id`, `time`, `type`, `actor`, `actorRole`, `actorEmail`, `userId`, `description`, `activityCount`, `status`, `course`, `device`, `ip`, `timeline[]` |

---

## 8. Audit Trail & Analytics Pipeline

Every significant mutation across Turnly invokes `recordTransaction` in [transactions.js](../app/utils/transactions.js), which writes a structured event (with browser/OS detection and step timeline) to `POST /api/transactions` without blocking primary user flows:

| Triggering Action | Transaction `type` | `status` |
| --- | --- | --- |
| Successful login or registration | `Sign-in` | `Success` |
| Invalid login credentials | `Failed sign-in` | `Failed` |
| User signs out | `Sign-out` | `Success` |
| Student submits assignment | `Submission` | `Success` |
| Instructor saves draft score | `Grade` | `Pending` |
| Instructor publishes grade | `Grade` | `Success` |
| Instructor enrolls student in course | `Enrollment` | `Success` |
| Admin creates, edits, toggles, or deletes user | `User management` | `Success` / `Warning` |
| Any user saves settings, changes password, or exports report | `Settings` | `Success` |

These records directly power:
- **Admin Dashboard** (`/admin/dashboard`): Transaction trend spline (`bucketTransactions` + `buildSmoothSplinePath`), calendar activity/failure indicators, and step bar chart.
- **Admin Transactions** (`/admin/transactions`): Audit table, filtering, CSV export, and detailed step-by-step timeline drawer.
- **Admin Reports & Analytics** (`/admin/reports`): Audit Health KPI, Platform Activity Mix, Engagement & Activity Trends, and Security & Audit summary table.
- **Admin Notifications** ([NotificationModal.vue](../app/components/layout/NotificationModal.vue)): Live feed of recent platform events routed to `/admin/transactions`, `/admin/users`, and `/admin/settings`.

---

## 9. Local Development vs. Render Production Flow

| Aspect | Local Development (`npm run dev:all`) | Production on Render (`npm run start`) |
| --- | --- | --- |
| **Entry Processes** | Nuxt (`:3000`) and NestJS (`:3003`) via `concurrently` | Nuxt frontend plus a separately deployed NestJS API |
| **`/api/*` Handling** | Nuxt proxies `/api/**` → `http://127.0.0.1:3003/**` | Nuxt proxies to the configured `NUXT_API_PROXY_TARGET` |
| **Data Persistence** | PostgreSQL through Prisma | PostgreSQL through Prisma |
| **Health Check** | `GET /api/health` is proxied to NestJS `/health` | `GET /api/health` configured in [render.yaml](../render.yaml) |
| **Node Runtime** | `>=22.22.3` ([package.json](../package.json)) | Pinned via [.node-version](../.node-version) & `NODE_VERSION=22.22.3` |

# Turnly — Unit & Component Testing Documentation

Turnly implements an automated unit and component testing suite powered by **Vitest**, **Vue Test Utils**, and **jsdom**. The suite validates domain utilities, Zod validation schemas, SHA-256 audit hash-chain integrity, Vue composables, Nuxt route middlewares, Pinia stores, and interactive Vue 3 UI components across the **Student**, **Instructor**, and **Administrator** workspaces without making requests to the PostgreSQL-backed API or altering the Nuxt build configuration ([nuxt.config.ts](../nuxt.config.ts)).

---

## 1. Executive Summary & Test Metrics

| Metric | Value |
| --- | --- |
| **Test Runner** | Vitest `5.1.2` |
| **Component Harness** | `@vue/test-utils` `2.6.0` + `@vitejs/plugin-vue` `6.1.1` |
| **DOM Environment** | `jsdom` `31.2.0` |
| **Total Test Suites** | **16 files** |
| **Total Test Cases** | **173 tests** (`173` passed · `0` failed · `0` skipped) |
| **Network & DB Isolation** | 100% mocked (`$fetch` rejects any unmocked network request) |

---

## 2. Testing Architecture & Nuxt 4 Isolation

Because Turnly relies on Nuxt 4 conventions (`srcDir: 'app/'`, `~/` path aliases, `import.meta.client` / `import.meta.server` flags, and auto-imported Vue/Pinia/project APIs), the test harness reproduces those runtime primitives inside a standalone [vitest.config.mjs](../vitest.config.mjs) and [tests/setup/nuxt-globals.js](../tests/setup/nuxt-globals.js).

```mermaid
flowchart TD
    Vitest["Vitest Runner (jsdom environment)"] --> Config["vitest.config.mjs"]
    Config --> Aliases["Path Aliases (~/ and @/ -> app/)"]
    Config --> Flags["nuxtImportMetaFlags() (import.meta.client = true)"]
    Config --> VueSfc["@vitejs/plugin-vue (SFC Compilation)"]
    Config --> AutoImp["nuxtProjectAutoImports() (ESM import injection for vi.mock compatibility)"]

    Vitest --> Setup["tests/setup/nuxt-globals.js"]
    Setup --> PiniaIso["Fresh Pinia Instance per Test (setActivePinia)"]
    Setup --> NuxtMocks["Nuxt Globals ($fetch guard, useRoute, navigateTo, useRuntimeConfig)"]
    Setup --> VtuStubs["Global UI Stubs (NuxtLink, Icon)"]
    Setup --> StorageClean["localStorage & sessionStorage Reset (beforeEach)"]

    AutoImp --> Suites["16 Unit & Component Test Suites (173 Tests)"]
    StorageClean --> Suites
```

### Key Design Decisions
1. **Zero Nuxt Build Coupling**: Keeping Vitest in a dedicated [vitest.config.mjs](../vitest.config.mjs) ensures `nuxt dev`, `nuxt build`, and Tailwind CSS v4 Vite plugins run without test-time interference.
2. **Compile-Time Auto-Import Injection**: `nuxtProjectAutoImports()` transforms unimported Nuxt project symbols (`useAuthStore`, `useCoursesStore`, `useFocusTrap`, `useEscapeKey`, `useToast`, `useStudentSubmissionFlow`) into standard ESM `import` statements after SFC compilation, allowing `vi.mock(...)` to intercept any store, composable, or utility cleanly.
3. **Fail-Closed Network Guard**: `globalThis.$fetch` defaults to a spy that rejects with `"Unmocked network request in test: <url>"`, guaranteeing no test accidentally depends on a live NestJS endpoint.
4. **Per-Test State Hygiene**: Every `beforeEach` creates a clean Pinia store registry, resets `routeState`, clears `localStorage` and `sessionStorage`, and restores mocks/timers in `afterEach`.

---

## 3. Directory Layout & Running Tests

```text
frontend/
├── vitest.config.mjs
└── tests/
    ├── setup/
    │   └── nuxt-globals.js
    ├── unit/
    │   ├── utils/
    │   │   ├── admin-reports.test.js
    │   │   ├── api-datetime-download.test.js
    │   │   ├── audit-and-activity-logs.test.js
    │   │   ├── auth-schemas.test.js
    │   │   ├── db.test.js
    │   │   ├── permissions-and-labels.test.js
    │   │   ├── rubrics.test.js
    │   │   └── student-submission.test.js
    │   ├── composables/
    │   │   └── composables-and-middleware.test.js
    │   └── stores/
    │       ├── auth.store.test.js
    │       ├── instructor-and-settings-stores.test.js
    │       └── student-stores.test.js
    └── components/
        ├── AuthFormsAndCard.test.js
        ├── DataTablesAndAdminModals.test.js
        ├── RubricGraderAndInstructorModals.test.js
        └── SubmissionModals.test.js
```

### CLI Commands

```bash
# Run the complete unit & component test suite once (CI / pre-deploy)
npm test

# Start Vitest in interactive watch mode during development
npm run test:watch

# Run a single test file
npx vitest run tests/components/SubmissionModals.test.js

# Run with verbose per-case output
npx vitest run --reporter=verbose
```

---

## 4. Test Suite Inventory

### 4.1 Utility & Domain Logic Suites (`tests/unit/utils/` — 8 Files · 129 Tests)

| Test File | Tests | Target Module(s) | Core Scenarios Verified |
| --- | :---: | --- | --- |
| [db.test.js](../tests/unit/utils/db.test.js) | 46 | [db.js](../app/utils/db.js) | `ensureArray` type guards, parallel `fetchTables`, honorific splitting (`splitInstructorName`), `facultyDisplayName`, `initialsOf`, date formatters, instructor course ownership (`resolveInstructorFacultyIds`, `pickInstructorCourse`), `pickFeedback`, collision-safe `nextAutoId`, and `ensureInstructorFacultyRecord` (`PATCH` vs `POST` + offline fallback). |
| [auth-schemas.test.js](../tests/unit/utils/auth-schemas.test.js) | 22 | [auth-schemas.js](../app/utils/auth-schemas.js) | `isValidEmail`, `loginSchema` (email trimming, special `admin` handle, blank/invalid errors), `signupSchema` (role-specific `studentId` vs `department` rules, `@` rejection in full names, 8-char password boundary, Terms of Service check, blocked self-service `admin` signup). |
| [rubrics.test.js](../tests/unit/utils/rubrics.test.js) | 14 | [rubrics.js](../app/utils/rubrics.js) | Course Outcome key/tag normalization, `40/30/30` starter rubric point splitting, `validateRubric` (minimum 3 distinct COs, positive max points, required titles), proportional `distributeScoreToRubric`, `evaluateRubricEntry` range/completeness checks, and `syncSubmissionRubricScores` / `syncSubmissionFeedback` REST calls. |
| [student-submission.test.js](../tests/unit/utils/student-submission.test.js) | 12 | [student-submission.js](../app/utils/student-submission.js) | Byte formatting, extension parsing (dotfile/trailing-dot rejection), `validateSubmissionFile` (`NO_FILE`, `EMPTY_FILE`, `INVALID_FORMAT`, `FILE_TOO_LARGE` > 20 MB), `ensureStudentRecord`, and full `submitStudentAssignment` rules (`SESSION_REQUIRED`, `ASSIGNMENT_NOT_FOUND`, `NOT_ENROLLED`, `COURSE_ARCHIVED`, `ALREADY_GRADED`, `ALREADY_SUBMITTED`, `SERVER_ERROR`, on-time `POST`, and late `needs-revision` `PATCH` clearing draft scores). |
| [audit-and-activity-logs.test.js](../tests/unit/utils/audit-and-activity-logs.test.js) | 12 | [audit-logs.js](../app/utils/audit-logs.js), [activity-logs.js](../app/utils/activity-logs.js), [transactions.js](../app/utils/transactions.js) | Recursive credential stripping (`sanitizeAuditValues`), field-level `computeAuditDiff`, `buildBeforeAfterRows`, SHA-256 `GENESIS` hash-chain creation and tamper/link verification (`verifyAuditChain`), 1500 ms activity deduplication, retention bounds (`1..3650` days), archiving/purging with partial failure counts, route inference, time-window bucketing, and SVG spline generation. |
| [api-datetime-download.test.js](../tests/unit/utils/api-datetime-download.test.js) | 11 | [api.js](../app/utils/api.js), [datetime.js](../app/utils/datetime.js), [download.js](../app/utils/download.js), [pdf.js](../app/utils/pdf.js) | `apiFetch` slash normalization & custom `apiBase`, timezone-aware `formatDate` / `formatTime`, RFC-compliant `toCsv` quote escaping, `downloadBlob` anchor lifecycle & URL revocation, and `%PDF-1.4` `buildSubmissionPdfBlob` generation with `1..12` page clamping. |
| [permissions-and-labels.test.js](../tests/unit/utils/permissions-and-labels.test.js) | 8 | [permissions.js](../app/utils/permissions.js), [assignments-labels.js](../app/utils/assignments-labels.js) | Role permissions (`admin` vs `instructor`/`student`), per-user overrides and `'*'` wildcard, reactive `usePermissions()`, time-relative `resolveAssignmentStatus` (`overdue`, `due-soon`, `pending`), `canSubmitAssignment`, `dueLabel`, and `isLate`. |
| [admin-reports.test.js](../tests/unit/utils/admin-reports.test.js) | 4 | [admin-reports.js](../app/utils/admin-reports.js) | Reporting date windows (`today`, `7d`, `30d`, `all`), clamped `submissionPercent`, semester cascading in `scopeDataByTerm`, KPI cards, outcome mastery, course/user/audit summary builders, and CSV export datasets. |

### 4.2 Composables & Route Middleware (`tests/unit/composables/` — 1 File · 9 Tests)

| Test File | Tests | Target Module(s) | Core Scenarios Verified |
| --- | :---: | --- | --- |
| [composables-and-middleware.test.js](../tests/unit/composables/composables-and-middleware.test.js) | 9 | [useToast.js](../app/composables/useToast.js), [useEscapeKey.js](../app/composables/useEscapeKey.js), [useFocusTrap.js](../app/composables/useFocusTrap.js), [useStudentSubmissionFlow.js](../app/composables/useStudentSubmissionFlow.js), [auth.js](../app/middleware/auth.js), [guest.js](../app/middleware/guest.js) | Timer auto-dismiss & reset in `useToast`; Escape listener attachment & unmount cleanup; modal focus trapping (`Tab` / `Shift+Tab` wrap, initial selector focus, `Escape` close, and trigger focus restoration); submission upload -> denied retry preservation -> store sync & navigation; unauthenticated `/auth` redirect and cross-role redirect in route middlewares. |

### 4.3 Pinia State Stores (`tests/unit/stores/` — 3 Files · 15 Tests)

| Test File | Tests | Target Store(s) | Core Scenarios Verified |
| --- | :---: | --- | --- |
| [auth.store.test.js](../tests/unit/stores/auth.store.test.js) | 6 | [auth.js](../app/stores/auth.js) | Storage hydration & corrupt JSON recovery; case-insensitive login, password stripping, `remember` (`localStorage` vs `sessionStorage`), `Active` status `PATCH`; `LOGIN_FAILED` audit logging on bad credentials; invalid role & non-array response errors; duplicate email guard & linked `students` creation on signup; logout & `homeFor`. |
| [student-stores.test.js](../tests/unit/stores/student-stores.test.js) | 4 | [student-dashboard.js](../app/stores/student-dashboard.js), [students-assignments.js](../app/stores/students-assignments.js), [students-submissions.js](../app/stores/students-submissions.js), [students-grades.js](../app/stores/students-grades.js) | Enrollment-scoped table joins (isolating logged-in student data), KPIs (`averageGrade`, `progress`, `overdueCount`, `dueSoonCount`), search/course/status/date-range filtering with automatic page reset and stale-filter clearing, sort toggling, pagination bounds, feedback/details modal state, and grade report CSV export. |
| [instructor-and-settings-stores.test.js](../tests/unit/stores/instructor-and-settings-stores.test.js) | 5 | [instructor-assignments.js](../app/stores/instructor-assignments.js), [instructor-courses.js](../app/stores/instructor-courses.js), [instructor-gradebook.js](../app/stores/instructor-gradebook.js), [settings.js](../app/stores/settings.js) | Assignment create/update/publish validation & rubric score publishing (`GRADE_PUBLISHED` audit); course roster enrollment, duplicate guard, removal, 0–100 review validation, and archive selection fallback; GradeBook status derivation, out-of-bounds score rejection, draft saving, batch `publishAllDrafts`, and CSV output; Settings dirty tracking, cross-field email delivery validation, theme switching, password complexity & verification (`PASSWORD_CHANGE_FAILED` audit), 2FA 6-digit flow, and session revocation. |

### 4.4 Component & UI Suites (`tests/components/` — 4 Files · 20 Tests)

| Test File | Tests | Components Mounted | Core UI & Accessibility Scenarios Verified |
| --- | :---: | --- | --- |
| [AuthFormsAndCard.test.js](../tests/components/AuthFormsAndCard.test.js) | 4 | [AuthLoginForm.vue](../app/components/auth/AuthLoginForm.vue), [AuthSignupForm.vue](../app/components/auth/AuthSignupForm.vue), [AuthRoleSelector.vue](../app/components/auth/AuthRoleSelector.vue), [AuthCard.vue](../app/components/auth/AuthCard.vue) | Field rendering, password visibility toggle, forgot-password help banner, Student ID vs Department conditional fields, keyboard tab switching (`ArrowRight`), accessible error summary (`role="alert"`), field error clearing on `@input`, loading disabled button, login navigation, and server error display. |
| [SubmissionModals.test.js](../tests/components/SubmissionModals.test.js) | 6 | [SubmissionUploadModal.vue](../app/components/student/SubmissionUploadModal.vue), [SubmissionResultModal.vue](../app/components/student/SubmissionResultModal.vue) | Dialog open/close lifecycle, `needs-revision` resubmit mode, past-due late tag, drag-and-drop valid `.pdf` vs invalid `.exe` warning preview, file clear action, trimmed `{ file, note }` emission, close blocking while `submitting`, success receipt rendering, and retryable vs locked denial alerts. |
| [RubricGraderAndInstructorModals.test.js](../tests/components/RubricGraderAndInstructorModals.test.js) | 4 | [RubricGrader.vue](../app/components/instructor/RubricGrader.vue), [AssignmentsModals.vue](../app/components/instructor/assignments/AssignmentsModals.vue) | Criterion rows & CO short tags, numeric score updates (`update:modelValue`), live total calculation, `readonly` mode, dynamic criterion add/remove in create/edit modals, store validation error alert, draft vs publish actions, and `togglePublish`. |
| [DataTablesAndAdminModals.test.js](../tests/components/DataTablesAndAdminModals.test.js) | 6 | [DashboardAssignmentsTable.vue](../app/components/student/dashboard/DashboardAssignmentsTable.vue), [UsersTableCard.vue](../app/components/admin/users/UsersTableCard.vue), [UsersModals.vue](../app/components/admin/users/UsersModals.vue), [ReportsTableCard.vue](../app/components/admin/reports/ReportsTableCard.vue), [AuditTableCard.vue](../app/components/admin/audit/AuditTableCard.vue), [TransactionsStatsGrid.vue](../app/components/admin/transactions/TransactionsStatsGrid.vue) | Table row rendering, status pills, `Late` indicator on completed tab, `Submit` vs `View` actions, search/filter/sort controls, pagination buttons, Add/Edit/Delete user modals, skeleton **loading** placeholders, `role="alert"` **error** state with Retry, **empty** states with Reset filters, SHA-256 `Hash OK` / `Mismatch` badges, and keyboard (`Enter`) row selection. |

---

## 5. Defect Discovered & Remediated During QA

| Field | Detail |
| --- | --- |
| **Module** | [app/stores/instructor-gradebook.js](../app/stores/instructor-gradebook.js) (`saveStudentGrades`, line 317) |
| **Symptom** | Saving or publishing individual student grades threw `DOMException [DataCloneError]: #<Object> could not be cloned`. |
| **Root Cause** | `this.records` is stored inside Pinia's Vue 3 `reactive()` state, making `rec.scores` a reactive `Proxy`. Native `structuredClone()` throws a `DataCloneError` whenever passed a JavaScript `Proxy` in modern browsers and Node.js. |
| **Fix Applied** | Replaced `structuredClone(rec.scores || {})` with `JSON.parse(JSON.stringify(rec.scores || {}))`, matching the proxy-safe cloning pattern used in [app/stores/settings.js](../app/stores/settings.js). |
| **Regression Test** | Covered in [instructor-and-settings-stores.test.js](../tests/unit/stores/instructor-and-settings-stores.test.js) (`useInstructorGradebookStore` draft save & batch publish workflow). |

---

## 6. Known Testing Boundaries & Future Roadmap

1. **CSS Layout & Viewport Geometry (`jsdom` boundary)**: `jsdom` does not execute a real CSS layout engine (`HTMLElement.prototype.offsetParent` defaults to `null`, and CSS transitions/media queries are not computed). Visual layout, responsive breakpoints, and real browser focus rings should be validated with Playwright E2E tests.
2. **Canvas & `createImageBitmap` Avatar Downscaling**: `useSettingsStore().setAvatar()` relies on browser `createImageBitmap()` and 2D `<canvas>` rasterization, which are outside `jsdom`'s built-in DOM implementation.
3. **Inline Page-Level State**: Large administrative views such as [app/pages/admin/courses.vue](../app/pages/admin/courses.vue) and [app/pages/admin/transactions.vue](../app/pages/admin/transactions.vue) manage local page state directly inside `<script setup>` rather than dedicated Pinia stores; extracting shared page composables or adding Playwright E2E flows is recommended for full-page coverage.
4. **API Isolation**: Unit tests mock `$fetch` / `apiFetch` to remain fast and deterministic. End-to-end persistence belongs in backend integration tests against the NestJS API and a test PostgreSQL database.

---

## 7. Guidelines for Adding New Tests

- **Place unit tests** under `tests/unit/{utils,composables,stores}/*.test.js` and **component tests** under `tests/components/*.test.js`.
- **Mock API modules at the top of the file** before importing the module under test:
  ```js
  import { describe, expect, it, vi } from 'vitest'

  vi.mock('~/utils/api', () => ({ apiFetch: vi.fn() }))
  import { apiFetch } from '~/utils/api'
  ```
- **Seed authenticated user context** directly via `useAuthStore()` (Pinia is automatically reset before every test):
  ```js
  const auth = useAuthStore()
  auth.user = { id: 10, name: 'Mia Santos', role: 'student' }
  ```
- **Register Nuxt auto-imported child components** via Vue Test Utils `global.components` when mounting parent container components (for example, passing `{ AuthLoginForm, AuthSignupForm, AuthRoleSelector }` when mounting `AuthCard.vue`).

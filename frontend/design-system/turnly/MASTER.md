# Turnly Design System — MASTER Source of Truth

Generated & maintained using `ui-ux-pro-max`, `design-system`, `ui-styling`, `brand`, and `gemini-4-carbon-ui-ux`.

## 1. Product Profile & Design Dials
- **Archetype**: Hybrid Educational LMS + Productivity Workflow + Governance Analytics
- **Stack**: Nuxt 4 + Vue 3.5 + Pinia + Tailwind CSS v4 + Lucide Icons (`stroke-width: 1.8–2`)
- **Surface Dials**:
  - **Marketing / Landing (`/`)**: `variance: 5`, `motion: 4`, `density: 3` (spacious editorial + interactive product preview)
  - **Coursework Workspaces (`/student/*`, `/instructor/*`)**: `variance: 4`, `motion: 3`, `density: 6` (task-first clarity + `⌘ K` quick jump)
  - **Admin Console (`/admin/*`)**: `variance: 3`, `motion: 2`, `density: 8` (Swiss grid data density + `tabular-nums`)

## 2. Token Source of Truth
All visual values live in `app/assets/css/tokens.css` (three-layer `Primitive → Semantic → Component`) and map into Tailwind v4 via `@theme inline` in `app/assets/css/tailwind.css`.
- **Shell Geometry**: `--sidebar-width: 248px`, `--topbar-height: 64px`, `min-height: 100dvh`, `scroll-padding-top: calc(var(--topbar-height) + 14px)`.
- **Z-Index Scale**: `--z-sticky: 30`, `--z-dropdown: 40`, `--z-sidebar: 60`, `--z-drawer: 80`, `--z-modal: 90`, `--z-toast: 100`, `--z-skip: 110`.

## 3. Component & Accessibility Rules (WCAG 2.2 AA Mandatory)
1. **Landmarks**: Exactly one `<main id="main-content">` per rendered page, preceded by `.skip-link`. Never nest `<main>` inside page templates.
2. **State Priority**: `disabled > loading > active > focus-visible > hover > default`.
3. **Focus Management**: Every interactive control displays a `2px solid var(--color-focus)` ring (`>= 3:1` contrast). Modals and drawers trap focus, close on `Escape`, and restore focus to the invoking trigger.
4. **Forms**: Visible `<label for>`, `aria-invalid`, field-level `aria-describedby` error messages, and a focusable `role="alert"` error summary on multi-field forms.
5. **Anti-Patterns**:
   - No `href="#"` placeholder links or `<div>` click handlers in place of `<button>` / `<NuxtLink>`.
   - No emojis as UI icons; use Lucide SVG icons (`aria-hidden="true"` beside text, `aria-label` on icon-only controls).
   - No artificial `setTimeout` load delays or boot-blocking splash screens.

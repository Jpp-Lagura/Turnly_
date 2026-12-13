# Turnly Brand Guidelines

## 1. Brand Identity & Voice
- **Name**: **Turnly** (never use legacy `"SubmitHub"` naming in user-facing UI, exports, or footers).
- **Mission**: Keep students, instructors, and administrators aligned from first assignment upload to final rubric grade.
- **Tone of Voice**:
  - **Clear & Active**: Sentence case, plain verbs (*"Submit assignment"*, *"Publish grade"*, *"Verify hash chain"*).
  - **Supportive, Not Blaming**: Error messages state what happened and how to fix it (*"Attach a PDF, DOCX, PPTX, image, or ZIP file up to 20 MB"*).
  - **Consistent Terminology**: One action name across trigger and confirmation (*"Publish grade"* → *"Grade published"*).

## 2. Color System (WCAG 2.2 AA Verified)
- **Authority Ink (`--color-primary`)**: `#0F1222` (Light) / `#F1F3F9` (Dark) — primary actions, active workspace navigation, brand mark.
- **Learning Indigo (`--color-accent` / `--color-focus`)**: `#4F46E5` (Light) / `#818CF8` (Dark) — focus indicators, active tabs, interactive highlights.
- **Progress Emerald (`--color-success`)**: `#15803D` (Light) / `#4CC9A0` (Dark) — graded work, verified hashes, active status.
- **Deadline Amber (`--color-warning`)**: `#B45309` (Light) / `#FCD34D` (Dark) — due-soon alerts, pending drafts, needs-review states.
- **Alert Crimson (`--color-danger`)**: `#B42318` (Light) / `#FF8F94` (Dark) — overdue work, failed security checks, destructive confirmations.

## 3. Typography
- **Display & Headings (`--font-display`)**: `Plus Jakarta Sans` (`700–800`, `-0.02em` letter-spacing, `text-wrap: balance`).
- **Body & Controls (`--font-sans`)**: `Inter` (`400–600`, `1.5–1.6` line-height, max `65ch` prose measure).
- **Data, Codes & Hashes (`--font-mono`)**: `JetBrains Mono` / `ui-monospace` with `font-variant-numeric: tabular-nums` on all scores, counters, and timestamps.

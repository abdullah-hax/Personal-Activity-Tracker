**Purpose:** Record current decisions so implementation does not revive outdated requirements.
**Baseline:** Current approved product and technical decisions.

## Accepted decisions

| ID | Area | Decision | Status |
| --- | --- | --- | --- |
| D-001 | Top-level structure | Exactly two fixed sections: Regular and One-time. No user-created top-level sections. | Accepted |
| D-002 | Categories | Categories exist inside sections. | Accepted |
| D-003 | Category ownership | Regular and One-time have separate category sets. | Accepted |
| D-004 | Task/category relationship | Every task belongs to exactly one Section and may optionally belong to one category within that Section. Tasks without a category appear under that Section's built-in “No Category” group. | Accepted |
| D-005 | Regular task behavior | Regular tasks remain in daily list after checking; activity is recorded separately by date. | Accepted |
| D-006 | Regular task statistics | Show Total Completed Days, Last Done Date, and Days Since Last Activity on Home. | Accepted |
| D-007 | Same-day inactivity | If touched today, Days Since Last Activity is 0. | Accepted |
| D-008 | One-time task behavior | Completing a One-time task applies strikethrough; completion persists. | Accepted |
| D-009 | Report scope | Weekly and monthly reports include Regular tasks only. | Accepted |
| D-010 | Percentages | No percentage calculations in initial scope. | Accepted |
| D-011 | Weekly boundaries | Week-start day is configurable; Friday is the default. | Accepted |
| D-012 | First weekly period | Starts on App Start Date and ends the day before the first configured week-start day; later periods are full weeks. | Accepted |
| D-013 | First monthly period | Starts on App Start Date and ends at that month's final day; later periods are full calendar months. | Accepted |
| D-014 | Task date integrity | A task cannot have activity before its creation date. | Accepted |
| D-015 | History editing | Historical dates are read-only/faded by default; a 3-second long-press unlocks editing. Auto-lock after 3 minutes of inactivity; manually lockable; app background/close and restart always restore locked state. | Accepted |
| D-016 | Scope control | No archive feature in initial release. | Accepted |
| D-017 | History visibility | A past date shows only tasks created on or before that date. | Accepted |
| D-018 | Task deletion | Deleting a task also deletes its history, after a warning and confirmation. | Accepted |
| D-019 | Backup | Manual export/import; Android cloud backup disabled. | Accepted |
| D-020 | Dates and time zone | Time zone changes do not alter saved dates; a backwards device date deletes nothing. | Accepted |
| D-021 | Task names | Unique within each category of a section, including No Category. | Accepted |
| D-022 | History lock | Leaving History locks it; today is editable without unlocking. | Accepted |
| D-023 | One-time uncheck | A completed One-time task can be unchecked. | Accepted |
| D-024 | Task moving | A task can be moved between categories (or No Category) within its section, keeping history. | Accepted |
| D-025 | Import behavior | Import replaces all data after a warning and confirmation. | Accepted |
| D-026 | Reordering | No category/task reordering in the first release. | Accepted |
| D-027 | Theme | Follow the system theme; no in-app option. | Accepted |
| D-028 | Report untouched display | Untouched is always shown as `untouched X/Y` (X = untouched eligible days, Y = total eligible days for the task in the period) with a `/` even in full weeks/months. Touched is a plain count. Y = 0 shows "not yet eligible". Not a percentage. | Accepted |
| D-029 | Backup file format | Single UTF-8 JSON file: `format: "personal-activity-tracker-backup"`, `formatVersion: 1`, `exportedAt`, `data: { appMeta, categories, tasks, activity }`. Import validates fully, replaces all data in one transaction. | Accepted |
| D-030 | UI language | App UI is in English only. | Accepted |
| D-031 | Android toolchain | JDK/Android SDK/emulator are not installed in the current development environment. Product owner will install them later; Android build/install/emulator tests are reported as not run until then. | Accepted |

## Explicitly not part of the current baseline

- User-created top-level sections.

- Shared categories across Regular and One-time.

- Multiple categories per task.

- One-time task reporting.

- Percentage-based analytics.

- Archive/restore workflows.

## Items requiring product-owner confirmation before implementation

No open product decisions at present. Export file format approved as D-029; report display format approved as D-028; UI language and Android toolchain approved as D-030/D-031.

## Approved technical stack (technical approval gate)

- React + TypeScript + Vite + Vitest, Capacitor 9 (core/android/cli), @capacitor-community/sqlite, @capacitor/filesystem, @capacitor/share, @capacitor/app, using the latest versions available at approval time.
- Local SQLite database; tests use Node's built-in `node:sqlite` behind the same `SqlDatabase` interface.
- Approved by product owner prior to implementation.

## Change control

When a requirement changes:

1. Update PRD/SRS first.

2. Update Technical Design and Test Plan where affected.

3. Add a decision row here with decision and status.

4. Do not let older chat messages or abandoned code override current approved documents.

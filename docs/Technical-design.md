**Status:** Initial design constraints for a fresh implementation
**Depends on:** Product Requirements & Software Requirements Specification
**Design principle:** Select the architecture, technology stack, and schema based on the approved requirements and verified compatibility.

## 1. Technical goals

Design a small, reliable, offline-first Android application supporting persistent local data, date-specific Regular task activity, reversible One-time completion, accurate Home statistics and reports, calendar/history UI, and automated tests. Avoid backend, accounts, cloud sync, and unnecessary abstractions.

## 2. Candidate technology direction

The earlier planning direction considered React, TypeScript, Vite, Capacitor, SQLite, and Vitest. These are candidates only, not an instruction to reuse the previous implementation. Verify current versions and compatibility, especially the Capacitor SQLite plugin, before choosing. If another stack is materially simpler or more reliable, explain the trade-off and request approval.

## 3. Logical architecture

Use clear layers:

1. Presentation: screens, components, navigation and user input.

2. Application/use cases: create category/task, toggle activity, complete One-time task, retrieve history and reports.

3. Domain: entities, validation, date rules, statistics and report calculations; testable without UI.

4. Persistence: database, schema, migrations, repositories and transactions.

5. Platform: Capacitor/Android integration only where required.

UI components must not contain duplicated report formulas or raw database logic.

## 4. Domain model

### 4.1 Section

Use a fixed discriminator: regular or one_time. Do not create a user-managed Section table unless technically necessary.

### 4.2 Category

Suggested fields: stable ID, section_kind, name, sort_order, created_at. Categories are section-specific. Enforce non-empty names and case-insensitive uniqueness within each section where supported. “No Category” is a built-in display grouping, not a stored user category.

### 4.3 Task

Suggested fields: stable ID, section_kind, category_id (nullable), name, created_on (local YYYY-MM-DD), sort_order, completed_on (nullable; One-time only).

- Every task has its own fixed section_kind (regular or one_time).

- category_id is optional; when present, the referenced category must have the same section_kind as the task.

- When category_id is null, display the task under the built-in “No Category” group within its own Section.

- Section must not be derived from category because a task can exist without one.

- Regular tasks do not use completed_on as permanent completion.

- One-time tasks do not receive daily activity rows.

- A task may be moved to another category or “No Category” within its section (update category_id only; reject a duplicate name in the target).

- Unchecking a One-time task clears completed_on.

- Renaming preserves task ID and history.

- Task names are unique (case-insensitive) within each category of a section, including “No Category”.

- Deleting a task removes the task and its activity rows in one transaction, only after the user confirms a warning; never silently orphan activity.

### 4.4 Daily activity

Suggested fields: task_id, activity_date (local YYYY-MM-DD), created_at/updated_at if needed. A row means a Regular task was touched on that date; no row means untouched.
Constraints:

- Unique task_id + activity_date.

- Only Regular tasks may have activity rows.

- activity_date must be on or after task creation date.

- Use transactions where needed.

- Do not store empty/untouched rows.

### 4.5 App metadata/settings

Persist app_start_date and week_start_day (weekday enum, default Friday). Theme follows the system setting and is not persisted. Changing week-start must not rewrite activity records.

## 5. Core calculations

### 5.1 Task statistics

For a Regular task:

- total_completed_days = count of distinct activity dates.

- last_done_date = maximum activity date, or null.

- days_since_last_activity = calendar-day difference between today and last activity; if never touched, use task creation date.

- On creation date, a never-touched task has 0.

- If touched today, result is 0.
Use calendar-date arithmetic, not elapsed milliseconds divided by 24 hours.

### 5.2 Weekly boundaries

Let W be configured week-start weekday and S be App Start Date.

- The first report starts on S.

- If S is not W, the first report ends on the day before the next W.

- If S is W, the first report is a full seven-day period.

- Later reports are consecutive seven-day periods starting on W.

- Example: week starts Friday; app starts Tuesday → Tuesday–Thursday, then Friday–Thursday.
Use date arithmetic and test boundaries explicitly.

### 5.3 Monthly boundaries

- First monthly period starts on App Start Date and ends on that month's final day.

- Later periods are full Gregorian calendar months.

- Example: app starts Dec 23 → Dec 23–31, then Jan 1–31.

- Handle February and leap years.

### 5.4 Eligible dates

For each task/report:

- Eligible start = latest of report period start, App Start Date, and task creation date.

- Eligible end = earlier of report period end and current local date.

- If end is before start, eligible-day count is zero.

- Touched days = activity records in eligible range.

- Untouched days = eligible calendar days minus touched days.

- Future dates are never counted.

- Exclude One-time tasks from report queries.

### 5.5 Report display format

- Touched: plain count, e.g. `Touched 2`.
- Untouched: always `untouched X/Y` where X = untouched eligible days and Y = total eligible days for the task in the period. The `/` is always shown, including full weeks and full months (e.g. `untouched 5/7`).
- If Y = 0 (task has no eligible days in the period), show a "not yet eligible" label instead of a fraction.
- Y is a day count, never converted to a percentage.
- Computed in the domain layer as a single formatter; UI never builds this string itself.

### 5.6 Backup file format

- Single UTF-8 JSON file: `format: "personal-activity-tracker-backup"`, `formatVersion: 1`, `exportedAt`, `data: { appMeta, categories, tasks, activity }` (see PRD/SRS Section 9).
- Domain/data layer provides `validateBackup(json)` returning typed data or field-level errors; import rejects on any error before touching the database.
- Import runs in one transaction: delete activity, tasks, categories, then insert from file and upsert app metadata; rollback on failure.
- Export uses the same shape as the database canonical records, generated on the device and shared via the system file dialog (@capacitor/filesystem + @capacitor/share).

## 6. Persistence and migrations

- Use a local relational database suitable for Android.

- Add schema migrations from the first released schema.

- Enable foreign-key enforcement and parameterized queries.

- Use transactions for multi-step operations.

- Never use task names as identifiers.

- Avoid destructive migrations.

- Handle initialization failures visibly; never silently reset the database.

- Verify plugin maintenance, Android support, Capacitor compatibility, and migration/transaction capabilities before selecting the SQLite plugin.

## 7. Screen and navigation structure

Minimum screens:

6. Home: both sections, categories, tasks, Regular task statistics, daily checkboxes, One-time completion.

7. History: month calendar and selected-date Regular activity. Follow the History lock/unlock behavior defined in PRD/SRS Section 7; do not create a separate timeout or unlock policy.

8. Reports: weekly/monthly mode and period navigation.

9. Settings: week-start day, data export/import, app information.

Use simple dialogs, sheets, or screens for category/task create/edit. Choose the simplest accessible pattern.

## 8. UI state and data flow

A user action invokes an application use case; the use case validates and calls a repository; the repository persists; the UI refreshes from resulting state. Derive statistics from canonical records rather than maintaining duplicate counters. Optimistic UI is acceptable only if failures can be rolled back and communicated.

## 9. Error and edge handling

Handle blank names, duplicate category names within a section, deleting non-empty categories, deleting tasks with history, repeated toggles, activity before task creation, date/month/year boundaries, leap years, timezone changes, empty categories, never-touched tasks, zero-eligible-day report periods, database failures, and History lock lifecycle. History lists only tasks with created_on on or before the selected date. Lock History when the user leaves the screen; today is editable without unlocking. Saved activity dates do not change with the device time zone; a backwards device date must not delete records or produce negative day counts. Support manual export/import (import replaces all data after confirmation and is transactional; an invalid file changes nothing; the file format needs approval) and disable Android cloud backup. Keep unlock state in ephemeral in-memory UI/application state only; never persist it. On app background/close or process restart, return to locked state. Reset the 3-minute inactivity timer on user interaction while unlocked.

## 10. Suggested project organization

Proposed logical structure; finalize after stack selection:

- src/app/ — bootstrap and navigation

- src/features/home/

- src/features/categories/

- src/features/tasks/

- src/features/history/

- src/features/reports/

- src/features/settings/

- src/domain/ — entities, validation, date and report calculations

- src/application/ — use cases/services

- src/data/ — database, migrations, repositories

- src/shared/ — shared UI/utilities

- tests/ — unit, integration and UI tests

Avoid an abstraction or file for every trivial function.

## 11. Testing strategy

- Unit-test domain calculations without UI/database dependencies.

- Integration-test repository behavior against a real test database.

- UI-test main user flows.

- Build and install Android package on an emulator.

- Report physical-device testing separately.
See the Test Plan for concrete cases.

## 12. Technical approval gate

Before coding, Claude must present selected stack and compatibility evidence, folder structure, schema and constraints, migration strategy, screen/navigation map, date/report calculation approach, test strategy/commands, and known risks/open questions. Wait for product-owner approval. A generated proposal is not approved merely because it appears in this document.

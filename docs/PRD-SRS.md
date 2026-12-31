# Personal Activity Tracker — Product Requirements & Software Requirements Specification

**Status:** Approved baseline for a fresh implementation
**Audience:** Product owner, Claude Code, developers, and testers
**Target:** Android phone; mobile-first, single-user, offline-first
**Document status:** Current approved product and software requirements baseline.

## 1. Product overview

Personal Activity Tracker is a minimal Android application for tracking daily engagement with regular activities, while keeping one-time tasks separate. It is not a conventional deadline-driven to-do app. It helps the user understand what they engaged with, what they have neglected, when they last engaged, and how their activity looks over time.

## 2. Product principles

- Minimal interface and low-friction daily interaction.

- Offline-first; core features do not require an account or internet.

- Preserve historical activity accurately.

- Regular activities remain available every day.

- One-time tasks stay completed once checked, until the user unchecks them.

- Do not add unrequested productivity features, gamification, or complex analytics.

## 3. Scope

### In scope

- Exactly two fixed top-level sections: **Regular** and **One-time**.

- User-created categories inside each section.

- User-created tasks may belong to one category within their section or be left without a category.

- Daily tracking of Regular tasks.

- Persistent completion state for One-time tasks.

- Home screen statistics for Regular tasks.

- Calendar-based historical browsing.

- Weekly and monthly reports for Regular tasks only.

- Configurable week-start day.

- Manual data export and import for backup.

### Out of scope for the initial release

- User-created or renamed top-level sections.

- Shared categories across both sections.

- Multiple categories assigned to one task.

- Reports for One-time tasks.

- Percentage-based activity scores.

- Deadlines, priorities, reminders, notifications, streak rewards, social features, accounts, cloud sync, or backend.

- Archive workflows.

- Future-date activity entry.

- Reuse of anything solely because it existed in the abandoned Phase 1 implementation.

## 4. Information architecture and data model concepts

The fixed organization is **Section → (Category or No Category) → Task**. Each task belongs to exactly one fixed Section (Regular or One-time). A task may optionally belong to one category within that Section; tasks without a selected category appear in that Section's built-in **No Category** group. Regular tasks additionally have date-specific activity records.

### 4.1 Sections

Exactly two built-in sections exist:

1. Regular

2. One-time

They are permanent application-level sections, not user-created records. Users cannot rename, delete, reorder, or add top-level sections.

### 4.2 Categories

- Users can create, rename, and delete categories within either section.

- Categories are section-specific. A Regular category cannot be used by One-time, and vice versa.

- Category names must be non-empty after trimming whitespace.

- Category names should be unique within their own section, using case-insensitive comparison.

- A task may belong to one category or no category. A task cannot belong to multiple categories.

- Tasks without a category appear under the built-in “No Category” group within their own Section. “No Category” is a system-provided grouping, not a user-created category and not shared across Sections.

- A category containing tasks cannot be deleted in a way that silently deletes tasks or history. Ask the user to move/delete tasks, or prevent deletion with a clear explanation.

- Reordering categories or tasks is not included in the first release.

### 4.3 Tasks

Every task has a stable unique identifier, name, section identifier/type, optional category identifier (nullable), creation date, and display order. A task belongs to exactly one Section. Its category is optional; if present, it must belong to the same Section as the task. If absent, the task appears under that Section's “No Category” group. Names cannot be empty. Renaming must not change task identity or detach history.

A task cannot have activity recorded for a date earlier than its creation date.

A task can be moved to another category, or to “No Category”, within the same Section by editing it. Moving keeps its identity, history and completion state.

Task names must be unique within the same category of a Section, including the “No Category” group, using case-insensitive comparison.

Deleting a task permanently deletes the task and its activity history. Before deletion, the app must show a warning stating that the history will also be lost, and the user must confirm.

### 4.4 Regular tasks

- Regular tasks remain visible every day, including after being checked.

- Checking a task records that it was touched on the selected date.

- Checking it today does not remove it from tomorrow's list.

- A task can have at most one activity record per calendar date.

- The user can check or uncheck a Regular task for today.

- A missing activity record means the task was not touched on that date.

- Activity history persists across app restarts.

- The same task can be touched on many different dates.

### 4.5 One-time tasks

- One-time tasks appear under their One-time category.

- Checking a task marks it completed.

- A completed task name is displayed with strikethrough.

- Completion persists across app restarts.

- The user can uncheck a completed One-time task; it returns to the incomplete state and the strikethrough is removed.

- A completed One-time task does not need to be checked every day.

- One-time tasks are excluded from weekly and monthly activity reports.

- No archive feature is required in the initial release.

## 5. Home screen

The Home screen is the primary daily-use screen. It must show:

- Regular and One-time sections with their categories and tasks.

- A clear way to add categories and tasks to the appropriate section.

- Today's date and today's Regular task status.

- For each Regular task:
- **Total Completed Days:** number of distinct dates on which it has an activity record.

  - **Last Done Date:** most recent activity date; show “Never” if there is no activity.

  - **Days Since Last Activity:** calendar-day difference between today and last activity. If touched today, this is 0. If never touched, calculate from creation date, with 0 on its creation date.

- All three statistics must be visible; this is not an either/or choice.

- No percentage scores.

The Regular task list remains available every day, regardless of whether a task was checked today.

## 6. Daily activity behavior

- Use the device's local calendar date.

- Checking a Regular task creates or updates its activity record for today.

- Unchecking it removes today's activity record.

- Repeated taps must not create duplicate records.

- Persist changes reliably and update the UI promptly.

- Do not create empty records for untouched tasks.

- A task cannot be marked on a date before its creation date.

- On date transition, show the new day and preserve previous activity.

- Future dates are not missed days.

## 7. History and calendar

Provide a History screen with a reusable monthly Gregorian calendar.

- Navigate to previous and later months.

- Respect the configured first day of the week.

- Allow past dates to be selected.

- A selected date shows only Regular tasks that had been created on or before that date, and which of them were touched.

- One-time completion may be shown as current task state, but must not be misrepresented as recurring date-specific activity.

- Indicators distinguish dates with no activity from dates with activity.

- Future dates are not represented as missed activity.

- Generate the calendar dynamically; do not store separate UI copies for every date/month.

Historical editing is supported through a temporary History Unlock mode. By default, historical dates are locked: their activity is visible but visually faded, and editing controls are disabled. To unlock, the user must press and hold the History lock control for 3 seconds. While unlocked, historical activity can be edited and the UI must clearly indicate that editing is enabled. The user can manually lock History at any time. Automatically re-lock after 3 minutes without user interaction. Lock immediately whenever the app enters the background or is closed; after any app restart, History must start locked. Unlock state is temporary and must never be persisted across app sessions. Leaving the History screen locks History immediately. Today's date can be edited in History without unlocking. Future dates remain unavailable for editing. Activity edits must preserve the existing task/date integrity rules.

## 8. Reports

Reports cover **Regular tasks only**. One-time tasks are always excluded. Show which tasks were touched, which were not touched, and how long since last activity. Do not calculate or display percentages.

### 8.1 Weekly reports

- User can configure the first day of the week.

- Default week-start day: Friday.

- Example: Friday through Thursday is one full week.

- Changing this setting must not modify stored activity records.

- Show date range and per-task touched/untouched days, last activity date, and current days-since-last-activity.

- Future dates are not counted as missed days.

**First partial week:** If App Start Date is Tuesday and week starts Friday, first period is Tuesday–Thursday. Next period is Friday–Thursday, followed by normal seven-day periods.

### 8.2 Monthly reports

- Use Gregorian months and actual month lengths, including leap years.

- Show per-task touched days and untouched eligible days, plus last activity/inactivity information.

- Do not show percentages.

- Future dates in the current month are not counted as missed days.

**First partial month:** If App Start Date is December 23, first period is December 23–31. The next period is January 1–31, then normal calendar months.

### 8.3 App Start Date and eligible dates

- Persist an App Start Date when the app is first initialized.

- Dates before App Start Date are outside the reporting period.

- For each task, dates before its creation date are also ineligible.

- A report's eligible start is the latest of report period start, App Start Date, and task creation date.

- For an ongoing period, only dates up to the current local date are eligible. Future dates are excluded.

- Untouched days are eligible elapsed dates with no activity record.

- Clearly handle a period with zero eligible dates.

## 9. Settings

Initial settings include:

- First day of week (all seven weekdays; default Friday).

- Theme follows the phone's system light/dark setting; there is no in-app theme option.

- Export and import data.

- App information/version.

Backup is manual export and import of the app data as a local file. Import replaces all current data, after a warning and user confirmation. An invalid or damaged file must leave current data unchanged. The export file format must be proposed and approved before implementation. Android cloud backup of app data is disabled.

## 10. UX and accessibility

- Mobile-first layout optimized for Android phones.

- Minimal visual design, clear typography, consistent spacing, and simple controls.

- Avoid excessive cards, gradients, animation, decorative graphics, and gamification.

- Daily task marking should require as few interactions as practical.

- Provide clear empty states.

- Provide confirmation or clear recovery paths for destructive actions.

- Support common Android screen sizes and system back navigation.

- Provide accessible labels and adequate touch targets.

## 11. Reliability, privacy, and performance

- Core functionality works offline.

- User activity data remains on the device (stored in SQLite); Android cloud backup is disabled. Data leaves the app only through a user-initiated export.

- Changing the device time zone must not change saved activity dates. Setting the device date backwards must not delete records or produce negative day counts.

- No analytics, advertising SDKs, or external transmission of activity data without explicit approval.

- Persist data safely across app restarts and app upgrades.

- Prevent duplicate task/date activity records.

- Use stable task identifiers so renaming does not break history.

- Use local calendar dates consistently; avoid accidental day shifts caused by UTC conversions.

- Handle month/year boundaries and leap years.

- Keep business logic separate from UI and make date/report calculations testable.

## 12. Acceptance criteria

3. Exactly two fixed sections exist: Regular and One-time.

4. Users can create/manage categories separately inside each section.

5. A category belongs to only one section.

6. Every task belongs to exactly one Section and may optionally belong to one category within that Section; a task without a category appears under that Section's “No Category” group.

7. Users can create/manage Regular tasks.

8. Regular tasks remain visible after being checked and on following days.

9. Each Regular task can be marked independently for each date.

10. Activity cannot be dated before task creation.

11. Activity history persists after app restart.

12. Home shows Total Completed Days, Last Done Date, and Days Since Last Activity for Regular tasks.

13. Days Since Last Activity is 0 when touched today.

14. One-time tasks can be completed and display strikethrough.

15. One-time completion persists after app restart.

16. One-time tasks do not appear in weekly/monthly activity reports.

17. Weekly/monthly reports include Regular tasks only.

18. Weekly reports support configurable week-start day, default Friday.

19. First weekly/monthly periods follow the partial-period rules above.

20. Reports do not display percentages.

21. Historical dates can be browsed in a calendar and show correct activity. Historical dates are faded and read-only while locked; a 3-second long-press unlocks editing temporarily. History auto-locks after 3 minutes of inactivity, immediately on app background/close or on leaving the History screen, and is locked after restart. Today is editable without unlocking.

22. Future dates are not counted as missed days.

23. Core functionality works offline.

24. Data remains correct after app restart and date/month/year transitions.

25. Automated tests cover critical date, activity, and reporting rules.

26. Android build and installation are verified on an emulator before release; physical-device testing is reported separately and honestly.

## 13. Implementation Guidelines for Claude Code

Before writing code:

27. Read this document completely and treat it as the current product baseline.

28. Propose a minimal, maintainable architecture and technology stack. React + TypeScript + Capacitor + SQLite are possible candidates, not mandatory choices. Verify current package and plugin compatibility before selecting versions.

29. Identify ambiguities or contradictions before implementation. Do not invent product behavior.

30. Present the proposed folder structure, data model, screen map, implementation phases, and testing strategy for review.

31. Wait for product-owner approval before substantial implementation changes.

During implementation:

- Build incrementally from a clean baseline.

- Write tests for business rules and date boundaries.

- Keep UI, business logic, and persistence separated.

- Do not add unapproved features.

- Report actual test/build commands and results. Never claim emulator/device testing unless performed.

At each milestone report implemented features, files changed, tests/builds actually run, known issues, untested areas, and next proposed milestone.

Final deliverables: source code, schema/migrations, automated tests, Android build configuration, debug APK build instructions, approved GitHub Actions APK workflow if in scope, and README.

**Personal Activity Tracker — Technical Design Document**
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

**Personal Activity Tracker — Test Plan**
**Status:** QA plan for the approved product requirements
**Purpose:** Verify product behavior, data integrity, date calculations, reports, and Android delivery.

## 1. Test principles

  - A visible UI is not proof that a feature works.

  - Test expected behavior, not only implementation details.

  - Use fixed dates and an injected/fake current date for date calculations.

  - Use a real test database for persistence and constraint tests.

  - Record exact commands, results, failures, and tests not run.

  - Never claim emulator or physical-device testing unless performed.

## 2. Test levels

  1. Unit tests: validation, date arithmetic, statistics, report boundaries.

  2. Database/integration tests: schema, constraints, repositories, persistence, transactions.

  3. UI tests: user flows, rendering, navigation, empty/error states.

  4. Android tests: build, install, launch, runtime, offline operation, navigation.

  5. Regression tests: rerun critical flows after data/date/report changes.

## 3. Category and task tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| CAT-01 | Open fresh app | Exactly Regular and One-time sections exist. |
| CAT-02 | Try to add third top-level section | User cannot add one. |
| CAT-03 | Create category in Regular | Appears only under Regular. |
| CAT-04 | Create category in One-time | Appears only under One-time. |
| CAT-05 | Same category name in different sections | Allowed. |
| CAT-06 | Duplicate name in same section with different case | Rejected or clearly handled as duplicate. |
| CAT-07 | Blank/whitespace category name | Validation prevents creation. |
| CAT-08 | Create task without selecting a category | Task creation succeeds and the task appears under “No Category” in its own Section. |
| CAT-09 | Create task in a category | Task belongs to exactly that category. |
| CAT-10 | Delete category containing tasks | No silent data loss; user is told to move/delete tasks or deletion is blocked. |
| CAT-11 | Rename category | Tasks and history remain associated. |
| CAT-12 | Rename task | Task identity and historical activity remain unchanged. |
| CAT-13 | Create a task without a category in each Section | Each task appears under that Section's own “No Category” group and never appears in the other Section. |
| CAT-14 | Create or rename a task to a name already used in the same category or “No Category” (any case) | Rejected. |
| CAT-15 | Delete a task with history | Warning shown; task and history are deleted only after confirmation. |
| CAT-16 | Cancel the task delete warning | Task and history remain. |
| CAT-17 | Move a task to another category or “No Category” in the same section | Task moves; history and completion state remain. |
| CAT-18 | Move a task where the same name already exists | Rejected. |

## 4. Regular daily activity tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| REG-01 | Create Regular task | Appears in Regular list. |
| REG-02 | Check task today | Today's activity is saved. |
| REG-03 | Check same task repeatedly | Only one task/date record exists. |
| REG-04 | Uncheck task today | Today's record is removed; statistics update. |
| REG-05 | Check two tasks same date | Each has an independent record. |
| REG-06 | Check today, open app tomorrow | Task remains visible and is unchecked for new date. |
| REG-07 | Restart after checking | Activity remains saved. |
| REG-08 | Attempt activity before task creation | Rejected. |
| REG-09 | No record for a date | Task is treated as untouched on that date. |
| REG-10 | Cross local midnight | New date is shown; prior activity remains unchanged. |

## 5. Home statistics tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| HOME-01 | Task touched on three distinct dates | Total Completed Days = 3. |
| HOME-02 | Task touched today | Last Done Date = today; Days Since Last Activity = 0. |
| HOME-03 | Last touched yesterday | Days Since Last Activity = 1. |
| HOME-04 | Task was created today and has never been touched | Last Done Date = Never; Days Since Last Activity = 0 because zero calendar days have elapsed since creation. |
| HOME-05 | Never touched, today is three days after creation | Days Since Last Activity = 3. |
| HOME-06 | Rename task | All three statistics remain correct. |
| HOME-07 | Remove an activity record | Total, last date, and inactivity recalculate. |
| HOME-08 | Load Home | All three requested statistics are visible for Regular tasks. |

## 6. One-time task tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| ONCE-01 | Create One-time task | Appears in One-time section. |
| ONCE-02 | Mark complete | Task displays strikethrough. |
| ONCE-03 | Restart app | Completed state persists. |
| ONCE-04 | Open weekly report | One-time task is absent. |
| ONCE-05 | Open monthly report | One-time task is absent. |
| ONCE-06 | Attempt cross-section category assignment | Prevented. |
| ONCE-07 | Uncheck a completed One-time task, then restart | Strikethrough is removed; task stays incomplete. |

## 7. Calendar and history tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| HIST-01 | Open History | Current month calendar is shown. |
| HIST-02 | Navigate months | Correct month/dates render. |
| HIST-03 | Navigate December to January | Year changes correctly. |
| HIST-04 | Select date with activity | Correct Regular tasks are shown as touched. |
| HIST-05 | Select date without activity | Tasks are shown untouched; no false records are created. |
| HIST-06 | Select future date | Not treated as missed; future editing unavailable. |
| HIST-07 | February in leap year | February 29 handled correctly. |
| HIST-08 | Change week-start setting | Calendar weekday alignment updates; records unchanged. |
| HIST-09 | Open History in default state | Historical dates are visually faded; activity is visible but editing controls are disabled. |
| HIST-10 | Long-press History lock control for 3 seconds | History enters unlocked editing mode and clearly indicates editing is enabled. |
| HIST-11 | Leave unlocked History idle for 3 minutes | History automatically returns to locked/read-only state. |
| HIST-12 | Interact while unlocked before timeout | Inactivity timeout resets; History remains unlocked until 3 minutes without interaction. |
| HIST-13 | Manually lock History while unlocked | History immediately returns to locked/read-only state. |
| HIST-14 | Send app to background or close it while unlocked | Unlock state is discarded; History is locked on return/relaunch. |
| HIST-15 | Restart app after unlocking | History starts locked; unlock state is not restored. |
| HIST-16 | Select a future date | Future date remains unavailable for editing, even if History is unlocked. |
| HIST-17 | Select a date before a task was created | That task is not shown. |
| HIST-18 | Leave the History screen while unlocked | History is locked on return. |
| HIST-19 | Select today while History is locked | Today can be edited without unlocking. |
| TZ-01 | Change device time zone | Saved activity dates stay the same. |
| TZ-02 | Set device date backwards | No records are deleted; no negative day count is shown. |
| BAK-01 | Export data, then import the file | Categories, tasks, completion state and activity are restored. |
| BAK-02 | Start import over existing data | Warning shown; after confirmation all data is replaced; cancel changes nothing. |
| BAK-03 | Import an invalid or damaged file | Clear error; current data unchanged. |
| SET-01 | Change the phone between light and dark theme | App follows the system theme. |

## 8. Weekly report tests

Assume week starts Friday unless specified.

| ID | Scenario | Expected result |
| --- | --- | --- |
| WEEK-01 | App starts Tuesday; week starts Friday | First period Tuesday–Thursday. |
| WEEK-02 | Next period | Friday–Thursday, seven dates. |
| WEEK-03 | App starts Friday | First period begins Friday and follows weekly boundaries. |
| WEEK-04 | Change week start Friday to Saturday | Boundaries recalculate; stored records unchanged. |
| WEEK-05 | Task touched on 2 eligible days in completed 7-day period | Touched = 2; untouched = 5. |
| WEEK-06 | Current week has future dates | Future dates excluded from untouched counts. |
| WEEK-07 | Task created mid-week | Earlier dates are ineligible. |
| WEEK-08 | One-time task completed | Excluded from weekly report. |
| WEEK-09 | Period has zero eligible dates | Clear empty/not-yet-eligible state. |
| WEEK-10 | Inspect report UI | No percentage is calculated or displayed. |

## 9. Monthly report tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| MONTH-01 | App starts December 23 | First period is Dec 23–31. |
| MONTH-02 | Next period | Jan 1–31. |
| MONTH-03 | 30-day month | Correct final day and eligible-day count. |
| MONTH-04 | February in common year | 28 days. |
| MONTH-05 | February in leap year | 29 days. |
| MONTH-06 | Task created mid-month | Earlier dates are ineligible. |
| MONTH-07 | Current month includes future dates | Future dates excluded from untouched counts. |
| MONTH-08 | One-time task completed | Excluded from monthly report. |
| MONTH-09 | Inspect report UI | No percentage is calculated or displayed. |

## 10. Data integrity and persistence tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| DB-01 | Insert duplicate task/date activity | Database prevents duplicate. |
| DB-02 | Insert activity for One-time task | Rejected. |
| DB-03 | Insert activity before task creation | Rejected. |
| DB-04 | Rename task | Foreign-key links and activity remain intact. |
| DB-05 | Restart app | Categories, tasks, completion state, and activity persist. |
| DB-06 | Database write fails | Clear error; UI does not falsely show saved state. |
| DB-07 | First launch | Schema initializes once and app becomes usable. |
| DB-08 | Launch after schema version change | Migration runs safely and preserves data. |

## 11. Android and usability tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| AND-01 | Build Android debug package | Build succeeds; command/output recorded. |
| AND-02 | Install on emulator | App installs and launches. |
| AND-03 | Use Android back button | Navigation behaves predictably; no unexpected data loss. |
| AND-04 | Use app offline | All in-scope core features work. |
| AND-05 | Use supported screen sizes | Layout remains usable. |
| AND-06 | Tap primary controls | Touch targets are usable and actions clear. |
| AND-07 | Review runtime logs | No unresolved critical runtime errors. |
| AND-08 | Test physical Android phone | Record device/OS and actual outcomes separately from emulator. |

## 12. Regression checklist

After data model, task, or date calculation changes, rerun category separation, daily check/uncheck, persistence, Home statistics, task creation-date guard, One-time completion/report exclusion, partial weekly/monthly periods, week-start configuration, leap-year handling, calendar history, offline operation, and Android build.

## 13. Test report template

  - Build/test command:

  - Environment:

  - Tests executed:

  - Passed:

  - Failed:

  - Skipped/not run:

  - Emulator tested? Details:

  - Physical device tested? Details:

  - Known defects/limitations:

  - Evidence/logs:

Do not label a test passed unless it was actually executed and observed.

**Personal Activity Tracker — Decision Log**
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

## Explicitly not part of the current baseline

  - User-created top-level sections.

  - Shared categories across Regular and One-time.

  - Multiple categories per task.

  - One-time task reporting.

  - Percentage-based analytics.

  - Archive/restore workflows.

## Items requiring product-owner confirmation before implementation

No open product decisions at present. The export file format will be proposed during technical review.

## Change control

When a requirement changes:

  1. Update PRD/SRS first.

  2. Update Technical Design and Test Plan where affected.

  3. Add a decision row here with decision and status.

  4. Do not let older chat messages or abandoned code override current approved documents.

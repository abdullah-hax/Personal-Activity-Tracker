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

### 8.4 Report display format

- Applies to both weekly and monthly reports.
- Touched days are shown as a plain number, e.g. `Touched 2`. This is a count, not a fraction.
- Untouched days are always shown as a fraction `untouched X/Y`, where X is the untouched eligible days and Y is the total eligible days for that task in that period (the same value whether Y is 7, 28, 29, 30, 31, or a smaller partial count from a first partial period, an ongoing period, or a task created mid-period).
- The `/` separator is always used, even when the period is a full seven-day week or a full calendar month (for example `untouched 5/7`).
- When a task has zero eligible days in the period, untouched is not shown as a fraction; the task is labelled as not yet eligible for that period.
- This fraction is a day count, not a percentage, and does not violate the no-percentages rule.
- Example: week of 5–11, task created on 9th, touched on 9th and 10th → `Touched 2`, `untouched 1/3`.

## 9. Settings

Initial settings include:

- First day of week (all seven weekdays; default Friday).

- Theme follows the phone's system light/dark setting; there is no in-app theme option.

- Export and import data.

- App information/version.

Backup is manual export and import of the app data as a local file. Import replaces all current data, after a warning and user confirmation. An invalid or damaged file must leave current data unchanged. Android cloud backup of app data is disabled.

**Approved export file format (D-029):** a single UTF-8 JSON file with this shape:

```json
{
  "format": "personal-activity-tracker-backup",
  "formatVersion": 1,
  "exportedAt": "<ISO-8601 UTC timestamp>",
  "data": {
    "appMeta": { "appStartDate": "YYYY-MM-DD", "weekStartDay": 5 },
    "categories": [ { "id": "...", "sectionKind": "regular", "name": "...", "sortOrder": 1, "createdAt": "..." } ],
    "tasks": [ { "id": "...", "sectionKind": "regular", "categoryId": null, "name": "...", "createdOn": "YYYY-MM-DD", "sortOrder": 1, "completedOn": null } ],
    "activity": [ { "taskId": "...", "activityDate": "YYYY-MM-DD", "createdAt": "..." } ]
  }
}
```

- `weekStartDay` uses 0 = Sunday … 6 = Saturday; default Friday is 5.
- Import validates the whole file before changing anything: format identifier, version, required fields, section kinds, category/section consistency, activity only for Regular tasks, no activity before task creation, no duplicates.
- Import is one transaction that replaces app metadata, categories, tasks and activity; any failure rolls back completely.
- A file with a different format or an unsupported `formatVersion` is rejected with a clear error and leaves current data unchanged.
- App language is English (D-030).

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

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
| WEEK-11 | Full 7-day eligible period, touched on 2 days | Touched 2; untouched 5/7 (slash always shown). |
| WEEK-12 | Week of 5–11, task created on 9th, touched 9th and 10th | Touched 2; untouched 1/3. |
| WEEK-13 | Task has zero eligible days in the period | Shown as not yet eligible; no fraction. |
| WEEK-14 | Ongoing week with 4 elapsed eligible days | untouched X/4 (total is elapsed eligible days only). |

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
| MONTH-10 | Full 30-day month, task touched on 10 days | Touched 10; untouched 20/30 (slash always shown). |
| MONTH-11 | First partial month Dec 23–31, task created Dec 23 | untouched is shown as X/9. |
| MONTH-12 | Task created after the month ends | Not yet eligible; no fraction. |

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

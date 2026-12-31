# Personal Activity Tracker

Minimal offline-first Android app for tracking regular daily activities and one-time tasks.
Requirements: [docs/PRD-SRS.md](docs/PRD-SRS.md) · Design: [docs/Technical-design.md](docs/Technical-design.md) · Decisions: [docs/Decision-log.md](docs/Decision-log.md) · QA: [docs/Test-plan.md](docs/Test-plan.md)

## Stack

React 19 + TypeScript + Vite, Capacitor 9 (Android), `@capacitor-community/sqlite` for on-device storage.
All data stays on the device in SQLite; Android cloud backup is disabled.

## Layout

- `src/domain/` — pure date arithmetic, statistics, report calculations, backup validation
- `src/application/` — `AppService` use cases (validation + orchestration)
- `src/data/` — schema/migrations, repository, `SqlDatabase` port with Node (`node:sqlite`) and Capacitor adapters
- `src/features/` — Home, History, Reports, Settings screens
- `src/app/`, `src/shared/` — bootstrap, context, utilities
- `tests/unit`, `tests/integration`, `tests/ui`
- `android/` — Capacitor Android project

## Commands

```sh
npm install
npm test            # unit + integration (node:sqlite) + UI (jsdom) — 85 tests
npm run typecheck
npm run build       # typecheck + vite build into dist/
npx cap sync android
cd android && ./gradlew assembleDebug   # needs JDK + Android SDK
```

## Report display format (D-028)

Untouched days are always shown as `untouched X/Y` (day counts, never a percentage), e.g. `untouched 1/3`.
Touched days are a plain count: `Touched 2`. Zero eligible days → `Not yet eligible`.

## Backup file format (D-029)

Single UTF-8 JSON: `{ "format": "personal-activity-tracker-backup", "formatVersion": 1, "exportedAt": "...", "data": { appMeta, categories, tasks, activity } }`.
Import validates the whole file, warns, then replaces all data in one transaction; invalid files change nothing.

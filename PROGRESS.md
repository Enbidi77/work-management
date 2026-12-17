# DevDesk verification log

The workspace was empty at kickoff. All six phases now have source and verification coverage.

| Phase | Implementation and evidence |
| --- | --- |
| 1. Foundation | Configured pnpm, electron-vite, strict TypeScript, Tailwind and the component primitives. Created the 19-table Drizzle migration and SQLite FTS index. Verified installation, compilation and an Electron launch on a new profile. Removed the redundant native rebuild after node-gyp could not find the Visual Studio C++ workload. The pinned SQLite package supplies its own Node-API prebuild. |
| 2. Planning | Implemented task/project storage, activity snapshots, demo isolation, the dashboard, lists, Today and board. Typecheck, production bundle and dashboard smoke test passed. |
| 3. Development | Added bug details, rich editors, snippets, calendar and command search. Three database checks covered indexing, cyclic dependency rollback, historical titles and deadlines. Corrected the SQL highlighter registration during full navigation tests. |
| 4. Productivity | Added timers, time statistics, journal and report generation. Five tests passed, including exclusion of pause gaps and period boundaries. |
| 5. Desktop | Implemented tray, quick capture, reminders, window geometry, app settings, daily and manual backups. A real database replacement test opened the safety copy and verified the prior task version. Fixed a startup block caused by an occupied global shortcut. |
| 6. Delivery | Formatted source, checked narrow and wide layouts, exercised project commands, produced the unsigned x64 installer and verified the packaged SQLite binary with a new profile. |

## Checks on Windows 11 x64

- Installation, development launch, lint, typecheck, production build, and Windows NSIS packaging succeeded.
- Nine Vitest tests exercise React controls, recurrence, priority limits, timer intervals, historical report data, FTS, dependencies and restore.
- Five Playwright tests run against actual Electron windows. They cover creating and finding a task, explicit process restart with a running timer, archive and restore, technical notes, quick capture, Quick Add drafts, inspector persistence, focus mode, Kanban status changes, bug details, independent scheduling fields and edited report exports. The export test substitutes a temporary destination for the native Save dialog and checks Markdown content, CSV content and the PDF signature.
- The packaged smoke check launches the executable with a disposable profile and confirms a written task remains after renderer reload. It also checks dark theme persistence at 960 × 680. The dashboard screenshot is from the packaged executable.
- The setup file SHA-256 is `653DF77474CEF5274CD0426BC6C91397EA4A46C5D4CA1D491814E501350EE794`.

One restart test run encountered an open task drawer that intercepted navigation. The test now asserts timer recovery before pressing Escape and continuing. The final full run passed all 14 tests.

## Liquid Glass redesign

Today now opens first. The layout uses the existing SQLite preferences for inspector width, sidebar groups, wallpaper, accent and reduced transparency. The installer and unpacked app were rebuilt. The packaged smoke test verified SQLite writes, reload and dark mode in a disposable profile.

Electron screenshots covered 960 × 680, 1280 × 720, 1366 × 768, 1440 × 900, 1920 × 1080 and 2560 × 1440. See [Today](docs/today.png), [dark appearance](docs/today-dark.png) and [focus mode](docs/focus.png). Additional checks in an isolated profile verified reduced transparency after reload, a 2,000-task batch, finding the last task, opening its inspector and updating its due time. Lists and board columns reveal items in batches of 100. This was a functional check, not a hardware performance benchmark.

## Manual checks still needed

The generated installer has not been installed or removed. Signing requires a certificate. Other Windows versions, macOS and Linux were unavailable. A real sleep cycle, power interruption, login launch, OS notification delivery and external editor integration remain unverified. Automated tests do not cover every menu, drag gesture, high-contrast combination or large-dataset performance.

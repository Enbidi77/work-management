# DevDesk

DevDesk is a local desktop workspace for development tasks, bug investigations, notes, code snippets, work sessions, journals and reports. It uses Electron, React, strict TypeScript and SQLite. The packaged application runs offline. It has no account, cloud sync, telemetry or AI dependency.

![DevDesk Today with the task inspector](docs/today.png)

## Start on Windows

Run **release/DevDesk Setup 1.0.0.exe** to install the x64 build, or launch **release/win-unpacked/DevDesk.exe** with the entire win-unpacked directory intact. The installer is unsigned. This build targets Windows 10 and 11. Only the Windows 11 environment listed below has been exercised.

The first launch opens **Demo workspace**. Its data is editable and persists. Open **Settings → Open personal workspace** to start with a separate, empty database. Set your own display name and appearance under Preferences. Settings also lets you return to the demo or remove its database. Removing it leaves independent backup files intact. Opening the demo again recreates the examples. Stop any active or paused timer before switching workspaces.

## Today and the task inspector

DevDesk opens on Today. Select a task to edit it alongside the list. Use the expand button for full details, or the target icon for focus mode. Esc leaves focus mode. The timer runs independently of the view. Drag the inner edge of either side panel to resize it. On narrow windows the sidebar automatically uses icons while the inspector is open.

In Settings, choose a wallpaper, accent color, theme or reduced transparency and save your preferences. A custom wallpaper is stored locally in the workspace database. The reduced motion setting follows the operating system.

## Daily workflow

1. Capture an idea with Ctrl+N, the dashboard input or the global quick capture window. Unassigned tasks appear in Inbox. Assign a project and schedule the task in its drawer.
2. Use **Today** to choose up to three priorities. Set a task's planned date to today to schedule it. The deadline is independent. Overdue, active and blocked tasks can still appear after postponement. The date on a calendar drop always changes the plan. A flag identifies a deadline.
3. Open a task by its title. Edit the title at the top of the inspector. Open Filters for the bulk action to move unfinished work to tomorrow. The right-click menu provides duplication, scheduling, archiving and trash. Select rows for bulk actions. Choose **Filters** to save named searches. Manual ordering uses the arrows. In Kanban, drag the grip between cards or use the status selector and up/down buttons. Project pages provide a scoped list and board.
4. Use the Bug type in the same task editor for reproduction steps, severity, version, resolution, screenshots and diagnostics. Checklist items stay within a task. Subtasks are separate linked records. Hold Ctrl to select multiple dependencies. A dependency records a relationship without automatically changing status.
5. Choose daily, weekly or monthly recurrence to create the next task on completion. Planned and due dates each advance from their own prior value. The next task resets checklist completion and starts without a reminder. Future occurrences appear when created.
6. Start a timer or focus session. Pausing closes a time interval. Resume starts a new interval so a break is excluded. The header shows the current interval. The totals combine all intervals. Stop a timer before correcting its entries. Time Tracking also supports manual entries.
7. Add a progress note or next action in the task drawer. The dashboard uses the running task, most recently updated task in progress, or a planned task. The weekly chart covers the last seven local dates. Click its metric to change between hours and completions.
8. Review the journal activity feed and open Reports. Select a date, daily/weekly/monthly grouping and English or Vietnamese. Weeks start Monday. A report reads recorded activity snapshots and time intervals clipped to the local period. Edited reports are retained separately by period and language. **Regenerate** replaces the draft using the recorded data. Template headings are translated. User text is preserved in its original language. CSV exports one numbered row per line of the edited text.

### Notes and code

Notes support rich text, Markdown typing shortcuts, code, tables, lists, local images, hyperlinks, folders, tags, pinning and task/note links. Use the template menu for meeting minutes, migrations, APIs, investigations, deployment, research, troubleshooting or daily work. Once a note has a title, edits autosave after a brief pause. Use the footer button before immediately closing the application. The inspector saves the next step automatically and saves titles on blur. Use Save description after rich text edits. Changes in the expanded task and snippet editors require saving. Journal and report drafts also autosave and have explicit save buttons.

Snippets have categories, project links, tags, favorites, language highlighting and copy. Export JSON writes the active library. Import uses a DevDesk JSON array and creates new IDs without project assignments to avoid overwriting records. Image and JSON pickers accept files up to 8 MB. Screenshots and inserted note images are embedded. File references and project directories store paths only.

### Shortcuts

| Keys | Action |
| --- | --- |
| Ctrl+Shift+Space | Quick Add for Today. Esc keeps the draft until you quit. |
| Ctrl+K | Search the workspace and run commands |
| Ctrl+N / Ctrl+Shift+N | Create a task / note |
| Ctrl+F | Find on the current page |
| Ctrl+1 / 2 / 3 / 4 | Dashboard / Today / Kanban / Calendar |
| Ctrl+, | Settings |
| Esc | Close a dialog or drawer |
| Ctrl+Alt+N | Global quick capture while DevDesk is running |
| ↑ / ↓ / Enter | Navigate and run a command |

Edit bindings in Settings. Use modifiers in Ctrl, Shift, Alt order, followed by the key. The global shortcut uses Electron accelerator syntax, such as `CommandOrControl+Alt+N`. Leave it empty to disable registration. If another program owns the shortcut, choose a different combination. The global shortcut is skipped in isolated source test profiles.

## Timers, reminders and the system tray

Minimizing hides the window in the tray by default. Click the tray icon to reopen or right-click for task capture, active timer controls and Quit. Closing the main window exits DevDesk. Launch at login is optional in an installed Windows or macOS build.

**DevDesk must be running for notifications.** There is no background service when completely closed. The next launch checks pending reminders in the active workspace. The scheduler polls about every five seconds and skips finished, cancelled, archived and trashed tasks. A missed notification may be suppressed by OS policies. Reminders in another workspace are checked when you reopen that workspace.

A running timer persists its wall-clock start across exit, computer sleep or shutdown. It can include time away. On restart or resume, inspect entries marked Review. Focus sessions pause with a break reminder when their duration is reached. Long sessions automatically pause at the first check after 12 hours. After a long shutdown, manually correct the end time if needed.

## Storage, privacy and recovery

Electron stores work in its userData directory, normally `%APPDATA%\DevDesk` on Windows, `~/Library/Application Support/DevDesk` on macOS and `~/.config/DevDesk` on Linux. An explicit Electron profile or OS configuration can change these locations.

| File or directory | Purpose |
| --- | --- |
| devdesk.sqlite | Personal workspace |
| demo.sqlite | Optional examples |
| backups/personal and backups/demo | Automatic and pre-restore SQLite backups |
| personal | Marker selecting the personal workspace |
| window.json | Last normal window bounds |

SQLite uses WAL and foreign keys. Do not copy a live database without its associated WAL files. Use **Settings → Back up now** and choose a new .sqlite filename. Automatic backups run on startup and check hourly for a new local date. The latest 14 daily files per workspace are kept. Safety backups are separate. Move a copy off the device for protection against disk failure.

Restore accepts a matching DevDesk schema and checks SQLite integrity, foreign keys and application data before replacing the active workspace. A safety backup of the old database is written first. Restoring a file replaces the selected workspace, including its preferences. Restore a trusted backup only. If startup fails, close every instance, preserve a copy of the entire profile and its sidecar files, then move the affected database and its sidecars together to a separate recovery folder. Relaunch and use Restore with a known-good backup. Keep the original files until verified.

The database, backups and exports are **unencrypted**. Use OS account permissions and full-disk encryption for sensitive work. Moving an item to Trash retains it. Permanent deletion removes the live record but preserves activity snapshots and recorded time for historical reporting. Backups and exports keep their original contents.

The renderer has no Node access. It uses an isolated sandboxed preload, typed IPC, sender and Zod validation, navigation restrictions and a content security policy. The packaged session blocks HTTP and WebSocket requests. Opening a web link asks permission to launch an external browser. Opening a project directory asks permission to use the file manager or a standard VS Code installation. These external programs operate independently.

## Run in VS Code

Open the project folder containing `package.json` and `.vscode`. Install Node.js and pnpm as described below. On a fresh checkout, select **Terminal → Run Task → DevDesk: Install dependencies** once.

1. Open **Run and Debug** with Ctrl+Shift+D.
2. Select **DevDesk (Electron)** and press F5. For breakpoints in both the Electron main process and the React interface, choose **DevDesk (Electron + React)** instead. VS Code uses its built-in JavaScript debugger.
3. Use Shift+F5 to stop. React updates as you edit. Restart the session after main process or preload changes.

The launch configurations start electron-vite directly. Run one session at a time and leave ports 5858 and 9222 free for the main and renderer debuggers. **DevDesk (attach React)** connects to a running Electron debug session. It does not start the app.

VS Code runs use a separate, persistent profile in `.tmp/vscode-profile` and start with demo data. Deleting that folder removes the VS Code workspace data. The regular `pnpm dev` command uses the standard profile unless you override it.

Use Ctrl+Shift+B for a production build or **Terminal → Run Task** for type checking, tests or the Windows installer. Stop the development session before building or testing.

## Development and builds

The tested toolchain uses Node.js 24.14.0, pnpm 10.33.4 and Electron 44.5.1. Use a current Node 24 installation with pnpm available on PATH. An initial installation and packaging may download dependencies, Electron and installer tools. The built application requires no network connection. Run from the repository root.

```powershell
pnpm install
pnpm dev
```

Dev mode uses electron-vite and a loopback renderer server. Close the development instance before tests or a production build. To use a disposable development profile, create a directory and set `DEVDESK_TEST_DIR` to its absolute path in that terminal before launching. This also skips the global shortcut in source builds.

| Command | What it does |
| --- | --- |
| pnpm install --frozen-lockfile | Reproduce the pinned dependency graph |
| pnpm lint | Run ESLint on the source and tests |
| pnpm typecheck | Check the main process, renderer, preload, tests and configs in strict mode |
| pnpm test | Run Vitest, build the production app and run Playwright against Electron |
| pnpm exec vitest run | Run unit, React Testing Library and database tests independently |
| pnpm exec playwright test | Exercise an existing production bundle in out |
| pnpm build | Bundle main, preload and renderer into out |
| pnpm build:win | Typecheck, build and package the x64 Windows NSIS installer into release |
| node tests/packaged.mjs | Verify packaged SQLite writes, reload and theme persistence after build:win |
| pnpm format | Apply Prettier to source and tests |
| pnpm db:generate | Generate the next Drizzle migration after schema changes |

Use an interactive desktop for Electron tests. Playwright launches the project's Electron executable, so a separate Chrome installation is unnecessary. The tests create temporary profiles. Run one build or development server at a time because they share out. On Windows, exit the unpacked executable before rebuilding it.

The pinned better-sqlite3 release ships Node-API binaries. Electron Builder skips native recompilation and unpacks the module from ASAR. Keep its platform-specific prebuild with the executable. Recheck both the regular and packaged smoke tests after changing Electron or SQLite versions. There is no signing certificate configured. Use your organization's signing setup before distributing the installer publicly.

## Source map

- `src/shared` contains Zod contracts, typed domain records, interval math and report generation.
- `src/main/database` contains the Drizzle schema, versioned SQL and metadata, SQLite access, transactional mutations, activity snapshots and isolated example data. Drizzle runs migrations at startup from source in development and resources/migrations when packaged. The store creates its FTS5 index idempotently.
- `src/main/services` contains timer rules, native integrations, database backups and file exports. The main entry point owns windows, app lifecycle and IPC.
- `src/preload` exposes a narrow context bridge. It never accepts SQL or shell commands.
- `src/renderer/src` contains the app shell, feature screens, local shadcn-style UI primitives, styles and state. TanStack Query caches SQLite snapshots. Zustand owns temporary UI state.
- `tests` contains unit, integration and Electron UI tests. See [the verification log](PROGRESS.md) for results and remaining manual checks.

## Scope and verification limits

The current release is designed for one local user. Large workspaces and many embedded images can increase memory use because the query cache loads a whole workspace snapshot. No large-volume benchmark has been performed. The automatic backup retention applies only to daily backups. Saved reports are editable snapshots, and manual changes to time entries can change regenerated totals.

Windows 11 x64 was used for development and packaging. The installer has been generated but has not been run through install, upgrade or uninstall. Windows 10, macOS and Linux have not been tested here. OS notification delivery, actual sleep and power loss, launch at login, global shortcut conflicts across keyboard layouts, multi-monitor restoration and external VS Code integration still require manual checks. No signing, notarization or independent security audit was performed.

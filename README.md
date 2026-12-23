# Folio — Offline-First Mobile Note-Taking PWA

*Pocket fieldnotes, offline forever.*

**Folio** is a mobile-first, 100% offline-only Progressive Web App (PWA) built with React 19, TypeScript, and Vite. All notes, notebooks, and preferences stay locally on-device in IndexedDB with zero external network calls, zero CDN fonts, and full Service Worker offline reload support.

---

## Core & Standout Features

### Core Mobile Note-Taking
- **Full CRUD & Organization**: Create, view, edit, pin (`Pinned` / `Recent` sections), assign to notebooks, and apply note color accents (`default`, `amber`, `sage`, `sky`, `rose`).
- **Instant Search**: Live case-insensitive filtering across titles, bodies, and `#tags` with 1-tap clear.
- **Trash & Recovery**: Soft-delete notes with an interactive **Undo** toast, non-editable Trash inspection, **Restore**, **Delete Forever**, and **Empty Trash**.
- **Mobile-First Craft & Accessibility**:
  - **Vietnamese UI by default** with live **Tiếng Việt / English** switching in Settings and Unicode `#tag` support (including Vietnamese diacritics like `#công-việc`).
  - **Warm Paper** (light) and **Night Ink** (dark) WCAG 2.2 AA themes (`src/styles/tokens.css`).
  - Zero external font/icon CDN calls (system serif/sans/mono typography + locally bundled `lucide-react` icons).
  - Minimum `44px x 44px` touch targets, `env(safe-area-inset-*)` support, and zero horizontal overflow on `360x800` and `390x844` mobile viewports.

### Standout Features
1. **SF1 — Interactive Markdown Checklists (`src/lib/markdown.ts`, `src/components/ChecklistPreview.tsx`)**
   - Insert `- [ ] ` tasks in one tap via the editor's **`+ Task`** toolbar button.
   - Toggle checkboxes directly in **Preview** mode with immediate persistence to IndexedDB.
   - Live `completed/total` checklist progress badge and bar on every `NoteCard`.
2. **SF2 — Bidirectional `[[Wiki-Links]]` & Backlinks Panel (`src/components/WikiLinkPicker.tsx`, `src/components/BacklinksPanel.tsx`)**
   - Trigger autocomplete by typing `[[` or tapping **`[[ Link`** in the editor toolbar.
   - Follow outgoing `[[Target]]` links in Preview or the `Connections` panel (auto-creating missing notes on tap).
   - Automatic live **`Referenced by`** backlinks listing every active note linking to the current note.
3. **SF3 — Zero-Friction `#tags` & Dynamic Filter Chips (`src/lib/search.ts`, `src/components/FilterBar.tsx`)**
   - Automatically parses `#tag` tokens from note bodies (ignoring fenced code blocks and `# Heading` syntax).
   - Populates horizontal filter chips (`All` + active `#tag` counts) for instant 1-tap filtering.
4. **SF4 — Quick Note Templates & Offline Vault Backup (`src/components/SettingsSheet.tsx`, `src/lib/markdown.ts`)**
   - 1-tap **`Daily Log`** and **`Checklist`** starter templates inside the editor toolbar.
   - Local single-note **`.md`** export and full vault **`.json` (`VaultExportV1`)** export/import with schema validation and collision-safe merge.
5. **SF5 — Gemini AI & Image → Structured Note (`src/lib/gemini.ts`, `src/lib/image.ts`, `src/components/ImageToNoteSheet.tsx`, `src/components/AiAssistSheet.tsx`)**
   - Capture a photo from camera or pick from gallery to extract structured Markdown notes (title, key info, `- [ ]` checklists, and `#tags`) in 4 modes (*Smart*, *Clean OCR*, *Receipt*, *Checklist*).
   - Editor AI Assistant for *Summarize*, *Extract Tasks*, *Suggest `#tags`*, *Polish*, and custom prompts with preview before applying.
   - Uses official `@google/genai` (`interactions.create`, `store: false`, `gemini-4-hydrogen` / `gemini-3.5-flash-lite` / `gemini-4-argon`) with user-provided API Key stored locally on-device (excluded from `.json` backups). Core note-taking remains 100% offline.

---

## Offline-Only Storage Architecture

- **IndexedDB (`folio_notes_db`, v1)** via `src/storage/db.ts` (`notes`, `notebooks`, and `meta` object stores).
- **Race-Free Auto-Save** (`src/hooks/useNotesApp.ts`): 250ms debounced persistence with immediate flush on navigation, mode switches, export, `visibilitychange`, and `pagehide`.
- **Service Worker (`public/sw.js`)**: Registered in production builds to precache `/index.html`, `/manifest.webmanifest`, `/icon.svg`, and built `/assets/*` bundles for seamless offline reloads.

---

## Android APK (`Folio.apk`)

A standalone, **100% offline Android APK** is built from the `android/` Gradle project (wrapping the bundled `dist/` assets via `androidx.webkit.WebViewAssetLoader` with zero `INTERNET` or runtime permissions):

- **Ready-to-install APK**: `Folio.apk` (`com.folio.notes`, `minSdk 24` / Android 7.0+, `targetSdk 34`, ~3.2 MB)
- **Native Android Integrations** (`android/app/src/main/java/com/folio/notes/MainActivity.java`, `src/lib/platform.ts`):
  - Strictly offline-only asset loading (`https://appassets.androidplatform.net/`), blocking external origins.
  - Hardware/gesture Back button closes dialogs, returns from editor (flushing pending saves), or navigates back to Notes.
  - Status bar & navigation bar colors/icons dynamically sync with Warm Paper (light) & Night Ink (dark) themes.
  - Native file export saves `.md` notes and `.json` vault backups directly to `Downloads/Folio/` (Android 10+ via `MediaStore.Downloads`, no storage permission needed).
  - Native Android document picker supports importing `.json` vault backups.

### Install on an Android Phone
- **Direct install**: Copy `Folio.apk` to your phone, tap it in Files, and allow installing from unknown sources.
- **Via USB (`adb`)**:
  ```powershell
  & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r ".\Folio.apk"
  ```

### Rebuild the APK After Code Changes
```powershell
npm run build
Remove-Item ".\android\app\src\main\assets" -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path ".\android\app\src\main\assets" -Force | Out-Null
Copy-Item ".\dist\*" ".\android\app\src\main\assets" -Recurse -Force
& "$env:USERPROFILE\.gradle\wrapper\dists\gradle-8.14.3-all\10utluxaxniiv4wxiphsi49nj\gradle-8.14.3\bin\gradle.bat" -p ".\android" assembleDebug --no-daemon
Copy-Item ".\android\app\build\outputs\apk\debug\app-debug.apk" ".\Folio.apk" -Force
```

---

## Commands

```powershell
# Install dependencies
npm install

# Run development server
npm run dev

# Typecheck & production build
npm run build

# Preview production build locally (enables Service Worker)
npm run preview

# Run unit, component, storage, and adversarial tests (Vitest)
npm run test:unit

# Run mobile Chrome E2E verification suite (Playwright at 390x844 & 360x800)
npm run test:e2e
```

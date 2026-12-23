# Changelog

All notable changes to **Folio** are documented in this file.

## [1.1.0] - 2026-12-23

### Added
- **Vietnamese UI by default + Language Switcher**: Full Vietnamese localization across all screens, navigation tabs, editor toolbars, dialogs, templates, and starter notes, with a live **Tiếng Việt / English** toggle in Settings (`Cài đặt và sao lưu`).
- **Unicode `#tag` support**: `#tags` now support Vietnamese diacritics (e.g., `#công-việc`, `#ý-tưởng`) in extraction, filter chips, and Markdown Preview.

### Changed
- **In-Place Android APK Upgrade (`versionCode 2`)**: Keeps `applicationId` (`com.folio.notes`) and signing key identical to `v1.0.0` so existing users can update directly over `v1.0.0` without uninstalling or losing local notes; existing preferences automatically default to Vietnamese while preserving saved theme and editor settings.
- **PWA Cache**: Bumped Service Worker cache to `folio-cache-v2` so installed web apps refresh cleanly to the localized UI.

## [1.0.0] - 2026-12-23

### Added
- **Offline-First Mobile Note-Taking Core**: Full create, view, edit, pin, notebook organization, color coding, instant search (`title`, `body`, `#tags`), and soft-delete Trash with Undo recovery, backed locally by IndexedDB (`folio_notes_db`) and a same-origin Service Worker.
- **Interactive Markdown Checklists**: 1-tap `+ Task` insertion, interactive Preview checkbox toggling with immediate persistence, and live `completed/total` progress badges on note cards.
- **Bidirectional `[[Wiki-Links]]` & Backlinks Panel**: `[[` autocomplete & toolbar link picker, clickable outgoing links (auto-creating missing notes), and a live `Referenced by` backlinks section.
- **Zero-Friction `#tags` & Dynamic Filter Chips**: Automatic `#tag` parsing (ignoring fenced code blocks and headings) with dynamic filter chips and counts.
- **Templates & Offline Vault Backup**: 1-tap `Daily Log` and `Checklist` templates, single-note `.md` export, and schema-validated `.json` (`VaultExportV1`) vault export/import.
- **Warm Paper & Night Ink Design System**: WCAG 2.2 AA light and dark themes, zero external font/icon CDN calls, `>= 44px` touch targets, and mobile viewport support (`360x800`, `390x844`).
- **Standalone Offline Android APK (`com.folio.notes`)**: Native Android WebView shell (`WebViewAssetLoader`) with zero `INTERNET` permission, hardware Back button integration, live status/navigation bar theme sync, Android document picker for `.json` import, `Downloads/Folio/` export, and adaptive vector + 5-density PNG launcher icons.
- **Automated Verification Suites**: 47 Vitest unit/storage/component/adversarial tests and 10 Playwright mobile Chrome E2E tests including offline reload persistence.

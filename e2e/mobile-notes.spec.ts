import { test, expect, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const VIEWPORTS = [
  { name: '390x844', width: 390, height: 844 },
  { name: '360x800', width: 360, height: 800 },
] as const;

interface ErrorTracker {
  consoleErrors: string[];
  pageErrors: string[];
  assertClean: () => void;
}

function attachErrorTracker(page: Page): ErrorTracker {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message || String(err));
  });

  page.on('requestfailed', (req) => {
    failedRequests.push(`${req.method()} ${req.url()} (${req.failure()?.errorText ?? 'unknown'})`);
  });

  return {
    consoleErrors,
    pageErrors,
    assertClean: () => {
      expect(
        consoleErrors,
        `Expected zero error-level console logs (failedRequests=${JSON.stringify(failedRequests)})`
      ).toEqual([]);
      expect(pageErrors, 'Expected zero uncaught page exceptions').toEqual([]);
    },
  };
}

async function waitForAppReady(page: Page): Promise<void> {
  await expect(page.getByTestId('app-header')).toBeVisible();
  await expect(page.getByTestId('offline-badge')).toBeVisible();
  await expect(page.getByTestId('note-list')).toBeVisible();
}

function noteCardByTitle(page: Page, title: string): Locator {
  return page
    .getByTestId('note-card')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) });
}

async function closeMorePanelIfOpen(page: Page): Promise<void> {
  const notebookSelect = page.getByTestId('editor-notebook-select');
  if (await notebookSelect.isVisible()) {
    await page.keyboard.press('Escape');
  }
  if (await notebookSelect.isVisible()) {
    await page.getByTestId('editor-more-btn').click();
  }
  await expect(notebookSelect).toBeHidden();
}

async function closeSettingsDialog(page: Page): Promise<void> {
  const dialog = page.getByTestId('settings-dialog');
  if (await dialog.isVisible()) {
    await page.keyboard.press('Escape');
  }
  if (await dialog.isVisible()) {
    await dialog.getByRole('button', { name: /đóng|close|done/i }).first().click();
  }
  await expect(dialog).toBeHidden();
}

async function ensureServiceWorkerControlling(page: Page): Promise<void> {
  await page.evaluate(async () => {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.ready;
    }
  });

  const hasController = await page.evaluate(
    () => 'serviceWorker' in navigator && navigator.serviceWorker.controller !== null
  );

  if (!hasController) {
    await page.reload({ waitUntil: 'load' });
    await waitForAppReady(page);
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
  }

  const controlled = await page.evaluate(
    () => 'serviceWorker' in navigator && navigator.serviceWorker.controller !== null
  );
  expect(controlled, 'Service worker should control the page before going offline').toBe(true);
}

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflow.scrollWidth,
    `Horizontal overflow detected: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`
  ).toBeLessThanOrEqual(overflow.innerWidth);
}

async function assertInsideViewport(
  locator: Locator,
  viewport: { width: number; height: number },
  label: string
): Promise<{ x: number; y: number; width: number; height: number }> {
  await expect(locator, `${label} should be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} should have a bounding box`).not.toBeNull();
  const rect = box!;
  expect(rect.width, `${label} width should be positive`).toBeGreaterThan(0);
  expect(rect.height, `${label} height should be positive`).toBeGreaterThan(0);
  expect(rect.x, `${label} left edge should not clip`).toBeGreaterThanOrEqual(-0.5);
  expect(rect.y, `${label} top edge should not clip`).toBeGreaterThanOrEqual(-0.5);
  expect(
    rect.x + rect.width,
    `${label} right edge should fit within viewport width ${viewport.width}`
  ).toBeLessThanOrEqual(viewport.width + 0.5);
  expect(
    rect.y + rect.height,
    `${label} bottom edge should fit within viewport height ${viewport.height}`
  ).toBeLessThanOrEqual(viewport.height + 0.5);
  return rect;
}

async function assertTouchTarget(locator: Locator, label: string): Promise<void> {
  await expect(locator, `${label} should be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} should have a bounding box`).not.toBeNull();
  expect(box!.width, `${label} touch width should be >= 44px`).toBeGreaterThanOrEqual(44);
  expect(box!.height, `${label} touch height should be >= 44px`).toBeGreaterThanOrEqual(44);
}

function assertNoBoxOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
  label: string
): void {
  const overlapX = a.x < b.x + b.width - 1 && a.x + a.width - 1 > b.x;
  const overlapY = a.y < b.y + b.height - 1 && a.y + a.height - 1 > b.y;
  expect(overlapX && overlapY, `${label} should not overlap`).toBe(false);
}

for (const vp of VIEWPORTS) {
  test.describe(`Folio Mobile E2E (${vp.name})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    let tracker: ErrorTracker;

    test.beforeEach(async ({ page }) => {
      tracker = attachErrorTracker(page);
      await page.goto('/');
      await waitForAppReady(page);
    });

    test.afterEach(() => {
      tracker.assertClean();
    });

    test('Core CRUD, notebooks, search, pinning, and trash/undo/restore/delete', async ({
      page,
    }) => {
      // Seeded starter notes are visible on first launch (Vietnamese default)
      await expect(noteCardByTitle(page, 'Chào mừng đến với Folio')).toBeVisible();
      await expect(noteCardByTitle(page, 'Hướng dẫn Checklist & Liên kết')).toBeVisible();

      // Create & delete a notebook, plus create a persistent notebook "Travel"
      await page.getByTestId('nav-notebooks').click();
      await page.getByTestId('notebook-create-input').fill('Travel');
      await page.getByTestId('notebook-create-btn').click();
      await expect(page.getByTestId('notebook-row').filter({ hasText: 'Travel' })).toBeVisible();
      await expect(page.getByTestId('notebook-create-input')).toHaveValue('');

      await page.getByTestId('notebook-create-input').fill('Temp Scratch');
      await page.getByTestId('notebook-create-btn').click();
      const tempRow = page.getByTestId('notebook-row').filter({ hasText: 'Temp Scratch' });
      await expect(tempRow).toBeVisible();
      await expect(page.getByTestId('notebook-create-input')).toHaveValue('');
      await tempRow.getByRole('button', { name: /xóa|delete|remove/i }).click();
      await expect(tempRow).toBeHidden();

      // Return to Notes tab and create a note
      await page.getByTestId('nav-notes').click();
      await page.getByTestId('new-note-btn').click();

      await expect(page.getByTestId('editor-view')).toBeVisible();
      await expect(page.getByTestId('bottom-nav')).toBeHidden();
      await expect(page.getByTestId('new-note-btn')).toBeHidden();

      await page.getByTestId('editor-title-input').fill('Alpine Trail Log');
      await page
        .getByTestId('editor-body-input')
        .fill('Pack compass, map, and stove for the ridge hike.');

      // Pin the note
      const pinBtn = page.getByTestId('editor-pin-btn');
      await pinBtn.click();
      await expect(pinBtn).toHaveAttribute('aria-pressed', 'true');

      // Assign to "Travel" notebook via More panel
      await page.getByTestId('editor-more-btn').click();
      await page.getByTestId('editor-notebook-select').selectOption({ label: 'Travel' });
      await closeMorePanelIfOpen(page);

      // Return to list
      await page.getByTestId('editor-back-btn').click();
      await expect(page.getByTestId('note-list')).toBeVisible();
      const createdCard = noteCardByTitle(page, 'Alpine Trail Log');
      await expect(createdCard).toBeVisible();
      await expect(createdCard).toContainText('Travel');

      // Filter by notebook from Notebooks tab and clear via notebook-filter-pill
      await page.getByTestId('nav-notebooks').click();
      const travelRow = page.getByTestId('notebook-row').filter({ hasText: 'Travel' });
      await travelRow.getByRole('button', { name: /Travel/i }).first().click();
      await expect(page.getByTestId('notebook-filter-pill')).toBeVisible();
      await expect(createdCard).toBeVisible();
      await expect(noteCardByTitle(page, 'Hướng dẫn Checklist & Liên kết')).toBeHidden();
      await page.getByTestId('notebook-filter-pill').click();
      await expect(noteCardByTitle(page, 'Hướng dẫn Checklist & Liên kết')).toBeVisible();

      // Search & clear search
      await page.getByTestId('search-input').fill('Alpine');
      await expect(createdCard).toBeVisible();
      await expect(noteCardByTitle(page, 'Hướng dẫn Checklist & Liên kết')).toBeHidden();
      await page.getByTestId('clear-search-btn').click();
      await expect(page.getByTestId('search-input')).toHaveValue('');
      await expect(noteCardByTitle(page, 'Hướng dẫn Checklist & Liên kết')).toBeVisible();

      // Move to Trash & Undo via toast
      await createdCard.click();
      await page.getByTestId('editor-more-btn').click();
      await page.getByTestId('editor-trash-btn').click();
      await expect(page.getByTestId('note-list')).toBeVisible();
      await expect(createdCard).toBeHidden();
      await expect(page.getByTestId('toast-banner')).toBeVisible();
      await page.getByTestId('toast-undo-btn').click();
      await expect(createdCard).toBeVisible();

      // Move to Trash again, verify non-editable in Trash, then Restore
      await createdCard.click();
      await page.getByTestId('editor-more-btn').click();
      await page.getByTestId('editor-trash-btn').click();
      await page.getByTestId('nav-trash').click();
      const trashedCard = noteCardByTitle(page, 'Alpine Trail Log');
      await expect(trashedCard).toBeVisible();

      // Tapping trashed card body must not open editor
      await trashedCard.click();
      await expect(page.getByTestId('editor-view')).toBeHidden();

      await trashedCard.getByTestId('trash-restore-btn').click();
      await expect(trashedCard).toBeHidden();
      await page.getByTestId('nav-notes').click();
      await expect(createdCard).toBeVisible();

      // Trash while search-input query is active, confirm note still appears in Trash, then Delete Forever
      await page.getByTestId('search-input').fill('Alpine');
      await expect(createdCard).toBeVisible();
      await createdCard.click();
      await page.getByTestId('editor-more-btn').click();
      await page.getByTestId('editor-trash-btn').click();
      await page.getByTestId('nav-trash').click();
      await expect(trashedCard).toBeVisible();
      await trashedCard.getByTestId('trash-delete-forever-btn').click();
      await expect(trashedCard).toBeHidden();
      await page.getByTestId('nav-notes').click();
      if (await page.getByTestId('clear-search-btn').isVisible()) {
        await page.getByTestId('clear-search-btn').click();
      }
      await expect(createdCard).toBeHidden();
    });

    test('SF1 Checklists, SF2 Wiki-Links & Backlinks, and SF3 #tags filtering', async ({
      page,
    }) => {
      // Create Note A with 2 checklist items + #focus tag
      await page.getByTestId('new-note-btn').click();
      await page.getByTestId('editor-title-input').fill('Field Gear');

      const bodyInput = page.getByTestId('editor-body-input');
      await bodyInput.fill('Essential kit #focus');
      await page.getByTestId('toolbar-add-task-btn').click();
      await page.keyboard.type('Water filter');
      await page.getByTestId('toolbar-add-task-btn').click();
      await page.keyboard.type('Headlamp');

      // Switch to Preview & toggle first checklist item
      await page.getByTestId('mode-preview-btn').click();
      await expect(page.getByTestId('editor-preview')).toBeVisible();
      const firstCheckbox = page.locator('[data-testid^="preview-checkbox-"]').first();
      await expect(firstCheckbox).toBeVisible();
      const firstBoxTestId = await firstCheckbox.getAttribute('data-testid');
      expect(firstBoxTestId).toMatch(/^preview-checkbox-\d+$/);
      await firstCheckbox.click();

      // Return to list and verify 1/2 badge and #focus tag chip
      await page.getByTestId('editor-back-btn').click();
      const fieldGearCard = noteCardByTitle(page, 'Field Gear');
      await expect(fieldGearCard).toBeVisible();
      await expect(fieldGearCard.getByTestId('note-card-checklist-badge')).toContainText('1/2');

      const focusChip = page.getByTestId('tag-chip-focus');
      await expect(focusChip).toBeVisible();
      await focusChip.click();
      await expect(fieldGearCard).toBeVisible();
      await expect(noteCardByTitle(page, 'Chào mừng đến với Folio')).toBeHidden();

      await page.getByTestId('tag-filter-all').click();
      await expect(noteCardByTitle(page, 'Chào mừng đến với Folio')).toBeVisible();

      // Create Note B ("Trip Hub") and insert [[Field Gear]] via picker
      await page.getByTestId('new-note-btn').click();
      await page.getByTestId('editor-title-input').fill('Trip Hub');
      await page.getByTestId('editor-body-input').fill('Gear checklist: ');
      await page.getByTestId('toolbar-add-wikilink-btn').click();

      const picker = page.getByTestId('wikilink-picker-dialog');
      await expect(picker).toBeVisible();
      await picker.getByTestId('wikilink-option').filter({ hasText: 'Field Gear' }).first().click();
      await expect(picker).toBeHidden();
      await expect(page.getByTestId('editor-body-input')).toHaveValue(/\[\[Field Gear\]\]/);

      // Switch to Preview, check outgoing-links-list, and follow link to "Field Gear"
      await page.getByTestId('mode-preview-btn').click();
      const outgoing = page.getByTestId('connections-panel').getByTestId('outgoing-links-list');
      await expect(outgoing).toContainText('Field Gear');
      await outgoing.getByRole('button', { name: /Field Gear/i }).first().click();

      // Verify "Field Gear" opened, checklist 1/2 persisted, and backlinks-list shows "Trip Hub"
      await expect(page.getByTestId('editor-title-input')).toHaveValue('Field Gear');
      const backlinks = page.getByTestId('connections-panel').getByTestId('backlinks-list');
      await expect(backlinks).toContainText('Trip Hub');

      // Navigate back to "Trip Hub" via backlinks panel
      await backlinks.getByRole('button', { name: /Trip Hub/i }).first().click();
      await expect(page.getByTestId('editor-title-input')).toHaveValue('Trip Hub');
    });

    test('SF4 Templates, single-note .md export, Vault .json export & import validation', async ({
      page,
    }) => {
      // Daily Log template (Vietnamese default)
      await page.getByTestId('new-note-btn').click();
      await page.getByTestId('toolbar-template-daily-btn').click();
      await expect(page.getByTestId('editor-title-input')).toHaveValue(/^Nhật ký ngày/);
      await expect(page.getByTestId('editor-body-input')).toHaveValue(/#nhatky/);
      await page.getByTestId('editor-back-btn').click();

      // Checklist template + single-note .md export
      await page.getByTestId('new-note-btn').click();
      await page.getByTestId('toolbar-template-checklist-btn').click();
      await expect(page.getByTestId('editor-title-input')).toHaveValue(/^Danh sách việc/);
      await expect(page.getByTestId('editor-body-input')).toHaveValue(/#danhsach/);

      await page.getByTestId('editor-more-btn').click();
      const mdDownloadPromise = page.waitForEvent('download');
      await page.getByTestId('editor-export-md-btn').click();
      const mdDownload = await mdDownloadPromise;
      expect(mdDownload.suggestedFilename()).toMatch(/\.md$/i);
      const mdPath = await mdDownload.path();
      expect(mdPath).toBeTruthy();
      const mdContent = await readFile(mdPath!, 'utf8');
      expect(mdContent).toContain('#danhsach');
      expect(mdContent).toContain('## Công việc');

      await closeMorePanelIfOpen(page);
      await page.getByTestId('editor-back-btn').click();

      // Vault JSON export + language switch check
      await page.getByTestId('open-settings-btn').click();
      const settingsDialog = page.getByTestId('settings-dialog');
      await expect(settingsDialog).toBeVisible();

      await page.getByTestId('lang-en-btn').click();
      await expect(page.getByTestId('nav-notes')).toContainText('Notes');
      await page.getByTestId('lang-vi-btn').click();
      await expect(page.getByTestId('nav-notes')).toContainText('Ghi chú');

      const vaultDownloadPromise = page.waitForEvent('download');
      await page.getByTestId('export-vault-btn').click();
      const vaultDownload = await vaultDownloadPromise;
      expect(vaultDownload.suggestedFilename()).toMatch(/\.json$/i);
      const vaultPath = await vaultDownload.path();
      expect(vaultPath).toBeTruthy();
      const exportedRaw = await readFile(vaultPath!, 'utf8');
      const exportedJson = JSON.parse(exportedRaw) as {
        schemaVersion: number;
        app: string;
        notes: Array<{ title: string }>;
        notebooks: Array<{ name: string }>;
      };
      expect(exportedJson.schemaVersion).toBe(1);
      expect(exportedJson.app).toBe('folio');
      expect(exportedJson.notes.some((n) => n.title.startsWith('Nhật ký ngày'))).toBe(true);
      expect(exportedJson.notes.some((n) => n.title.startsWith('Danh sách việc'))).toBe(true);

      // Invalid JSON import validation (should surface error gracefully, zero console.error)
      await page.getByTestId('import-vault-input').setInputFiles({
        name: 'corrupt-vault.json',
        mimeType: 'application/json',
        buffer: Buffer.from('{bad-json', 'utf8'),
      });
      await expect(page.locator('body')).toContainText(/invalid|malformed|json|failed/i);

      // Valid JSON import restore
      const importPayload = {
        schemaVersion: 1,
        exportedAt: '2026-12-23T10:00:00.000Z',
        app: 'folio',
        notebooks: [
          {
            id: 'nb-imported-e2e',
            name: 'Imported Archive',
            createdAt: 1700000000000,
          },
        ],
        notes: [
          {
            id: 'note-imported-e2e',
            title: 'Imported Offline Note',
            body: 'Restored cleanly from local backup #imported',
            notebookId: 'nb-imported-e2e',
            color: 'sage',
            pinned: false,
            createdAt: 1700000000000,
            updatedAt: 1700000001000,
            trashedAt: null,
          },
        ],
      };

      await page.getByTestId('import-vault-input').setInputFiles({
        name: 'valid-vault.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(importPayload), 'utf8'),
      });

      await closeSettingsDialog(page);
      const importedCard = noteCardByTitle(page, 'Imported Offline Note');
      await expect(importedCard).toBeVisible();
      await expect(importedCard).toContainText('Imported Archive');
    });

    test('Offline reload persistence (SW controlled, dark mode, checklist, Back & blur saves)', async ({
      page,
      context,
    }) => {
      await ensureServiceWorkerControlling(page);

      // Switch to Dark theme
      await page.getByTestId('open-settings-btn').click();
      await page.getByTestId('theme-dark-btn').click();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
        .toBe('dark');
      await closeSettingsDialog(page);

      // Flow A: Create note, add checklist tasks, toggle one in preview, tap Back
      await page.getByTestId('new-note-btn').click();
      await page.getByTestId('editor-title-input').fill('Offline Back Note');
      await page.getByTestId('toolbar-add-task-btn').click();
      await page.keyboard.type('First offline task');
      await page.getByTestId('toolbar-add-task-btn').click();
      await page.keyboard.type('Second offline task');
      await page.getByTestId('mode-preview-btn').click();
      await page.locator('[data-testid^="preview-checkbox-"]').first().click();
      await page.getByTestId('editor-back-btn').click();

      const backCard = noteCardByTitle(page, 'Offline Back Note');
      await expect(backCard.getByTestId('note-card-checklist-badge')).toContainText('1/2');

      // Flow B: Create note, edit title/body, blur without pressing Back, wait for debounce
      await page.getByTestId('new-note-btn').click();
      await page.getByTestId('editor-title-input').fill('Offline Blur Note');
      const blurBody = page.getByTestId('editor-body-input');
      await blurBody.fill('Persisted via debounced blur save while offline.');
      await blurBody.blur();
      await page.waitForTimeout(450);

      // Go offline and reload
      await context.setOffline(true);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForAppReady(page);

      // Verify theme, Back-saved checklist note, and blur-saved note all survived offline reload
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
        .toBe('dark');

      const reloadedBackCard = noteCardByTitle(page, 'Offline Back Note');
      await expect(reloadedBackCard).toBeVisible();
      await expect(reloadedBackCard.getByTestId('note-card-checklist-badge')).toContainText(
        '1/2'
      );

      const reloadedBlurCard = noteCardByTitle(page, 'Offline Blur Note');
      await expect(reloadedBlurCard).toBeVisible();
      await reloadedBlurCard.click();
      await expect(page.getByTestId('editor-body-input')).toHaveValue(
        'Persisted via debounced blur save while offline.'
      );
    });

    test('Mobile viewport layout, touch targets, non-overlap, and screenshots', async ({
      page,
    }) => {
      const viewport = { width: vp.width, height: vp.height };

      await assertNoHorizontalOverflow(page);

      const headerBox = await assertInsideViewport(
        page.getByTestId('app-header'),
        viewport,
        'app-header'
      );
      const bottomNavBox = await assertInsideViewport(
        page.getByTestId('bottom-nav'),
        viewport,
        'bottom-nav'
      );
      const fabBox = await assertInsideViewport(
        page.getByTestId('new-note-btn'),
        viewport,
        'new-note-btn'
      );
      const scanFabBox = await assertInsideViewport(
        page.getByTestId('scan-image-btn'),
        viewport,
        'scan-image-btn'
      );
      await assertInsideViewport(page.getByTestId('search-input'), viewport, 'search-input');

      assertNoBoxOverlap(fabBox, bottomNavBox, 'new-note-btn and bottom-nav');
      assertNoBoxOverlap(fabBox, headerBox, 'new-note-btn and app-header');
      assertNoBoxOverlap(scanFabBox, bottomNavBox, 'scan-image-btn and bottom-nav');
      assertNoBoxOverlap(scanFabBox, fabBox, 'scan-image-btn and new-note-btn');

      await assertTouchTarget(page.getByTestId('open-settings-btn'), 'open-settings-btn');
      await assertTouchTarget(page.getByTestId('nav-notes'), 'nav-notes');
      await assertTouchTarget(page.getByTestId('nav-notebooks'), 'nav-notebooks');
      await assertTouchTarget(page.getByTestId('nav-trash'), 'nav-trash');
      await assertTouchTarget(page.getByTestId('new-note-btn'), 'new-note-btn');
      await assertTouchTarget(page.getByTestId('scan-image-btn'), 'scan-image-btn');
      await assertTouchTarget(page.getByTestId('tag-filter-all'), 'tag-filter-all');

      if (vp.width === 390) {
        await page.screenshot({
          path: 'test-results/screenshots/list-light-390.png',
        });
      }

      if (vp.width === 360) {
        await page.getByTestId('open-settings-btn').click();
        await page.getByTestId('theme-dark-btn').click();
        await expect
          .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
          .toBe('dark');
        await closeSettingsDialog(page);
        await assertNoHorizontalOverflow(page);
        await page.screenshot({
          path: 'test-results/screenshots/list-dark-360.png',
        });
      }

      // Open seeded guide note to verify editor layout & touch targets at BOTH 390x844 and 360x800
      await noteCardByTitle(page, 'Hướng dẫn Checklist & Liên kết').click();
      await expect(page.getByTestId('editor-view')).toBeVisible();
      await assertNoHorizontalOverflow(page);

      const editorTopbar = page.locator('.editor-topbar');
      if ((await editorTopbar.count()) > 0) {
        await assertInsideViewport(editorTopbar.first(), viewport, '.editor-topbar');
      }

      await assertInsideViewport(
        page.getByTestId('editor-back-btn'),
        viewport,
        'editor-back-btn'
      );
      await assertInsideViewport(
        page.getByTestId('mode-write-btn'),
        viewport,
        'mode-write-btn'
      );
      await assertInsideViewport(
        page.getByTestId('mode-preview-btn'),
        viewport,
        'mode-preview-btn'
      );
      await assertInsideViewport(
        page.getByTestId('editor-pin-btn'),
        viewport,
        'editor-pin-btn'
      );
      await assertInsideViewport(
        page.getByTestId('editor-more-btn'),
        viewport,
        'editor-more-btn'
      );
      await assertInsideViewport(
        page.getByTestId('toolbar-add-task-btn'),
        viewport,
        'toolbar-add-task-btn'
      );
      await assertInsideViewport(
        page.getByTestId('toolbar-add-wikilink-btn'),
        viewport,
        'toolbar-add-wikilink-btn'
      );

      await assertTouchTarget(page.getByTestId('editor-back-btn'), 'editor-back-btn');
      await assertTouchTarget(page.getByTestId('mode-write-btn'), 'mode-write-btn');
      await assertTouchTarget(page.getByTestId('mode-preview-btn'), 'mode-preview-btn');
      await assertTouchTarget(page.getByTestId('editor-pin-btn'), 'editor-pin-btn');
      await assertTouchTarget(page.getByTestId('editor-more-btn'), 'editor-more-btn');
      await assertTouchTarget(
        page.getByTestId('toolbar-add-task-btn'),
        'toolbar-add-task-btn'
      );
      await assertTouchTarget(
        page.getByTestId('toolbar-add-wikilink-btn'),
        'toolbar-add-wikilink-btn'
      );

      await page.getByTestId('mode-preview-btn').click();
      await expect(page.getByTestId('editor-preview')).toBeVisible();
      await assertNoHorizontalOverflow(page);

      if (vp.width === 390) {
        await page.screenshot({
          path: 'test-results/screenshots/editor-preview-390.png',
        });
      }
    });

    test('SF5 Gemini AI: create structured note from image, editor AI assist, and key excluded from vault export', async ({
      page,
    }) => {
      // 1. Opening image scanner before setting API key shows guidance banner jumping to Settings
      await page.getByTestId('scan-image-btn').click();
      await expect(page.getByTestId('image-to-note-dialog')).toBeVisible();
      await expect(page.getByTestId('ai-missing-key-banner')).toBeVisible();
      await page.getByTestId('open-ai-settings-from-image-btn').click();

      // 2. Save local Gemini API Key & choose model in Settings
      await expect(page.getByTestId('settings-dialog')).toBeVisible();
      await page.getByTestId('ai-apikey-input').fill('AIza-e2e-secret-never-export');
      await page.getByTestId('ai-save-key-btn').click();
      await expect(page.getByTestId('ai-key-status')).toContainText('Đã cấu hình');
      await page.getByTestId('ai-model-gemini-3.5-flash-lite').click();

      // 3. Confirm vault backup JSON never leaks the API key
      const vaultDownloadPromise = page.waitForEvent('download');
      await page.getByTestId('export-vault-btn').click();
      const vaultDownload = await vaultDownloadPromise;
      const vaultRaw = await readFile((await vaultDownload.path())!, 'utf8');
      expect(vaultRaw).not.toContain('AIza-e2e-secret-never-export');
      await closeSettingsDialog(page);

      // 4. Register deterministic local AI mock and test Image -> Structured Note
      await page.evaluate(() => {
        window.__folioAiMock = async (req) => {
          if (req.kind === 'image') {
            return JSON.stringify({
              title: 'Hóa đơn cà phê',
              body: '## Chi tiết\n- Cà phê sữa đá: 39.000đ\n- [ ] Ghi vào sổ chi tiêu tháng',
              tags: ['hoadon', 'chi-tiêu'],
            });
          }
          return '## Tóm tắt nhanh\n- Tổng cộng 39.000đ cho cà phê sữa đá.';
        };
      });

      const tinyPng = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64'
      );

      await page.getByTestId('scan-image-btn').click();
      await expect(page.getByTestId('ai-missing-key-banner')).toBeHidden();
      await page.getByTestId('image-gallery-input').setInputFiles({
        name: 'coffee-receipt.png',
        mimeType: 'image/png',
        buffer: tinyPng,
      });
      await expect(page.getByTestId('image-preview-card')).toBeVisible();
      await page.getByTestId('image-mode-receipt').click();
      await page.getByTestId('image-extract-submit-btn').click();

      // Verify structured note opened in editor
      await expect(page.getByTestId('editor-view')).toBeVisible();
      await expect(page.getByTestId('editor-title-input')).toHaveValue('Hóa đơn cà phê');
      await expect(page.getByTestId('editor-body-input')).toHaveValue(/#hoadon/);
      await expect(page.getByTestId('editor-body-input')).toHaveValue(/#chi-tiêu/);

      // 5. Run Editor AI Assist (Summarize) & append to note
      await page.getByTestId('toolbar-ai-btn').click();
      await expect(page.getByTestId('ai-assist-dialog')).toBeVisible();
      await page.getByTestId('ai-action-summarize').click();
      await expect(page.getByTestId('ai-result-preview')).toContainText('Tổng cộng 39.000đ');
      await page.getByTestId('ai-apply-append-btn').click();

      await expect(page.getByTestId('editor-body-input')).toHaveValue(/## Tóm tắt nhanh/);
      await page.getByTestId('editor-back-btn').click();

      const receiptCard = noteCardByTitle(page, 'Hóa đơn cà phê');
      await expect(receiptCard).toBeVisible();
      await expect(receiptCard.getByTestId('note-card-checklist-badge')).toContainText('0/1');
      await expect(page.getByTestId('tag-chip-chi-tiêu')).toBeVisible();
    });
  });
}

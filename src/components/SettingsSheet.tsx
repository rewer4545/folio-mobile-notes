import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Download, Moon, Sun, Upload, X } from 'lucide-react';
import { downloadTextFile } from '../lib/platform';
import type { SettingsSheetProps, VaultExportV1 } from '../types/note';

async function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file.'));
    reader.readAsText(file);
  });
}

function formatDateForFilename(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function SettingsSheet({
  isOpen,
  onClose,
  settings,
  notes,
  notebooks,
  onUpdateSettings,
  onImportVaultJson,
  onNotify,
}: SettingsSheetProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setImportError(null);
    setImportSuccess(null);

    const frameId = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frameId);
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleExportVault = () => {
    const now = new Date();
    const payload: VaultExportV1 = {
      schemaVersion: 1,
      exportedAt: now.toISOString(),
      app: 'folio',
      notes,
      notebooks,
    };

    const json = JSON.stringify(payload, null, 2);
    const nativeMsg = downloadTextFile(
      `folio-backup-${formatDateForFilename(now)}.json`,
      json,
      'application/json'
    );

    onNotify(nativeMsg || 'Vault backup exported.');
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    setImportError(null);
    setImportSuccess(null);
    setIsImporting(true);

    try {
      const rawJson = await readFileAsText(file);
      const summary = await onImportVaultJson(rawJson);
      const msg = `Imported ${summary.notesAdded} new and ${summary.notesUpdated} updated notes (${summary.notebooksAdded} new notebooks).`;
      setImportSuccess(msg);
      onNotify(msg);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Invalid vault file: failed to import backup.'
      );
    } finally {
      setIsImporting(false);
      input.value = '';
    }
  };

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="settings-dialog"
      >
        <div className="sheet-header">
          <h2 id={titleId} className="sheet-title">
            Settings &amp; Backup
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="icon-btn"
            aria-label="Close settings"
            onClick={onClose}
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-section">
          <span className="field-label">Appearance</span>
          <div className="option-row" role="group" aria-label="Theme">
            <button
              type="button"
              className={`btn btn-sm${settings.theme === 'system' ? ' btn-accent' : ''}`}
              aria-pressed={settings.theme === 'system'}
              onClick={() => {
                void onUpdateSettings({ theme: 'system' });
              }}
            >
              <span>System</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm${settings.theme === 'light' ? ' btn-accent' : ''}`}
              data-testid="theme-light-btn"
              aria-pressed={settings.theme === 'light'}
              onClick={() => {
                void onUpdateSettings({ theme: 'light' });
              }}
            >
              <Sun size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Light</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm${settings.theme === 'dark' ? ' btn-accent' : ''}`}
              data-testid="theme-dark-btn"
              aria-pressed={settings.theme === 'dark'}
              onClick={() => {
                void onUpdateSettings({ theme: 'dark' });
              }}
            >
              <Moon size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        <div className="sheet-section">
          <span className="field-label">Default Editor Mode</span>
          <div className="option-row" role="group" aria-label="Default editor mode">
            <button
              type="button"
              className={`btn btn-sm${settings.defaultEditorMode === 'write' ? ' btn-accent' : ''}`}
              aria-pressed={settings.defaultEditorMode === 'write'}
              onClick={() => {
                void onUpdateSettings({ defaultEditorMode: 'write' });
              }}
            >
              <span>Write</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm${settings.defaultEditorMode === 'preview' ? ' btn-accent' : ''}`}
              aria-pressed={settings.defaultEditorMode === 'preview'}
              onClick={() => {
                void onUpdateSettings({ defaultEditorMode: 'preview' });
              }}
            >
              <span>Preview</span>
            </button>
          </div>
        </div>

        <div className="sheet-section">
          <span className="field-label">Offline Vault Backup</span>
          <div className="option-row">
            <button
              type="button"
              className="btn btn-primary"
              data-testid="export-vault-btn"
              onClick={handleExportVault}
            >
              <Download size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>Export Vault (.json)</span>
            </button>
          </div>

          <label className="field-label" htmlFor="import-vault-file">
            Import Vault (.json)
          </label>
          <div className="option-row">
            <span className="btn btn-ghost" style={{ position: 'relative' }}>
              <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{isImporting ? 'Importing...' : 'Choose .json backup'}</span>
              <input
                id="import-vault-file"
                type="file"
                accept=".json,application/json"
                data-testid="import-vault-input"
                aria-label="Import vault backup JSON"
                disabled={isImporting}
                onChange={handleImportFile}
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0,
                  cursor: 'pointer',
                  width: '100%',
                  height: '100%',
                }}
              />
            </span>
          </div>

          {importError && (
            <p
              role="alert"
              style={{
                margin: 0,
                color: 'var(--color-destructive-text)',
                fontSize: '0.875rem',
                fontWeight: 600,
              }}
            >
              {importError}
            </p>
          )}

          {importSuccess && (
            <p
              role="status"
              style={{
                margin: 0,
                color: 'var(--color-accent-text)',
                fontSize: '0.875rem',
                fontWeight: 600,
              }}
            >
              {importSuccess}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

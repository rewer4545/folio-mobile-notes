import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Download, Eye, EyeOff, Globe, Moon, Sparkles, Sun, Upload, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { downloadTextFile } from '../lib/platform';
import type { GeminiModelId, SettingsSheetProps, VaultExportV1 } from '../types/note';

const GEMINI_MODELS: Array<{ id: GeminiModelId; label: string }> = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { id: 'gemini-3.5-flash-lite', label: '3.5 Flash-Lite' },
  { id: 'gemini-4-argon', label: 'Gemini 4 Argon' },
];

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
  aiConfig,
  notes,
  notebooks,
  onUpdateSettings,
  onUpdateAiConfig,
  onImportVaultJson,
  onNotify,
}: SettingsSheetProps) {
  const { t } = useI18n();
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [apiKeyDraft, setApiKeyDraft] = useState(aiConfig.apiKey);
  const [showApiKey, setShowApiKey] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setApiKeyDraft(aiConfig.apiKey);
    setShowApiKey(false);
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
  }, [isOpen, onClose, aiConfig.apiKey]);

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
    const result = downloadTextFile(
      `folio-backup-${formatDateForFilename(now)}.json`,
      json,
      'application/json'
    );

    if (result.kind === 'native-ok') {
      onNotify(t.exportedVaultNative(result.path));
    } else if (result.kind === 'native-error') {
      onNotify(t.exportFailed(result.message));
    } else {
      onNotify(t.exportedVaultToast);
    }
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
      const msg = t.importedSummary(
        summary.notesAdded,
        summary.notesUpdated,
        summary.notebooksAdded
      );
      setImportSuccess(msg);
      onNotify(msg);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : t.invalidVaultFallback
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
            {t.settingsAndBackup}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="icon-btn"
            aria-label={t.closeSettings}
            onClick={onClose}
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-section">
          <span className="field-label">{t.languageLabel}</span>
          <div className="option-row" role="group" aria-label={t.languageGroup}>
            <button
              type="button"
              className={`btn btn-sm${settings.language === 'vi' ? ' btn-accent' : ''}`}
              data-testid="lang-vi-btn"
              aria-pressed={settings.language === 'vi'}
              onClick={() => {
                void onUpdateSettings({ language: 'vi' });
              }}
            >
              <Globe size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Tiếng Việt</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm${settings.language === 'en' ? ' btn-accent' : ''}`}
              data-testid="lang-en-btn"
              aria-pressed={settings.language === 'en'}
              onClick={() => {
                void onUpdateSettings({ language: 'en' });
              }}
            >
              <Globe size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>English</span>
            </button>
          </div>
        </div>

        <div className="sheet-section">
          <span className="field-label">{t.appearanceLabel}</span>
          <div className="option-row" role="group" aria-label={t.themeGroup}>
            <button
              type="button"
              className={`btn btn-sm${settings.theme === 'system' ? ' btn-accent' : ''}`}
              aria-pressed={settings.theme === 'system'}
              onClick={() => {
                void onUpdateSettings({ theme: 'system' });
              }}
            >
              <span>{t.themeSystem}</span>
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
              <span>{t.themeLight}</span>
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
              <span>{t.themeDark}</span>
            </button>
          </div>
        </div>

        <div className="sheet-section">
          <span className="field-label">{t.defaultEditorModeLabel}</span>
          <div className="option-row" role="group" aria-label={t.defaultEditorModeGroup}>
            <button
              type="button"
              className={`btn btn-sm${settings.defaultEditorMode === 'write' ? ' btn-accent' : ''}`}
              aria-pressed={settings.defaultEditorMode === 'write'}
              onClick={() => {
                void onUpdateSettings({ defaultEditorMode: 'write' });
              }}
            >
              <span>{t.writeMode}</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm${settings.defaultEditorMode === 'preview' ? ' btn-accent' : ''}`}
              aria-pressed={settings.defaultEditorMode === 'preview'}
              onClick={() => {
                void onUpdateSettings({ defaultEditorMode: 'preview' });
              }}
            >
              <span>{t.previewMode}</span>
            </button>
          </div>
        </div>

        <div className="sheet-section">
          <div className="sheet-header">
            <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.aiSettingsSection}</span>
            </span>
            <span
              className={`ai-status-pill${aiConfig.apiKey.trim() ? ' ai-status-pill--ready' : ''}`}
              data-testid="ai-key-status"
            >
              {aiConfig.apiKey.trim() ? t.aiApiKeySaved : t.aiApiKeyNotSet}
            </span>
          </div>

          <label className="field-label" htmlFor="gemini-api-key-input" style={{ fontSize: '0.8125rem' }}>
            {t.aiApiKeyLabel}
          </label>
          <div className="ai-key-row">
            <input
              id="gemini-api-key-input"
              type={showApiKey ? 'text' : 'password'}
              className="text-input"
              data-testid="ai-apikey-input"
              autoComplete="off"
              spellCheck={false}
              placeholder={t.aiApiKeyPlaceholder}
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
            />
            <button
              type="button"
              className="icon-btn"
              aria-label={showApiKey ? t.aiHideKeyAria : t.aiShowKeyAria}
              onClick={() => setShowApiKey((prev) => !prev)}
            >
              {showApiKey ? (
                <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="option-row">
            <button
              type="button"
              className="btn btn-sm btn-accent"
              data-testid="ai-save-key-btn"
              onClick={() => {
                const cleaned = apiKeyDraft.trim();
                void onUpdateAiConfig({ apiKey: cleaned }).then(() => {
                  onNotify(cleaned ? t.aiKeySavedToast : t.aiKeyClearedToast);
                });
              }}
            >
              <span>{t.aiSaveKeyBtn}</span>
            </button>
            {aiConfig.apiKey.trim() && (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                data-testid="ai-clear-key-btn"
                onClick={() => {
                  setApiKeyDraft('');
                  void onUpdateAiConfig({ apiKey: '' }).then(() => {
                    onNotify(t.aiKeyClearedToast);
                  });
                }}
              >
                <span>{t.aiClearKeyBtn}</span>
              </button>
            )}
          </div>

          <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--color-fg-muted)' }}>
            {t.aiApiKeyHint}
          </p>

          <span className="field-label" style={{ fontSize: '0.8125rem', marginTop: '4px' }}>
            {t.aiModelLabel}
          </span>
          <div className="option-row" role="group" aria-label={t.aiModelGroup}>
            {GEMINI_MODELS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`btn btn-sm${aiConfig.model === item.id ? ' btn-accent' : ''}`}
                data-testid={`ai-model-${item.id}`}
                aria-pressed={aiConfig.model === item.id}
                onClick={() => {
                  void onUpdateAiConfig({ model: item.id });
                }}
              >
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-section">
          <span className="field-label">{t.offlineBackupLabel}</span>
          <div className="option-row">
            <button
              type="button"
              className="btn btn-primary"
              data-testid="export-vault-btn"
              onClick={handleExportVault}
            >
              <Download size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.exportVaultBtn}</span>
            </button>
          </div>

          <label className="field-label" htmlFor="import-vault-file">
            {t.importVaultLabel}
          </label>
          <div className="option-row">
            <span className="btn btn-ghost" style={{ position: 'relative' }}>
              <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{isImporting ? t.importing : t.chooseBackupFile}</span>
              <input
                id="import-vault-file"
                type="file"
                accept=".json,application/json"
                data-testid="import-vault-input"
                aria-label={t.importVaultAria}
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

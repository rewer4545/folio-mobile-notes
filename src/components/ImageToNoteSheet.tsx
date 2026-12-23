import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  ImagePlus,
  Loader2,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import {
  composeExtractedNoteBody,
  extractNoteFromImage,
  formatGeminiError,
} from '../lib/gemini';
import { useI18n } from '../lib/i18n';
import { prepareImageForGemini, type PreparedImage } from '../lib/image';
import type { AiConfig, ImageExtractMode } from '../types/note';

export interface ImageToNoteSheetProps {
  isOpen: boolean;
  mode: 'create' | 'append';
  aiConfig: AiConfig;
  onClose: () => void;
  onOpenSettings: () => void;
  onExtracted: (title: string, body: string) => Promise<void> | void;
}

const EXTRACT_MODES: ImageExtractMode[] = ['smart', 'ocr', 'receipt', 'checklist'];

export function ImageToNoteSheet({
  isOpen,
  mode,
  aiConfig,
  onClose,
  onOpenSettings,
  onExtracted,
}: ImageToNoteSheetProps) {
  const { language, t } = useI18n();
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [prepared, setPrepared] = useState<PreparedImage | null>(null);
  const [extractMode, setExtractMode] = useState<ImageExtractMode>('smart');
  const [customPrompt, setCustomPrompt] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setError(null);
    setPrepared(null);
    setCustomPrompt('');
    setExtractMode('smart');
    setIsBusy(false);

    const frameId = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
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

  const hasApiKey = aiConfig.apiKey.trim().length > 0;

  const modeLabel = (m: ImageExtractMode): string => {
    switch (m) {
      case 'ocr':
        return t.modeOcr;
      case 'receipt':
        return t.modeReceipt;
      case 'checklist':
        return t.modeChecklist;
      default:
        return t.modeSmart;
    }
  };

  const handleFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    setError(null);
    try {
      const next = await prepareImageForGemini(file);
      setPrepared(next);
    } catch (err) {
      setPrepared(null);
      setError(formatGeminiError(err, language));
    }
  };

  const handleExtract = async () => {
    if (!prepared || isBusy) return;
    setError(null);
    setIsBusy(true);
    try {
      const draft = await extractNoteFromImage(
        prepared,
        extractMode,
        aiConfig,
        language,
        customPrompt
      );
      const body = composeExtractedNoteBody(draft);
      await onExtracted(draft.title, body);
      onClose();
    } catch (err) {
      setError(formatGeminiError(err, language));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="image-to-note-dialog"
      >
        <div className="sheet-header">
          <h2 id={titleId} className="sheet-title">
            {mode === 'append' ? t.imageSheetAppendTitle : t.imageSheetTitle}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="icon-btn"
            aria-label={t.closeImageSheet}
            disabled={isBusy}
            onClick={onClose}
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {!hasApiKey && (
          <div className="ai-banner" data-testid="ai-missing-key-banner">
            <p className="ai-banner-text">{t.aiMissingKeyBanner}</p>
            <button
              type="button"
              className="btn btn-sm btn-accent"
              data-testid="open-ai-settings-from-image-btn"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
            >
              <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.openAiSettingsBtn}</span>
            </button>
          </div>
        )}

        <div className="option-row">
          <label className="btn btn-primary" style={{ position: 'relative', flex: 1 }}>
            <Camera size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.takePhotoBtn}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              data-testid="image-camera-input"
              aria-label={t.takePhotoBtn}
              disabled={isBusy}
              onChange={(e) => void handleFilePick(e)}
              style={{
                position: 'absolute',
                inset: 0,
                opacity: 0,
                cursor: 'pointer',
                width: '100%',
                height: '100%',
              }}
            />
          </label>

          <label className="btn" style={{ position: 'relative', flex: 1 }}>
            <ImagePlus size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.choosePhotoBtn}</span>
            <input
              type="file"
              accept="image/*"
              data-testid="image-gallery-input"
              aria-label={t.choosePhotoBtn}
              disabled={isBusy}
              onChange={(e) => void handleFilePick(e)}
              style={{
                position: 'absolute',
                inset: 0,
                opacity: 0,
                cursor: 'pointer',
                width: '100%',
                height: '100%',
              }}
            />
          </label>
        </div>

        {prepared && (
          <div className="image-preview-card" data-testid="image-preview-card">
            <img
              src={prepared.previewDataUrl}
              alt={prepared.filename}
              className="image-preview-thumb"
            />
            <span className="image-preview-meta">
              {t.imageReadyMeta(prepared.filename, prepared.sizeKb)}
            </span>
          </div>
        )}

        <div className="sheet-section">
          <span className="field-label">{t.extractModeLabel}</span>
          <div className="option-row" role="group" aria-label={t.extractModeLabel}>
            {EXTRACT_MODES.map((m) => (
              <button
                key={m}
                type="button"
                className={`btn btn-sm${extractMode === m ? ' btn-accent' : ''}`}
                data-testid={`image-mode-${m}`}
                aria-pressed={extractMode === m}
                disabled={isBusy}
                onClick={() => setExtractMode(m)}
              >
                <span>{modeLabel(m)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-section">
          <label className="field-label" htmlFor="image-custom-prompt">
            {t.imageCustomPromptLabel}
          </label>
          <input
            id="image-custom-prompt"
            type="text"
            className="text-input"
            data-testid="image-custom-prompt-input"
            placeholder={t.imageCustomPromptPlaceholder}
            value={customPrompt}
            disabled={isBusy}
            onChange={(e) => setCustomPrompt(e.target.value)}
          />
        </div>

        {error && (
          <p className="form-error" role="alert" data-testid="image-extract-error">
            {error}
          </p>
        )}

        <button
          type="button"
          className="btn btn-accent"
          data-testid="image-extract-submit-btn"
          disabled={!prepared || isBusy}
          onClick={() => void handleExtract()}
        >
          {isBusy ? (
            <Loader2 size={18} strokeWidth={1.75} className="spin" aria-hidden="true" />
          ) : (
            <Sparkles size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>
            {isBusy
              ? t.extractingBtn
              : mode === 'append'
                ? t.extractAppendBtn
                : t.extractCreateBtn}
          </span>
        </button>
      </div>
    </div>
  );
}

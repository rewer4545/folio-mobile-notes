import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  FileText,
  Hash,
  Loader2,
  Settings,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { formatGeminiError, runNoteAiAction } from '../lib/gemini';
import { useI18n } from '../lib/i18n';
import type { AiConfig, NoteAiAction } from '../types/note';

export interface AiAssistSheetProps {
  isOpen: boolean;
  noteTitle: string;
  noteBody: string;
  aiConfig: AiConfig;
  onClose: () => void;
  onOpenSettings: () => void;
  onApplyAppend: (text: string) => void;
  onApplyReplace: (text: string) => void;
}

export function AiAssistSheet({
  isOpen,
  noteTitle,
  noteBody,
  aiConfig,
  onClose,
  onOpenSettings,
  onApplyAppend,
  onApplyReplace,
}: AiAssistSheetProps) {
  const { language, t } = useI18n();
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [customPrompt, setCustomPrompt] = useState('');
  const [resultText, setResultText] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setError(null);
    setResultText(null);
    setCustomPrompt('');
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

  const runAction = async (action: NoteAiAction, promptOverride?: string) => {
    if (isBusy) return;
    setError(null);
    setResultText(null);
    setIsBusy(true);
    try {
      const output = await runNoteAiAction(
        action,
        noteTitle,
        noteBody,
        aiConfig,
        language,
        promptOverride
      );
      setResultText(output);
    } catch (err) {
      setError(formatGeminiError(err, language));
    } finally {
      setIsBusy(false);
    }
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customPrompt.trim()) return;
    void runAction('custom', customPrompt.trim());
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
        data-testid="ai-assist-dialog"
      >
        <div className="sheet-header">
          <h2 id={titleId} className="sheet-title">
            {t.aiAssistTitle}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="icon-btn"
            aria-label={t.closeAiAssist}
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
              data-testid="open-ai-settings-from-assist-btn"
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
          <button
            type="button"
            className="btn btn-sm"
            data-testid="ai-action-summarize"
            disabled={isBusy}
            onClick={() => void runAction('summarize')}
          >
            <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.aiActionSummarize}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            data-testid="ai-action-tasks"
            disabled={isBusy}
            onClick={() => void runAction('tasks')}
          >
            <CheckSquare size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.aiActionTasks}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            data-testid="ai-action-tags"
            disabled={isBusy}
            onClick={() => void runAction('tags')}
          >
            <Hash size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.aiActionTags}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            data-testid="ai-action-polish"
            disabled={isBusy}
            onClick={() => void runAction('polish')}
          >
            <Wand2 size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.aiActionPolish}</span>
          </button>
        </div>

        <form className="notebook-create-form" onSubmit={handleCustomSubmit}>
          <input
            type="text"
            className="text-input"
            data-testid="ai-custom-prompt-input"
            aria-label={t.aiCustomPromptPlaceholder}
            placeholder={t.aiCustomPromptPlaceholder}
            value={customPrompt}
            disabled={isBusy}
            onChange={(e) => setCustomPrompt(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-primary"
            data-testid="ai-custom-submit-btn"
            disabled={isBusy || !customPrompt.trim()}
          >
            <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.aiRunCustomBtn}</span>
          </button>
        </form>

        {isBusy && (
          <div className="ai-loading-row" role="status">
            <Loader2 size={18} strokeWidth={1.75} className="spin" aria-hidden="true" />
            <span>{t.aiGenerating}</span>
          </div>
        )}

        {error && (
          <p className="form-error" role="alert" data-testid="ai-assist-error">
            {error}
          </p>
        )}

        {resultText && (
          <div className="sheet-section">
            <span className="field-label">{t.aiResultLabel}</span>
            <pre className="ai-result-box" data-testid="ai-result-preview">
              {resultText}
            </pre>
            <div className="option-row">
              <button
                type="button"
                className="btn btn-accent"
                data-testid="ai-apply-append-btn"
                onClick={() => {
                  onApplyAppend(resultText);
                  onClose();
                }}
              >
                {t.aiAppendBtn}
              </button>
              <button
                type="button"
                className="btn"
                data-testid="ai-apply-replace-btn"
                onClick={() => {
                  onApplyReplace(resultText);
                  onClose();
                }}
              >
                {t.aiReplaceBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

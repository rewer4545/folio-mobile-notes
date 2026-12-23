import { useEffect, useMemo, useRef, useState } from 'react';
import { Link2, Plus, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { Note } from '../types/note';

export interface WikiLinkPickerProps {
  isOpen: boolean;
  notes: Note[];
  currentNoteId: string;
  onSelectTitle: (title: string) => void;
  onClose: () => void;
}

export function WikiLinkPicker({
  isOpen,
  notes,
  currentNoteId,
  onSelectTitle,
  onClose,
}: WikiLinkPickerProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    openerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery('');
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const handleDismiss = () => {
    const opener = openerRef.current;
    onClose();
    if (opener && opener.isConnected) {
      window.setTimeout(() => opener.focus(), 0);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        const opener = openerRef.current;
        onClose();
        if (opener && opener.isConnected) {
          window.setTimeout(() => opener.focus(), 0);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeOtherNotes = useMemo(() => {
    return notes
      .filter(
        (n) =>
          n.trashedAt === null &&
          n.id !== currentNoteId &&
          n.title.trim().length > 0
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [notes, currentNoteId]);

  const trimmedQuery = query.trim();
  const normalizedQuery = trimmedQuery.toLowerCase();

  const matchingNotes = useMemo(() => {
    if (!normalizedQuery) return activeOtherNotes;
    return activeOtherNotes.filter((n) =>
      n.title.toLowerCase().includes(normalizedQuery)
    );
  }, [activeOtherNotes, normalizedQuery]);

  const hasExactMatch = useMemo(() => {
    if (!normalizedQuery) return true;
    return activeOtherNotes.some(
      (n) => n.title.trim().toLowerCase() === normalizedQuery
    );
  }, [activeOtherNotes, normalizedQuery]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleDismiss();
        }
      }}
    >
      <div
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wikilink-picker-title"
        data-testid="wikilink-picker-dialog"
      >
        <div className="sheet-header">
          <h2 id="wikilink-picker-title" className="sheet-title">
            {t.insertWikiLink}
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label={t.closeLinkPicker}
            onClick={handleDismiss}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <input
          ref={inputRef}
          type="search"
          className="text-input"
          aria-label={t.linkPickerSearchAria}
          placeholder={t.linkPickerPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="picker-list">
          {trimmedQuery && !hasExactMatch ? (
            <button
              type="button"
              className="picker-option"
              data-testid="wikilink-option"
              onClick={() => onSelectTitle(trimmedQuery)}
            >
              <span>{t.createWikiLinkOption(trimmedQuery)}</span>
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : null}

          {matchingNotes.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              className="picker-option"
              data-testid="wikilink-option"
              onClick={() => onSelectTitle(candidate.title.trim())}
            >
              <span>{candidate.title.trim()}</span>
              <Link2 size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ))}

          {matchingNotes.length === 0 && !trimmedQuery ? (
            <p style={{ margin: 0, color: 'var(--color-fg-muted)', fontSize: '0.875rem' }}>
              {t.noOtherNotes}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

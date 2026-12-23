import { FileText, Plus, Search, Trash2 } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { NoteListProps } from '../types/note';
import { NoteCard } from './NoteCard';

export function NoteList({
  notes,
  notebooks,
  isTrash,
  hasActiveFilter,
  onOpenNote,
  onRestoreNote,
  onDeleteNoteForever,
  onEmptyTrash,
  onCreateNote,
}: NoteListProps) {
  const { t } = useI18n();
  const notebookNames = new Map(notebooks.map((nb) => [nb.id, nb.name]));

  if (notes.length === 0) {
    return (
      <div className="empty-state" data-testid="empty-state">
        <span className="empty-state-icon" aria-hidden="true">
          {isTrash ? (
            <Trash2 size={24} strokeWidth={1.75} />
          ) : hasActiveFilter ? (
            <Search size={24} strokeWidth={1.75} />
          ) : (
            <FileText size={24} strokeWidth={1.75} />
          )}
        </span>
        <h2 className="empty-state-title">
          {isTrash
            ? t.trashEmptyTitle
            : hasActiveFilter
              ? t.noMatchingTitle
              : t.noNotesTitle}
        </h2>
        <p className="empty-state-desc">
          {isTrash
            ? t.trashEmptyDesc
            : hasActiveFilter
              ? t.noMatchingDesc
              : t.noNotesDesc}
        </p>
        {!isTrash && !hasActiveFilter && (
          <button type="button" className="btn btn-accent" onClick={onCreateNote}>
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.newNote}</span>
          </button>
        )}
      </div>
    );
  }

  if (isTrash) {
    return (
      <div data-testid="note-list">
        <div className="section-header">
          <h2 className="section-heading">{t.trashSection(notes.length)}</h2>
          <button
            type="button"
            className="btn btn-sm btn-destructive"
            data-testid="empty-trash-btn"
            onClick={onEmptyTrash}
          >
            <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.emptyTrash}</span>
          </button>
        </div>

        <div className="note-list">
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              notebookName={note.notebookId ? notebookNames.get(note.notebookId) ?? null : null}
              isTrash={true}
              onOpen={onOpenNote}
              onRestore={onRestoreNote}
              onDeleteForever={onDeleteNoteForever}
            />
          ))}
        </div>
      </div>
    );
  }

  const pinnedNotes = notes.filter((n) => n.pinned);
  const recentNotes = notes.filter((n) => !n.pinned);

  return (
    <div data-testid="note-list">
      {pinnedNotes.length > 0 && (
        <section aria-labelledby="note-section-pinned">
          <div className="section-header">
            <h2 id="note-section-pinned" className="section-heading">
              {t.pinnedSection}
            </h2>
          </div>
          <div className="note-list">
            {pinnedNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                notebookName={note.notebookId ? notebookNames.get(note.notebookId) ?? null : null}
                isTrash={false}
                onOpen={onOpenNote}
                onRestore={onRestoreNote}
                onDeleteForever={onDeleteNoteForever}
              />
            ))}
          </div>
        </section>
      )}

      {recentNotes.length > 0 && (
        <section aria-labelledby="note-section-recent">
          <div className="section-header">
            <h2 id="note-section-recent" className="section-heading">
              {t.recentSection}
            </h2>
          </div>
          <div className="note-list">
            {recentNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                notebookName={note.notebookId ? notebookNames.get(note.notebookId) ?? null : null}
                isTrash={false}
                onOpen={onOpenNote}
                onRestore={onRestoreNote}
                onDeleteForever={onDeleteNoteForever}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

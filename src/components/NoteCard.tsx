import { CheckSquare, FolderOpen, Pin, RotateCcw, Trash2 } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { extractTags, parseChecklist } from '../lib/markdown';
import type { NoteCardProps } from '../types/note';

function formatShortDate(timestamp: number, locale: string): string {
  return new Date(timestamp).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
  });
}

export function NoteCard({
  note,
  notebookName,
  isTrash,
  onOpen,
  onRestore,
  onDeleteForever,
}: NoteCardProps) {
  const { t } = useI18n();
  const checklist = parseChecklist(note.body);
  const tags = extractTags(note.body);
  const titleText = note.title.trim() || t.untitledNote;
  const excerptText = note.body.trim() || t.emptyNote;
  const progressPct =
    checklist.total > 0 ? Math.round((checklist.completed / checklist.total) * 100) : 0;

  const cardBody = (
    <>
      <div className="note-card-top">
        <h3 className="note-card-title">{titleText}</h3>
        {note.pinned && !isTrash && (
          <span className="note-card-pin-badge">
            <Pin size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.pinnedBadge}</span>
          </span>
        )}
      </div>

      <p className="note-card-excerpt">{excerptText}</p>

      <div className="note-card-meta">
        {notebookName && (
          <span className="note-card-pill">
            <FolderOpen size={12} strokeWidth={1.75} aria-hidden="true" />
            <span>{notebookName}</span>
          </span>
        )}

        {checklist.total > 0 && (
          <span className="checklist-badge" data-testid="note-card-checklist-badge">
            <CheckSquare size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>
              {checklist.completed}/{checklist.total}
            </span>
            <span className="checklist-progress-track" aria-hidden="true">
              <span
                className="checklist-progress-fill"
                style={{ display: 'block', width: `${progressPct}%` }}
              />
            </span>
          </span>
        )}

        {tags.slice(0, 3).map((tag) => (
          <span key={tag} className="note-card-pill">
            #{tag}
          </span>
        ))}

        <span>{formatShortDate(note.updatedAt, t.locale)}</span>
      </div>
    </>
  );

  return (
    <article
      className="note-card"
      data-testid="note-card"
      data-note-id={note.id}
      data-note-color={note.color}
    >
      {isTrash ? (
        <>
          <div className="note-card-trigger">{cardBody}</div>
          <div className="note-card-trash-actions">
            <button
              type="button"
              className="btn btn-sm"
              data-testid="trash-restore-btn"
              onClick={() => onRestore(note.id)}
            >
              <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.restore}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-destructive"
              data-testid="trash-delete-forever-btn"
              onClick={() => onDeleteForever(note.id)}
            >
              <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.deleteForever}</span>
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          className="note-card-trigger"
          onClick={() => onOpen(note.id)}
        >
          {cardBody}
        </button>
      )}
    </article>
  );
}

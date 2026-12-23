import { useState, type FormEvent } from 'react';
import { FolderOpen, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { NotebookSheetProps } from '../types/note';

export function NotebookSheet({
  notebooks,
  notes,
  selectedNotebookId,
  onSelectNotebook,
  onCreateNotebook,
  onDeleteNotebook,
}: NotebookSheetProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');

  const counts = new Map<string, number>();
  for (const note of notes) {
    if (note.trashedAt !== null || note.notebookId === null) continue;
    counts.set(note.notebookId, (counts.get(note.notebookId) ?? 0) + 1);
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const created = await onCreateNotebook(name);
    if (created) {
      setName('');
    }
  };

  return (
    <section className="notebooks-view" aria-label={t.notebooksAria}>
      <form className="notebook-create-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="text-input"
          data-testid="notebook-create-input"
          aria-label={t.newNotebookAria}
          placeholder={t.newNotebookPlaceholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          type="submit"
          className="btn btn-primary"
          data-testid="notebook-create-btn"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{t.create}</span>
        </button>
      </form>

      {notebooks.length === 0 ? (
        <div className="empty-state" data-testid="empty-state">
          <span className="empty-state-icon" aria-hidden="true">
            <FolderOpen size={24} strokeWidth={1.75} />
          </span>
          <h2 className="empty-state-title">{t.noNotebooksTitle}</h2>
          <p className="empty-state-desc">
            {t.noNotebooksDesc}
          </p>
        </div>
      ) : (
        <div className="notebook-list">
          {notebooks.map((notebook) => {
            const count = counts.get(notebook.id) ?? 0;
            const isSelected = selectedNotebookId === notebook.id;
            return (
              <div className="notebook-row" data-testid="notebook-row" key={notebook.id}>
                <button
                  type="button"
                  className="notebook-row-btn"
                  aria-pressed={isSelected}
                  onClick={() => onSelectNotebook(notebook.id)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <FolderOpen size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span>{notebook.name}</span>
                  </span>
                  <span className="notebook-count">{count}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t.deleteNotebookAria(notebook.name)}
                  onClick={() => {
                    void onDeleteNotebook(notebook.id);
                  }}
                >
                  <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

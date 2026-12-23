import { FileText, FolderOpen, Trash2 } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { BottomNavProps } from '../types/note';

export function BottomNav({ activeTab, trashCount, onSelectTab }: BottomNavProps) {
  const { t } = useI18n();
  return (
    <nav className="bottom-nav" data-testid="bottom-nav" aria-label={t.primaryNav}>
      <button
        type="button"
        className="bottom-nav-tab"
        data-testid="nav-notes"
        aria-current={activeTab === 'notes' ? 'page' : undefined}
        onClick={() => onSelectTab('notes')}
      >
        <FileText size={20} strokeWidth={1.75} aria-hidden="true" />
        <span>{t.navNotes}</span>
      </button>

      <button
        type="button"
        className="bottom-nav-tab"
        data-testid="nav-notebooks"
        aria-current={activeTab === 'notebooks' ? 'page' : undefined}
        onClick={() => onSelectTab('notebooks')}
      >
        <FolderOpen size={20} strokeWidth={1.75} aria-hidden="true" />
        <span>{t.navNotebooks}</span>
      </button>

      <button
        type="button"
        className="bottom-nav-tab"
        data-testid="nav-trash"
        aria-current={activeTab === 'trash' ? 'page' : undefined}
        onClick={() => onSelectTab('trash')}
      >
        <Trash2 size={20} strokeWidth={1.75} aria-hidden="true" />
        <span>
          {t.navTrash}
          {trashCount > 0 && (
            <span className="bottom-nav-badge"> ({trashCount})</span>
          )}
        </span>
      </button>
    </nav>
  );
}

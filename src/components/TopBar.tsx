import { BookOpen, Settings } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { TopBarProps } from '../types/note';

export function TopBar({ onOpenSettings }: TopBarProps) {
  const { t } = useI18n();
  return (
    <header className="app-header" data-testid="app-header">
      <div className="app-brand">
        <span className="app-brand-mark" aria-hidden="true">
          <BookOpen size={18} strokeWidth={1.75} />
        </span>
        <h1 className="app-brand-title">Folio</h1>
      </div>

      <div className="app-header-actions">
        <span className="offline-badge" data-testid="offline-badge">
          <span className="offline-dot" aria-hidden="true" />
          <span>{t.offline}</span>
        </span>
        <button
          type="button"
          className="icon-btn"
          data-testid="open-settings-btn"
          aria-label={t.settingsAndBackup}
          onClick={onOpenSettings}
        >
          <Settings size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}

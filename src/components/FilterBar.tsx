import { FolderOpen, Search, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { FilterBarProps } from '../types/note';

export function FilterBar({
  query,
  onQueryChange,
  notebooks,
  selectedNotebookId,
  onSelectNotebook,
  tags,
  selectedTag,
  onSelectTag,
}: FilterBarProps) {
  const { t } = useI18n();
  const selectedNotebook =
    selectedNotebookId !== null
      ? notebooks.find((nb) => nb.id === selectedNotebookId) ?? null
      : null;

  const normalizedSelectedTag = selectedTag
    ? selectedTag.trim().replace(/^#/, '').toLowerCase()
    : null;

  return (
    <div className="filter-bar">
      <div className="search-box">
        <Search size={18} strokeWidth={1.75} className="search-icon" aria-hidden="true" />
        <input
          type="search"
          className="search-input"
          data-testid="search-input"
          aria-label={t.searchNotesAria}
          placeholder={t.searchPlaceholder}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
        />
        {query.length > 0 && (
          <button
            type="button"
            className="search-clear-btn"
            data-testid="clear-search-btn"
            aria-label={t.clearSearch}
            onClick={() => onQueryChange('')}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      {selectedNotebook && (
        <button
          type="button"
          className="notebook-filter-pill"
          data-testid="notebook-filter-pill"
          aria-label={t.clearNotebookFilter(selectedNotebook.name)}
          onClick={() => onSelectNotebook(null)}
        >
          <FolderOpen size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{selectedNotebook.name}</span>
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}

      <div className="chip-strip" role="group" aria-label={t.filterByTag}>
        <button
          type="button"
          className="filter-chip"
          data-testid="tag-filter-all"
          aria-pressed={normalizedSelectedTag === null}
          onClick={() => onSelectTag(null)}
        >
          {t.allTags}
        </button>

        {tags.map(({ tag, count }) => {
          const isActive = normalizedSelectedTag === tag.toLowerCase();
          return (
            <button
              key={tag}
              type="button"
              className="filter-chip"
              data-testid={`tag-chip-${tag}`}
              aria-pressed={isActive}
              onClick={() => onSelectTag(isActive ? null : tag)}
            >
              <span>#{tag}</span>
              <span aria-hidden="true">{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

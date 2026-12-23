import { ArrowUpRight, Link2 } from 'lucide-react';
import { extractWikiLinks } from '../lib/markdown';
import { computeBacklinks } from '../lib/search';
import type { Note } from '../types/note';

export interface BacklinksPanelProps {
  note: Note;
  allNotes: Note[];
  onOpenWikiTarget: (title: string) => void;
  onOpenNote: (id: string) => void;
}

export function BacklinksPanel({
  note,
  allNotes,
  onOpenWikiTarget,
  onOpenNote,
}: BacklinksPanelProps) {
  const outgoingTargets = extractWikiLinks(note.body);
  const backlinks = computeBacklinks(note, allNotes);
  const activeTitles = new Set(
    allNotes
      .filter((n) => n.trashedAt === null && n.title.trim().length > 0)
      .map((n) => n.title.trim().toLowerCase())
  );

  return (
    <section
      className="connections-panel"
      data-testid="connections-panel"
      aria-label="Connections"
    >
      <h3 className="section-heading">Connections</h3>

      <div className="connections-group">
        <span className="field-label">Outgoing Links</span>
        <div className="connections-pills" data-testid="outgoing-links-list">
          {outgoingTargets.length === 0 ? (
            <span style={{ color: 'var(--color-fg-muted)', fontSize: '0.875rem' }}>
              No outgoing [[links]] yet.
            </span>
          ) : (
            outgoingTargets.map((target) => {
              const exists = activeTitles.has(target.trim().toLowerCase());
              return (
                <button
                  key={target}
                  type="button"
                  className="wikilink-pill"
                  onClick={() => onOpenWikiTarget(target)}
                >
                  <ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>{target}</span>
                  {!exists ? <span className="sr-only"> (create note)</span> : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="connections-group">
        <span className="field-label">Referenced by</span>
        <div className="connections-pills" data-testid="backlinks-list">
          {backlinks.length === 0 ? (
            <span style={{ color: 'var(--color-fg-muted)', fontSize: '0.875rem' }}>
              No notes link here yet.
            </span>
          ) : (
            backlinks.map((source) => (
              <button
                key={source.id}
                type="button"
                className="wikilink-pill"
                onClick={() => onOpenNote(source.id)}
              >
                <Link2 size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{source.title.trim() || 'Untitled Note'}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

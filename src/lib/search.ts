import type { Note, NoteFilterOptions } from '../types/note';
import { extractTags, extractWikiLinks } from './markdown';

export function filterAndSortNotes(
  notes: Note[],
  options: NoteFilterOptions
): Note[] {
  const isTrash = options.tab === 'trash';
  const normalizedQuery = options.query.trim().toLowerCase();
  const normalizedTag = options.tag
    ? options.tag.trim().replace(/^#/, '').toLowerCase()
    : null;

  const filtered = notes.filter((note) => {
    if (isTrash) {
      if (note.trashedAt === null) return false;
    } else {
      if (note.trashedAt !== null) return false;
      if (options.notebookId !== null && note.notebookId !== options.notebookId) {
        return false;
      }
      if (normalizedTag) {
        const noteTags = extractTags(note.body);
        if (!noteTags.includes(normalizedTag)) return false;
      }
    }

    if (normalizedQuery) {
      const titleMatch = note.title.toLowerCase().includes(normalizedQuery);
      const bodyMatch = note.body.toLowerCase().includes(normalizedQuery);
      const tagMatch = extractTags(note.body).some(
        (t) => t.includes(normalizedQuery) || `#${t}`.includes(normalizedQuery)
      );
      if (!titleMatch && !bodyMatch && !tagMatch) {
        return false;
      }
    }

    return true;
  });

  return filtered.sort((a, b) => {
    if (isTrash) {
      const trashDiff = (b.trashedAt ?? 0) - (a.trashedAt ?? 0);
      if (trashDiff !== 0) return trashDiff;
      return b.updatedAt - a.updatedAt;
    }

    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    const updatedDiff = b.updatedAt - a.updatedAt;
    if (updatedDiff !== 0) return updatedDiff;
    return b.createdAt - a.createdAt;
  });
}

export function computeBacklinks(targetNote: Note, allNotes: Note[]): Note[] {
  const normalizedTarget = targetNote.title.trim().toLowerCase();
  if (!normalizedTarget) {
    return [];
  }

  return allNotes
    .filter((note) => {
      if (note.trashedAt !== null) return false;
      if (note.id === targetNote.id) return false;
      const links = extractWikiLinks(note.body);
      return links.some((link) => link.trim().toLowerCase() === normalizedTarget);
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
}

export function collectAllTags(
  notes: Note[]
): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();

  for (const note of notes) {
    if (note.trashedAt !== null) continue;
    for (const tag of extractTags(note.body)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.tag.localeCompare(b.tag);
    });
}

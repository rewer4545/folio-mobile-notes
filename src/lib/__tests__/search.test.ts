import { describe, expect, it } from 'vitest';
import {
  collectAllTags,
  computeBacklinks,
  filterAndSortNotes,
} from '../search';
import type { Note } from '../../types/note';

function makeNote(overrides: Partial<Note>): Note {
  return {
    id: overrides.id ?? 'id-1',
    title: overrides.title ?? 'Untitled',
    body: overrides.body ?? '',
    notebookId: overrides.notebookId ?? null,
    color: overrides.color ?? 'default',
    pinned: overrides.pinned ?? false,
    createdAt: overrides.createdAt ?? 1000,
    updatedAt: overrides.updatedAt ?? 1000,
    trashedAt: overrides.trashedAt ?? null,
  };
}

describe('filterAndSortNotes', () => {
  const n1 = makeNote({
    id: 'n1',
    title: 'Alpha',
    body: 'First #work',
    pinned: false,
    updatedAt: 3000,
    notebookId: 'nb-1',
  });
  const n2 = makeNote({
    id: 'n2',
    title: 'Beta',
    body: 'Pinned note #personal',
    pinned: true,
    updatedAt: 1000,
    notebookId: 'nb-2',
  });
  const n3 = makeNote({
    id: 'n3',
    title: 'Deleted',
    body: 'In trash #work',
    trashedAt: 5000,
    updatedAt: 5000,
  });

  it('sorts pinned notes first and excludes trashed notes in notes tab', () => {
    const result = filterAndSortNotes([n1, n2, n3], {
      tab: 'notes',
      query: '',
      notebookId: null,
      tag: null,
    });
    expect(result.map((n) => n.id)).toEqual(['n2', 'n1']);
  });

  it('filters by query across title, body, and tags', () => {
    expect(
      filterAndSortNotes([n1, n2, n3], {
        tab: 'notes',
        query: '#work',
        notebookId: null,
        tag: null,
      }).map((n) => n.id)
    ).toEqual(['n1']);

    expect(
      filterAndSortNotes([n1, n2, n3], {
        tab: 'notes',
        query: 'BETA',
        notebookId: null,
        tag: null,
      }).map((n) => n.id)
    ).toEqual(['n2']);
  });

  it('filters by notebookId and tag, and shows only trashed notes in trash tab', () => {
    expect(
      filterAndSortNotes([n1, n2, n3], {
        tab: 'notes',
        query: '',
        notebookId: 'nb-1',
        tag: 'work',
      }).map((n) => n.id)
    ).toEqual(['n1']);

    expect(
      filterAndSortNotes([n1, n2, n3], {
        tab: 'trash',
        query: '',
        notebookId: null,
        tag: null,
      }).map((n) => n.id)
    ).toEqual(['n3']);
  });
});

describe('computeBacklinks', () => {
  it('matches case-insensitively, excludes self and trash, and handles special regex characters', () => {
    const target = makeNote({
      id: 'target',
      title: 'C++ (2026) [Draft]',
      body: 'Links back to [[C++ (2026) [Draft]]]',
    });
    const referencing = makeNote({
      id: 'ref',
      title: 'Compiler Study',
      body: 'Check [[  c++ (2026) [draft] ]] for notes.',
      updatedAt: 2000,
    });
    const trashedRef = makeNote({
      id: 'trashed',
      title: 'Old Study',
      body: 'Check [[C++ (2026) [Draft]]]',
      trashedAt: 4000,
    });
    const unrelated = makeNote({
      id: 'unrelated',
      title: 'Other',
      body: 'Check [[C]]',
    });

    const backlinks = computeBacklinks(target, [
      target,
      referencing,
      trashedRef,
      unrelated,
    ]);
    expect(backlinks.map((n) => n.id)).toEqual(['ref']);
  });

  it('returns empty array when target title is empty or whitespace', () => {
    const emptyTitle = makeNote({ id: 'e1', title: '   ' });
    const other = makeNote({ id: 'o1', title: 'Other', body: '[[Something]]' });
    expect(computeBacklinks(emptyTitle, [emptyTitle, other])).toEqual([]);
  });
});

describe('collectAllTags', () => {
  it('counts tags across active notes only and sorts by count then name', () => {
    const notes = [
      makeNote({ id: '1', body: '#beta #alpha #alpha' }),
      makeNote({ id: '2', body: '#alpha #gamma' }),
      makeNote({ id: '3', body: '#trashed #alpha', trashedAt: 100 }),
    ];

    expect(collectAllTags(notes)).toEqual([
      { tag: 'alpha', count: 2 },
      { tag: 'beta', count: 1 },
      { tag: 'gamma', count: 1 },
    ]);
  });
});

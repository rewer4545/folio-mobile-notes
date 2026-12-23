import { beforeEach, describe, expect, it } from 'vitest';
import {
  extractTags,
  extractWikiLinks,
  parseChecklist,
  parseVaultImport,
  toggleChecklistItem,
} from '../markdown';
import { computeBacklinks, filterAndSortNotes } from '../search';
import {
  deleteNotePermanently,
  importVault,
  initStorage,
  resetStorageForTests,
} from '../../storage/db';
import type { Note, VaultExportV1 } from '../../types/note';

function makeNote(overrides: Partial<Note>): Note {
  return {
    id: overrides.id ?? 'id-1',
    title: overrides.title ?? 'Title',
    body: overrides.body ?? '',
    notebookId: overrides.notebookId ?? null,
    color: overrides.color ?? 'default',
    pinned: overrides.pinned ?? false,
    createdAt: overrides.createdAt ?? 1000,
    updatedAt: overrides.updatedAt ?? 1000,
    trashedAt: overrides.trashedAt ?? null,
  };
}

describe('Adversarial markdown & parser edge cases', () => {
  it('handles CRLF, empty/whitespace titles, and regex metacharacters in wiki-links', () => {
    const target = makeNote({
      id: 'target',
      title: 'C++ (v2) $100?',
      body: 'Target body',
    });
    const linker = makeNote({
      id: 'linker',
      title: 'Linker',
      body: 'See [[C++ (v2) $100?]]\r\n- [ ] Check\r\n- [x] Done',
    });
    const blankTitle = makeNote({
      id: 'blank',
      title: '   \t\n  ',
      body: '[[Anything]]',
    });

    expect(extractWikiLinks(linker.body)).toEqual(['C++ (v2) $100?']);
    expect(computeBacklinks(target, [target, linker, blankTitle]).map((n) => n.id)).toEqual([
      'linker',
    ]);
    expect(computeBacklinks(blankTitle, [target, linker, blankTitle])).toEqual([]);

    const toggled = toggleChecklistItem(linker.body, 1);
    expect(toggled).toBe('See [[C++ (v2) $100?]]\r\n- [x] Check\r\n- [x] Done');
  });

  it('ignores unclosed fenced code blocks cleanly', () => {
    const body = [
      '- [ ] Outside task',
      '#outside-tag',
      '[[Outside Link]]',
      '```md',
      '- [ ] Unclosed fenced task',
      '#unclosed-fenced-tag',
      '[[Unclosed Fenced Link]]',
    ].join('\n');

    expect(parseChecklist(body).items).toEqual([
      { lineIndex: 0, checked: false, text: 'Outside task' },
    ]);
    expect(extractTags(body)).toEqual(['outside-tag']);
    expect(extractWikiLinks(body)).toEqual(['Outside Link']);
  });

  it('does not let mismatched nested fence delimiters (~~~ inside ```) prematurely close a code block', () => {
    const body = [
      '```markdown',
      '~~~',
      '- [ ] Inside nested tilde fence',
      '#inside-nested-fence',
      '[[Inside Nested Link]]',
      '~~~',
      '```',
      '- [ ] Real task after fence',
    ].join('\n');

    expect(parseChecklist(body).items).toEqual([
      { lineIndex: 7, checked: false, text: 'Real task after fence' },
    ]);
    expect(extractTags(body)).toEqual([]);
    expect(extractWikiLinks(body)).toEqual([]);
  });

  it('handles unclosed [[ with repeated bracket segments without catastrophic backtracking (ReDoS)', () => {
    const adversarial = '[[' + '[a]'.repeat(25) + ' unclosed';
    const start = performance.now();
    const links = extractWikiLinks(adversarial);
    const elapsedMs = performance.now() - start;

    expect(links).toEqual([]);
    expect(elapsedMs).toBeLessThan(50);
  });

  it('handles emoji, unicode, and 200-char unbroken URLs/words in parser and search', () => {
    const longUrl = 'https://example.com/' + 'a'.repeat(200);
    const body = `Field 🚀 note café ${longUrl} [[日本語ノート 📝]] #field-note`;
    const note = makeNote({ id: 'u1', title: '日本語ノート 📝', body });

    expect(extractWikiLinks(body)).toEqual(['日本語ノート 📝']);
    expect(extractTags(body)).toEqual(['field-note']);
    expect(
      filterAndSortNotes([note], {
        tab: 'notes',
        query: '日本語',
        notebookId: null,
        tag: null,
      }).map((n) => n.id)
    ).toEqual(['u1']);
  });
});

describe('Adversarial vault import/export & storage fuzzing', () => {
  beforeEach(async () => {
    await resetStorageForTests();
  });

  it('rejects malformed, wrong schemaVersion, missing arrays, invalid color, and invalid trashedAt', () => {
    const invalidPayloads = [
      '',
      'null',
      '123',
      '[]',
      JSON.stringify({ schemaVersion: '1', app: 'folio', exportedAt: '2026-01-01', notes: [], notebooks: [] }),
      JSON.stringify({ schemaVersion: 1, app: 'folio', exportedAt: '2026-01-01', notes: {} }),
      JSON.stringify({ schemaVersion: 1, app: 'folio', exportedAt: '2026-01-01', notes: [], notebooks: null }),
      JSON.stringify({
        schemaVersion: 1,
        app: 'folio',
        exportedAt: '2026-01-01',
        notebooks: [{ id: '   ', name: 'A', createdAt: 1 }],
        notes: [],
      }),
      JSON.stringify({
        schemaVersion: 1,
        app: 'folio',
        exportedAt: '2026-01-01',
        notebooks: [],
        notes: [
          {
            id: 'n1',
            title: 'T',
            body: 'B',
            notebookId: null,
            color: 'default',
            pinned: false,
            createdAt: 1,
            updatedAt: 1,
            trashedAt: '2026-01-01',
          },
        ],
      }),
    ];

    for (const payload of invalidPayloads) {
      expect(() => parseVaultImport(payload)).toThrow();
    }
  });

  it('blocks prototype pollution keys and strips unexpected properties during parseVaultImport', () => {
    const maliciousJson =
      '{"schemaVersion":1,"app":"folio","exportedAt":"2026-01-01T00:00:00Z","__proto__":{"polluted":"root"},"notebooks":[{"id":"nb-1","name":"Safe","createdAt":100,"__proto__":{"polluted":"nb"}}],"notes":[{"id":"n-1","title":"Safe","body":"Body","notebookId":"nb-1","color":"default","pinned":false,"createdAt":100,"updatedAt":200,"trashedAt":0,"__proto__":{"polluted":"note"},"extraField":"strip-me"}]}';

    const parsed = parseVaultImport(maliciousJson);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(parsed.notes[0], 'extraField')).toBe(false);
    // trashedAt: 0 is a valid finite timestamp (trashed at epoch 0, non-null)
    expect(parsed.notes[0].trashedAt).toBe(0);
    expect(
      filterAndSortNotes(parsed.notes, {
        tab: 'trash',
        query: '',
        notebookId: null,
        tag: null,
      }).map((n) => n.id)
    ).toEqual(['n-1']);
  });

  it('handles duplicate IDs in vault import accurately without overcounting notebooksAdded', async () => {
    await initStorage();

    const vault: VaultExportV1 = {
      schemaVersion: 1,
      exportedAt: '2026-12-23T09:00:00.000Z',
      app: 'folio',
      notebooks: [
        { id: 'nb-dup', name: 'First Name', createdAt: 100 },
        { id: 'nb-dup', name: 'Second Name', createdAt: 200 },
      ],
      notes: [
        {
          id: 'note-dup',
          title: 'First',
          body: '',
          notebookId: 'nb-dup',
          color: 'default',
          pinned: false,
          createdAt: 100,
          updatedAt: 100,
          trashedAt: null,
        },
        {
          id: 'note-dup',
          title: 'Second',
          body: '',
          notebookId: 'nb-dup',
          color: 'amber',
          pinned: true,
          createdAt: 100,
          updatedAt: 200,
          trashedAt: null,
        },
      ],
    };

    const result = await importVault(vault);
    const reloaded = await initStorage();
    const addedNotebooks = reloaded.notebooks.filter((nb) => nb.id === 'nb-dup');
    expect(addedNotebooks).toHaveLength(1);
    expect(addedNotebooks[0].name).toBe('Second Name');
    // 1 unique new notebook was added, not 2
    expect(result.notebooksAdded).toBe(1);
    expect(result.notesAdded).toBe(1);
    expect(result.notesUpdated).toBe(1);
  });

  it('does not re-seed starter notes after deleting all notes and reloading initStorage', async () => {
    const first = await initStorage();
    expect(first.notes.length).toBeGreaterThan(0);

    for (const note of first.notes) {
      await deleteNotePermanently(note.id);
    }

    const second = await initStorage();
    expect(second.notes).toEqual([]);
  });
});

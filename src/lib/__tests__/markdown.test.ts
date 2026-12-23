import { describe, expect, it } from 'vitest';
import {
  applyTemplate,
  extractTags,
  extractWikiLinks,
  formatNoteAsMarkdown,
  parseChecklist,
  parseVaultImport,
  toggleChecklistItem,
} from '../markdown';
import type { Note, VaultExportV1 } from '../../types/note';

describe('extractTags', () => {
  it('extracts lowercase deduplicated tags and ignores headings, URLs, and fenced code', () => {
    const body = [
      '# Top Heading',
      '## Sub Heading',
      '#StartTag and (#paren-tag) plus #Work #work',
      'Link https://example.com#section should not match',
      'Inline `#not-a-tag` ignored',
      '```md',
      '#fenced-tag',
      '```',
      '~~~',
      '#tilde-fenced',
      '~~~',
      'Final #Field_Notes and #công-việc #Ý-tưởng',
    ].join('\n');

    expect(extractTags(body)).toEqual([
      'starttag',
      'paren-tag',
      'work',
      'field_notes',
      'công-việc',
      'ý-tưởng',
    ]);
  });
});

describe('extractWikiLinks', () => {
  it('extracts unique trimmed links in first-seen order and ignores fenced blocks', () => {
    const body = [
      'See [[ Daily Plan ]] and [[C++]] and [[Project (2026)]] and [[Topic [Draft]]].',
      'Duplicate [[daily plan]] should dedup case-insensitively.',
      'Empty [[]] and [[   ]] ignored.',
      'Inline `[[Inline Ignored]]` ignored.',
      '```',
      '[[Fenced Link]]',
      '```',
    ].join('\n');

    expect(extractWikiLinks(body)).toEqual([
      'Daily Plan',
      'C++',
      'Project (2026)',
      'Topic [Draft]',
    ]);
  });
});

describe('parseChecklist and toggleChecklistItem', () => {
  it('parses checklists accurately while ignoring fenced code blocks', () => {
    const body = [
      '# Plan',
      '- [ ] Pack bag',
      '- [x] Charge battery',
      '```md',
      '- [ ] Ignore inside fence',
      '```',
      '- [X] Check offline mode',
    ].join('\n');

    const summary = parseChecklist(body);
    expect(summary.total).toBe(3);
    expect(summary.completed).toBe(2);
    expect(summary.items).toEqual([
      { lineIndex: 1, checked: false, text: 'Pack bag' },
      { lineIndex: 2, checked: true, text: 'Charge battery' },
      { lineIndex: 6, checked: true, text: 'Check offline mode' },
    ]);
  });

  it('toggles checklist items cleanly with CRLF line endings', () => {
    const body = '- [ ] First\r\n- [x] Second\r\nPlain line';
    const toggledFirst = toggleChecklistItem(body, 0);
    expect(toggledFirst).toBe('- [x] First\r\n- [x] Second\r\nPlain line');

    const toggledSecond = toggleChecklistItem(toggledFirst, 1);
    expect(toggledSecond).toBe('- [x] First\r\n- [ ] Second\r\nPlain line');
  });

  it('treats out-of-range, non-checklist, and fenced lineIndex as safe no-op', () => {
    const body = '- [ ] Only item\n```\n- [ ] Inside fence\n```';
    expect(toggleChecklistItem(body, -1)).toBe(body);
    expect(toggleChecklistItem(body, 99)).toBe(body);
    expect(toggleChecklistItem(body, 2)).toBe(body);
    expect(toggleChecklistItem('Plain text', 0)).toBe('Plain text');
  });
});

describe('applyTemplate and formatNoteAsMarkdown', () => {
  it('generates Vietnamese default and English daily and checklist templates with tasks and tags', () => {
    const fixedDate = new Date(2026, 11, 23, 9, 30, 0);
    const dailyVi = applyTemplate('daily', fixedDate);
    expect(dailyVi.title).toBe('Nhật ký ngày — 2026-12-23');
    expect(parseChecklist(dailyVi.body).total).toBeGreaterThanOrEqual(2);
    expect(extractTags(dailyVi.body)).toContain('nhatky');

    const checklistVi = applyTemplate('checklist', fixedDate);
    expect(checklistVi.title).toBe('Danh sách việc — 2026-12-23');
    expect(parseChecklist(checklistVi.body).total).toBe(3);
    expect(extractTags(checklistVi.body)).toContain('danhsach');

    const dailyEn = applyTemplate('daily', fixedDate, 'en');
    expect(dailyEn.title).toBe('Daily Log — 2026-12-23');
    expect(extractTags(dailyEn.body)).toContain('daily');

    const checklistEn = applyTemplate('checklist', fixedDate, 'en');
    expect(checklistEn.title).toBe('Checklist — 2026-12-23');
    expect(extractTags(checklistEn.body)).toContain('checklist');
  });

  it('formats a note cleanly as markdown', () => {
    const note: Note = {
      id: 'n1',
      title: 'Field Survey',
      body: '- [ ] Measure plot\n#field',
      notebookId: 'nb1',
      color: 'amber',
      pinned: true,
      createdAt: 1700000000000,
      updatedAt: 1700000001000,
      trashedAt: null,
    };

    const mdVi = formatNoteAsMarkdown(note, 'Sổ ghi chú');
    expect(mdVi).toContain('# Field Survey');
    expect(mdVi).toContain('Sổ tay: Sổ ghi chú');
    expect(mdVi).toContain('- [ ] Measure plot');

    const mdEn = formatNoteAsMarkdown(note, 'Fieldnotes', 'en');
    expect(mdEn).toContain('Notebook: Fieldnotes');
  });
});

describe('parseVaultImport', () => {
  it('parses a valid VaultExportV1 payload', () => {
    const valid: VaultExportV1 = {
      schemaVersion: 1,
      exportedAt: '2026-12-23T09:00:00.000Z',
      app: 'folio',
      notebooks: [{ id: 'nb-1', name: 'Research', createdAt: 1000 }],
      notes: [
        {
          id: 'note-1',
          title: 'Observation',
          body: 'Details #research',
          notebookId: 'nb-1',
          color: 'sage',
          pinned: false,
          createdAt: 1000,
          updatedAt: 2000,
          trashedAt: null,
        },
      ],
    };

    const parsed = parseVaultImport(JSON.stringify(valid));
    expect(parsed).toEqual(valid);
  });

  it('throws descriptive errors for invalid JSON or schema violations', () => {
    expect(() => parseVaultImport('{bad json')).toThrow(/malformed JSON/i);
    expect(() => parseVaultImport('[]')).toThrow(/JSON object/i);
    expect(() =>
      parseVaultImport(JSON.stringify({ schemaVersion: 2, app: 'folio' }))
    ).toThrow(/schemaVersion/i);
    expect(() =>
      parseVaultImport(
        JSON.stringify({
          schemaVersion: 1,
          app: 'other',
          exportedAt: '2026-01-01',
          notes: [],
          notebooks: [],
        })
      )
    ).toThrow(/app/i);
    expect(() =>
      parseVaultImport(
        JSON.stringify({
          schemaVersion: 1,
          app: 'folio',
          exportedAt: '2026-01-01',
          notebooks: [],
          notes: [
            {
              id: 'n1',
              title: 'Bad color',
              body: '',
              notebookId: null,
              color: 'neon-pink',
              pinned: false,
              createdAt: 1,
              updatedAt: 1,
              trashedAt: null,
            },
          ],
        })
      )
    ).toThrow(/invalid color/i);
  });
});

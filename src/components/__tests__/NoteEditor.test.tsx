import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EditorMode, Note, Notebook } from '../../types/note';
import { NoteEditor } from '../NoteEditor';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const notebooks: Notebook[] = [
  { id: 'nb-1', name: 'Fieldnotes', createdAt: 1000 },
  { id: 'nb-2', name: 'Projects', createdAt: 2000 },
];

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: 'note-1',
    title: 'Field Journal',
    body: '',
    notebookId: 'nb-1',
    color: 'default',
    pinned: false,
    createdAt: 1000,
    updatedAt: 2000,
    trashedAt: null,
    ...overrides,
  };
}

interface HarnessOptions {
  initialNote?: Note;
  otherNotes?: Note[];
  initialMode?: EditorMode;
  onToggleChecklist?: (id: string, lineIndex: number) => Promise<void>;
  onOpenWikiTarget?: (title: string) => Promise<void>;
  onOpenNote?: (id: string) => Promise<void>;
  onFlushSaves?: () => Promise<void>;
  onBack?: () => Promise<void>;
  onTrashNote?: (id: string) => Promise<void>;
}

function renderEditorHarness(options: HarnessOptions = {}) {
  const spies = {
    onToggleChecklist:
      options.onToggleChecklist ?? vi.fn(async () => undefined),
    onOpenWikiTarget: options.onOpenWikiTarget ?? vi.fn(async () => undefined),
    onOpenNote: options.onOpenNote ?? vi.fn(async () => undefined),
    onFlushSaves: options.onFlushSaves ?? vi.fn(async () => undefined),
    onBack: options.onBack ?? vi.fn(async () => undefined),
    onTrashNote: options.onTrashNote ?? vi.fn(async () => undefined),
    onTogglePin: vi.fn(async () => undefined),
    onNotify: vi.fn(),
  };

  function Harness() {
    const [note, setNote] = useState<Note>(
      options.initialNote ?? makeNote()
    );
    const [mode, setMode] = useState<EditorMode>(options.initialMode ?? 'write');
    const allNotes = [note, ...(options.otherNotes ?? [])];

    return (
      <NoteEditor
        note={note}
        allNotes={allNotes}
        notebooks={notebooks}
        editorMode={mode}
        onChangeMode={async (next) => {
          setMode(next);
        }}
        onBack={spies.onBack}
        onUpdateNote={(_id, patch) => {
          setNote((prev) => ({ ...prev, ...patch }));
        }}
        onFlushSaves={spies.onFlushSaves}
        onTogglePin={spies.onTogglePin}
        onTrashNote={spies.onTrashNote}
        onToggleChecklist={async (id, lineIndex) => {
          await spies.onToggleChecklist(id, lineIndex);
        }}
        onOpenWikiTarget={spies.onOpenWikiTarget}
        onOpenNote={spies.onOpenNote}
        onNotify={spies.onNotify}
      />
    );
  }

  render(<Harness />);
  return spies;
}

describe('NoteEditor', () => {
  it('switches between Write and Preview modes and renders markdown, tags, code, and wiki-links', async () => {
    const spies = renderEditorHarness({
      initialNote: makeNote({
        body: [
          '# Trail Notes',
          '- [ ] Pack compass',
          '- [x] Fill water #hiking',
          'Check [[Gear List]] before leaving.',
          '```',
          '#not-a-tag [[NotALink]]',
          '```',
        ].join('\n'),
      }),
    });

    expect(screen.getByTestId('editor-body-input')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('mode-preview-btn'));
    const preview = await screen.findByTestId('editor-preview');
    expect(preview).toBeInTheDocument();
    expect(screen.getByText('Trail Notes')).toBeInTheDocument();
    expect(screen.getByText('#hiking')).toHaveClass('inline-tag');
    expect(screen.getByText('#not-a-tag [[NotALink]]')).toBeInTheDocument();

    fireEvent.click(preview.querySelector('.wikilink-pill')!);
    expect(spies.onOpenWikiTarget).toHaveBeenCalledWith('Gear List');

    fireEvent.click(screen.getByTestId('mode-write-btn'));
    expect(await screen.findByTestId('editor-body-input')).toBeInTheDocument();
  });

  it('inserts a task via + Task toolbar button and toggles checklist checkboxes in preview', async () => {
    const spies = renderEditorHarness({
      initialNote: makeNote({ body: 'Morning plan' }),
    });

    const textarea = screen.getByTestId(
      'editor-body-input'
    ) as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);

    fireEvent.click(screen.getByTestId('toolbar-add-task-btn'));

    expect(textarea.value).toBe('Morning plan\n- [ ] ');
    expect(document.activeElement).toBe(textarea);

    fireEvent.change(textarea, {
      target: { value: 'Morning plan\n- [ ] Buy fuel' },
    });

    fireEvent.click(screen.getByTestId('mode-preview-btn'));
    const checkbox = await screen.findByTestId('preview-checkbox-1');
    expect(checkbox).not.toBeChecked();

    fireEvent.click(checkbox);
    expect(spies.onToggleChecklist).toHaveBeenCalledWith('note-1', 1);
  });

  it('applies Daily Log and Checklist templates cleanly', () => {
    renderEditorHarness({
      initialNote: makeNote({ title: '', body: '' }),
    });

    fireEvent.click(screen.getByTestId('toolbar-template-daily-btn'));
    const titleInput = screen.getByTestId(
      'editor-title-input'
    ) as HTMLInputElement;
    const bodyInput = screen.getByTestId(
      'editor-body-input'
    ) as HTMLTextAreaElement;

    expect(titleInput.value).toMatch(/^Nhật ký ngày — \d{4}-\d{2}-\d{2}$/);
    expect(bodyInput.value).toContain('## Ưu tiên hàng đầu');
    expect(bodyInput.value).toContain('- [ ] Ưu tiên 1');
    expect(bodyInput.value).toContain('#nhatky');

    // Reset to blank and verify Checklist template
    fireEvent.change(titleInput, { target: { value: '' } });
    fireEvent.change(bodyInput, { target: { value: '' } });

    fireEvent.click(screen.getByTestId('toolbar-template-checklist-btn'));
    expect(titleInput.value).toMatch(/^Danh sách việc — \d{4}-\d{2}-\d{2}$/);
    expect(bodyInput.value).toContain('## Công việc');
    expect(bodyInput.value).toContain('- [ ] Công việc 1');
    expect(bodyInput.value).toContain('#danhsach');
  });

  it('opens WikiLinkPicker on [[ trigger and replaces [[ cleanly without duplicating brackets', async () => {
    const targetNote = makeNote({
      id: 'note-2',
      title: 'Packing List',
      body: 'Boots',
    });

    renderEditorHarness({
      initialNote: makeNote({ body: 'Read ' }),
      otherNotes: [targetNote],
    });

    const textarea = screen.getByTestId(
      'editor-body-input'
    ) as HTMLTextAreaElement;
    fireEvent.change(textarea, {
      target: { value: 'Read [[', selectionStart: 7 },
    });

    const dialog = await screen.findByTestId('wikilink-picker-dialog');
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    const options = screen.getAllByTestId('wikilink-option');
    expect(options.some((el) => el.textContent?.includes('Packing List'))).toBe(
      true
    );

    fireEvent.click(screen.getByText('Packing List'));

    await waitFor(() => {
      expect(
        screen.queryByTestId('wikilink-picker-dialog')
      ).not.toBeInTheDocument();
    });
    expect(textarea.value).toBe('Read [[Packing List]]');
    expect(textarea.value).not.toContain('[[[[');
  });

  it('renders BacklinksPanel with outgoing links and incoming backlinks', () => {
    const referencingNote = makeNote({
      id: 'note-3',
      title: 'Trip Overview',
      body: 'See [[Field Journal]] for details.',
    });

    renderEditorHarness({
      initialNote: makeNote({
        id: 'note-1',
        title: 'Field Journal',
        body: 'Links to [[Packing List]] and [[Uncreated Note]].',
      }),
      otherNotes: [
        referencingNote,
        makeNote({ id: 'note-2', title: 'Packing List', body: '' }),
      ],
    });

    const outgoing = screen.getByTestId('outgoing-links-list');
    const backlinks = screen.getByTestId('backlinks-list');

    expect(outgoing).toHaveTextContent('Packing List');
    expect(outgoing).toHaveTextContent('Uncreated Note');
    expect(backlinks).toHaveTextContent('Trip Overview');
  });

  it('exposes More menu actions including export .md and move to trash', async () => {
    const createObjectURL = vi.fn(() => 'blob:folio-test');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURL,
      writable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectURL,
      writable: true,
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const spies = renderEditorHarness({
      initialNote: makeNote({ title: 'Trail Log', body: 'Hello' }),
    });

    fireEvent.click(screen.getByTestId('editor-more-btn'));
    expect(screen.getByTestId('editor-notebook-select')).toBeInTheDocument();
    expect(screen.getByTestId('editor-color-amber')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('editor-export-md-btn'));
    await waitFor(() => {
      expect(spies.onFlushSaves).toHaveBeenCalled();
      expect(createObjectURL).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByTestId('editor-trash-btn'));
    expect(spies.onTrashNote).toHaveBeenCalledWith('note-1');
  });

  it('closes WikiLinkPicker on Escape and inserts via toolbar [[ Link button', async () => {
    renderEditorHarness({
      initialNote: makeNote({ body: 'See ' }),
      otherNotes: [makeNote({ id: 'note-2', title: 'Field Gear', body: '' })],
    });

    const textarea = screen.getByTestId(
      'editor-body-input'
    ) as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(4, 4);

    fireEvent.click(screen.getByTestId('toolbar-add-wikilink-btn'));
    expect(
      await screen.findByTestId('wikilink-picker-dialog')
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(
        screen.queryByTestId('wikilink-picker-dialog')
      ).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('toolbar-add-wikilink-btn'));
    fireEvent.click(await screen.findByText('Field Gear'));
    expect(textarea.value).toBe('See [[Field Gear]]');
  });

  it('handles pathological unclosed wiki-links and nested fences in Preview without hanging or leaking', async () => {
    const pathological = '[[' + '[a]'.repeat(25) + ' unclosed #still-a-tag';
    const nestedFence = [
      '```markdown',
      '~~~',
      '- [ ] Should stay code',
      '[[ShouldNotLink]]',
      '~~~',
      '```',
    ].join('\n');

    const start = performance.now();
    renderEditorHarness({
      initialMode: 'preview',
      initialNote: makeNote({
        body: `${pathological}\n${nestedFence}`,
      }),
    });
    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(250);
    const preview = screen.getByTestId('editor-preview');
    expect(preview.querySelectorAll('input[type="checkbox"]')).toHaveLength(0);
    expect(preview.querySelectorAll('.wikilink-pill')).toHaveLength(0);
    expect(screen.getByText('#still-a-tag')).toHaveClass('inline-tag');
    expect(preview.querySelector('pre code')?.textContent).toContain(
      '- [ ] Should stay code'
    );
  });
});

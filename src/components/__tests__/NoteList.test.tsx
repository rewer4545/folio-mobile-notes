import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNotesApp } from '../../hooks/useNotesApp';
import { resetStorageForTests } from '../../storage/db';
import type { Note, Notebook, VaultExportV1 } from '../../types/note';
import { FilterBar } from '../FilterBar';
import { NoteList } from '../NoteList';
import { SettingsSheet } from '../SettingsSheet';

const sampleNotebooks: Notebook[] = [
  { id: 'nb-1', name: 'Fieldnotes', createdAt: 1000 },
  { id: 'nb-2', name: 'Work', createdAt: 2000 },
];

const sampleNotes: Note[] = [
  {
    id: 'n-pinned',
    title: 'Pinned Checklist',
    body: '- [x] Pack gear\n- [ ] Charge battery\n#work',
    notebookId: 'nb-1',
    color: 'amber',
    pinned: true,
    createdAt: 1000,
    updatedAt: 5000,
    trashedAt: null,
  },
  {
    id: 'n-recent',
    title: 'Recent Idea',
    body: 'Offline notes everywhere #ideas',
    notebookId: 'nb-2',
    color: 'default',
    pinned: false,
    createdAt: 2000,
    updatedAt: 4000,
    trashedAt: null,
  },
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('NoteList & NoteCard', () => {
  it('renders Pinned and Recent sections with checklist progress badge', () => {
    const onOpenNote = vi.fn();

    render(
      <NoteList
        notes={sampleNotes}
        notebooks={sampleNotebooks}
        isTrash={false}
        hasActiveFilter={false}
        onOpenNote={onOpenNote}
        onRestoreNote={vi.fn()}
        onDeleteNoteForever={vi.fn()}
        onEmptyTrash={vi.fn()}
        onCreateNote={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: 'Đã ghim' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Gần đây' })).toBeInTheDocument();

    const cards = screen.getAllByTestId('note-card');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveAttribute('data-note-id', 'n-pinned');

    const badge = within(cards[0]).getByTestId('note-card-checklist-badge');
    expect(badge).toHaveTextContent('1/2');

    fireEvent.click(within(cards[1]).getByRole('button'));
    expect(onOpenNote).toHaveBeenCalledWith('n-recent');
  });

  it('renders non-editable Trash cards with Restore, Delete Forever, and Empty Trash', () => {
    const onOpenNote = vi.fn();
    const onRestoreNote = vi.fn();
    const onDeleteNoteForever = vi.fn();
    const onEmptyTrash = vi.fn();

    const trashedNotes: Note[] = [
      {
        ...sampleNotes[1],
        id: 'n-trashed',
        trashedAt: 9000,
      },
    ];

    render(
      <NoteList
        notes={trashedNotes}
        notebooks={sampleNotebooks}
        isTrash={true}
        hasActiveFilter={false}
        onOpenNote={onOpenNote}
        onRestoreNote={onRestoreNote}
        onDeleteNoteForever={onDeleteNoteForever}
        onEmptyTrash={onEmptyTrash}
        onCreateNote={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText('Recent Idea'));
    expect(onOpenNote).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('trash-restore-btn'));
    expect(onRestoreNote).toHaveBeenCalledWith('n-trashed');

    fireEvent.click(screen.getByTestId('trash-delete-forever-btn'));
    expect(onDeleteNoteForever).toHaveBeenCalledWith('n-trashed');

    fireEvent.click(screen.getByTestId('empty-trash-btn'));
    expect(onEmptyTrash).toHaveBeenCalledTimes(1);
  });

  it('renders empty state CTA only when active notes list has no filter', () => {
    const onCreateNote = vi.fn();
    render(
      <NoteList
        notes={[]}
        notebooks={[]}
        isTrash={false}
        hasActiveFilter={false}
        onOpenNote={vi.fn()}
        onRestoreNote={vi.fn()}
        onDeleteNoteForever={vi.fn()}
        onEmptyTrash={vi.fn()}
        onCreateNote={onCreateNote}
      />
    );

    const emptyState = screen.getByTestId('empty-state');
    expect(emptyState).toHaveTextContent('Chưa có ghi chú nào');
    fireEvent.click(within(emptyState).getByRole('button', { name: 'Ghi chú mới' }));
    expect(onCreateNote).toHaveBeenCalledTimes(1);
  });
});

describe('FilterBar', () => {
  it('supports search input, clear button, notebook filter pill, and #tag chips', () => {
    const onQueryChange = vi.fn();
    const onSelectNotebook = vi.fn();
    const onSelectTag = vi.fn();

    const { rerender } = render(
      <FilterBar
        query="field"
        onQueryChange={onQueryChange}
        notebooks={sampleNotebooks}
        selectedNotebookId="nb-2"
        onSelectNotebook={onSelectNotebook}
        tags={[
          { tag: 'work', count: 2 },
          { tag: 'ideas', count: 1 },
        ]}
        selectedTag={null}
        onSelectTag={onSelectTag}
      />
    );

    const input = screen.getByTestId('search-input');
    fireEvent.change(input, { target: { value: 'checklist' } });
    expect(onQueryChange).toHaveBeenCalledWith('checklist');

    fireEvent.click(screen.getByTestId('clear-search-btn'));
    expect(onQueryChange).toHaveBeenCalledWith('');

    const nbPill = screen.getByTestId('notebook-filter-pill');
    expect(nbPill).toHaveTextContent('Work');
    fireEvent.click(nbPill);
    expect(onSelectNotebook).toHaveBeenCalledWith(null);

    const workChip = screen.getByTestId('tag-chip-work');
    expect(workChip).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(workChip);
    expect(onSelectTag).toHaveBeenCalledWith('work');

    rerender(
      <FilterBar
        query=""
        onQueryChange={onQueryChange}
        notebooks={sampleNotebooks}
        selectedNotebookId={null}
        onSelectNotebook={onSelectNotebook}
        tags={[
          { tag: 'work', count: 2 },
          { tag: 'ideas', count: 1 },
        ]}
        selectedTag="work"
        onSelectTag={onSelectTag}
      />
    );

    expect(screen.getByTestId('tag-chip-work')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('tag-chip-work'));
    expect(onSelectTag).toHaveBeenCalledWith(null);

    fireEvent.click(screen.getByTestId('tag-filter-all'));
    expect(onSelectTag).toHaveBeenCalledWith(null);
  });
});

describe('SettingsSheet', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it('validates valid and invalid vault JSON imports and supports theme + export', async () => {
    const onClose = vi.fn();
    const onUpdateSettings = vi.fn().mockResolvedValue(undefined);
    const onUpdateAiConfig = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();
    const onImportVaultJson = vi.fn(async (raw: string) => {
      const parsed = JSON.parse(raw) as Partial<VaultExportV1>;
      if (parsed.schemaVersion !== 1 || parsed.app !== 'folio') {
        throw new Error('Invalid vault file: unsupported schemaVersion.');
      }
      return { notesAdded: 1, notesUpdated: 0, notebooksAdded: 1 };
    });

    const createObjectUrlMock = vi.fn(() => 'blob:mock-url');
    const revokeObjectUrlMock = vi.fn();
    URL.createObjectURL = createObjectUrlMock;
    URL.revokeObjectURL = revokeObjectUrlMock;

    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    render(
      <SettingsSheet
        isOpen={true}
        onClose={onClose}
        settings={{ theme: 'light', defaultEditorMode: 'write', language: 'vi' }}
        aiConfig={{ apiKey: '', model: 'gemini-4-hydrogen' }}
        notes={sampleNotes}
        notebooks={sampleNotebooks}
        onUpdateSettings={onUpdateSettings}
        onUpdateAiConfig={onUpdateAiConfig}
        onImportVaultJson={onImportVaultJson}
        onNotify={onNotify}
      />
    );

    const dialog = screen.getByTestId('settings-dialog');
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    fireEvent.click(screen.getByTestId('lang-en-btn'));
    expect(onUpdateSettings).toHaveBeenCalledWith({ language: 'en' });

    fireEvent.change(screen.getByTestId('ai-apikey-input'), {
      target: { value: 'AIza-sample-key' },
    });
    fireEvent.click(screen.getByTestId('ai-save-key-btn'));
    expect(onUpdateAiConfig).toHaveBeenCalledWith({ apiKey: 'AIza-sample-key' });

    fireEvent.click(screen.getByTestId('ai-model-gemini-3.5-flash-lite'));
    expect(onUpdateAiConfig).toHaveBeenCalledWith({ model: 'gemini-3.5-flash-lite' });

    fireEvent.click(screen.getByTestId('theme-dark-btn'));
    expect(onUpdateSettings).toHaveBeenCalledWith({ theme: 'dark' });

    fireEvent.click(screen.getByTestId('export-vault-btn'));
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:mock-url');

    const fileInput = screen.getByTestId('import-vault-input');

    // Invalid JSON upload
    const badFile = new File(['{bad json'], 'bad.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    // Valid vault JSON upload
    const validVault: VaultExportV1 = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      app: 'folio',
      notes: sampleNotes,
      notebooks: sampleNotebooks,
    };
    const goodFile = new File([JSON.stringify(validVault)], 'folio-backup.json', {
      type: 'application/json',
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Đã nhập 1 ghi chú mới và cập nhật 0 ghi chú (1 sổ tay mới).'
      );
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('useNotesApp state & persistence invariants', () => {
  beforeEach(async () => {
    await resetStorageForTests();
  });

  it('prevents stale closure loss on rapid edit + togglePin and resets orphaned filters', async () => {
    const { result } = renderHook(() => useNotesApp());

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });

    let createdId = '';
    await act(async () => {
      const nb = await result.current.createNotebook('TempNB');
      expect(nb).not.toBeNull();
      result.current.setSelectedNotebookId(nb!.id);
      const created = await result.current.createNote({
        title: 'Initial',
        body: 'Start #focus',
        notebookId: nb!.id,
      });
      createdId = created.id;
    });

    act(() => {
      result.current.setSelectedTag('focus');
    });
    expect(result.current.selectedTag).toBe('focus');

    // Rapid updateNote followed immediately by togglePin in same tick
    await act(async () => {
      result.current.updateNote(createdId, { title: 'Updated Fast', body: 'Changed body' });
      await result.current.togglePin(createdId);
    });

    const updated = result.current.notes.find((n) => n.id === createdId);
    expect(updated?.title).toBe('Updated Fast');
    expect(updated?.pinned).toBe(true);
    // Tag #focus was removed from the only note containing it -> auto-resets
    await waitFor(() => {
      expect(result.current.selectedTag).toBeNull();
    });

    // Deleting active notebook resets selectedNotebookId
    const activeNbId = result.current.selectedNotebookId;
    expect(activeNbId).not.toBeNull();
    await act(async () => {
      await result.current.deleteNotebook(activeNbId!);
    });
    expect(result.current.selectedNotebookId).toBeNull();

    // Trashing closes editor, sets undo toast, refuses opening trashed note, and undo restores
    await act(async () => {
      await result.current.trashNote(createdId);
    });
    expect(result.current.activeNoteId).toBeNull();
    expect(result.current.toast?.undoLabel).toBe('Khôi phục');

    await act(async () => {
      await result.current.openNote(createdId);
    });
    expect(result.current.activeNoteId).toBeNull();

    await act(async () => {
      await result.current.undoLastAction();
    });
    expect(result.current.notes.find((n) => n.id === createdId)?.trashedAt).toBeNull();
  });

  it('keeps Trash unfiltered when searchQuery is set, clears stale Undo toast on permanent delete, and closes active trashed note on vault import', async () => {
    const { result } = renderHook(() => useNotesApp());

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });

    let noteId = '';
    await act(async () => {
      const created = await result.current.createNote({
        title: 'Field Sample',
        body: 'Important observation',
      });
      noteId = created.id;
    });

    // Set a non-matching search query, trash the note, and switch to Trash tab
    act(() => {
      result.current.setSearchQuery('nonexistent-query-xyz');
      result.current.setActiveTab('trash');
    });

    await act(async () => {
      await result.current.trashNote(noteId);
    });

    expect(result.current.toast?.undoLabel).toBe('Khôi phục');
    expect(result.current.filteredNotes.some((n) => n.id === noteId)).toBe(true);

    // Permanently deleting the trashed note clears the stale Undo toast
    await act(async () => {
      await result.current.deleteNotePermanently(noteId);
    });
    expect(result.current.toast).toBeNull();

    // Open an active note, then import a vault snapshot where that note is trashed
    let activeId = '';
    await act(async () => {
      const created = await result.current.createNote({
        title: 'Active Before Import',
        body: 'Body',
      });
      activeId = created.id;
    });
    expect(result.current.activeNoteId).toBe(activeId);

    const activeNoteSnapshot = result.current.notes.find((n) => n.id === activeId)!;
    const vaultWithTrashedActive: VaultExportV1 = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      app: 'folio',
      notebooks: result.current.notebooks,
      notes: [
        {
          ...activeNoteSnapshot,
          trashedAt: Date.now(),
        },
      ],
    };

    await act(async () => {
      await result.current.importVaultJson(JSON.stringify(vaultWithTrashedActive));
    });
    expect(result.current.activeNoteId).toBeNull();
  });
});

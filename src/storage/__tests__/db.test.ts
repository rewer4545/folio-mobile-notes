import { beforeEach, describe, expect, it } from 'vitest';
import {
  deleteNotePermanently,
  deleteNotebook,
  emptyTrash,
  importVault,
  initStorage,
  resetStorageForTests,
  saveAiConfig,
  saveNote,
  saveNotebook,
  saveSettings,
} from '../db';
import type { Note, Notebook, VaultExportV1 } from '../../types/note';

describe('IndexedDB storage (folio_notes_db)', () => {
  beforeEach(async () => {
    await resetStorageForTests();
  });

  it('seeds starter notebook and interconnected notes on first launch only', async () => {
    const initial = await initStorage();
    expect(initial.notebooks).toHaveLength(1);
    expect(initial.notebooks[0].name).toBe('Sổ ghi chú');
    expect(initial.notes).toHaveLength(2);
    expect(initial.settings).toEqual({
      theme: 'system',
      defaultEditorMode: 'write',
      language: 'vi',
    });

    // Delete all notes permanently and reload
    for (const note of initial.notes) {
      await deleteNotePermanently(note.id);
    }

    const reloaded = await initStorage();
    expect(reloaded.notes).toHaveLength(0);
    expect(reloaded.notebooks).toHaveLength(1);
  });

  it('persists note updates, settings, and trash operations across reload', async () => {
    const initial = await initStorage();
    const note: Note = {
      ...initial.notes[0],
      title: 'Updated Fieldnote',
      body: '- [x] Completed #field',
      updatedAt: Date.now() + 500,
    };
    await saveNote(note);

    const trashed: Note = {
      ...initial.notes[1],
      trashedAt: Date.now(),
    };
    await saveNote(trashed);

    await saveSettings({ theme: 'dark', defaultEditorMode: 'preview', language: 'en' });
    await saveAiConfig({ apiKey: 'AIza-local-key', model: 'gemini-3.5-flash-lite' });

    const reloaded = await initStorage();
    expect(reloaded.settings).toEqual({
      theme: 'dark',
      defaultEditorMode: 'preview',
      language: 'en',
    });
    expect(reloaded.aiConfig).toEqual({
      apiKey: 'AIza-local-key',
      model: 'gemini-3.5-flash-lite',
    });
    const foundUpdated = reloaded.notes.find((n) => n.id === note.id);
    expect(foundUpdated?.title).toBe('Updated Fieldnote');

    await emptyTrash();
    const afterEmpty = await initStorage();
    expect(afterEmpty.notes.map((n) => n.id)).toEqual([note.id]);
  });

  it('unassigns notes when deleting a notebook in a single transaction', async () => {
    const initial = await initStorage();
    const nb: Notebook = {
      id: 'nb-custom',
      name: 'Research',
      createdAt: Date.now(),
    };
    await saveNotebook(nb);

    const customNote: Note = {
      id: 'note-custom',
      title: 'Custom',
      body: 'Body',
      notebookId: nb.id,
      color: 'sky',
      pinned: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      trashedAt: null,
    };
    await saveNote(customNote);

    await deleteNotebook(nb.id);

    const reloaded = await initStorage();
    expect(reloaded.notebooks.find((n) => n.id === nb.id)).toBeUndefined();
    const survivingNote = reloaded.notes.find((n) => n.id === customNote.id);
    expect(survivingNote).toBeDefined();
    expect(survivingNote?.notebookId).toBeNull();
    expect(reloaded.notes.length).toBe(initial.notes.length + 1);
  });

  it('imports vault with collision-safe upsert and dangling notebook cleanup', async () => {
    const initial = await initStorage();
    const existingNote = initial.notes[0];

    const vault: VaultExportV1 = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      app: 'folio',
      notebooks: [
        initial.notebooks[0],
        { id: 'nb-imported', name: 'Travel', createdAt: 1000 },
      ],
      notes: [
        {
          ...existingNote,
          title: 'Merged Title',
          updatedAt: existingNote.updatedAt + 100,
        },
        {
          id: 'note-new-1',
          title: 'Imported Note',
          body: 'Hello #travel',
          notebookId: 'nb-imported',
          color: 'rose',
          pinned: true,
          createdAt: 2000,
          updatedAt: 2000,
          trashedAt: null,
        },
        {
          id: 'note-dangling-nb',
          title: 'Orphaned Notebook Ref',
          body: 'Safe',
          notebookId: 'nb-does-not-exist',
          color: 'default',
          pinned: false,
          createdAt: 3000,
          updatedAt: 3000,
          trashedAt: null,
        },
      ],
    };

    const counts = await importVault(vault);
    expect(counts).toEqual({
      notebooksAdded: 1,
      notesUpdated: 1,
      notesAdded: 2,
    });

    const reloaded = await initStorage();
    expect(reloaded.notes.find((n) => n.id === existingNote.id)?.title).toBe(
      'Merged Title'
    );
    expect(
      reloaded.notes.find((n) => n.id === 'note-dangling-nb')?.notebookId
    ).toBeNull();
    expect(
      reloaded.notes.find((n) => n.id === 'note-new-1')?.notebookId
    ).toBe('nb-imported');
  });
});

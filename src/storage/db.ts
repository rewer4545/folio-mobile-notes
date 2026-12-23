import type {
  AppSettings,
  Note,
  Notebook,
  VaultExportV1,
} from '../types/note';

const DB_NAME = 'folio_notes_db';
const DB_VERSION = 1;

const STORE_NOTES = 'notes';
const STORE_NOTEBOOKS = 'notebooks';
const STORE_META = 'meta';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  defaultEditorMode: 'write',
};

interface MetaRecord<T = unknown> {
  key: string;
  value: T;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () =>
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NOTES)) {
        const notesStore = db.createObjectStore(STORE_NOTES, { keyPath: 'id' });
        notesStore.createIndex('updatedAt', 'updatedAt', { unique: false });
        notesStore.createIndex('trashedAt', 'trashedAt', { unique: false });
        notesStore.createIndex('notebookId', 'notebookId', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_NOTEBOOKS)) {
        db.createObjectStore(STORE_NOTEBOOKS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(new Error('IndexedDB open request was blocked'));
    };
  });

  return dbPromise;
}

function buildStarterData(): { notebook: Notebook; notes: Note[] } {
  const now = Date.now();
  const notebook: Notebook = {
    id: 'nb-fieldnotes',
    name: 'Fieldnotes',
    createdAt: now,
  };

  const welcomeNote: Note = {
    id: 'note-welcome',
    title: 'Welcome to Folio',
    body: [
      'Pocket fieldnotes stored offline on your device.',
      '',
      '- [ ] Explore [[Checklist & Links Guide]]',
      '- [ ] Capture your first thought with + New Note',
      '',
      '#welcome',
    ].join('\n'),
    notebookId: notebook.id,
    color: 'amber',
    pinned: true,
    createdAt: now,
    updatedAt: now,
    trashedAt: null,
  };

  const guideNote: Note = {
    id: 'note-guide',
    title: 'Checklist & Links Guide',
    body: [
      'Tap Preview to toggle tasks and follow links.',
      '',
      '- [x] Works 100% offline with local storage',
      '- [ ] Tap a checkbox to mark it complete',
      '- [ ] Jump back to [[Welcome to Folio]]',
      '',
      '#guide',
    ].join('\n'),
    notebookId: notebook.id,
    color: 'default',
    pinned: false,
    createdAt: now - 1000,
    updatedAt: now - 1000,
    trashedAt: null,
  };

  return { notebook, notes: [welcomeNote, guideNote] };
}

function normalizeSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  const candidate = raw as Partial<AppSettings>;
  const theme =
    candidate.theme === 'light' ||
    candidate.theme === 'dark' ||
    candidate.theme === 'system'
      ? candidate.theme
      : DEFAULT_SETTINGS.theme;
  const defaultEditorMode =
    candidate.defaultEditorMode === 'write' ||
    candidate.defaultEditorMode === 'preview'
      ? candidate.defaultEditorMode
      : DEFAULT_SETTINGS.defaultEditorMode;
  return { theme, defaultEditorMode };
}

export async function initStorage(): Promise<{
  notes: Note[];
  notebooks: Notebook[];
  settings: AppSettings;
}> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_NOTES, STORE_NOTEBOOKS, STORE_META], 'readwrite');
  const notesStore = tx.objectStore(STORE_NOTES);
  const notebooksStore = tx.objectStore(STORE_NOTEBOOKS);
  const metaStore = tx.objectStore(STORE_META);

  const [initializedMeta, settingsMeta] = await Promise.all([
    requestToPromise<MetaRecord<boolean> | undefined>(metaStore.get('initialized')),
    requestToPromise<MetaRecord<AppSettings> | undefined>(metaStore.get('settings')),
  ]);

  let settings = normalizeSettings(settingsMeta?.value);

  if (initializedMeta?.value !== true) {
    const { notebook, notes } = buildStarterData();
    notebooksStore.put(notebook);
    for (const note of notes) {
      notesStore.put(note);
    }
    metaStore.put({ key: 'initialized', value: true });
    if (!settingsMeta) {
      metaStore.put({ key: 'settings', value: settings });
    }
  } else if (!settingsMeta) {
    metaStore.put({ key: 'settings', value: settings });
  }

  const [notes, notebooks] = await Promise.all([
    requestToPromise<Note[]>(notesStore.getAll()),
    requestToPromise<Notebook[]>(notebooksStore.getAll()),
  ]);

  await transactionDone(tx);

  return {
    notes,
    notebooks,
    settings,
  };
}

export async function saveNote(note: Note): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_NOTES], 'readwrite');
  tx.objectStore(STORE_NOTES).put(note);
  await transactionDone(tx);
}

export async function deleteNotePermanently(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_NOTES], 'readwrite');
  tx.objectStore(STORE_NOTES).delete(id);
  await transactionDone(tx);
}

export async function emptyTrash(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_NOTES], 'readwrite');
  const notesStore = tx.objectStore(STORE_NOTES);
  const allNotes = await requestToPromise<Note[]>(notesStore.getAll());

  for (const note of allNotes) {
    if (note.trashedAt !== null) {
      notesStore.delete(note.id);
    }
  }

  await transactionDone(tx);
}

export async function saveNotebook(notebook: Notebook): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_NOTEBOOKS], 'readwrite');
  tx.objectStore(STORE_NOTEBOOKS).put(notebook);
  await transactionDone(tx);
}

export async function deleteNotebook(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_NOTES, STORE_NOTEBOOKS], 'readwrite');
  const notesStore = tx.objectStore(STORE_NOTES);
  const notebooksStore = tx.objectStore(STORE_NOTEBOOKS);

  notebooksStore.delete(id);

  const notebookIndex = notesStore.index('notebookId');
  const affectedNotes = await requestToPromise<Note[]>(notebookIndex.getAll(id));
  for (const note of affectedNotes) {
    notesStore.put({
      ...note,
      notebookId: null,
    });
  }

  await transactionDone(tx);
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_META], 'readwrite');
  tx.objectStore(STORE_META).put({
    key: 'settings',
    value: normalizeSettings(settings),
  });
  await transactionDone(tx);
}

export async function importVault(
  vault: VaultExportV1
): Promise<{ notesAdded: number; notesUpdated: number; notebooksAdded: number }> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_NOTES, STORE_NOTEBOOKS], 'readwrite');
  const notesStore = tx.objectStore(STORE_NOTES);
  const notebooksStore = tx.objectStore(STORE_NOTEBOOKS);

  const [existingNotes, existingNotebooks] = await Promise.all([
    requestToPromise<Note[]>(notesStore.getAll()),
    requestToPromise<Notebook[]>(notebooksStore.getAll()),
  ]);

  const existingNotebookIds = new Set(existingNotebooks.map((nb) => nb.id));
  const validNotebookIds = new Set(existingNotebookIds);
  let notebooksAdded = 0;

  for (const nb of vault.notebooks) {
    if (!existingNotebookIds.has(nb.id)) {
      notebooksAdded += 1;
      existingNotebookIds.add(nb.id);
      validNotebookIds.add(nb.id);
    }
    notebooksStore.put(nb);
  }

  const existingNoteIds = new Set(existingNotes.map((n) => n.id));
  let notesAdded = 0;
  let notesUpdated = 0;

  for (const note of vault.notes) {
    const safeNotebookId =
      note.notebookId !== null && validNotebookIds.has(note.notebookId)
        ? note.notebookId
        : null;
    const sanitizedNote: Note = {
      ...note,
      notebookId: safeNotebookId,
    };

    if (existingNoteIds.has(note.id)) {
      notesUpdated += 1;
    } else {
      notesAdded += 1;
      existingNoteIds.add(note.id);
    }
    notesStore.put(sanitizedNote);
  }

  await transactionDone(tx);

  return {
    notesAdded,
    notesUpdated,
    notebooksAdded,
  };
}

export async function resetStorageForTests(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_NOTES, STORE_NOTEBOOKS, STORE_META], 'readwrite');
  tx.objectStore(STORE_NOTES).clear();
  tx.objectStore(STORE_NOTEBOOKS).clear();
  tx.objectStore(STORE_META).clear();
  await transactionDone(tx);
  db.close();
  dbPromise = null;
}

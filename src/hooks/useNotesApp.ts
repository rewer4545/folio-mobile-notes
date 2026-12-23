import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getMessages } from '../lib/i18n';
import { applyTemplate, parseVaultImport, toggleChecklistItem } from '../lib/markdown';
import { syncNativeTheme } from '../lib/platform';
import { collectAllTags, filterAndSortNotes } from '../lib/search';
import {
  deleteNotebook as deleteNotebookDb,
  deleteNotePermanently as deleteNotePermanentlyDb,
  emptyTrash as emptyTrashDb,
  importVault,
  initStorage,
  saveAiConfig,
  saveNote,
  saveNotebook,
  saveSettings,
} from '../storage/db';
import type {
  AiConfig,
  AppSettings,
  CreateNoteInitial,
  EditorMode,
  NavTab,
  Note,
  Notebook,
  ToastState,
  UseNotesAppResult,
} from '../types/note';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  defaultEditorMode: 'write',
  language: 'vi',
};

const DEFAULT_AI_CONFIG: AiConfig = {
  apiKey: '',
  model: 'gemini-4-hydrogen',
};

const AUTOSAVE_DEBOUNCE_MS = 250;
const TOAST_DURATION_MS = 5000;

interface UndoAction {
  type: 'restore-note';
  noteId: string;
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function useNotesApp(): UseNotesAppResult {
  const [notes, setNotes] = useState<Note[]>([]);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [aiConfig, setAiConfig] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [isReady, setIsReady] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('notes');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [editorMode, setEditorModeState] = useState<EditorMode>('write');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notesRef = useRef<Note[]>(notes);
  const settingsRef = useRef<AppSettings>(settings);
  const aiConfigRef = useRef<AiConfig>(aiConfig);
  const activeNoteIdRef = useRef<string | null>(activeNoteId);
  const dirtyNoteIdsRef = useRef<Set<string>>(new Set());
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastCounterRef = useRef(0);
  const undoActionRef = useRef<UndoAction | null>(null);

  notesRef.current = notes;
  settingsRef.current = settings;
  aiConfigRef.current = aiConfig;
  activeNoteIdRef.current = activeNoteId;

  const commitNotes = useCallback((updater: (prev: Note[]) => Note[]): Note[] => {
    const next = updater(notesRef.current);
    notesRef.current = next;
    setNotes(next);
    return next;
  }, []);

  const clearSaveTimer = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }, []);

  const flushPendingSaves = useCallback(async (): Promise<void> => {
    clearSaveTimer();
    const dirtyIds = Array.from(dirtyNoteIdsRef.current);
    if (dirtyIds.length === 0) return;

    dirtyNoteIdsRef.current.clear();
    const notesById = new Map(notesRef.current.map((n) => [n.id, n]));
    const writes: Promise<void>[] = [];
    for (const id of dirtyIds) {
      const note = notesById.get(id);
      if (note) {
        writes.push(saveNote(note));
      }
    }
    if (writes.length > 0) {
      await Promise.all(writes);
    }
  }, [clearSaveTimer]);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    undoActionRef.current = null;
    setToast(null);
  }, []);

  const pushToast = useCallback((message: string, undo?: UndoAction, undoLabel?: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    undoActionRef.current = undo ?? null;
    toastCounterRef.current += 1;
    setToast({
      id: toastCounterRef.current,
      message,
      undoLabel: undo ? undoLabel : undefined,
    });
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      undoActionRef.current = null;
      setToast(null);
    }, TOAST_DURATION_MS);
  }, []);

  const showToast = useCallback(
    (message: string) => {
      pushToast(message);
    },
    [pushToast]
  );

  // Initial load from IndexedDB
  useEffect(() => {
    let cancelled = false;
    void initStorage().then((data) => {
      if (cancelled) return;
      notesRef.current = data.notes;
      settingsRef.current = data.settings;
      aiConfigRef.current = data.aiConfig;
      setNotes(data.notes);
      setNotebooks(data.notebooks);
      setSettings(data.settings);
      setAiConfig(data.aiConfig);
      setEditorModeState(data.settings.defaultEditorMode);
      setIsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Apply theme to <html data-theme="...">
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'light' || settings.theme === 'dark') {
      root.dataset.theme = settings.theme;
      syncNativeTheme(settings.theme === 'dark');
      return;
    }

    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const applySystemTheme = () => {
      const isDark = Boolean(mql?.matches);
      root.dataset.theme = isDark ? 'dark' : 'light';
      syncNativeTheme(isDark);
    };

    applySystemTheme();
    if (!mql) return;

    mql.addEventListener('change', applySystemTheme);
    return () => {
      mql.removeEventListener('change', applySystemTheme);
    };
  }, [settings.theme]);

  // Sync <html lang="...">
  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  // Flush dirty notes synchronously when page hides / backgrounds
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingSaves();
      }
    };
    const handlePageHide = () => {
      void flushPendingSaves();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      clearSaveTimer();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [clearSaveTimer, flushPendingSaves]);

  const allTags = useMemo(() => collectAllTags(notes), [notes]);

  const filteredNotes = useMemo(
    () =>
      filterAndSortNotes(notes, {
        tab: activeTab,
        query: activeTab === 'trash' ? '' : searchQuery,
        notebookId: activeTab === 'trash' ? null : selectedNotebookId,
        tag: activeTab === 'trash' ? null : selectedTag,
      }),
    [notes, activeTab, searchQuery, selectedNotebookId, selectedTag]
  );

  // Auto-reset orphaned notebook/tag filters
  useEffect(() => {
    if (!isReady) return;
    if (selectedNotebookId !== null && !notebooks.some((nb) => nb.id === selectedNotebookId)) {
      setSelectedNotebookId(null);
    }
  }, [isReady, notebooks, selectedNotebookId]);

  useEffect(() => {
    if (selectedTag === null) return;
    const normalized = selectedTag.trim().replace(/^#/, '').toLowerCase();
    if (!allTags.some((entry) => entry.tag === normalized)) {
      setSelectedTag(null);
    }
  }, [allTags, selectedTag]);

  const activeNote = useMemo(
    () => (activeNoteId ? notes.find((n) => n.id === activeNoteId) ?? null : null),
    [notes, activeNoteId]
  );

  const openNote = useCallback(
    async (id: string | null): Promise<void> => {
      await flushPendingSaves();
      if (id === null) {
        activeNoteIdRef.current = null;
        setActiveNoteId(null);
        return;
      }
      const target = notesRef.current.find((n) => n.id === id);
      if (!target || target.trashedAt !== null) {
        return;
      }
      activeNoteIdRef.current = id;
      setActiveNoteId(id);
      setEditorModeState(settingsRef.current.defaultEditorMode);
    },
    [flushPendingSaves]
  );

  const setEditorMode = useCallback(
    async (mode: EditorMode): Promise<void> => {
      await flushPendingSaves();
      setEditorModeState(mode);
    },
    [flushPendingSaves]
  );

  const createNote = useCallback(
    async (initial?: CreateNoteInitial): Promise<Note> => {
      await flushPendingSaves();
      const tpl = initial?.template
        ? applyTemplate(initial.template, new Date(), settingsRef.current.language)
        : null;
      const now = Date.now();
      const newNote: Note = {
        id: generateId(),
        title: initial?.title ?? tpl?.title ?? '',
        body: initial?.body ?? tpl?.body ?? '',
        notebookId: initial?.notebookId !== undefined ? initial.notebookId : selectedNotebookId,
        color: 'default',
        pinned: false,
        createdAt: now,
        updatedAt: now,
        trashedAt: null,
      };

      commitNotes((prev) => [newNote, ...prev]);
      await saveNote(newNote);
      activeNoteIdRef.current = newNote.id;
      setActiveTab('notes');
      setActiveNoteId(newNote.id);
      setEditorModeState('write');
      return newNote;
    },
    [commitNotes, flushPendingSaves, selectedNotebookId]
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<Pick<Note, 'title' | 'body' | 'notebookId' | 'color'>>): void => {
      const target = notesRef.current.find((n) => n.id === id);
      if (!target || target.trashedAt !== null) return;

      const updated: Note = {
        ...target,
        ...patch,
        updatedAt: Date.now(),
      };
      commitNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));

      dirtyNoteIdsRef.current.add(id);
      clearSaveTimer();
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushPendingSaves();
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [clearSaveTimer, commitNotes, flushPendingSaves]
  );

  const togglePin = useCallback(
    async (id: string): Promise<void> => {
      const target = notesRef.current.find((n) => n.id === id);
      if (!target || target.trashedAt !== null) return;

      const updated: Note = {
        ...target,
        pinned: !target.pinned,
        updatedAt: Date.now(),
      };
      commitNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
      dirtyNoteIdsRef.current.delete(id);
      await Promise.all([saveNote(updated), flushPendingSaves()]);
    },
    [commitNotes, flushPendingSaves]
  );

  const toggleChecklist = useCallback(
    async (id: string, lineIndex: number): Promise<void> => {
      const target = notesRef.current.find((n) => n.id === id);
      if (!target || target.trashedAt !== null) return;

      const nextBody = toggleChecklistItem(target.body, lineIndex);
      if (nextBody === target.body) return;

      const updated: Note = {
        ...target,
        body: nextBody,
        updatedAt: Date.now(),
      };
      commitNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
      dirtyNoteIdsRef.current.delete(id);
      await Promise.all([saveNote(updated), flushPendingSaves()]);
    },
    [commitNotes, flushPendingSaves]
  );

  const trashNote = useCallback(
    async (id: string): Promise<void> => {
      await flushPendingSaves();
      const target = notesRef.current.find((n) => n.id === id);
      if (!target || target.trashedAt !== null) return;

      const trashed: Note = {
        ...target,
        trashedAt: Date.now(),
      };
      commitNotes((prev) => prev.map((n) => (n.id === id ? trashed : n)));
      dirtyNoteIdsRef.current.delete(id);
      await saveNote(trashed);

      if (activeNoteIdRef.current === id) {
        activeNoteIdRef.current = null;
        setActiveNoteId(null);
      }

      const messages = getMessages(settingsRef.current.language);
      pushToast(messages.movedToTrash, { type: 'restore-note', noteId: id }, messages.restore);
    },
    [commitNotes, flushPendingSaves, pushToast]
  );

  const restoreNote = useCallback(
    async (id: string): Promise<void> => {
      const target = notesRef.current.find((n) => n.id === id);
      if (!target || target.trashedAt === null) return;

      const restored: Note = {
        ...target,
        trashedAt: null,
        updatedAt: Date.now(),
      };
      commitNotes((prev) => prev.map((n) => (n.id === id ? restored : n)));
      await saveNote(restored);
    },
    [commitNotes]
  );

  const undoLastAction = useCallback(async (): Promise<void> => {
    const action = undoActionRef.current;
    dismissToast();
    if (action?.type === 'restore-note') {
      await restoreNote(action.noteId);
    }
  }, [dismissToast, restoreNote]);

  const deleteNotePermanently = useCallback(
    async (id: string): Promise<void> => {
      dirtyNoteIdsRef.current.delete(id);
      commitNotes((prev) => prev.filter((n) => n.id !== id));
      if (activeNoteIdRef.current === id) {
        activeNoteIdRef.current = null;
        setActiveNoteId(null);
      }
      if (
        undoActionRef.current?.type === 'restore-note' &&
        undoActionRef.current.noteId === id
      ) {
        dismissToast();
      }
      await deleteNotePermanentlyDb(id);
    },
    [commitNotes, dismissToast]
  );

  const emptyTrash = useCallback(async (): Promise<void> => {
    const trashedIds = new Set(
      notesRef.current.filter((n) => n.trashedAt !== null).map((n) => n.id)
    );
    for (const id of trashedIds) {
      dirtyNoteIdsRef.current.delete(id);
    }
    commitNotes((prev) => prev.filter((n) => n.trashedAt === null));
    if (activeNoteIdRef.current && trashedIds.has(activeNoteIdRef.current)) {
      activeNoteIdRef.current = null;
      setActiveNoteId(null);
    }
    if (
      undoActionRef.current?.type === 'restore-note' &&
      trashedIds.has(undoActionRef.current.noteId)
    ) {
      dismissToast();
    }
    await emptyTrashDb();
  }, [commitNotes, dismissToast]);

  const openOrCreateWikiTarget = useCallback(
    async (title: string): Promise<Note> => {
      await flushPendingSaves();
      const normalized = title.trim().toLowerCase();
      const existing = notesRef.current.find(
        (n) => n.trashedAt === null && n.title.trim().toLowerCase() === normalized
      );
      if (existing) {
        activeNoteIdRef.current = existing.id;
        setActiveTab('notes');
        setActiveNoteId(existing.id);
        setEditorModeState(settingsRef.current.defaultEditorMode);
        return existing;
      }
      const messages = getMessages(settingsRef.current.language);
      return createNote({ title: title.trim() || messages.untitledNote, body: '' });
    },
    [createNote, flushPendingSaves]
  );

  const createNotebook = useCallback(async (name: string): Promise<Notebook | null> => {
    const trimmed = name.trim();
    if (!trimmed) return null;

    const notebook: Notebook = {
      id: generateId(),
      name: trimmed,
      createdAt: Date.now(),
    };
    setNotebooks((prev) => [...prev, notebook]);
    await saveNotebook(notebook);
    return notebook;
  }, []);

  const deleteNotebook = useCallback(
    async (id: string): Promise<void> => {
      await flushPendingSaves();
      await deleteNotebookDb(id);
      commitNotes((prev) =>
        prev.map((n) => (n.notebookId === id ? { ...n, notebookId: null } : n))
      );
      setNotebooks((prev) => prev.filter((nb) => nb.id !== id));
      setSelectedNotebookId((prev) => (prev === id ? null : prev));
    },
    [commitNotes, flushPendingSaves]
  );

  const updateSettings = useCallback(async (patch: Partial<AppSettings>): Promise<void> => {
    const next: AppSettings = {
      ...settingsRef.current,
      ...patch,
    };
    settingsRef.current = next;
    setSettings(next);
    await saveSettings(next);
  }, []);

  const updateAiConfig = useCallback(async (patch: Partial<AiConfig>): Promise<void> => {
    const next: AiConfig = {
      ...aiConfigRef.current,
      ...patch,
    };
    aiConfigRef.current = next;
    setAiConfig(next);
    await saveAiConfig(next);
  }, []);

  const importVaultJson = useCallback(
    async (
      rawJson: string
    ): Promise<{ notesAdded: number; notesUpdated: number; notebooksAdded: number }> => {
      await flushPendingSaves();
      const vault = parseVaultImport(rawJson);
      const result = await importVault(vault);
      const reloaded = await initStorage();
      notesRef.current = reloaded.notes;
      setNotes(reloaded.notes);
      setNotebooks(reloaded.notebooks);

      if (activeNoteIdRef.current) {
        const activeAfterImport = reloaded.notes.find(
          (n) => n.id === activeNoteIdRef.current
        );
        if (!activeAfterImport || activeAfterImport.trashedAt !== null) {
          activeNoteIdRef.current = null;
          setActiveNoteId(null);
        }
      }

      if (undoActionRef.current?.type === 'restore-note') {
        const undoTarget = reloaded.notes.find(
          (n) => n.id === undoActionRef.current?.noteId
        );
        if (!undoTarget || undoTarget.trashedAt === null) {
          dismissToast();
        }
      }

      return result;
    },
    [dismissToast, flushPendingSaves]
  );

  return {
    notes,
    filteredNotes,
    notebooks,
    settings,
    aiConfig,
    allTags,
    isReady,
    activeTab,
    activeNoteId,
    activeNote,
    editorMode,
    searchQuery,
    selectedNotebookId,
    selectedTag,
    toast,
    setActiveTab,
    setEditorMode,
    setSearchQuery,
    setSelectedNotebookId,
    setSelectedTag,
    openNote,
    createNote,
    updateNote,
    flushPendingSaves,
    togglePin,
    trashNote,
    restoreNote,
    deleteNotePermanently,
    emptyTrash,
    toggleChecklist,
    openOrCreateWikiTarget,
    createNotebook,
    deleteNotebook,
    updateSettings,
    updateAiConfig,
    importVaultJson,
    dismissToast,
    undoLastAction,
    showToast,
  };
}

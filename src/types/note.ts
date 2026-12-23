export type NoteColor = 'default' | 'amber' | 'sage' | 'sky' | 'rose';
export type ThemeMode = 'system' | 'light' | 'dark';
export type AppLanguage = 'vi' | 'en';
export type GeminiModelId = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite' | 'gemini-4-argon';
export type ImageExtractMode = 'smart' | 'ocr' | 'receipt' | 'checklist';
export type NoteAiAction = 'summarize' | 'tasks' | 'tags' | 'polish' | 'custom';
export type NavTab = 'notes' | 'notebooks' | 'trash';
export type EditorMode = 'write' | 'preview';
export type NoteTemplateId = 'daily' | 'checklist';

export interface Note {
  id: string;
  title: string;
  body: string;
  notebookId: string | null;
  color: NoteColor;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  trashedAt: number | null;
}

export interface Notebook {
  id: string;
  name: string;
  createdAt: number;
}

export interface AppSettings {
  theme: ThemeMode;
  defaultEditorMode: EditorMode;
  language: AppLanguage;
}

export interface AiConfig {
  apiKey: string;
  model: GeminiModelId;
}

export interface ExtractedNoteDraft {
  title: string;
  body: string;
  tags: string[];
}

export interface ChecklistItem {
  lineIndex: number;
  checked: boolean;
  text: string;
}

export interface ChecklistSummary {
  total: number;
  completed: number;
  items: ChecklistItem[];
}

export interface VaultExportV1 {
  schemaVersion: 1;
  exportedAt: string;
  app: 'folio';
  notes: Note[];
  notebooks: Notebook[];
}

export interface NoteFilterOptions {
  tab: NavTab;
  query: string;
  notebookId: string | null;
  tag: string | null;
}

export interface ToastState {
  id: number;
  message: string;
  undoLabel?: string;
}

export interface CreateNoteInitial {
  title?: string;
  body?: string;
  notebookId?: string | null;
  template?: NoteTemplateId;
}

export interface UseNotesAppResult {
  notes: Note[];
  filteredNotes: Note[];
  notebooks: Notebook[];
  settings: AppSettings;
  aiConfig: AiConfig;
  allTags: Array<{ tag: string; count: number }>;
  isReady: boolean;
  activeTab: NavTab;
  activeNoteId: string | null;
  activeNote: Note | null;
  editorMode: EditorMode;
  searchQuery: string;
  selectedNotebookId: string | null;
  selectedTag: string | null;
  toast: ToastState | null;
  setActiveTab: (tab: NavTab) => void;
  setEditorMode: (mode: EditorMode) => Promise<void>;
  setSearchQuery: (query: string) => void;
  setSelectedNotebookId: (id: string | null) => void;
  setSelectedTag: (tag: string | null) => void;
  openNote: (id: string | null) => Promise<void>;
  createNote: (initial?: CreateNoteInitial) => Promise<Note>;
  updateNote: (id: string, patch: Partial<Pick<Note, 'title' | 'body' | 'notebookId' | 'color'>>) => void;
  flushPendingSaves: () => Promise<void>;
  togglePin: (id: string) => Promise<void>;
  trashNote: (id: string) => Promise<void>;
  restoreNote: (id: string) => Promise<void>;
  deleteNotePermanently: (id: string) => Promise<void>;
  emptyTrash: () => Promise<void>;
  toggleChecklist: (id: string, lineIndex: number) => Promise<void>;
  openOrCreateWikiTarget: (title: string) => Promise<Note>;
  createNotebook: (name: string) => Promise<Notebook | null>;
  deleteNotebook: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  updateAiConfig: (patch: Partial<AiConfig>) => Promise<void>;
  importVaultJson: (rawJson: string) => Promise<{ notesAdded: number; notesUpdated: number; notebooksAdded: number }>;
  dismissToast: () => void;
  undoLastAction: () => Promise<void>;
  showToast: (message: string) => void;
}

export interface TopBarProps {
  onOpenSettings: () => void;
}

export interface BottomNavProps {
  activeTab: NavTab;
  trashCount: number;
  onSelectTab: (tab: NavTab) => void;
}

export interface FilterBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  notebooks: Notebook[];
  selectedNotebookId: string | null;
  onSelectNotebook: (id: string | null) => void;
  tags: Array<{ tag: string; count: number }>;
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
}

export interface NoteCardProps {
  note: Note;
  notebookName: string | null;
  isTrash: boolean;
  onOpen: (id: string) => void;
  onRestore: (id: string) => void;
  onDeleteForever: (id: string) => void;
}

export interface NoteListProps {
  notes: Note[];
  notebooks: Notebook[];
  isTrash: boolean;
  hasActiveFilter: boolean;
  onOpenNote: (id: string) => void;
  onRestoreNote: (id: string) => void;
  onDeleteNoteForever: (id: string) => void;
  onEmptyTrash: () => void;
  onCreateNote: () => void;
}

export interface NotebookSheetProps {
  notebooks: Notebook[];
  notes: Note[];
  selectedNotebookId: string | null;
  onSelectNotebook: (id: string | null) => void;
  onCreateNotebook: (name: string) => Promise<Notebook | null>;
  onDeleteNotebook: (id: string) => Promise<void>;
}

export interface SettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  aiConfig: AiConfig;
  notes: Note[];
  notebooks: Notebook[];
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onUpdateAiConfig: (patch: Partial<AiConfig>) => Promise<void>;
  onImportVaultJson: (rawJson: string) => Promise<{ notesAdded: number; notesUpdated: number; notebooksAdded: number }>;
  onNotify: (message: string) => void;
}

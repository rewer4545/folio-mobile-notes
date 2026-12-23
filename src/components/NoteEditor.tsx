import {
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  Check,
  CheckSquare,
  Download,
  Link2,
  ListTodo,
  MoreHorizontal,
  Pin,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { applyTemplate, formatNoteAsMarkdown } from '../lib/markdown';
import { downloadTextFile } from '../lib/platform';
import type {
  AiConfig,
  EditorMode,
  Note,
  Notebook,
  NoteColor,
  NoteTemplateId,
} from '../types/note';
import { AiAssistSheet } from './AiAssistSheet';
import { BacklinksPanel } from './BacklinksPanel';
import { ChecklistPreview } from './ChecklistPreview';
import { ImageToNoteSheet } from './ImageToNoteSheet';
import { WikiLinkPicker } from './WikiLinkPicker';

export interface NoteEditorProps {
  note: Note;
  allNotes: Note[];
  notebooks: Notebook[];
  editorMode: EditorMode;
  aiConfig?: AiConfig;
  onChangeMode: (mode: EditorMode) => Promise<void>;
  onBack: () => Promise<void>;
  onUpdateNote: (
    id: string,
    patch: Partial<Pick<Note, 'title' | 'body' | 'notebookId' | 'color'>>
  ) => void;
  onFlushSaves: () => Promise<void>;
  onTogglePin: (id: string) => Promise<void>;
  onTrashNote: (id: string) => Promise<void>;
  onToggleChecklist: (id: string, lineIndex: number) => Promise<void>;
  onOpenWikiTarget: (title: string) => Promise<void>;
  onOpenNote: (id: string) => Promise<void>;
  onOpenSettings?: () => void;
  onNotify: (message: string) => void;
}

const NOTE_COLORS: NoteColor[] = ['default', 'amber', 'sage', 'sky', 'rose'];

function sanitizeFileName(title: string): string {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${cleaned || 'untitled-note'}.md`;
}

const DEFAULT_AI_CONFIG: AiConfig = {
  apiKey: '',
  model: 'gemini-4-hydrogen',
};

export function NoteEditor({
  note,
  allNotes,
  notebooks,
  editorMode,
  aiConfig = DEFAULT_AI_CONFIG,
  onChangeMode,
  onBack,
  onUpdateNote,
  onFlushSaves,
  onTogglePin,
  onTrashNote,
  onToggleChecklist,
  onOpenWikiTarget,
  onOpenNote,
  onOpenSettings,
  onNotify,
}: NoteEditorProps) {
  const { language, t } = useI18n();
  const [moreOpen, setMoreOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingCursorRef = useRef<number | null>(null);
  const pickerTriggerRangeRef = useRef<{ start: number; end: number } | null>(
    null
  );

  useLayoutEffect(() => {
    if (pendingCursorRef.current === null || editorMode !== 'write') return;
    const el = textareaRef.current;
    if (!el) return;
    const pos = Math.min(pendingCursorRef.current, el.value.length);
    pendingCursorRef.current = null;
    el.focus();
    el.setSelectionRange(pos, pos);
  }, [note.body, editorMode]);

  const handleBodyChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const nextBody = e.target.value;
    const cursor = e.target.selectionStart ?? nextBody.length;

    if (
      nextBody.length > note.body.length &&
      cursor >= 2 &&
      nextBody.slice(cursor - 2, cursor) === '[[' &&
      (cursor < 3 || nextBody[cursor - 3] !== '[')
    ) {
      pickerTriggerRangeRef.current = { start: cursor - 2, end: cursor };
      setPickerOpen(true);
    }

    onUpdateNote(note.id, { body: nextBody });
  };

  const handleAddTask = () => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart ?? note.body.length : note.body.length;
    const end = el ? el.selectionEnd ?? start : start;
    const before = note.body.slice(0, start);
    const after = note.body.slice(end);
    const prefix = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
    const insertion = `${prefix}- [ ] `;
    const nextBody = before + insertion + after;
    pendingCursorRef.current = before.length + insertion.length;
    onUpdateNote(note.id, { body: nextBody });
  };

  const handleOpenLinkPickerFromToolbar = () => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart ?? note.body.length : note.body.length;
    const end = el ? el.selectionEnd ?? start : start;
    pickerTriggerRangeRef.current = { start, end };
    setPickerOpen(true);
  };

  const handleSelectWikiTitle = (targetTitle: string) => {
    const range = pickerTriggerRangeRef.current ?? {
      start: note.body.length,
      end: note.body.length,
    };
    const start = Math.max(0, Math.min(range.start, note.body.length));
    const end = Math.max(start, Math.min(range.end, note.body.length));
    const insertion = `[[${targetTitle}]]`;
    const nextBody =
      note.body.slice(0, start) + insertion + note.body.slice(end);
    pendingCursorRef.current = start + insertion.length;
    pickerTriggerRangeRef.current = null;
    setPickerOpen(false);
    onUpdateNote(note.id, { body: nextBody });
  };

  const handleClosePicker = () => {
    pickerTriggerRangeRef.current = null;
    setPickerOpen(false);
  };

  const handleApplyTemplate = (template: NoteTemplateId) => {
    const tpl = applyTemplate(template, new Date(), language);
    const nextTitle = note.title.trim() ? note.title : tpl.title;
    const nextBody = note.body.trim()
      ? `${note.body.trimEnd()}\n\n${tpl.body}`
      : tpl.body;
    onUpdateNote(note.id, { title: nextTitle, body: nextBody });
  };

  const handleExportMarkdown = async () => {
    await onFlushSaves();
    const notebookName =
      notebooks.find((nb) => nb.id === note.notebookId)?.name ?? null;
    const content = formatNoteAsMarkdown(note, notebookName, language);
    const result = downloadTextFile(
      sanitizeFileName(note.title),
      content,
      'text/markdown;charset=utf-8'
    );
    if (result.kind === 'native-ok') {
      onNotify(t.exportedMdNative(result.path));
    } else if (result.kind === 'native-error') {
      onNotify(t.exportFailed(result.message));
    } else {
      onNotify(t.exportedMdToast);
    }
  };

  return (
    <section
      className="editor-view"
      data-testid="editor-view"
      aria-label={t.editorAria}
    >
      <div className="editor-topbar">
        <div className="editor-topbar-group">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            data-testid="editor-back-btn"
            aria-label={t.backToNotes}
            onClick={() => void onBack()}
            style={{ padding: '0 10px' }}
          >
            <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.back}</span>
          </button>
        </div>

        <div className="editor-topbar-group">
          <div
            className="segmented-toggle"
            role="group"
            aria-label={t.editorModeGroup}
          >
            <button
              type="button"
              className="segmented-btn"
              data-testid="mode-write-btn"
              aria-pressed={editorMode === 'write'}
              onClick={() => void onChangeMode('write')}
            >
              {t.writeMode}
            </button>
            <button
              type="button"
              className="segmented-btn"
              data-testid="mode-preview-btn"
              aria-pressed={editorMode === 'preview'}
              onClick={() => void onChangeMode('preview')}
            >
              {t.previewMode}
            </button>
          </div>

          <button
            type="button"
            className="icon-btn"
            data-testid="editor-pin-btn"
            aria-label={note.pinned ? t.unpinNote : t.pinNote}
            aria-pressed={note.pinned}
            onClick={() => void onTogglePin(note.id)}
            style={
              note.pinned
                ? {
                    backgroundColor: 'var(--note-amber-bg)',
                    color: 'var(--color-accent-text)',
                    borderColor: 'var(--color-accent)',
                  }
                : undefined
            }
          >
            <Pin size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="icon-btn"
            data-testid="editor-more-btn"
            aria-label={t.moreActions}
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((prev) => !prev)}
          >
            <MoreHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {moreOpen ? (
        <div className="editor-more-panel" aria-label={t.noteOptions}>
          <div className="editor-more-row">
            <label htmlFor="editor-notebook-select" className="field-label">
              {t.notebookLabel}
            </label>
            <select
              id="editor-notebook-select"
              className="select-input"
              data-testid="editor-notebook-select"
              value={note.notebookId ?? ''}
              onChange={(e) =>
                onUpdateNote(note.id, {
                  notebookId: e.target.value || null,
                })
              }
            >
              <option value="">{t.noNotebook}</option>
              {notebooks.map((nb) => (
                <option key={nb.id} value={nb.id}>
                  {nb.name}
                </option>
              ))}
            </select>
          </div>

          <div className="editor-more-row">
            <span className="field-label">{t.cardColorLabel}</span>
            <div className="color-swatches" role="group" aria-label={t.noteColorGroup}>
              {NOTE_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className="color-swatch"
                  data-color={color}
                  data-testid={`editor-color-${color}`}
                  aria-label={t.colorName(color)}
                  aria-pressed={note.color === color}
                  onClick={() => onUpdateNote(note.id, { color })}
                >
                  {note.color === color ? (
                    <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                  ) : null}
                </button>
              ))}
            </div>
          </div>

          <div className="editor-more-row">
            <button
              type="button"
              className="btn btn-sm"
              data-testid="editor-export-md-btn"
              onClick={() => void handleExportMarkdown()}
            >
              <Download size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.exportMd}</span>
            </button>
            <button
              type="button"
              className="btn btn-destructive btn-sm"
              data-testid="editor-trash-btn"
              onClick={() => void onTrashNote(note.id)}
            >
              <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.moveToTrash}</span>
            </button>
          </div>
        </div>
      ) : null}

      {editorMode === 'write' ? (
        <>
          <div
            className="editor-toolbar"
            role="toolbar"
            aria-label={t.formattingToolbar}
          >
            <button
              type="button"
              className="toolbar-btn"
              data-testid="toolbar-add-task-btn"
              onClick={handleAddTask}
            >
              <CheckSquare size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.addTaskBtn}</span>
            </button>
            <button
              type="button"
              className="toolbar-btn"
              data-testid="toolbar-add-wikilink-btn"
              onClick={handleOpenLinkPickerFromToolbar}
            >
              <Link2 size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.addLinkBtn}</span>
            </button>
            <button
              type="button"
              className="toolbar-btn toolbar-btn--ai"
              data-testid="toolbar-ai-btn"
              onClick={() => setAiOpen(true)}
            >
              <Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.aiToolbarBtn}</span>
            </button>
            <button
              type="button"
              className="toolbar-btn toolbar-btn--ai"
              data-testid="toolbar-image-btn"
              onClick={() => setImageOpen(true)}
            >
              <Camera size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.imageToolbarBtn}</span>
            </button>
            <button
              type="button"
              className="toolbar-btn"
              data-testid="toolbar-template-daily-btn"
              onClick={() => handleApplyTemplate('daily')}
            >
              <CalendarDays size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.dailyLogBtn}</span>
            </button>
            <button
              type="button"
              className="toolbar-btn"
              data-testid="toolbar-template-checklist-btn"
              onClick={() => handleApplyTemplate('checklist')}
            >
              <ListTodo size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.checklistBtn}</span>
            </button>
          </div>

          <div className="editor-surface">
            <input
              type="text"
              className="editor-title-input"
              data-testid="editor-title-input"
              aria-label={t.noteTitleAria}
              placeholder={t.noteTitlePlaceholder}
              value={note.title}
              onChange={(e) => onUpdateNote(note.id, { title: e.target.value })}
            />
            <textarea
              ref={textareaRef}
              className="editor-body-input"
              data-testid="editor-body-input"
              aria-label={t.noteBodyAria}
              placeholder={t.noteBodyPlaceholder}
              value={note.body}
              onChange={handleBodyChange}
            />
          </div>
        </>
      ) : (
        <div className="editor-surface">
          <h2
            className="preview-heading"
            style={{ fontSize: '1.5rem', margin: 0 }}
          >
            {note.title.trim() || t.untitledNote}
          </h2>
          <ChecklistPreview
            body={note.body}
            onToggleChecklist={(lineIndex) =>
              void onToggleChecklist(note.id, lineIndex)
            }
            onOpenWikiTarget={(target) => void onOpenWikiTarget(target)}
          />
        </div>
      )}

      <BacklinksPanel
        note={note}
        allNotes={allNotes}
        onOpenWikiTarget={(target) => void onOpenWikiTarget(target)}
        onOpenNote={(id) => void onOpenNote(id)}
      />

      <WikiLinkPicker
        isOpen={pickerOpen}
        notes={allNotes}
        currentNoteId={note.id}
        onSelectTitle={handleSelectWikiTitle}
        onClose={handleClosePicker}
      />

      <AiAssistSheet
        isOpen={aiOpen}
        noteTitle={note.title}
        noteBody={note.body}
        aiConfig={aiConfig}
        onClose={() => setAiOpen(false)}
        onOpenSettings={() => onOpenSettings?.()}
        onApplyAppend={(text) => {
          const nextBody = note.body.trim()
            ? `${note.body.trimEnd()}\n\n${text}`
            : text;
          onUpdateNote(note.id, { body: nextBody });
          onNotify(t.aiAppliedToast);
        }}
        onApplyReplace={(text) => {
          onUpdateNote(note.id, { body: text });
          onNotify(t.aiAppliedToast);
        }}
      />

      <ImageToNoteSheet
        isOpen={imageOpen}
        mode="append"
        aiConfig={aiConfig}
        onClose={() => setImageOpen(false)}
        onOpenSettings={() => onOpenSettings?.()}
        onExtracted={(extractedTitle, extractedBody) => {
          const nextTitle = note.title.trim() ? note.title : extractedTitle;
          const nextBody = note.body.trim()
            ? `${note.body.trimEnd()}\n\n${extractedBody}`
            : extractedBody;
          onUpdateNote(note.id, { title: nextTitle, body: nextBody });
          onNotify(t.imageNoteAppendedToast);
        }}
      />
    </section>
  );
}

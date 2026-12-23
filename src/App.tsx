import { useEffect, useState } from 'react';
import { Camera, Plus } from 'lucide-react';
import { BottomNav } from './components/BottomNav';
import { FilterBar } from './components/FilterBar';
import { ImageToNoteSheet } from './components/ImageToNoteSheet';
import { NoteEditor } from './components/NoteEditor';
import { NoteList } from './components/NoteList';
import { NotebookSheet } from './components/NotebookSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { useNotesApp } from './hooks/useNotesApp';
import { getMessages, LanguageContext } from './lib/i18n';

export default function App() {
  const app = useNotesApp();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [imageSheetOpen, setImageSheetOpen] = useState(false);
  const t = getMessages(app.settings.language);

  const trashCount = app.notes.filter((n) => n.trashedAt !== null).length;
  const hasActiveFilter = Boolean(
    app.searchQuery.trim() || app.selectedNotebookId || app.selectedTag
  );

  const handleCreateBlankNote = async () => {
    await app.createNote(
      app.selectedNotebookId
        ? { notebookId: app.selectedNotebookId }
        : undefined
    );
    await app.setEditorMode('write');
  };

  const handleBackFromEditor = async () => {
    await app.flushPendingSaves();
    await app.openNote(null);
  };

  useEffect(() => {
    window.__folioHandleBack = () => {
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (imageSheetOpen) {
        setImageSheetOpen(false);
        return true;
      }
      if (document.querySelector('[role="dialog"]')) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return true;
      }
      if (app.activeNote) {
        void app.flushPendingSaves().then(() => app.openNote(null));
        return true;
      }
      if (app.activeTab !== 'notes') {
        app.setActiveTab('notes');
        return true;
      }
      return false;
    };
    return () => {
      delete window.__folioHandleBack;
    };
  }, [app, settingsOpen, imageSheetOpen]);

  return (
    <LanguageContext.Provider value={app.settings.language}>
    <div className="app-shell">
      <TopBar onOpenSettings={() => setSettingsOpen(true)} />

      {!app.isReady ? (
        <main className="app-main">
          <div className="empty-state">
            <p className="empty-state-desc">{t.openingVault}</p>
          </div>
        </main>
      ) : app.activeNote ? (
        <main className="app-main app-main--editor">
          <NoteEditor
            key={app.activeNote.id}
            note={app.activeNote}
            allNotes={app.notes}
            notebooks={app.notebooks}
            editorMode={app.editorMode}
            aiConfig={app.aiConfig}
            onChangeMode={app.setEditorMode}
            onBack={handleBackFromEditor}
            onUpdateNote={app.updateNote}
            onFlushSaves={app.flushPendingSaves}
            onTogglePin={app.togglePin}
            onTrashNote={app.trashNote}
            onToggleChecklist={app.toggleChecklist}
            onOpenWikiTarget={async (target) => {
              await app.openOrCreateWikiTarget(target);
            }}
            onOpenNote={app.openNote}
            onOpenSettings={() => setSettingsOpen(true)}
            onNotify={app.showToast}
          />
        </main>
      ) : (
        <>
          <main className="app-main">
            {app.activeTab === 'notes' ? (
              <>
                <FilterBar
                  query={app.searchQuery}
                  onQueryChange={app.setSearchQuery}
                  notebooks={app.notebooks}
                  selectedNotebookId={app.selectedNotebookId}
                  onSelectNotebook={app.setSelectedNotebookId}
                  tags={app.allTags}
                  selectedTag={app.selectedTag}
                  onSelectTag={app.setSelectedTag}
                />
                <NoteList
                  notes={app.filteredNotes}
                  notebooks={app.notebooks}
                  isTrash={false}
                  hasActiveFilter={hasActiveFilter}
                  onOpenNote={(id) => void app.openNote(id)}
                  onRestoreNote={(id) => void app.restoreNote(id)}
                  onDeleteNoteForever={(id) => void app.deleteNotePermanently(id)}
                  onEmptyTrash={() => void app.emptyTrash()}
                  onCreateNote={() => void handleCreateBlankNote()}
                />
              </>
            ) : null}

            {app.activeTab === 'notebooks' ? (
              <NotebookSheet
                notebooks={app.notebooks}
                notes={app.notes}
                selectedNotebookId={app.selectedNotebookId}
                onSelectNotebook={(id) => {
                  app.setSelectedNotebookId(id);
                  app.setActiveTab('notes');
                }}
                onCreateNotebook={app.createNotebook}
                onDeleteNotebook={app.deleteNotebook}
              />
            ) : null}

            {app.activeTab === 'trash' ? (
              <NoteList
                notes={app.filteredNotes}
                notebooks={app.notebooks}
                isTrash={true}
                hasActiveFilter={false}
                onOpenNote={(id) => void app.openNote(id)}
                onRestoreNote={(id) => void app.restoreNote(id)}
                onDeleteNoteForever={(id) => void app.deleteNotePermanently(id)}
                onEmptyTrash={() => void app.emptyTrash()}
                onCreateNote={() => void handleCreateBlankNote()}
              />
            ) : null}
          </main>

          {app.activeTab === 'notes' || app.activeTab === 'notebooks' ? (
            <div className="fab-group">
              <button
                type="button"
                className="fab-scan-image"
                data-testid="scan-image-btn"
                aria-label={t.scanImageFabAria}
                onClick={() => setImageSheetOpen(true)}
              >
                <Camera size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="fab-new-note"
                data-testid="new-note-btn"
                aria-label={t.newNote}
                onClick={() => void handleCreateBlankNote()}
              >
                <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>{t.newNote}</span>
              </button>
            </div>
          ) : null}

          <BottomNav
            activeTab={app.activeTab}
            trashCount={trashCount}
            onSelectTab={app.setActiveTab}
          />
        </>
      )}

      <SettingsSheet
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={app.settings}
        aiConfig={app.aiConfig}
        notes={app.notes}
        notebooks={app.notebooks}
        onUpdateSettings={app.updateSettings}
        onUpdateAiConfig={app.updateAiConfig}
        onImportVaultJson={app.importVaultJson}
        onNotify={app.showToast}
      />

      <ImageToNoteSheet
        isOpen={imageSheetOpen}
        mode="create"
        aiConfig={app.aiConfig}
        onClose={() => setImageSheetOpen(false)}
        onOpenSettings={() => setSettingsOpen(true)}
        onExtracted={async (title, body) => {
          await app.createNote({
            title,
            body,
            notebookId: app.selectedNotebookId,
          });
          app.showToast(t.imageNoteCreatedToast);
        }}
      />

      <Toast
        toast={app.toast}
        onDismiss={app.dismissToast}
        onUndo={() => void app.undoLastAction()}
      />
    </div>
    </LanguageContext.Provider>
  );
}

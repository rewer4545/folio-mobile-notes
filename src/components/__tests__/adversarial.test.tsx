import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNotesApp } from '../../hooks/useNotesApp';
import { initStorage, resetStorageForTests } from '../../storage/db';
import type { Note, VaultExportV1 } from '../../types/note';
import { ChecklistPreview } from '../ChecklistPreview';
import { NoteCard } from '../NoteCard';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Adversarial XSS & rendering edge cases', () => {
  it('renders XSS payloads and javascript: links as inert text with zero scripts or dangerous links', () => {
    const xssTitle = '<script>window.__xss=1</script><img src=x onerror=alert(1)>';
    const xssBody = [
      '# <script>alert(1)</script>',
      '[Click me](javascript:alert(1))',
      '[[<img src=x onerror=alert(2)>]]',
      '- [ ] <svg onload=alert(3)> #tag',
      'https://example.com/' + 'x'.repeat(200),
    ].join('\n');

    const note: Note = {
      id: 'xss-1',
      title: xssTitle,
      body: xssBody,
      notebookId: null,
      color: 'default',
      pinned: false,
      createdAt: 1000,
      updatedAt: 2000,
      trashedAt: null,
    };

    const { container } = render(
      <div>
        <NoteCard
          note={note}
          notebookName={null}
          isTrash={false}
          onOpen={vi.fn()}
          onRestore={vi.fn()}
          onDeleteForever={vi.fn()}
        />
        <ChecklistPreview
          body={xssBody}
          onToggleChecklist={vi.fn()}
          onOpenWikiTarget={vi.fn()}
        />
      </div>
    );

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg[onload]')).toBeNull();
    const anchors = Array.from(container.querySelectorAll('a'));
    expect(anchors.some((a) => a.getAttribute('href')?.startsWith('javascript:'))).toBe(
      false
    );
    expect(screen.getByText(xssTitle)).toBeInTheDocument();
  });

  it('keeps mismatched nested fences (~~~ inside ```) inside code blocks in ChecklistPreview', () => {
    const body = [
      '```markdown',
      '~~~',
      '- [ ] Leaked task',
      '#leaked-tag',
      '[[Leaked Link]]',
      '~~~',
      '```',
    ].join('\n');

    const { container } = render(
      <ChecklistPreview
        body={body}
        onToggleChecklist={vi.fn()}
        onOpenWikiTarget={vi.fn()}
      />
    );

    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(0);
    expect(container.querySelectorAll('.wikilink-pill')).toHaveLength(0);
    expect(container.querySelectorAll('.inline-tag')).toHaveLength(0);
    expect(container.querySelector('pre code')?.textContent).toContain('- [ ] Leaked task');
  });
});

describe('Adversarial rapid edit concurrency, flush races & state invariants', () => {
  beforeEach(async () => {
    await resetStorageForTests();
  });

  it('persists rapid edits across immediate toggleChecklist, openNote(null), and visibilitychange before 250ms debounce', async () => {
    const { result } = renderHook(() => useNotesApp());
    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });

    let noteId = '';
    await act(async () => {
      const created = await result.current.createNote({
        title: 'Race Probe',
        body: '- [ ] First',
      });
      noteId = created.id;
    });

    // Rapid body edit followed immediately by toggleChecklist before 250ms debounce fires
    await act(async () => {
      result.current.updateNote(noteId, {
        body: '- [ ] First\n- [ ] Second',
      });
      await result.current.toggleChecklist(noteId, 1);
    });

    let reloaded = await initStorage();
    expect(reloaded.notes.find((n) => n.id === noteId)?.body).toBe(
      '- [ ] First\n- [x] Second'
    );

    // Rapid body edit followed immediately by visibilitychange(hidden)
    await act(async () => {
      result.current.updateNote(noteId, {
        title: 'Flushed On Hide',
        body: '- [ ] First\n- [x] Second\nSaved on hide',
      });
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'hidden',
      });
      fireEvent(document, new Event('visibilitychange'));
    });

    await waitFor(async () => {
      const check = await initStorage();
      expect(check.notes.find((n) => n.id === noteId)?.title).toBe('Flushed On Hide');
    });

    // Rapid body edit followed immediately by openNote(null)
    await act(async () => {
      result.current.updateNote(noteId, {
        body: 'Latest before Back #ephemeral',
      });
      await result.current.openNote(null);
    });

    reloaded = await initStorage();
    expect(reloaded.notes.find((n) => n.id === noteId)?.body).toBe(
      'Latest before Back #ephemeral'
    );
    expect(result.current.activeNoteId).toBeNull();

    // Selecting #ephemeral then trashing that note resets selectedTag
    act(() => {
      result.current.setSelectedTag('ephemeral');
    });
    expect(result.current.selectedTag).toBe('ephemeral');
    await act(async () => {
      await result.current.trashNote(noteId);
    });
    await waitFor(() => {
      expect(result.current.selectedTag).toBeNull();
    });

    // Rapid edit on another active note followed immediately by pagehide
    const welcomeId = reloaded.notes.find((n) => n.id === 'note-welcome')?.id;
    if (welcomeId) {
      await act(async () => {
        result.current.updateNote(welcomeId, { title: 'Flushed On Pagehide' });
        fireEvent(window, new Event('pagehide'));
      });
      await waitFor(async () => {
        const check = await initStorage();
        expect(check.notes.find((n) => n.id === welcomeId)?.title).toBe(
          'Flushed On Pagehide'
        );
      });
    }
  });

  it('closes active editor if vault import trashes the currently open note', async () => {
    const { result } = renderHook(() => useNotesApp());
    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });

    let openId = '';
    await act(async () => {
      const created = await result.current.createNote({
        title: 'Currently Open',
        body: 'Active body',
      });
      openId = created.id;
    });
    expect(result.current.activeNoteId).toBe(openId);

    const vault: VaultExportV1 = {
      schemaVersion: 1,
      exportedAt: '2026-12-23T09:00:00.000Z',
      app: 'folio',
      notebooks: [],
      notes: [
        {
          id: openId,
          title: 'Currently Open',
          body: 'Active body',
          notebookId: null,
          color: 'default',
          pinned: false,
          createdAt: 1000,
          updatedAt: 2000,
          trashedAt: 9999,
        },
      ],
    };

    await act(async () => {
      await result.current.importVaultJson(JSON.stringify(vault));
    });

    expect(result.current.activeNoteId).toBeNull();
  });
});

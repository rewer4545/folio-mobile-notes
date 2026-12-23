import type {
  AppLanguage,
  ChecklistItem,
  ChecklistSummary,
  Note,
  NoteColor,
  NoteTemplateId,
  VaultExportV1,
} from '../types/note';

const FENCE_OPEN_RE = /^\s*(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE_RE = /^\s*(`{3,}|~{3,})\s*$/;
const CHECKLIST_LINE_RE = /^(\s*[-*]\s+\[)([ xX])(\])(?:\s+(.*)|\s*)$/;
const TAG_RE = /(?:^|[\s(])#(\p{L}[\p{L}\p{N}_-]*)/gu;
const VALID_COLORS = new Set<NoteColor>(['default', 'amber', 'sage', 'sky', 'rose']);

interface FenceState {
  char: '`' | '~';
  length: number;
}

function stepFenceState(
  line: string,
  currentFence: FenceState | null
): { nextFence: FenceState | null; isFenceDelimiter: boolean } {
  if (currentFence === null) {
    const openMatch = FENCE_OPEN_RE.exec(line);
    if (!openMatch) {
      return { nextFence: null, isFenceDelimiter: false };
    }
    const seq = openMatch[1];
    const info = openMatch[2];
    if (seq[0] === '`' && info.includes('`')) {
      return { nextFence: null, isFenceDelimiter: false };
    }
    return {
      nextFence: { char: seq[0] as '`' | '~', length: seq.length },
      isFenceDelimiter: true,
    };
  }

  const closeMatch = FENCE_CLOSE_RE.exec(line);
  if (closeMatch) {
    const seq = closeMatch[1];
    if (seq[0] === currentFence.char && seq.length >= currentFence.length) {
      return { nextFence: null, isFenceDelimiter: true };
    }
  }
  return { nextFence: currentFence, isFenceDelimiter: false };
}

function isInsideFence(lines: string[], targetIndex: number): boolean {
  let fence: FenceState | null = null;
  for (let i = 0; i <= targetIndex && i < lines.length; i++) {
    const { nextFence, isFenceDelimiter } = stepFenceState(lines[i], fence);
    if (i === targetIndex) {
      return fence !== null || isFenceDelimiter;
    }
    fence = nextFence;
  }
  return false;
}

function getNonFencedLines(body: string): string[] {
  const lines = body.split(/\r?\n/);
  const result: string[] = [];
  let fence: FenceState | null = null;

  for (const line of lines) {
    const { nextFence, isFenceDelimiter } = stepFenceState(line, fence);
    fence = nextFence;
    if (isFenceDelimiter || fence !== null) {
      continue;
    }
    result.push(line);
  }
  return result;
}

export function extractTags(body: string): string[] {
  if (!body) return [];
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const line of getNonFencedLines(body)) {
    const cleaned = line.replace(/`[^`]*`/g, ' ');
    TAG_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = TAG_RE.exec(cleaned)) !== null) {
      const normalized = match[1].toLowerCase();
      if (!seen.has(normalized)) {
        seen.add(normalized);
        tags.push(normalized);
      }
    }
  }

  return tags;
}

export function extractWikiLinks(body: string): string[] {
  if (!body) return [];
  const seen = new Set<string>();
  const links: string[] = [];

  for (const line of getNonFencedLines(body)) {
    const cleaned = line.replace(/`[^`]*`/g, ' ');
    const len = cleaned.length;
    let i = 0;

    while (i < len) {
      let startIdx = cleaned.indexOf('[[', i);
      if (startIdx === -1) break;

      let pos = startIdx + 2;
      let bracketDepth = 0;
      let matched = false;

      while (pos < len) {
        const ch = cleaned[pos];
        if (ch === '[') {
          if (cleaned[pos + 1] === '[') {
            // Restart from inner '[[' in O(n) without backtracking
            startIdx = pos;
            pos += 2;
            bracketDepth = 0;
            continue;
          }
          bracketDepth += 1;
          pos += 1;
        } else if (ch === ']') {
          if (bracketDepth > 0) {
            bracketDepth -= 1;
            pos += 1;
          } else if (cleaned[pos + 1] === ']') {
            const target = cleaned.slice(startIdx + 2, pos).trim();
            if (target) {
              const key = target.toLowerCase();
              if (!seen.has(key)) {
                seen.add(key);
                links.push(target);
              }
            }
            i = pos + 2;
            matched = true;
            break;
          } else {
            pos += 1;
          }
        } else {
          pos += 1;
        }
      }

      if (!matched) {
        break;
      }
    }
  }

  return links;
}

export function parseChecklist(body: string): ChecklistSummary {
  if (!body) {
    return { total: 0, completed: 0, items: [] };
  }

  const lines = body.split(/\r?\n/);
  const items: ChecklistItem[] = [];
  let fence: FenceState | null = null;
  let completed = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const { nextFence, isFenceDelimiter } = stepFenceState(line, fence);
    fence = nextFence;
    if (isFenceDelimiter || fence !== null) continue;

    const match = CHECKLIST_LINE_RE.exec(line);
    if (match) {
      const checked = match[2].toLowerCase() === 'x';
      const text = (match[4] ?? '').trim();
      if (checked) {
        completed += 1;
      }
      items.push({
        lineIndex: i,
        checked,
        text,
      });
    }
  }

  return {
    total: items.length,
    completed,
    items,
  };
}

export function toggleChecklistItem(body: string, lineIndex: number): string {
  if (!body || !Number.isInteger(lineIndex) || lineIndex < 0) {
    return body;
  }

  const parts = body.split(/(\r?\n)/);
  const lineCount = Math.ceil(parts.length / 2);
  if (lineIndex >= lineCount) {
    return body;
  }

  const plainLines: string[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    plainLines.push(parts[i]);
  }

  if (isInsideFence(plainLines, lineIndex)) {
    return body;
  }

  const partIdx = lineIndex * 2;
  const line = parts[partIdx];
  const match = CHECKLIST_LINE_RE.exec(line);
  if (!match) {
    return body;
  }

  const isChecked = match[2].toLowerCase() === 'x';
  const nextMark = isChecked ? ' ' : 'x';
  parts[partIdx] = line.replace(
    /^(\s*[-*]\s+\[)([ xX])(\])/,
    `$1${nextMark}$3`
  );

  return parts.join('');
}

export function applyTemplate(
  template: NoteTemplateId,
  now: Date = new Date(),
  language: AppLanguage = 'vi'
): { title: string; body: string } {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const dateStr = `${year}-${month}-${day}`;

  if (language === 'en') {
    if (template === 'daily') {
      return {
        title: `Daily Log — ${dateStr}`,
        body: [
          '## Top Priorities',
          '- [ ] First priority',
          '- [ ] Second priority',
          '',
          '## Field Notes',
          '',
          '#daily',
        ].join('\n'),
      };
    }

    return {
      title: `Checklist — ${dateStr}`,
      body: [
        '## Tasks',
        '- [ ] Task 1',
        '- [ ] Task 2',
        '- [ ] Task 3',
        '',
        '#checklist',
      ].join('\n'),
    };
  }

  if (template === 'daily') {
    return {
      title: `Nhật ký ngày — ${dateStr}`,
      body: [
        '## Ưu tiên hàng đầu',
        '- [ ] Ưu tiên 1',
        '- [ ] Ưu tiên 2',
        '',
        '## Ghi chú nhanh',
        '',
        '#nhatky',
      ].join('\n'),
    };
  }

  return {
    title: `Danh sách việc — ${dateStr}`,
    body: [
      '## Công việc',
      '- [ ] Công việc 1',
      '- [ ] Công việc 2',
      '- [ ] Công việc 3',
      '',
      '#danhsach',
    ].join('\n'),
  };
}

export function formatNoteAsMarkdown(
  note: Note,
  notebookName?: string | null,
  language: AppLanguage = 'vi'
): string {
  const untitled = language === 'en' ? 'Untitled Note' : 'Ghi chú chưa đặt tên';
  const notebookLabel = language === 'en' ? 'Notebook' : 'Sổ tay';
  const updatedLabel = language === 'en' ? 'Updated' : 'Cập nhật';
  const heading = `# ${note.title.trim() || untitled}`;
  const metaLines: string[] = [];
  if (notebookName && notebookName.trim()) {
    metaLines.push(`${notebookLabel}: ${notebookName.trim()}`);
  }
  metaLines.push(`${updatedLabel}: ${new Date(note.updatedAt).toISOString()}`);

  const sections = [heading, metaLines.join('  \n')];
  if (note.body.trim().length > 0) {
    sections.push(note.body);
  }
  return `${sections.join('\n\n')}\n`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseVaultImport(rawJson: string): VaultExportV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid vault file: malformed JSON.');
  }

  if (!isPlainRecord(parsed)) {
    throw new Error('Invalid vault file: expected a JSON object.');
  }
  if (parsed.schemaVersion !== 1) {
    throw new Error('Invalid vault file: unsupported or missing schemaVersion (expected 1).');
  }
  if (parsed.app !== 'folio') {
    throw new Error('Invalid vault file: app must be "folio".');
  }
  if (typeof parsed.exportedAt !== 'string' || !parsed.exportedAt.trim()) {
    throw new Error('Invalid vault file: exportedAt must be a non-empty string.');
  }
  if (!Array.isArray(parsed.notes) || !Array.isArray(parsed.notebooks)) {
    throw new Error('Invalid vault file: notes and notebooks must be arrays.');
  }

  const notebooks = parsed.notebooks.map((entry, idx) => {
    if (!isPlainRecord(entry)) {
      throw new Error(`Invalid notebook at index ${idx}: expected an object.`);
    }
    if (typeof entry.id !== 'string' || !entry.id.trim()) {
      throw new Error(`Invalid notebook at index ${idx}: missing id.`);
    }
    if (typeof entry.name !== 'string' || !entry.name.trim()) {
      throw new Error(`Invalid notebook at index ${idx}: missing name.`);
    }
    if (typeof entry.createdAt !== 'number' || !Number.isFinite(entry.createdAt)) {
      throw new Error(`Invalid notebook at index ${idx}: invalid createdAt.`);
    }
    return {
      id: entry.id,
      name: entry.name.trim(),
      createdAt: entry.createdAt,
    };
  });

  const notes: Note[] = parsed.notes.map((entry, idx) => {
    if (!isPlainRecord(entry)) {
      throw new Error(`Invalid note at index ${idx}: expected an object.`);
    }
    if (typeof entry.id !== 'string' || !entry.id.trim()) {
      throw new Error(`Invalid note at index ${idx}: missing id.`);
    }
    if (typeof entry.title !== 'string') {
      throw new Error(`Invalid note at index ${idx}: title must be a string.`);
    }
    if (typeof entry.body !== 'string') {
      throw new Error(`Invalid note at index ${idx}: body must be a string.`);
    }
    if (entry.notebookId !== null && typeof entry.notebookId !== 'string') {
      throw new Error(`Invalid note at index ${idx}: notebookId must be a string or null.`);
    }
    if (typeof entry.color !== 'string' || !VALID_COLORS.has(entry.color as NoteColor)) {
      throw new Error(`Invalid note at index ${idx}: invalid color.`);
    }
    if (typeof entry.pinned !== 'boolean') {
      throw new Error(`Invalid note at index ${idx}: pinned must be a boolean.`);
    }
    if (typeof entry.createdAt !== 'number' || !Number.isFinite(entry.createdAt)) {
      throw new Error(`Invalid note at index ${idx}: invalid createdAt.`);
    }
    if (typeof entry.updatedAt !== 'number' || !Number.isFinite(entry.updatedAt)) {
      throw new Error(`Invalid note at index ${idx}: invalid updatedAt.`);
    }
    if (
      entry.trashedAt !== null &&
      (typeof entry.trashedAt !== 'number' || !Number.isFinite(entry.trashedAt))
    ) {
      throw new Error(`Invalid note at index ${idx}: invalid trashedAt.`);
    }

    return {
      id: entry.id,
      title: entry.title,
      body: entry.body,
      notebookId: entry.notebookId,
      color: entry.color as NoteColor,
      pinned: entry.pinned,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      trashedAt: entry.trashedAt,
    };
  });

  return {
    schemaVersion: 1,
    exportedAt: parsed.exportedAt,
    app: 'folio',
    notes,
    notebooks,
  };
}

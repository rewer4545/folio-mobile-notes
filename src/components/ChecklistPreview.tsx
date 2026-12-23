import type { ReactNode } from 'react';
import { useI18n } from '../lib/i18n';

export interface ChecklistPreviewProps {
  body: string;
  onToggleChecklist: (lineIndex: number) => void;
  onOpenWikiTarget: (title: string) => void;
}

const OPEN_FENCE_RE = /^\s*(`{3,}|~{3,})(.*)$/;
const CLOSE_FENCE_RE = /^\s*(`{3,}|~{3,})\s*$/;
const CHECKLIST_LINE_RE = /^(\s*[-*]\s+\[)([ xX])(\])(?:\s+(.*)|\s*)$/;
const HEADING_RE = /^(#{1,3})\s+(.+)$/;
const BULLET_RE = /^\s*[-*]\s+(.+)$/;
const INLINE_CODE_RE = /`([^`]+)`/g;
const TAG_RE = /(^|[\s(])#(\p{L}[\p{L}\p{N}_-]*)/gu;

interface FenceInfo {
  char: '`' | '~';
  length: number;
}

function parseOpeningFence(line: string): FenceInfo | null {
  const match = OPEN_FENCE_RE.exec(line);
  if (!match) return null;
  const token = match[1];
  const info = match[2];
  const char = token[0] as '`' | '~';
  if (char === '`' && info.includes('`')) {
    return null;
  }
  return { char, length: token.length };
}

function isClosingFence(line: string, open: FenceInfo): boolean {
  const match = CLOSE_FENCE_RE.exec(line);
  if (!match) return false;
  const token = match[1];
  return token[0] === open.char && token.length >= open.length;
}

function renderTextWithTags(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  TAG_RE.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TAG_RE.exec(text)) !== null) {
    const lead = match[1];
    const tag = match[2];
    const matchStart = match.index;
    const tagStart = matchStart + lead.length;

    if (tagStart > lastIndex) {
      nodes.push(text.slice(lastIndex, tagStart));
    }
    nodes.push(
      <span key={`${keyPrefix}-tag-${tagStart}`} className="inline-tag">
        #{tag}
      </span>
    );
    lastIndex = matchStart + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function renderSegmentWithoutCode(
  text: string,
  keyPrefix: string,
  onOpenWikiTarget: (title: string) => void
): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastEmitted = 0;
  let i = 0;

  while (i < text.length) {
    const openIdx = text.indexOf('[[', i);
    if (openIdx === -1) break;

    let start = openIdx;
    let j = start + 2;
    let bracketDepth = 0;
    let matchedEnd = -1;

    while (j < text.length) {
      const ch = text[j];
      if (ch === '\n' || ch === '\r') {
        j += 1;
        break;
      }
      if (ch === '[') {
        if (text[j + 1] === '[') {
          // Restart candidate cleanly at inner `[[` in linear time.
          start = j;
          j += 2;
          bracketDepth = 0;
          continue;
        }
        bracketDepth += 1;
        j += 1;
        continue;
      }
      if (ch === ']') {
        if (bracketDepth > 0) {
          bracketDepth -= 1;
          j += 1;
          continue;
        }
        if (text[j + 1] === ']') {
          matchedEnd = j + 2;
          break;
        }
      }
      j += 1;
    }

    if (matchedEnd !== -1) {
      const target = text.slice(start + 2, matchedEnd - 2).trim();
      if (target) {
        if (start > lastEmitted) {
          nodes.push(
            ...renderTextWithTags(
              text.slice(lastEmitted, start),
              `${keyPrefix}-pre-${start}`
            )
          );
        }
        nodes.push(
          <button
            key={`${keyPrefix}-wiki-${start}`}
            type="button"
            className="wikilink-pill"
            onClick={() => onOpenWikiTarget(target)}
          >
            {target}
          </button>
        );
        lastEmitted = matchedEnd;
      }
      i = matchedEnd;
    } else {
      i = j;
    }
  }

  if (lastEmitted < text.length) {
    nodes.push(
      ...renderTextWithTags(text.slice(lastEmitted), `${keyPrefix}-tail`)
    );
  }

  return nodes;
}

function renderInline(
  text: string,
  keyPrefix: string,
  onOpenWikiTarget: (title: string) => void
): ReactNode[] {
  if (!text) return [];
  const nodes: ReactNode[] = [];
  INLINE_CODE_RE.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = INLINE_CODE_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        ...renderSegmentWithoutCode(
          text.slice(lastIndex, match.index),
          `${keyPrefix}-seg-${lastIndex}`,
          onOpenWikiTarget
        )
      );
    }
    nodes.push(
      <code
        key={`${keyPrefix}-code-${match.index}`}
        className="inline-tag"
        style={{ color: 'var(--color-fg)' }}
      >
        {match[1]}
      </code>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(
      ...renderSegmentWithoutCode(
        text.slice(lastIndex),
        `${keyPrefix}-end`,
        onOpenWikiTarget
      )
    );
  }

  return nodes;
}

export function ChecklistPreview({
  body,
  onToggleChecklist,
  onOpenWikiTarget,
}: ChecklistPreviewProps) {
  const { t } = useI18n();
  if (!body.trim()) {
    return (
      <div className="editor-preview" data-testid="editor-preview">
        <p className="preview-paragraph" style={{ color: 'var(--color-fg-muted)' }}>
          {t.nothingToPreview}
        </p>
      </div>
    );
  }

  const lines = body.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    const openFence = parseOpeningFence(line);
    if (openFence) {
      const startLine = i;
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !isClosingFence(lines[i], openFence)) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && isClosingFence(lines[i], openFence)) {
        i += 1;
      }
      blocks.push(
        <pre key={`code-${startLine}`} className="preview-code">
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    const checklistMatch = CHECKLIST_LINE_RE.exec(line);
    if (checklistMatch) {
      const lineIndex = i;
      const isChecked = checklistMatch[2].toLowerCase() === 'x';
      const itemText = (checklistMatch[4] ?? '').trim();
      const inputId = `preview-checkbox-${lineIndex}`;

      blocks.push(
        <div key={`check-${lineIndex}`} className="checklist-row">
          <input
            id={inputId}
            type="checkbox"
            className="checklist-checkbox"
            data-testid={`preview-checkbox-${lineIndex}`}
            checked={isChecked}
            onChange={() => onToggleChecklist(lineIndex)}
            aria-label={itemText || t.taskAria(lineIndex + 1)}
          />
          <label
            htmlFor={inputId}
            className={
              isChecked ? 'checklist-label checklist-label--done' : 'checklist-label'
            }
          >
            {itemText
              ? renderInline(itemText, `check-${lineIndex}`, onOpenWikiTarget)
              : t.untitledTask}
          </label>
        </div>
      );
      i += 1;
      continue;
    }

    const headingMatch = HEADING_RE.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const content = renderInline(headingText, `h-${i}`, onOpenWikiTarget);
      if (level === 1) {
        blocks.push(
          <h2 key={`h-${i}`} className="preview-heading" style={{ fontSize: '1.375rem' }}>
            {content}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3 key={`h-${i}`} className="preview-heading" style={{ fontSize: '1.15rem' }}>
            {content}
          </h3>
        );
      } else {
        blocks.push(
          <h4 key={`h-${i}`} className="preview-heading" style={{ fontSize: '1rem' }}>
            {content}
          </h4>
        );
      }
      i += 1;
      continue;
    }

    const bulletMatch = BULLET_RE.exec(line);
    if (bulletMatch) {
      const startLine = i;
      const items: ReactNode[] = [];
      while (i < lines.length) {
        if (parseOpeningFence(lines[i]) || CHECKLIST_LINE_RE.test(lines[i])) break;
        const m = BULLET_RE.exec(lines[i]);
        if (!m) break;
        items.push(
          <li key={`li-${i}`}>
            {renderInline(m[1], `li-${i}`, onOpenWikiTarget)}
          </li>
        );
        i += 1;
      }
      blocks.push(
        <ul
          key={`ul-${startLine}`}
          style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '4px' }}
        >
          {items}
        </ul>
      );
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="preview-paragraph">
        {renderInline(line, `p-${i}`, onOpenWikiTarget)}
      </p>
    );
    i += 1;
  }

  return (
    <div className="editor-preview" data-testid="editor-preview">
      {blocks}
    </div>
  );
}

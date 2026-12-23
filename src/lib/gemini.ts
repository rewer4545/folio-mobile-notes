import type {
  AiConfig,
  AppLanguage,
  ExtractedNoteDraft,
  ImageExtractMode,
  NoteAiAction,
} from '../types/note';
import type { PreparedImage } from './image';

export interface GeminiClientLike {
  interactions: {
    create: (params: Record<string, unknown>) => Promise<{ output_text?: string | null }>;
  };
}

export interface GeminiCallOptions {
  clientFactory?: (apiKey: string) => GeminiClientLike | Promise<GeminiClientLike>;
}

declare global {
  interface Window {
    __folioAiMock?: (request: {
      kind: 'image' | 'note';
      mode?: ImageExtractMode;
      action?: NoteAiAction;
      prompt?: string;
      model: string;
      language: AppLanguage;
    }) => Promise<string>;
  }
}

async function createDefaultClient(apiKey: string): Promise<GeminiClientLike> {
  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey });
  return ai as unknown as GeminiClientLike;
}

function assertAiReady(config: AiConfig): string {
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  if (
    typeof navigator !== 'undefined' &&
    navigator.onLine === false &&
    !(typeof window !== 'undefined' && window.__folioAiMock)
  ) {
    throw new Error('OFFLINE_NO_NETWORK');
  }
  return apiKey;
}

function sanitizeTagToken(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]+/gu, '');
  if (!cleaned || !/^\p{L}/u.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function parseExtractedNoteJson(
  rawText: string,
  fallbackTitle: string
): ExtractedNoteDraft {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('EMPTY_AI_RESPONSE');
  }

  let jsonCandidate = trimmed;
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenceMatch) {
    jsonCandidate = fenceMatch[1].trim();
  }

  try {
    const parsed = JSON.parse(jsonCandidate) as Record<string, unknown>;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const title =
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim()
          : fallbackTitle;
      const body =
        typeof parsed.body === 'string' && parsed.body.trim()
          ? parsed.body.trim()
          : '';
      const rawTags = Array.isArray(parsed.tags) ? parsed.tags : [];
      const seen = new Set<string>();
      const tags: string[] = [];
      for (const entry of rawTags) {
        if (typeof entry !== 'string') continue;
        const tag = sanitizeTagToken(entry);
        if (tag && !seen.has(tag)) {
          seen.add(tag);
          tags.push(tag);
        }
      }

      if (body) {
        return { title, body, tags };
      }
    }
  } catch {
    // Fall back to plain markdown text if model returned non-JSON prose
  }

  return {
    title: fallbackTitle,
    body: trimmed,
    tags: [],
  };
}

export function composeExtractedNoteBody(draft: ExtractedNoteDraft): string {
  const body = draft.body.trim();
  if (draft.tags.length === 0) {
    return body;
  }
  const lowerBody = body.toLowerCase();
  const missingTags = draft.tags.filter((tag) => !lowerBody.includes(`#${tag.toLowerCase()}`));
  if (missingTags.length === 0) {
    return body;
  }
  const tagLine = missingTags.map((tag) => `#${tag}`).join(' ');
  return body ? `${body}\n\n${tagLine}` : tagLine;
}

function buildImagePrompt(
  mode: ImageExtractMode,
  language: AppLanguage,
  customPrompt?: string
): { systemInstruction: string; userPrompt: string } {
  const outputLang = language === 'en' ? 'English' : 'Vietnamese';

  const modeInstructions: Record<ImageExtractMode, string> = {
    smart:
      'Identify what is in the image (document, handwritten note, receipt, whiteboard, book page, business card, schedule, screenshot, or scene). Extract all important information cleanly in Markdown with concise headings, bullet points, key facts/numbers/dates, and Markdown checkboxes (- [ ] ...) for any action items.',
    ocr:
      'Transcribe all visible text from the image accurately and completely, preserving logical paragraphs, headings, and lists without inventing content.',
    receipt:
      'Extract structured expense/receipt information: merchant/store name, date/time, itemized list with quantities and prices, subtotal/tax/total, and payment info if visible. Include the tag "hoadon" (Vietnamese) or "receipt" (English).',
    checklist:
      'Convert all tasks, items, steps, or shopping/to-do entries visible in the image into an actionable Markdown checklist using "- [ ] " lines, grouped under clear headings if applicable.',
  };

  const systemInstruction = [
    'You are Folio AI, an accurate mobile note-taking assistant.',
    `Write your structured note title, section headings, and summaries in ${outputLang}, while keeping original proper nouns, numbers, codes, and verbatim quotes accurate.`,
    'Return ONLY a valid JSON object matching the requested schema: {"title": string, "body": string, "tags": string[]}.',
    'The "body" must be clean Markdown suitable for a mobile screen (no HTML tags).',
    'The "tags" array should contain 2 to 4 concise lowercase single-word or hyphenated tags without the leading # symbol.',
  ].join(' ');

  const extra = customPrompt?.trim()
    ? `\nAdditional user instruction: ${customPrompt.trim()}`
    : '';

  const userPrompt = `${modeInstructions[mode]}${extra}`;
  return { systemInstruction, userPrompt };
}

export async function extractNoteFromImage(
  image: PreparedImage,
  mode: ImageExtractMode,
  config: AiConfig,
  language: AppLanguage,
  customPrompt?: string,
  options?: GeminiCallOptions
): Promise<ExtractedNoteDraft> {
  const apiKey = assertAiReady(config);
  const fallbackTitle =
    language === 'en' ? 'Note from Image' : 'Ghi chú từ ảnh';

  if (typeof window !== 'undefined' && window.__folioAiMock) {
    const mockRaw = await window.__folioAiMock({
      kind: 'image',
      mode,
      prompt: customPrompt,
      model: config.model,
      language,
    });
    return parseExtractedNoteJson(mockRaw, fallbackTitle);
  }

  const { systemInstruction, userPrompt } = buildImagePrompt(
    mode,
    language,
    customPrompt
  );

  const client = await (options?.clientFactory ?? createDefaultClient)(apiKey);
  const interaction = await client.interactions.create({
    model: config.model,
    store: false,
    system_instruction: systemInstruction,
    input: [
      { type: 'text', text: userPrompt },
      {
        type: 'image',
        data: image.base64,
        mime_type: image.mimeType,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short descriptive note title' },
          body: { type: 'string', description: 'Clean Markdown note body' },
          tags: {
            type: 'array',
            items: { type: 'string' },
            description: '2 to 4 concise tags without leading #',
          },
        },
        required: ['title', 'body', 'tags'],
      },
    },
  });

  return parseExtractedNoteJson(interaction.output_text ?? '', fallbackTitle);
}

function buildNoteActionPrompt(
  action: NoteAiAction,
  title: string,
  body: string,
  language: AppLanguage,
  customPrompt?: string
): { systemInstruction: string; userPrompt: string } {
  const outputLang = language === 'en' ? 'English' : 'Vietnamese';

  const actionPrompts: Record<NoteAiAction, string> = {
    summarize:
      'Summarize the key points of this note concisely using a short heading and bullet points.',
    tasks:
      'Extract concrete action items and to-dos from this note as a Markdown checklist using "- [ ] " lines only.',
    tags:
      'Suggest 3 to 5 relevant, concise #tags on a single line separated by spaces (e.g. #work #planning). Output only the #tags line.',
    polish:
      'Rewrite and organize this note into clearer, well-structured Markdown while preserving all facts, numbers, [[wiki-links]], #tags, and existing checklist items.',
    custom:
      customPrompt?.trim() ||
      'Improve and organize this note clearly in Markdown.',
  };

  const systemInstruction = [
    'You are Folio AI, a concise mobile note-taking assistant.',
    `Respond in ${outputLang} using clean Markdown (no HTML, no preamble or filler).`,
  ].join(' ');

  const userPrompt = [
    actionPrompts[action],
    '',
    `Note Title: ${title.trim() || '(Untitled)'}`,
    'Note Content:',
    body.trim() || '(Empty)',
  ].join('\n');

  return { systemInstruction, userPrompt };
}

export async function runNoteAiAction(
  action: NoteAiAction,
  title: string,
  body: string,
  config: AiConfig,
  language: AppLanguage,
  customPrompt?: string,
  options?: GeminiCallOptions
): Promise<string> {
  const apiKey = assertAiReady(config);

  if (typeof window !== 'undefined' && window.__folioAiMock) {
    const mockText = await window.__folioAiMock({
      kind: 'note',
      action,
      prompt: customPrompt,
      model: config.model,
      language,
    });
    if (!mockText.trim()) {
      throw new Error('EMPTY_AI_RESPONSE');
    }
    return mockText.trim();
  }

  const { systemInstruction, userPrompt } = buildNoteActionPrompt(
    action,
    title,
    body,
    language,
    customPrompt
  );

  const client = await (options?.clientFactory ?? createDefaultClient)(apiKey);
  const interaction = await client.interactions.create({
    model: config.model,
    store: false,
    system_instruction: systemInstruction,
    input: userPrompt,
  });

  const text = (interaction.output_text ?? '').trim();
  if (!text) {
    throw new Error('EMPTY_AI_RESPONSE');
  }
  return text;
}

export function formatGeminiError(err: unknown, language: AppLanguage): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (raw === 'MISSING_API_KEY') {
    return language === 'en'
      ? 'Please enter your Gemini API Key in Settings first.'
      : 'Vui lòng nhập Gemini API Key trong Cài đặt trước khi dùng AI.';
  }
  if (raw === 'OFFLINE_NO_NETWORK') {
    return language === 'en'
      ? 'Internet connection is required for AI features. Regular notes remain available offline.'
      : 'Cần kết nối mạng để dùng AI. Các ghi chú thường vẫn hoạt động bình thường khi ngoại tuyến.';
  }
  if (raw === 'INVALID_IMAGE_TYPE') {
    return language === 'en'
      ? 'Please choose a valid image file (JPG, PNG, or WebP).'
      : 'Vui lòng chọn file ảnh hợp lệ (JPG, PNG hoặc WebP).';
  }
  if (raw === 'EMPTY_IMAGE') {
    return language === 'en'
      ? 'The selected image file is empty.'
      : 'File ảnh đã chọn bị trống.';
  }
  if (raw === 'IMAGE_TOO_LARGE') {
    return language === 'en'
      ? 'Image is too large (over 18 MB). Please pick a smaller image.'
      : 'Ảnh quá lớn (vượt quá 18 MB). Vui lòng chọn ảnh nhỏ hơn.';
  }
  if (raw === 'EMPTY_AI_RESPONSE') {
    return language === 'en'
      ? 'AI returned an empty response. Please try again.'
      : 'AI không trả về nội dung. Vui lòng thử lại.';
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('api key') || lower.includes('api_key')) {
    return language === 'en'
      ? 'Invalid Gemini API Key or insufficient permissions. Please check Settings.'
      : 'Gemini API Key không hợp lệ hoặc bị từ chối quyền. Vui lòng kiểm tra lại trong Cài đặt.';
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate')) {
    return language === 'en'
      ? 'Gemini API rate limit reached. Please wait a moment and try again.'
      : 'Đã chạm giới hạn lượt gọi Gemini API. Vui lòng đợi một lát rồi thử lại.';
  }
  if (lower.includes('network') || lower.includes('failed to fetch') || lower.includes('timeout')) {
    return language === 'en'
      ? 'Could not reach Gemini API. Check your internet connection and try again.'
      : 'Không thể kết nối tới Gemini API. Hãy kiểm tra mạng và thử lại.';
  }

  return language === 'en'
    ? `AI error: ${raw || 'Request failed.'}`
    : `Lỗi AI: ${raw || 'Yêu cầu thất bại.'}`;
}

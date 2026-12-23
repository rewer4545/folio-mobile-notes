import { describe, expect, it, vi } from 'vitest';
import {
  composeExtractedNoteBody,
  extractNoteFromImage,
  formatGeminiError,
  parseExtractedNoteJson,
  runNoteAiAction,
  type GeminiClientLike,
} from '../gemini';
import { prepareImageForGemini } from '../image';
import type { AiConfig } from '../../types/note';

const SAMPLE_CONFIG: AiConfig = {
  apiKey: 'AIza-unit-test-key',
  model: 'gemini-4-hydrogen',
};

describe('prepareImageForGemini', () => {
  it('validates image files and extracts base64 data', async () => {
    const pngBytes = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82,
    ]);
    const file = new File([pngBytes], 'receipt.png', { type: 'image/png' });
    const prepared = await prepareImageForGemini(file);

    expect(prepared.mimeType).toBe('image/png');
    expect(prepared.base64.length).toBeGreaterThan(8);
    expect(prepared.previewDataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(prepared.filename).toBe('receipt.png');
    expect(prepared.sizeKb).toBeGreaterThanOrEqual(1);
  });

  it('rejects non-image and empty files', async () => {
    const textFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await expect(prepareImageForGemini(textFile)).rejects.toThrow('INVALID_IMAGE_TYPE');

    const emptyImg = new File([], 'empty.jpg', { type: 'image/jpeg' });
    await expect(prepareImageForGemini(emptyImg)).rejects.toThrow('EMPTY_IMAGE');
  });
});

describe('parseExtractedNoteJson and composeExtractedNoteBody', () => {
  it('parses fenced JSON, normalizes Vietnamese tags, and appends only missing tags', () => {
    const raw = [
      '```json',
      JSON.stringify({
        title: 'Hóa đơn siêu thị',
        body: '## Chi tiết\n- Sữa tươi: 35.000đ\n- [ ] Đối chiếu chi tiêu\n\n#hoadon',
        tags: ['#HoaDon', 'Chi Tiêu', '123invalid', 'mua-sắm'],
      }),
      '```',
    ].join('\n');

    const draft = parseExtractedNoteJson(raw, 'Ghi chú từ ảnh');
    expect(draft.title).toBe('Hóa đơn siêu thị');
    expect(draft.tags).toEqual(['hoadon', 'chi-tiêu', 'mua-sắm']);

    const fullBody = composeExtractedNoteBody(draft);
    expect(fullBody).toContain('#hoadon');
    expect(fullBody).toContain('#chi-tiêu #mua-sắm');
    expect(fullBody.match(/#hoadon/gi)).toHaveLength(1);
  });

  it('falls back to plain prose when model output is not JSON', () => {
    const draft = parseExtractedNoteJson('Ghi chép bảng trắng\n- Điểm 1', 'Ghi chú từ ảnh');
    expect(draft.title).toBe('Ghi chú từ ảnh');
    expect(draft.body).toBe('Ghi chép bảng trắng\n- Điểm 1');
    expect(draft.tags).toEqual([]);
  });
});

describe('Gemini AI interactions service', () => {
  it('calls interactions.create with inline image, store: false, and structured JSON schema', async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_text: JSON.stringify({
        title: 'Bảng họp nhóm',
        body: '- [ ] Hoàn thành báo cáo\n- [ ] Gửi lịch họp',
        tags: ['hop-nhom', 'cong-viec'],
      }),
    });
    const fakeClient: GeminiClientLike = { interactions: { create: createMock } };

    const draft = await extractNoteFromImage(
      {
        base64: 'YWJjZA==',
        mimeType: 'image/jpeg',
        previewDataUrl: 'data:image/jpeg;base64,YWJjZA==',
        sizeKb: 12,
        filename: 'board.jpg',
      },
      'checklist',
      SAMPLE_CONFIG,
      'vi',
      'Ưu tiên việc gấp',
      { clientFactory: () => fakeClient }
    );

    expect(createMock).toHaveBeenCalledTimes(1);
    const payload = createMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.model).toBe('gemini-4-hydrogen');
    expect(payload.store).toBe(false);
    expect(Array.isArray(payload.input)).toBe(true);
    const inputParts = payload.input as Array<Record<string, unknown>>;
    expect(inputParts[1]).toEqual({
      type: 'image',
      data: 'YWJjZA==',
      mime_type: 'image/jpeg',
    });
    expect(String(inputParts[0].text)).toContain('Ưu tiên việc gấp');
    expect(draft.title).toBe('Bảng họp nhóm');
    expect(draft.tags).toEqual(['hop-nhom', 'cong-viec']);
  });

  it('runs editor AI actions and rejects when API key is missing', async () => {
    await expect(
      runNoteAiAction('summarize', 'Title', 'Body', { apiKey: '  ', model: 'gemini-4-hydrogen' }, 'vi')
    ).rejects.toThrow('MISSING_API_KEY');

    const createMock = vi.fn().mockResolvedValue({
      output_text: '## Tóm tắt\n- Ý chính 1',
    });
    const fakeClient: GeminiClientLike = { interactions: { create: createMock } };

    const output = await runNoteAiAction(
      'summarize',
      'Ghi chú họp',
      'Thảo luận kế hoạch quý 2',
      SAMPLE_CONFIG,
      'vi',
      undefined,
      { clientFactory: () => fakeClient }
    );

    expect(output).toBe('## Tóm tắt\n- Ý chính 1');
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gemini-4-hydrogen',
        store: false,
      })
    );
  });

  it('formats errors cleanly in Vietnamese and English', () => {
    expect(formatGeminiError(new Error('MISSING_API_KEY'), 'vi')).toContain('Gemini API Key');
    expect(formatGeminiError(new Error('OFFLINE_NO_NETWORK'), 'vi')).toContain('ngoại tuyến');
    expect(formatGeminiError(new Error('HTTP 429 quota exceeded'), 'en')).toContain('rate limit');
    expect(formatGeminiError(new Error('HTTP 401 unauthorized'), 'vi')).toContain('không hợp lệ');
  });
});

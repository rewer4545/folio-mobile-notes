export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface PreparedImage {
  base64: string;
  mimeType: SupportedImageMime;
  previewDataUrl: string;
  sizeKb: number;
  filename: string;
}

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;
const MAX_RAW_BYTES = 18 * 1024 * 1024;

function normalizeMime(rawType: string, filename: string): SupportedImageMime {
  const lower = rawType.toLowerCase();
  if (lower === 'image/png') return 'image/png';
  if (lower === 'image/webp') return 'image/webp';
  if (lower === 'image/jpeg' || lower === 'image/jpg') return 'image/jpeg';
  if (/\.png$/i.test(filename)) return 'image/png';
  if (/\.webp$/i.test(filename)) return 'image/webp';
  return 'image/jpeg';
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image data.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function splitDataUrl(dataUrl: string, fallbackMime: SupportedImageMime): {
  base64: string;
  mimeType: SupportedImageMime;
} {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    return { base64: dataUrl, mimeType: fallbackMime };
  }
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1);
  const mimeMatch = /^data:([^;]+);base64/i.exec(header);
  const mimeType = mimeMatch
    ? normalizeMime(mimeMatch[1], '')
    : fallbackMime;
  return { base64, mimeType };
}

function compressViaCanvas(
  dataUrl: string,
  maxDimension: number,
  quality: number
): Promise<string | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }

  let testCanvas: HTMLCanvasElement | null = null;
  try {
    testCanvas = document.createElement('canvas');
    if (!testCanvas.getContext || !testCanvas.getContext('2d')) {
      return Promise.resolve(null);
    }
  } catch {
    return Promise.resolve(null);
  }

  return new Promise<string | null>((resolve) => {
    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(value);
    };

    const timer = window.setTimeout(() => finish(null), 3000);
    const img = new Image();
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (!srcW || !srcH) {
          finish(null);
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));

        const canvas = testCanvas ?? document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        finish(compressed.startsWith('data:image/') ? compressed : null);
      } catch {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = dataUrl;
  });
}

export async function prepareImageForGemini(
  file: File,
  maxDimension = 1600,
  quality = 0.85
): Promise<PreparedImage> {
  const isImage =
    file.type.toLowerCase().startsWith('image/') || IMAGE_EXT_RE.test(file.name);
  if (!isImage) {
    throw new Error('INVALID_IMAGE_TYPE');
  }
  if (file.size <= 0) {
    throw new Error('EMPTY_IMAGE');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('IMAGE_TOO_LARGE');
  }

  const rawDataUrl = await readAsDataUrl(file);
  const fallbackMime = normalizeMime(file.type, file.name);
  const compressedUrl = await compressViaCanvas(rawDataUrl, maxDimension, quality);
  const finalDataUrl =
    compressedUrl && compressedUrl.length < rawDataUrl.length
      ? compressedUrl
      : rawDataUrl;

  const { base64, mimeType } = splitDataUrl(finalDataUrl, fallbackMime);
  const approxBytes = Math.ceil((base64.length * 3) / 4);

  return {
    base64,
    mimeType,
    previewDataUrl: finalDataUrl,
    sizeKb: Math.max(1, Math.round(approxBytes / 1024)),
    filename: file.name || 'photo.jpg',
  };
}

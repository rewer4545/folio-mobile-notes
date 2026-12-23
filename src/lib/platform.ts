interface FolioAndroidBridge {
  exportFile?: (filename: string, mimeType: string, content: string) => string;
  setTheme?: (isDark: boolean) => void;
}

declare global {
  interface Window {
    FolioAndroid?: FolioAndroidBridge;
    __folioHandleBack?: () => boolean;
  }
}

export function isAndroidApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    Boolean(window.FolioAndroid) ||
    window.location.hostname === 'appassets.androidplatform.net'
  );
}

export function syncNativeTheme(isDark: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.FolioAndroid?.setTheme?.(isDark);
  } catch {
    // Ignore native bridge errors outside Android
  }
}

export type ExportFileResult =
  | { kind: 'web' }
  | { kind: 'native-ok'; path: string }
  | { kind: 'native-error'; message: string };

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): ExportFileResult {
  if (typeof window !== 'undefined' && typeof window.FolioAndroid?.exportFile === 'function') {
    const raw = window.FolioAndroid.exportFile(filename, mimeType, content) ?? '';
    if (raw.startsWith('ERROR:')) {
      return { kind: 'native-error', message: raw.slice('ERROR:'.length).trim() };
    }
    const cleanPath = raw.startsWith('OK:') ? raw.slice('OK:'.length).trim() : raw;
    return { kind: 'native-ok', path: cleanPath };
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return { kind: 'web' };
}

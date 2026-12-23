import { createContext, useContext } from 'react';
import type { AppLanguage, NoteColor } from '../types/note';

export interface Messages {
  locale: string;
  offline: string;
  settingsAndBackup: string;
  openingVault: string;
  primaryNav: string;
  navNotes: string;
  navNotebooks: string;
  navTrash: string;
  newNote: string;
  searchNotesAria: string;
  searchPlaceholder: string;
  clearSearch: string;
  clearNotebookFilter: (name: string) => string;
  filterByTag: string;
  allTags: string;
  trashEmptyTitle: string;
  noMatchingTitle: string;
  noNotesTitle: string;
  trashEmptyDesc: string;
  noMatchingDesc: string;
  noNotesDesc: string;
  trashSection: (count: number) => string;
  emptyTrash: string;
  pinnedSection: string;
  recentSection: string;
  untitledNote: string;
  emptyNote: string;
  pinnedBadge: string;
  restore: string;
  deleteForever: string;
  movedToTrash: string;
  notebooksAria: string;
  newNotebookPlaceholder: string;
  newNotebookAria: string;
  create: string;
  noNotebooksTitle: string;
  noNotebooksDesc: string;
  deleteNotebookAria: (name: string) => string;
  editorAria: string;
  backToNotes: string;
  back: string;
  editorModeGroup: string;
  writeMode: string;
  previewMode: string;
  pinNote: string;
  unpinNote: string;
  moreActions: string;
  noteOptions: string;
  notebookLabel: string;
  noNotebook: string;
  cardColorLabel: string;
  noteColorGroup: string;
  colorName: (color: NoteColor) => string;
  exportMd: string;
  moveToTrash: string;
  formattingToolbar: string;
  addTaskBtn: string;
  addLinkBtn: string;
  dailyLogBtn: string;
  checklistBtn: string;
  noteTitleAria: string;
  noteTitlePlaceholder: string;
  noteBodyAria: string;
  noteBodyPlaceholder: string;
  exportedMdToast: string;
  exportedMdNative: (path: string) => string;
  exportFailed: (reason: string) => string;
  nothingToPreview: string;
  untitledTask: string;
  taskAria: (n: number) => string;
  connectionsTitle: string;
  outgoingLinks: string;
  noOutgoingLinks: string;
  createNoteSr: string;
  referencedBy: string;
  noBacklinks: string;
  insertWikiLink: string;
  closeLinkPicker: string;
  linkPickerSearchAria: string;
  linkPickerPlaceholder: string;
  createWikiLinkOption: (title: string) => string;
  noOtherNotes: string;
  closeSettings: string;
  languageLabel: string;
  languageGroup: string;
  appearanceLabel: string;
  themeGroup: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  defaultEditorModeLabel: string;
  defaultEditorModeGroup: string;
  offlineBackupLabel: string;
  exportVaultBtn: string;
  importVaultLabel: string;
  importing: string;
  chooseBackupFile: string;
  importVaultAria: string;
  exportedVaultToast: string;
  exportedVaultNative: (path: string) => string;
  importedSummary: (notesAdded: number, notesUpdated: number, notebooksAdded: number) => string;
  invalidVaultFallback: string;
  dismissNotification: string;
  // AI & Image-to-Note
  scanImageFabAria: string;
  aiToolbarBtn: string;
  imageToolbarBtn: string;
  aiSettingsSection: string;
  aiApiKeyLabel: string;
  aiApiKeyPlaceholder: string;
  aiApiKeySaved: string;
  aiApiKeyNotSet: string;
  aiApiKeyHint: string;
  aiShowKeyAria: string;
  aiHideKeyAria: string;
  aiSaveKeyBtn: string;
  aiClearKeyBtn: string;
  aiKeySavedToast: string;
  aiKeyClearedToast: string;
  aiModelLabel: string;
  aiModelGroup: string;
  imageSheetTitle: string;
  imageSheetAppendTitle: string;
  closeImageSheet: string;
  aiMissingKeyBanner: string;
  openAiSettingsBtn: string;
  takePhotoBtn: string;
  choosePhotoBtn: string;
  imageReadyMeta: (name: string, kb: number) => string;
  extractModeLabel: string;
  modeSmart: string;
  modeOcr: string;
  modeReceipt: string;
  modeChecklist: string;
  imageCustomPromptLabel: string;
  imageCustomPromptPlaceholder: string;
  extractCreateBtn: string;
  extractAppendBtn: string;
  extractingBtn: string;
  imageNoteCreatedToast: string;
  imageNoteAppendedToast: string;
  aiAssistTitle: string;
  closeAiAssist: string;
  aiActionSummarize: string;
  aiActionTasks: string;
  aiActionTags: string;
  aiActionPolish: string;
  aiCustomPromptPlaceholder: string;
  aiRunCustomBtn: string;
  aiGenerating: string;
  aiResultLabel: string;
  aiAppendBtn: string;
  aiReplaceBtn: string;
  aiAppliedToast: string;
}

const VI_MESSAGES: Messages = {
  locale: 'vi-VN',
  offline: 'Ngoại tuyến',
  settingsAndBackup: 'Cài đặt và sao lưu',
  openingVault: 'Đang mở kho ghi chú cục bộ…',
  primaryNav: 'Điều hướng chính',
  navNotes: 'Ghi chú',
  navNotebooks: 'Sổ tay',
  navTrash: 'Thùng rác',
  newNote: 'Ghi chú mới',
  searchNotesAria: 'Tìm kiếm ghi chú',
  searchPlaceholder: 'Tìm ghi chú hoặc #thẻ...',
  clearSearch: 'Xóa tìm kiếm',
  clearNotebookFilter: (name) => `Bỏ lọc sổ tay ${name}`,
  filterByTag: 'Lọc theo thẻ',
  allTags: 'Tất cả',
  trashEmptyTitle: 'Thùng rác trống',
  noMatchingTitle: 'Không tìm thấy ghi chú',
  noNotesTitle: 'Chưa có ghi chú nào',
  trashEmptyDesc: 'Ghi chú đã chuyển vào Thùng rác sẽ hiển thị ở đây cho đến khi bạn khôi phục hoặc xóa vĩnh viễn.',
  noMatchingDesc: 'Thử từ khóa khác hoặc bỏ các bộ lọc đang bật.',
  noNotesDesc: 'Lưu ghi chú, danh sách việc cần làm và liên kết ý tưởng hoàn toàn ngoại tuyến.',
  trashSection: (count) => `Thùng rác (${count})`,
  emptyTrash: 'Dọn sạch',
  pinnedSection: 'Đã ghim',
  recentSection: 'Gần đây',
  untitledNote: 'Ghi chú chưa đặt tên',
  emptyNote: 'Ghi chú trống',
  pinnedBadge: 'Đã ghim',
  restore: 'Khôi phục',
  deleteForever: 'Xóa vĩnh viễn',
  movedToTrash: 'Đã chuyển vào Thùng rác',
  notebooksAria: 'Sổ tay',
  newNotebookPlaceholder: 'Tên sổ tay mới...',
  newNotebookAria: 'Tên sổ tay mới',
  create: 'Tạo',
  noNotebooksTitle: 'Chưa có sổ tay nào',
  noNotebooksDesc: 'Tạo một sổ tay ở trên để phân loại ghi chú của bạn.',
  deleteNotebookAria: (name) => `Xóa sổ tay ${name}`,
  editorAria: 'Trình soạn thảo ghi chú',
  backToNotes: 'Quay lại danh sách ghi chú',
  back: 'Trở lại',
  editorModeGroup: 'Chế độ soạn thảo',
  writeMode: 'Viết',
  previewMode: 'Xem',
  pinNote: 'Ghim ghi chú',
  unpinNote: 'Bỏ ghim ghi chú',
  moreActions: 'Tùy chọn khác',
  noteOptions: 'Tùy chọn ghi chú',
  notebookLabel: 'Sổ tay',
  noNotebook: 'Không thuộc sổ tay',
  cardColorLabel: 'Màu thẻ',
  noteColorGroup: 'Màu ghi chú',
  colorName: (color) => {
    switch (color) {
      case 'amber':
        return 'Màu hổ phách';
      case 'sage':
        return 'Màu xanh lá nhạt';
      case 'sky':
        return 'Màu xanh dương nhạt';
      case 'rose':
        return 'Màu hồng nhạt';
      default:
        return 'Màu mặc định';
    }
  },
  exportMd: 'Xuất .md',
  moveToTrash: 'Xóa vào thùng rác',
  formattingToolbar: 'Thanh định dạng và mẫu',
  addTaskBtn: '+ Việc',
  addLinkBtn: '[[ Liên kết',
  dailyLogBtn: 'Nhật ký ngày',
  checklistBtn: 'Danh sách',
  noteTitleAria: 'Tiêu đề ghi chú',
  noteTitlePlaceholder: 'Tiêu đề ghi chú',
  noteBodyAria: 'Nội dung ghi chú',
  noteBodyPlaceholder: 'Viết ghi chú bằng Markdown... Dùng - [ ] cho công việc, #thẻ hoặc [[liên-kết]]',
  exportedMdToast: 'Đã xuất ghi chú Markdown.',
  exportedMdNative: (path) => `Đã lưu tại ${path}`,
  exportFailed: (reason) => `Xuất file thất bại: ${reason}`,
  nothingToPreview: 'Chưa có nội dung để xem trước.',
  untitledTask: 'Công việc chưa đặt tên',
  taskAria: (n) => `Công việc ${n}`,
  connectionsTitle: 'Liên kết',
  outgoingLinks: 'Liên kết đi',
  noOutgoingLinks: 'Chưa có [[liên kết]] đi nào.',
  createNoteSr: ' (tạo ghi chú)',
  referencedBy: 'Được nhắc tới ở',
  noBacklinks: 'Chưa có ghi chú nào liên kết tới đây.',
  insertWikiLink: 'Chèn liên kết ghi chú',
  closeLinkPicker: 'Đóng hộp chọn liên kết',
  linkPickerSearchAria: 'Tìm ghi chú hoặc nhập tiêu đề mới',
  linkPickerPlaceholder: 'Tìm ghi chú hoặc nhập tiêu đề mới...',
  createWikiLinkOption: (title) => `Tạo liên kết [[${title}]]`,
  noOtherNotes: 'Chưa có ghi chú nào khác. Nhập tiêu đề ở trên để tạo liên kết mới.',
  closeSettings: 'Đóng cài đặt',
  languageLabel: 'Ngôn ngữ',
  languageGroup: 'Ngôn ngữ hiển thị',
  appearanceLabel: 'Giao diện',
  themeGroup: 'Chủ đề giao diện',
  themeSystem: 'Hệ thống',
  themeLight: 'Sáng',
  themeDark: 'Tối',
  defaultEditorModeLabel: 'Chế độ mở ghi chú mặc định',
  defaultEditorModeGroup: 'Chế độ mở ghi chú mặc định',
  offlineBackupLabel: 'Sao lưu ngoại tuyến',
  exportVaultBtn: 'Xuất bản sao lưu (.json)',
  importVaultLabel: 'Khôi phục từ sao lưu (.json)',
  importing: 'Đang nhập...',
  chooseBackupFile: 'Chọn file sao lưu .json',
  importVaultAria: 'Nhập file sao lưu JSON',
  exportedVaultToast: 'Đã xuất bản sao lưu.',
  exportedVaultNative: (path) => `Đã lưu sao lưu tại ${path}`,
  importedSummary: (notesAdded, notesUpdated, notebooksAdded) =>
    `Đã nhập ${notesAdded} ghi chú mới và cập nhật ${notesUpdated} ghi chú (${notebooksAdded} sổ tay mới).`,
  invalidVaultFallback: 'File sao lưu không hợp lệ: không thể khôi phục dữ liệu.',
  dismissNotification: 'Đóng thông báo',
  scanImageFabAria: 'Tạo ghi chú từ ảnh bằng AI',
  aiToolbarBtn: 'AI',
  imageToolbarBtn: 'Ảnh',
  aiSettingsSection: 'Trợ lý AI (Gemini)',
  aiApiKeyLabel: 'Gemini API Key (lưu cục bộ trên máy)',
  aiApiKeyPlaceholder: 'Dán khóa AIza... từ Google AI Studio',
  aiApiKeySaved: 'Đã cấu hình',
  aiApiKeyNotSet: 'Chưa cấu hình',
  aiApiKeyHint:
    'Lấy khóa miễn phí tại aistudio.google.com/apikey. Khóa chỉ lưu trên máy này và không nằm trong file sao lưu .json.',
  aiShowKeyAria: 'Hiện API Key',
  aiHideKeyAria: 'Ẩn API Key',
  aiSaveKeyBtn: 'Lưu khóa',
  aiClearKeyBtn: 'Xóa khóa',
  aiKeySavedToast: 'Đã lưu Gemini API Key.',
  aiKeyClearedToast: 'Đã xóa Gemini API Key.',
  aiModelLabel: 'Mô hình Gemini',
  aiModelGroup: 'Chọn mô hình Gemini',
  imageSheetTitle: 'Tạo ghi chú từ ảnh',
  imageSheetAppendTitle: 'Trích xuất ảnh vào ghi chú',
  closeImageSheet: 'Đóng hộp quét ảnh',
  aiMissingKeyBanner: 'Bạn chưa nhập Gemini API Key để dùng AI đọc ảnh.',
  openAiSettingsBtn: 'Mở Cài đặt AI',
  takePhotoBtn: 'Chụp ảnh',
  choosePhotoBtn: 'Chọn ảnh',
  imageReadyMeta: (name, kb) => `${name} (${kb} KB)`,
  extractModeLabel: 'Kiểu trích xuất',
  modeSmart: 'Thông minh',
  modeOcr: 'Đọc chữ OCR',
  modeReceipt: 'Hóa đơn',
  modeChecklist: 'Checklist',
  imageCustomPromptLabel: 'Yêu cầu thêm (tuỳ chọn)',
  imageCustomPromptPlaceholder: 'VD: Dịch sang tiếng Việt, chỉ lấy số điện thoại...',
  extractCreateBtn: 'Tạo ghi chú bằng AI',
  extractAppendBtn: 'Trích xuất & chèn vào ghi chú',
  extractingBtn: 'AI đang phân tích ảnh...',
  imageNoteCreatedToast: 'Đã tạo ghi chú từ ảnh.',
  imageNoteAppendedToast: 'Đã chèn nội dung từ ảnh vào ghi chú.',
  aiAssistTitle: 'Trợ lý AI',
  closeAiAssist: 'Đóng trợ lý AI',
  aiActionSummarize: 'Tóm tắt',
  aiActionTasks: 'Tạo checklist',
  aiActionTags: 'Gợi ý #thẻ',
  aiActionPolish: 'Làm gọn văn bản',
  aiCustomPromptPlaceholder: 'Hoặc nhập yêu cầu riêng cho AI...',
  aiRunCustomBtn: 'Gửi AI',
  aiGenerating: 'AI đang xử lý...',
  aiResultLabel: 'Kết quả gợi ý từ AI',
  aiAppendBtn: 'Chèn vào cuối',
  aiReplaceBtn: 'Thay nội dung',
  aiAppliedToast: 'Đã áp dụng nội dung từ AI.',
};

const EN_MESSAGES: Messages = {
  locale: 'en-US',
  offline: 'Offline',
  settingsAndBackup: 'Settings and backup',
  openingVault: 'Opening local vault…',
  primaryNav: 'Primary navigation',
  navNotes: 'Notes',
  navNotebooks: 'Notebooks',
  navTrash: 'Trash',
  newNote: 'New Note',
  searchNotesAria: 'Search notes',
  searchPlaceholder: 'Search notes or #tags...',
  clearSearch: 'Clear search',
  clearNotebookFilter: (name) => `Clear notebook filter ${name}`,
  filterByTag: 'Filter by tag',
  allTags: 'All',
  trashEmptyTitle: 'Trash is empty',
  noMatchingTitle: 'No matching notes',
  noNotesTitle: 'No notes yet',
  trashEmptyDesc: 'Notes moved to Trash appear here until you restore or delete them.',
  noMatchingDesc: 'Try another search query or clear your active filters.',
  noNotesDesc: 'Capture fieldnotes, checklists, and linked ideas completely offline.',
  trashSection: (count) => `Trash (${count})`,
  emptyTrash: 'Empty Trash',
  pinnedSection: 'Pinned',
  recentSection: 'Recent',
  untitledNote: 'Untitled Note',
  emptyNote: 'Empty note',
  pinnedBadge: 'Pinned',
  restore: 'Restore',
  deleteForever: 'Delete Forever',
  movedToTrash: 'Moved to Trash',
  notebooksAria: 'Notebooks',
  newNotebookPlaceholder: 'New notebook name...',
  newNotebookAria: 'New notebook name',
  create: 'Create',
  noNotebooksTitle: 'No notebooks yet',
  noNotebooksDesc: 'Create a notebook above to organize your fieldnotes.',
  deleteNotebookAria: (name) => `Delete notebook ${name}`,
  editorAria: 'Note editor',
  backToNotes: 'Back to notes',
  back: 'Back',
  editorModeGroup: 'Editor mode',
  writeMode: 'Write',
  previewMode: 'Preview',
  pinNote: 'Pin note',
  unpinNote: 'Unpin note',
  moreActions: 'More note actions',
  noteOptions: 'Note options',
  notebookLabel: 'Notebook',
  noNotebook: 'No Notebook',
  cardColorLabel: 'Card Color',
  noteColorGroup: 'Note color',
  colorName: (color) => `Color ${color}`,
  exportMd: 'Export .md',
  moveToTrash: 'Move to Trash',
  formattingToolbar: 'Formatting and templates',
  addTaskBtn: '+ Task',
  addLinkBtn: '[[ Link',
  dailyLogBtn: 'Daily Log',
  checklistBtn: 'Checklist',
  noteTitleAria: 'Note title',
  noteTitlePlaceholder: 'Note title',
  noteBodyAria: 'Note content',
  noteBodyPlaceholder: 'Write your note in Markdown... Use - [ ] for tasks, #tags, or [[wiki-links]]',
  exportedMdToast: 'Exported Markdown note',
  exportedMdNative: (path) => `Saved to ${path}`,
  exportFailed: (reason) => `Export failed: ${reason}`,
  nothingToPreview: 'Nothing to preview yet.',
  untitledTask: 'Untitled task',
  taskAria: (n) => `Task ${n}`,
  connectionsTitle: 'Connections',
  outgoingLinks: 'Outgoing Links',
  noOutgoingLinks: 'No outgoing [[links]] yet.',
  createNoteSr: ' (create note)',
  referencedBy: 'Referenced by',
  noBacklinks: 'No notes link here yet.',
  insertWikiLink: 'Insert Wiki-Link',
  closeLinkPicker: 'Close link picker',
  linkPickerSearchAria: 'Search notes or enter new link title',
  linkPickerPlaceholder: 'Search notes or type new title...',
  createWikiLinkOption: (title) => `Create link [[${title}]]`,
  noOtherNotes: 'No other notes yet. Type a title above to create a new link.',
  closeSettings: 'Close settings',
  languageLabel: 'Language',
  languageGroup: 'Display language',
  appearanceLabel: 'Appearance',
  themeGroup: 'Theme',
  themeSystem: 'System',
  themeLight: 'Light',
  themeDark: 'Dark',
  defaultEditorModeLabel: 'Default Editor Mode',
  defaultEditorModeGroup: 'Default editor mode',
  offlineBackupLabel: 'Offline Vault Backup',
  exportVaultBtn: 'Export Vault (.json)',
  importVaultLabel: 'Import Vault (.json)',
  importing: 'Importing...',
  chooseBackupFile: 'Choose .json backup',
  importVaultAria: 'Import vault backup JSON',
  exportedVaultToast: 'Vault backup exported.',
  exportedVaultNative: (path) => `Backup saved to ${path}`,
  importedSummary: (notesAdded, notesUpdated, notebooksAdded) =>
    `Imported ${notesAdded} new and ${notesUpdated} updated notes (${notebooksAdded} new notebooks).`,
  invalidVaultFallback: 'Invalid vault file: failed to import backup.',
  dismissNotification: 'Dismiss notification',
  scanImageFabAria: 'Create note from image with AI',
  aiToolbarBtn: 'AI',
  imageToolbarBtn: 'From Image',
  aiSettingsSection: 'AI Assistant (Gemini)',
  aiApiKeyLabel: 'Gemini API Key (stored locally on device)',
  aiApiKeyPlaceholder: 'Paste AIza... key from Google AI Studio',
  aiApiKeySaved: 'Configured',
  aiApiKeyNotSet: 'Not configured',
  aiApiKeyHint:
    'Get a free key at aistudio.google.com/apikey. Stored only on this device and excluded from .json backups.',
  aiShowKeyAria: 'Show API key',
  aiHideKeyAria: 'Hide API key',
  aiSaveKeyBtn: 'Save key',
  aiClearKeyBtn: 'Clear',
  aiKeySavedToast: 'Gemini API Key saved.',
  aiKeyClearedToast: 'Gemini API Key cleared.',
  aiModelLabel: 'Gemini Model',
  aiModelGroup: 'Select Gemini model',
  imageSheetTitle: 'Create Note from Image',
  imageSheetAppendTitle: 'Extract Image into Note',
  closeImageSheet: 'Close image scanner',
  aiMissingKeyBanner: 'Enter your Gemini API Key to extract notes from images.',
  openAiSettingsBtn: 'Open AI Settings',
  takePhotoBtn: 'Take Photo',
  choosePhotoBtn: 'Choose Image',
  imageReadyMeta: (name, kb) => `${name} (${kb} KB)`,
  extractModeLabel: 'Extraction Mode',
  modeSmart: 'Smart Note',
  modeOcr: 'Clean OCR',
  modeReceipt: 'Receipt',
  modeChecklist: 'Checklist',
  imageCustomPromptLabel: 'Extra instruction (optional)',
  imageCustomPromptPlaceholder: 'e.g. Translate to English, extract phone numbers...',
  extractCreateBtn: 'Create Note with AI',
  extractAppendBtn: 'Extract & Append to Note',
  extractingBtn: 'AI is reading image...',
  imageNoteCreatedToast: 'Created note from image.',
  imageNoteAppendedToast: 'Appended extracted content from image.',
  aiAssistTitle: 'AI Assistant',
  closeAiAssist: 'Close AI assistant',
  aiActionSummarize: 'Summarize',
  aiActionTasks: 'Extract Tasks',
  aiActionTags: 'Suggest #tags',
  aiActionPolish: 'Polish & Format',
  aiCustomPromptPlaceholder: 'Or ask AI anything about this note...',
  aiRunCustomBtn: 'Ask AI',
  aiGenerating: 'AI is working...',
  aiResultLabel: 'AI Suggestion',
  aiAppendBtn: 'Append to Note',
  aiReplaceBtn: 'Replace Body',
  aiAppliedToast: 'Applied AI suggestion.',
};

export const MESSAGES: Record<AppLanguage, Messages> = {
  vi: VI_MESSAGES,
  en: EN_MESSAGES,
};

export function getMessages(language: AppLanguage): Messages {
  return MESSAGES[language] ?? VI_MESSAGES;
}

export const LanguageContext = createContext<AppLanguage>('vi');

export function useI18n(): { language: AppLanguage; t: Messages } {
  const language = useContext(LanguageContext);
  return { language, t: getMessages(language) };
}

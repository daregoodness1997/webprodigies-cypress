export type UploadKind =
  | 'image'
  | 'pdf'
  | 'video'
  | 'audio'
  | 'text'
  | 'document'
  | 'archive'
  | 'other';

const textExtensions = [
  '.txt',
  '.md',
  '.markdown',
  '.csv',
  '.json',
  '.xml',
  '.yml',
  '.yaml',
  '.log',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.css',
  '.html',
  '.sql',
];

const archiveExtensions = ['.zip', '.rar', '.7z', '.tar', '.gz'];

export const getFileExtension = (name?: string | null) => {
  if (!name || !name.includes('.')) return '';
  return name.split('.').pop()?.toLowerCase() || '';
};

export const getUploadKind = (
  mimeType?: string | null,
  name?: string | null
): UploadKind => {
  const mime = (mimeType || '').toLowerCase();
  const extension = getFileExtension(name);

  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'heic'].includes(extension)) {
    return 'image';
  }
  if (mime === 'application/pdf' || extension === 'pdf') return 'pdf';
  if (mime.startsWith('video/') || ['mp4', 'mov', 'webm', 'avi', 'mkv'].includes(extension)) {
    return 'video';
  }
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a', 'flac'].includes(extension)) {
    return 'audio';
  }
  if (
    mime.startsWith('text/') ||
    ['application/json', 'application/xml', 'application/javascript'].includes(mime) ||
    textExtensions.includes(`.${extension}`)
  ) {
    return 'text';
  }
  if (
    mime === 'application/msword' ||
    mime ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mime === 'application/rtf' ||
    mime === 'application/vnd.oasis.opendocument.text' ||
    ['doc', 'docx', 'rtf', 'odt'].includes(extension)
  ) {
    return 'document';
  }
  if (
    ['application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed', 'application/gzip', 'application/x-tar'].includes(mime) ||
    archiveExtensions.includes(`.${extension}`)
  ) {
    return 'archive';
  }
  return 'other';
};

export const getUploadKindLabel = (kind: UploadKind, name?: string | null) => {
  switch (kind) {
    case 'image':
      return 'Image';
    case 'pdf':
      return 'PDF';
    case 'video':
      return 'Video';
    case 'audio':
      return 'Audio';
    case 'text':
      return 'Text';
    case 'document':
      return 'Document';
    case 'archive':
      return 'Archive';
    default: {
      const extension = getFileExtension(name);
      return extension ? extension.toUpperCase() : 'File';
    }
  }
};

export const formatBytes = (bytes: number) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, exponent);
  const rounded = value >= 10 || exponent === 0 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${units[exponent]}`;
};

const shortMonths = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// UTC formatting keeps server and client markup identical.
export const formatUploadDate = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${shortMonths[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
};

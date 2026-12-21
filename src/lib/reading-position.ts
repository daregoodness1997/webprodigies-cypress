export type ReadingPosition =
  | { type: 'pdf'; page: number; ratio: number }
  | { type: 'text'; ratio: number }
  | { type: 'scroll'; ratio: number };

const clampRatio = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
};

export const parseReadingPosition = (
  value: unknown
): ReadingPosition | null => {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (raw.type === 'pdf') {
    const page = Number(raw.page);
    if (!Number.isFinite(page) || page < 1) return null;
    return {
      type: 'pdf',
      page: Math.floor(page),
      ratio: clampRatio(raw.ratio),
    };
  }
  if (raw.type === 'text') {
    return { type: 'text', ratio: clampRatio(raw.ratio) };
  }
  if (raw.type === 'scroll') {
    return { type: 'scroll', ratio: clampRatio(raw.ratio) };
  }
  return null;
};

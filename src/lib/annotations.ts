export type AnnotationKind = 'highlight' | 'note';

export type AnnotationColor = 'yellow' | 'green' | 'pink' | 'blue' | 'purple';

export const ANNOTATION_COLORS: AnnotationColor[] = [
  'yellow',
  'green',
  'pink',
  'blue',
  'purple',
];

export const HIGHLIGHT_COLORS: Record<
  AnnotationColor,
  { label: string; dot: string; fill: string; pdfFill: string }
> = {
  yellow: {
    label: 'Yellow',
    dot: '#facc15',
    fill: 'rgba(250, 204, 21, 0.45)',
    pdfFill: 'rgba(250, 204, 21, 0.5)',
  },
  green: {
    label: 'Green',
    dot: '#4ade80',
    fill: 'rgba(74, 222, 128, 0.42)',
    pdfFill: 'rgba(74, 222, 128, 0.48)',
  },
  pink: {
    label: 'Pink',
    dot: '#f472b6',
    fill: 'rgba(244, 114, 182, 0.4)',
    pdfFill: 'rgba(244, 114, 182, 0.45)',
  },
  blue: {
    label: 'Blue',
    dot: '#60a5fa',
    fill: 'rgba(96, 165, 250, 0.4)',
    pdfFill: 'rgba(96, 165, 250, 0.45)',
  },
  purple: {
    label: 'Purple',
    dot: '#c084fc',
    fill: 'rgba(192, 132, 252, 0.4)',
    pdfFill: 'rgba(192, 132, 252, 0.45)',
  },
};

export const isAnnotationColor = (
  value: unknown
): value is AnnotationColor =>
  typeof value === 'string' &&
  (ANNOTATION_COLORS as string[]).includes(value);

export const getHighlightColor = (value?: string | null) =>
  HIGHLIGHT_COLORS[isAnnotationColor(value) ? value : 'yellow'];

/** Rect in percentages relative to the rendered PDF page box. */
export type PdfHighlightRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type TextHighlightAnchor = {
  start: number;
  end: number;
  prefix?: string;
  suffix?: string;
};

/** Normalised (0..1) point on a PDF page for pinned notes. */
export type AnnotationPoint = {
  x: number;
  y: number;
};

export type AnnotationAnchor = {
  rects?: PdfHighlightRect[];
  text?: TextHighlightAnchor;
  point?: AnnotationPoint;
};

export type DocumentAnnotation = {
  id: string;
  createdAt: string;
  updatedAt: string;
  workspaceId: string;
  uploadId: string;
  kind: AnnotationKind;
  color: AnnotationColor;
  page: number | null;
  quote: string | null;
  body: string | null;
  anchor: AnnotationAnchor | null;
};

export type ReaderSelection = {
  page: number | null;
  quote: string;
  anchor: AnnotationAnchor;
  /** Selection bounding box in viewport coordinates for the floating toolbar. */
  rect: { left: number; top: number; right: number; bottom: number } | null;
};

export const isTextHighlight = (
  annotation: DocumentAnnotation
): annotation is DocumentAnnotation & {
  anchor: { text: TextHighlightAnchor };
} =>
  annotation.kind === 'highlight' &&
  !!annotation.anchor?.text &&
  typeof annotation.anchor.text.start === 'number' &&
  typeof annotation.anchor.text.end === 'number' &&
  annotation.anchor.text.end > annotation.anchor.text.start;

export const isPdfHighlight = (
  annotation: DocumentAnnotation
): annotation is DocumentAnnotation & {
  anchor: { rects: PdfHighlightRect[] };
  page: number;
} =>
  annotation.kind === 'highlight' &&
  typeof annotation.page === 'number' &&
  Array.isArray(annotation.anchor?.rects) &&
  annotation.anchor!.rects!.length > 0;

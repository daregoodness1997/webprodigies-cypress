'use server';

import { validate } from 'uuid';
import { asc, eq } from 'drizzle-orm';
import db from './db';
import { documentAnnotations } from '../../../migrations/schema';
import { ensureAppSchema } from './ensure-schema';
import {
  AnnotationAnchor,
  AnnotationColor,
  AnnotationKind,
  DocumentAnnotation,
  isAnnotationColor,
} from '@/lib/annotations';

export type NewAnnotationInput = {
  id: string;
  workspaceId: string;
  uploadId: string;
  kind: AnnotationKind;
  color: AnnotationColor;
  page?: number | null;
  quote?: string | null;
  body?: string | null;
  anchor?: AnnotationAnchor | null;
};

export type AnnotationUpdateInput = {
  body?: string | null;
  color?: AnnotationColor;
};

const toIsoString = (value: unknown): string => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }
  return typeof value === 'string' ? value : '';
};

const parseAnchor = (value: unknown): AnnotationAnchor | null => {
  if (!value || typeof value !== 'object') return null;
  const anchor = value as AnnotationAnchor;
  if (anchor.rects) {
    const rects = anchor.rects
      .filter(
        (rect) =>
          rect &&
          [rect.x, rect.y, rect.w, rect.h].every(
            (entry) => typeof entry === 'number' && Number.isFinite(entry)
          )
      )
      .slice(0, 200)
      .map((rect) => ({
        x: Math.min(1, Math.max(0, rect.x)),
        y: Math.min(1, Math.max(0, rect.y)),
        w: Math.min(1, Math.max(0, rect.w)),
        h: Math.min(1, Math.max(0, rect.h)),
      }));
    return rects.length ? { rects } : null;
  }
  if (anchor.point) {
    const { x, y } = anchor.point;
    if (
      typeof x === 'number' &&
      typeof y === 'number' &&
      Number.isFinite(x) &&
      Number.isFinite(y)
    ) {
      return {
        point: {
          x: Math.min(1, Math.max(0, x)),
          y: Math.min(1, Math.max(0, y)),
        },
      };
    }
  }
  if (anchor.text) {
    const start = anchor.text.start;
    const end = anchor.text.end;
    if (
      typeof start === 'number' &&
      typeof end === 'number' &&
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      end >= start
    ) {
      const safeStart = Math.max(0, Math.floor(start));
      const safeEnd = Math.max(safeStart, Math.floor(end));
      return {
        text: {
          start: safeStart,
          end: safeEnd,
        },
      };
    }
  }
  return null;
};

const normalizeAnnotation = (row: any): DocumentAnnotation => ({
  id: row.id,
  createdAt: toIsoString(row.createdAt),
  updatedAt: toIsoString(row.updatedAt),
  workspaceId: row.workspaceId,
  uploadId: row.uploadId,
  kind: row.kind === 'note' ? 'note' : 'highlight',
  color: isAnnotationColor(row.color) ? row.color : 'yellow',
  page:
    typeof row.page === 'number' && Number.isFinite(row.page)
      ? row.page
      : null,
  quote: typeof row.quote === 'string' ? row.quote : null,
  body: typeof row.body === 'string' ? row.body : null,
  anchor: parseAnchor(row.anchor),
});

const cleanOptionalText = (
  value: unknown,
  maxLength: number
): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
};

export const getUploadAnnotations = async (uploadId: string) => {
  if (!validate(uploadId)) {
    return {
      data: [] as DocumentAnnotation[],
      error: 'Invalid file id',
    };
  }

  try {
    await ensureAppSchema();
    const rows = await db
      .select()
      .from(documentAnnotations)
      .where(eq(documentAnnotations.uploadId, uploadId))
      .orderBy(asc(documentAnnotations.createdAt));
    return { data: rows.map(normalizeAnnotation), error: null };
  } catch (error) {
    console.log('Could not load annotations', error);
    return {
      data: [] as DocumentAnnotation[],
      error: 'Could not load highlights and notes',
    };
  }
};

export const createAnnotation = async (input: NewAnnotationInput) => {
  if (
    !validate(input.id) ||
    !validate(input.workspaceId) ||
    !validate(input.uploadId)
  ) {
    return { data: null as DocumentAnnotation | null, error: 'Invalid item' };
  }
  if (input.kind !== 'highlight' && input.kind !== 'note') {
    return { data: null, error: 'Invalid annotation type' };
  }

  const color: AnnotationColor = isAnnotationColor(input.color)
    ? input.color
    : 'yellow';
  const quote = cleanOptionalText(input.quote, 4000);
  const body = cleanOptionalText(input.body, 20000);
  const anchor = input.anchor ? parseAnchor(input.anchor) : null;
  const page =
    typeof input.page === 'number' &&
    Number.isFinite(input.page) &&
    input.page > 0
      ? Math.floor(input.page)
      : null;

  if (input.kind === 'highlight' && !quote && !anchor) {
    return { data: null, error: 'Nothing selected to highlight' };
  }
  if (input.kind === 'note' && !body) {
    return { data: null, error: 'Write something for the note' };
  }

  try {
    await ensureAppSchema();
    const created = await db
      .insert(documentAnnotations)
      .values({
        id: input.id,
        workspaceId: input.workspaceId,
        uploadId: input.uploadId,
        kind: input.kind,
        color,
        page,
        quote,
        body,
        anchor,
      })
      .returning();

    return {
      data: created[0] ? normalizeAnnotation(created[0]) : null,
      error: null,
    };
  } catch (error) {
    console.log('Could not create annotation', error);
    return { data: null, error: 'Could not save the annotation' };
  }
};

export const updateAnnotation = async (
  annotationId: string,
  updates: AnnotationUpdateInput
) => {
  if (!validate(annotationId)) {
    return { data: null as DocumentAnnotation | null, error: 'Invalid item' };
  }

  const values: {
    updatedAt: string;
    body?: string | null;
    color?: AnnotationColor;
  } = { updatedAt: new Date().toISOString() };

  if (updates.body !== undefined) {
    values.body = cleanOptionalText(updates.body, 20000);
  }
  if (updates.color !== undefined) {
    if (!isAnnotationColor(updates.color)) {
      return { data: null, error: 'Invalid color' };
    }
    values.color = updates.color;
  }
  if (Object.keys(values).length === 1) {
    return { data: null, error: 'Nothing to update' };
  }

  try {
    await ensureAppSchema();
    const updated = await db
      .update(documentAnnotations)
      .set(values)
      .where(eq(documentAnnotations.id, annotationId))
      .returning();
    return {
      data: updated[0] ? normalizeAnnotation(updated[0]) : null,
      error: null,
    };
  } catch (error) {
    console.log('Could not update annotation', error);
    return { data: null, error: 'Could not update the annotation' };
  }
};

export const deleteAnnotation = async (annotationId: string) => {
  if (!validate(annotationId)) {
    return { data: null as DocumentAnnotation | null, error: 'Invalid item' };
  }

  try {
    await ensureAppSchema();
    const deleted = await db
      .delete(documentAnnotations)
      .where(eq(documentAnnotations.id, annotationId))
      .returning();
    return {
      data: deleted[0] ? normalizeAnnotation(deleted[0]) : null,
      error: null,
    };
  } catch (error) {
    console.log('Could not delete annotation', error);
    return { data: null, error: 'Could not delete the annotation' };
  }
};

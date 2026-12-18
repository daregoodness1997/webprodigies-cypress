'use server';

import { validate } from 'uuid';
import { and, asc, eq, or } from 'drizzle-orm';
import db from './db';
import { itemLinks, referenceItems } from '../../../migrations/schema';
import { ensureAppSchema } from './ensure-schema';
import { LiteratureStatus, ReferenceItem } from './supabase.types';

export type NewReferenceInput = {
  id: string;
  workspaceId: string;
  title: string;
  authors?: string | null;
  year?: string | null;
  url?: string | null;
  doi?: string | null;
  notes?: string | null;
  researchArea?: string | null;
  methodology?: string | null;
  keyFindings?: string | null;
  limitations?: string | null;
  relevance?: string | null;
  status?: LiteratureStatus;
};

export type ReferenceUpdateInput = {
  title?: string;
  authors?: string | null;
  year?: string | null;
  url?: string | null;
  doi?: string | null;
  notes?: string | null;
  researchArea?: string | null;
  methodology?: string | null;
  keyFindings?: string | null;
  limitations?: string | null;
  relevance?: string | null;
  status?: LiteratureStatus;
};

const literatureStatuses: LiteratureStatus[] = [
  'to_read',
  'reading',
  'reviewed',
];

const isLiteratureStatus = (value: unknown): value is LiteratureStatus =>
  typeof value === 'string' &&
  (literatureStatuses as string[]).includes(value);

const cleanText = (value: unknown, max: number) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
};

const cleanTitle = (value: unknown) =>
  typeof value === 'string' ? value.trim().slice(0, 300) : '';

export const getWorkspaceReferences = async (workspaceId: string) => {
  if (!validate(workspaceId)) {
    return { data: [] as ReferenceItem[], error: 'Invalid workspace id' };
  }

  try {
    await ensureAppSchema();
    const rows = (await db
      .select()
      .from(referenceItems)
      .where(eq(referenceItems.workspaceId, workspaceId))
      .orderBy(asc(referenceItems.createdAt))) as ReferenceItem[];
    return { data: rows, error: null };
  } catch (error) {
    console.log('Could not load references', error);
    return { data: [] as ReferenceItem[], error: 'Could not load references' };
  }
};

export const createReference = async (input: NewReferenceInput) => {
  if (!validate(input.id) || !validate(input.workspaceId)) {
    return { data: null as ReferenceItem | null, error: 'Invalid reference' };
  }

  const title = cleanTitle(input.title);
  if (!title) {
    return { data: null as ReferenceItem | null, error: 'A title is required' };
  }
  const status: LiteratureStatus =
    input.status === undefined ? 'to_read' : input.status;
  if (!isLiteratureStatus(status)) {
    return {
      data: null as ReferenceItem | null,
      error: 'Invalid reading status',
    };
  }

  try {
    await ensureAppSchema();
    const created = (await db
      .insert(referenceItems)
      .values({
        id: input.id,
        workspaceId: input.workspaceId,
        title,
        authors: cleanText(input.authors, 300),
        year: cleanText(input.year, 20),
        url: cleanText(input.url, 2000),
        doi: cleanText(input.doi, 255),
        notes: cleanText(input.notes, 4000),
        researchArea: cleanText(input.researchArea, 300),
        methodology: cleanText(input.methodology, 8000),
        keyFindings: cleanText(input.keyFindings, 8000),
        limitations: cleanText(input.limitations, 8000),
        relevance: cleanText(input.relevance, 8000),
        status,
      })
      .returning()) as ReferenceItem[];
    return { data: created[0] || null, error: null };
  } catch (error) {
    console.log('Could not create reference', error);
    return { data: null as ReferenceItem | null, error: 'Could not save the reference' };
  }
};

export const updateReference = async (
  referenceId: string,
  patch: ReferenceUpdateInput
) => {
  if (!validate(referenceId)) {
    return { data: null as ReferenceItem | null, error: 'Invalid reference' };
  }

  const updates: Partial<typeof referenceItems.$inferInsert> = {};
  if (patch.title !== undefined) {
    const title = cleanTitle(patch.title);
    if (!title) {
      return { data: null as ReferenceItem | null, error: 'A title is required' };
    }
    updates.title = title;
  }
  if (patch.authors !== undefined) updates.authors = cleanText(patch.authors, 300);
  if (patch.year !== undefined) updates.year = cleanText(patch.year, 20);
  if (patch.url !== undefined) updates.url = cleanText(patch.url, 2000);
  if (patch.doi !== undefined) updates.doi = cleanText(patch.doi, 255);
  if (patch.notes !== undefined) updates.notes = cleanText(patch.notes, 4000);
  if (patch.researchArea !== undefined) {
    updates.researchArea = cleanText(patch.researchArea, 300);
  }
  if (patch.methodology !== undefined) {
    updates.methodology = cleanText(patch.methodology, 8000);
  }
  if (patch.keyFindings !== undefined) {
    updates.keyFindings = cleanText(patch.keyFindings, 8000);
  }
  if (patch.limitations !== undefined) {
    updates.limitations = cleanText(patch.limitations, 8000);
  }
  if (patch.relevance !== undefined) {
    updates.relevance = cleanText(patch.relevance, 8000);
  }
  if (patch.status !== undefined) {
    if (!isLiteratureStatus(patch.status)) {
      return {
        data: null as ReferenceItem | null,
        error: 'Invalid reading status',
      };
    }
    updates.status = patch.status;
  }

  if (!Object.keys(updates).length) {
    return { data: null as ReferenceItem | null, error: 'Nothing to update' };
  }

  try {
    await ensureAppSchema();
    const updated = (await db
      .update(referenceItems)
      .set(updates)
      .where(eq(referenceItems.id, referenceId))
      .returning()) as ReferenceItem[];
    return { data: updated[0] || null, error: null };
  } catch (error) {
    console.log('Could not update reference', error);
    return { data: null as ReferenceItem | null, error: 'Could not update the reference' };
  }
};

export const deleteReference = async (referenceId: string) => {
  if (!validate(referenceId)) {
    return { data: null as ReferenceItem | null, error: 'Invalid reference' };
  }

  try {
    await ensureAppSchema();
    await db
      .delete(itemLinks)
      .where(
        or(
          and(
            eq(itemLinks.sourceType, 'reference'),
            eq(itemLinks.sourceId, referenceId)
          ),
          and(
            eq(itemLinks.targetType, 'reference'),
            eq(itemLinks.targetId, referenceId)
          )
        )
      );
    const deleted = (await db
      .delete(referenceItems)
      .where(eq(referenceItems.id, referenceId))
      .returning()) as ReferenceItem[];
    return { data: deleted[0] || null, error: null };
  } catch (error) {
    console.log('Could not delete reference', error);
    return { data: null as ReferenceItem | null, error: 'Could not delete the reference' };
  }
};

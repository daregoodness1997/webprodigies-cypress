'use server';

import { validate } from 'uuid';
import { and, asc, eq, or } from 'drizzle-orm';
import db from './db';
import {
  files,
  folders,
  itemLinks,
  referenceItems,
} from '../../../migrations/schema';
import { ensureAppSchema } from './ensure-schema';
import {
  File,
  Folder,
  ItemLink,
  LinkItemType,
  ReferenceItem,
} from './supabase.types';

export type NewItemLinkInput = {
  workspaceId: string;
  sourceType: LinkItemType;
  sourceId: string;
  targetType: LinkItemType;
  targetId: string;
  label?: string | null;
};

export type WorkspaceLinkTargets = {
  folders: Folder[];
  files: File[];
  references: ReferenceItem[];
};

const linkTypes: LinkItemType[] = ['file', 'folder', 'reference'];

const isLinkType = (value: unknown): value is LinkItemType =>
  typeof value === 'string' && linkTypes.includes(value as LinkItemType);

export const getItemLinks = async (workspaceId: string) => {
  if (!validate(workspaceId)) {
    return { data: [] as ItemLink[], error: 'Invalid workspace id' };
  }

  try {
    await ensureAppSchema();
    const rows = (await db
      .select()
      .from(itemLinks)
      .where(eq(itemLinks.workspaceId, workspaceId))
      .orderBy(asc(itemLinks.createdAt))) as ItemLink[];
    return { data: rows, error: null };
  } catch (error) {
    console.log('Could not load item links', error);
    return { data: [] as ItemLink[], error: 'Could not load links' };
  }
};

export const getLinksForItem = async (
  workspaceId: string,
  itemType: LinkItemType,
  itemId: string
) => {
  if (!validate(workspaceId) || !validate(itemId) || !isLinkType(itemType)) {
    return { data: [] as ItemLink[], error: 'Invalid item' };
  }

  try {
    await ensureAppSchema();
    const rows = (await db
      .select()
      .from(itemLinks)
      .where(
        or(
          and(
            eq(itemLinks.workspaceId, workspaceId),
            eq(itemLinks.sourceType, itemType),
            eq(itemLinks.sourceId, itemId)
          ),
          and(
            eq(itemLinks.workspaceId, workspaceId),
            eq(itemLinks.targetType, itemType),
            eq(itemLinks.targetId, itemId)
          )
        )
      )
      .orderBy(asc(itemLinks.createdAt))) as ItemLink[];
    return { data: rows, error: null };
  } catch (error) {
    console.log('Could not load item links', error);
    return { data: [] as ItemLink[], error: 'Could not load links' };
  }
};

export const getWorkspaceLinkTargets = async (workspaceId: string) => {
  if (!validate(workspaceId)) {
    return {
      data: { folders: [], files: [], references: [] } as WorkspaceLinkTargets,
      error: 'Invalid workspace id',
    };
  }

  try {
    await ensureAppSchema();
    const [folderRows, fileRows, referenceRows] = await Promise.all([
      db
        .select()
        .from(folders)
        .where(eq(folders.workspaceId, workspaceId))
        .orderBy(asc(folders.createdAt)) as Promise<Folder[]>,
      db
        .select()
        .from(files)
        .where(eq(files.workspaceId, workspaceId))
        .orderBy(asc(files.createdAt)) as Promise<File[]>,
      db
        .select()
        .from(referenceItems)
        .where(eq(referenceItems.workspaceId, workspaceId))
        .orderBy(asc(referenceItems.createdAt)) as Promise<ReferenceItem[]>,
    ]);

    return {
      data: {
        folders: folderRows.filter((folder) => !folder.inTrash),
        files: fileRows.filter((file) => !file.inTrash),
        references: referenceRows,
      },
      error: null,
    };
  } catch (error) {
    console.log('Could not load link targets', error);
    return {
      data: { folders: [], files: [], references: [] } as WorkspaceLinkTargets,
      error: 'Could not load workspace items',
    };
  }
};

export const createItemLink = async (input: NewItemLinkInput) => {
  if (
    !validate(input.workspaceId) ||
    !validate(input.sourceId) ||
    !validate(input.targetId) ||
    !isLinkType(input.sourceType) ||
    !isLinkType(input.targetType)
  ) {
    return { data: null as ItemLink | null, error: 'Invalid link' };
  }

  if (
    input.sourceType === input.targetType &&
    input.sourceId === input.targetId
  ) {
    return { data: null as ItemLink | null, error: 'An item cannot link to itself' };
  }

  // Store every pair in a canonical order so A→B and B→A are the same link.
  let sourceType = input.sourceType;
  let sourceId = input.sourceId;
  let targetType = input.targetType;
  let targetId = input.targetId;
  const forward = `${sourceType}:${sourceId}`;
  const backward = `${targetType}:${targetId}`;
  if (forward.localeCompare(backward) > 0) {
    [sourceType, targetType] = [targetType, sourceType];
    [sourceId, targetId] = [targetId, sourceId];
  }

  const label =
    typeof input.label === 'string' && input.label.trim()
      ? input.label.trim().slice(0, 80)
      : null;

  try {
    await ensureAppSchema();
    const existing = (await db
      .select()
      .from(itemLinks)
      .where(
        and(
          eq(itemLinks.workspaceId, input.workspaceId),
          eq(itemLinks.sourceType, sourceType),
          eq(itemLinks.sourceId, sourceId),
          eq(itemLinks.targetType, targetType),
          eq(itemLinks.targetId, targetId)
        )
      )
      .limit(1)) as ItemLink[];
    if (existing.length) {
      return { data: existing[0], error: null };
    }

    const created = (await db
      .insert(itemLinks)
      .values({
        workspaceId: input.workspaceId,
        sourceType,
        sourceId,
        targetType,
        targetId,
        label,
      })
      .returning()) as ItemLink[];
    return { data: created[0] || null, error: null };
  } catch (error) {
    console.log('Could not create item link', error);
    return { data: null as ItemLink | null, error: 'Could not link these items' };
  }
};

export const deleteItemLink = async (linkId: string) => {
  if (!validate(linkId)) {
    return { data: null as ItemLink | null, error: 'Invalid link id' };
  }

  try {
    await ensureAppSchema();
    const deleted = (await db
      .delete(itemLinks)
      .where(eq(itemLinks.id, linkId))
      .returning()) as ItemLink[];
    return { data: deleted[0] || null, error: null };
  } catch (error) {
    console.log('Could not delete item link', error);
    return { data: null as ItemLink | null, error: 'Could not remove the link' };
  }
};

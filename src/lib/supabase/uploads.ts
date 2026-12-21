'use server';

import { validate } from 'uuid';
import { desc, eq } from 'drizzle-orm';
import db from './db';
import { folderUploads } from '../../../migrations/schema';
import { ensureAppSchema } from './ensure-schema';
import { FolderUpload } from './supabase.types';

const toIsoString = (value: unknown): string => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }
  return typeof value === 'string' ? value : '';
};

const normalizeUpload = (row: any): FolderUpload => ({
  ...row,
  createdAt: toIsoString(row.createdAt),
  size: Number(row.size ?? 0),
});

export type NewFolderUploadInput = {
  id: string;
  workspaceId: string;
  folderId: string;
  name: string;
  storagePath: string;
  bucket: string;
  mimeType: string;
  size: number;
};

export const getFolderUploads = async (folderId: string) => {
  if (!validate(folderId)) {
    return { data: [] as FolderUpload[], error: 'Invalid folder id' };
  }

  try {
    await ensureAppSchema();
    const rows = (await db
      .select()
      .from(folderUploads)
      .where(eq(folderUploads.folderId, folderId))
      .orderBy(desc(folderUploads.createdAt))) as FolderUpload[];
    return { data: rows.map(normalizeUpload), error: null };
  } catch (error) {
    console.log('Could not load folder uploads', error);
    return { data: [] as FolderUpload[], error: 'Could not load uploaded files' };
  }
};

export const getWorkspaceUploads = async (workspaceId: string) => {
  if (!validate(workspaceId)) {
    return { data: [] as FolderUpload[], error: 'Invalid workspace id' };
  }

  try {
    await ensureAppSchema();
    const rows = (await db
      .select()
      .from(folderUploads)
      .where(eq(folderUploads.workspaceId, workspaceId))
      .orderBy(desc(folderUploads.createdAt))) as FolderUpload[];
    return { data: rows.map(normalizeUpload), error: null };
  } catch (error) {
    console.log('Could not load workspace uploads', error);
    return {
      data: [] as FolderUpload[],
      error: 'Could not load uploaded files',
    };
  }
};

export const createFolderUpload = async (upload: NewFolderUploadInput) => {
  if (
    !validate(upload.id) ||
    !validate(upload.workspaceId) ||
    !validate(upload.folderId)
  ) {
    return { data: null as FolderUpload | null, error: 'Invalid upload id' };
  }

  const name = (upload.name || '').trim().slice(0, 255);
  if (!name) {
    return { data: null, error: 'File name is required' };
  }

  try {
    await ensureAppSchema();
    const created = await db
      .insert(folderUploads)
      .values({
        id: upload.id,
        workspaceId: upload.workspaceId,
        folderId: upload.folderId,
        name,
        storagePath: upload.storagePath,
        bucket: upload.bucket || 'file-attachments',
        mimeType: upload.mimeType || 'application/octet-stream',
        size: Number.isFinite(upload.size) ? Math.max(0, upload.size) : 0,
      })
      .returning();

    return {
      data: created[0] ? normalizeUpload(created[0]) : null,
      error: null,
    };
  } catch (error) {
    console.log('Could not save folder upload', error);
    return { data: null, error: 'Could not save the uploaded file' };
  }
};

export const getFolderUploadDetails = async (uploadId: string) => {
  if (!validate(uploadId)) {
    return { data: [] as FolderUpload[], error: 'Invalid file id' };
  }

  try {
    await ensureAppSchema();
    const rows = (await db
      .select()
      .from(folderUploads)
      .where(eq(folderUploads.id, uploadId))
      .limit(1)) as FolderUpload[];
    return { data: rows.map(normalizeUpload), error: null };
  } catch (error) {
    console.log('Could not load uploaded file', error);
    return { data: [] as FolderUpload[], error: 'Could not load uploaded file' };
  }
};

export const deleteFolderUpload = async (uploadId: string) => {
  if (!validate(uploadId)) {
    return { data: null as FolderUpload | null, error: 'Invalid upload id' };
  }

  try {
    await ensureAppSchema();
    const deleted = await db
      .delete(folderUploads)
      .where(eq(folderUploads.id, uploadId))
      .returning();
    return { data: (deleted[0] as FolderUpload) || null, error: null };
  } catch (error) {
    console.log('Could not delete folder upload', error);
    return { data: null, error: 'Could not delete the uploaded file' };
  }
};

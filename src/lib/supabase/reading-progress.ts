'use server';

import { cookies } from 'next/headers';
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { validate } from 'uuid';
import { and, eq } from 'drizzle-orm';

import db from './db';
import { readingProgress } from '../../../migrations/schema';
import { ensureAppSchema } from './ensure-schema';
import {
  parseReadingPosition,
  ReadingPosition,
} from '@/lib/reading-position';

const getUserId = async () => {
  try {
    const supabase = createServerComponentClient({ cookies });
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.id || null;
  } catch (error) {
    console.log('Could not resolve user for reading progress', error);
    return null;
  }
};

export const getReadingProgress = async (uploadId: string) => {
  if (!validate(uploadId)) {
    return { data: null as ReadingPosition | null, error: 'Invalid file id' };
  }

  try {
    const userId = await getUserId();
    if (!userId || !validate(userId)) {
      return { data: null, error: null };
    }
    await ensureAppSchema();
    const rows = await db
      .select()
      .from(readingProgress)
      .where(
        and(
          eq(readingProgress.uploadId, uploadId),
          eq(readingProgress.userId, userId)
        )
      )
      .limit(1);
    const row: any = rows[0];
    const position = parseReadingPosition(row?.position);
    return { data: position, error: null };
  } catch (error) {
    console.log('Could not load reading progress', error);
    return { data: null, error: 'Could not load reading position' };
  }
};

export const saveReadingProgress = async (
  uploadId: string,
  position: ReadingPosition
) => {
  if (!validate(uploadId)) {
    return { data: null as ReadingPosition | null, error: 'Invalid file id' };
  }
  const parsed = parseReadingPosition(position);
  if (!parsed) {
    return { data: null, error: 'Invalid reading position' };
  }

  try {
    const userId = await getUserId();
    if (!userId || !validate(userId)) {
      return { data: null, error: null };
    }
    await ensureAppSchema();
    const now = new Date().toISOString();
    await db
      .insert(readingProgress)
      .values({
        uploadId,
        userId,
        position: parsed,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [readingProgress.uploadId, readingProgress.userId],
        set: { position: parsed, updatedAt: now },
      });
    return { data: parsed, error: null };
  } catch (error) {
    console.log('Could not save reading progress', error);
    return { data: null, error: 'Could not save reading position' };
  }
};

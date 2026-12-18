'use server';

import { validate } from 'uuid';
import { asc, eq } from 'drizzle-orm';
import db from './db';
import { dayThemes } from '../../../migrations/schema';
import { ensureAppSchema } from './ensure-schema';
import { DayTheme, Weekday } from './supabase.types';
import { DEFAULT_WEEKLY_THEMES, isWeekday } from '@/lib/calendar-utils';

export type DayThemeDraft = {
  weekday: Weekday;
  theme: string;
  focus: string;
};

const MAX_THEME_LENGTH = 140;
const MAX_FOCUS_LENGTH = 500;

const cleanText = (value: unknown, maxLength: number) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

const loadThemes = async (workspaceId: string) =>
  (await db
    .select()
    .from(dayThemes)
    .where(eq(dayThemes.workspaceId, workspaceId))
    .orderBy(asc(dayThemes.weekday))) as DayTheme[];

const insertDefaultThemes = async (workspaceId: string) => {
  await db
    .insert(dayThemes)
    .values(
      DEFAULT_WEEKLY_THEMES.map((entry) => ({
        workspaceId,
        weekday: entry.weekday,
        theme: entry.theme,
        focus: entry.focus,
      }))
    )
    .onConflictDoNothing();
};

/**
 * Load the workspace's weekday themes. A workspace with no themes yet is
 * seeded with the default weekly robotics learning schedule.
 */
export const getDayThemes = async (workspaceId: string) => {
  if (!validate(workspaceId)) {
    return {
      data: { themes: [] as DayTheme[], seeded: false },
      error: 'Invalid workspace id',
    };
  }

  try {
    await ensureAppSchema();
    let rows = await loadThemes(workspaceId);
    let seeded = false;

    if (rows.length === 0) {
      await insertDefaultThemes(workspaceId);
      rows = await loadThemes(workspaceId);
      seeded = true;
    }

    return { data: { themes: rows, seeded }, error: null };
  } catch (error) {
    console.log('Could not load day themes', error);
    return {
      data: { themes: [] as DayTheme[], seeded: false },
      error: 'Could not load calendar themes',
    };
  }
};

export const saveDayThemes = async (
  workspaceId: string,
  entries: DayThemeDraft[]
) => {
  if (!validate(workspaceId)) {
    return { data: [] as DayTheme[], error: 'Invalid workspace id' };
  }
  if (!Array.isArray(entries) || !entries.length) {
    return { data: [] as DayTheme[], error: 'No themes to save' };
  }

  const normalized: DayThemeDraft[] = [];
  for (const entry of entries) {
    if (!entry || !isWeekday(entry.weekday)) {
      return { data: [] as DayTheme[], error: 'Invalid weekday' };
    }
    normalized.push({
      weekday: entry.weekday,
      theme: cleanText(entry.theme, MAX_THEME_LENGTH),
      focus: cleanText(entry.focus, MAX_FOCUS_LENGTH),
    });
  }

  try {
    await ensureAppSchema();
    for (const entry of normalized) {
      await db
        .insert(dayThemes)
        .values({
          workspaceId,
          weekday: entry.weekday,
          theme: entry.theme,
          focus: entry.focus,
        })
        .onConflictDoUpdate({
          target: [dayThemes.workspaceId, dayThemes.weekday],
          set: {
            theme: entry.theme,
            focus: entry.focus,
            updatedAt: new Date().toISOString(),
          },
        });
    }

    const rows = await loadThemes(workspaceId);
    return { data: rows, error: null };
  } catch (error) {
    console.log('Could not save day themes', error);
    return { data: [] as DayTheme[], error: 'Could not save calendar themes' };
  }
};

/** Replace the workspace's themes with the default robotics schedule. */
export const resetDayThemes = async (workspaceId: string) => {
  if (!validate(workspaceId)) {
    return { data: [] as DayTheme[], error: 'Invalid workspace id' };
  }

  try {
    await ensureAppSchema();
    await db.delete(dayThemes).where(eq(dayThemes.workspaceId, workspaceId));
    await insertDefaultThemes(workspaceId);
    const rows = await loadThemes(workspaceId);
    return { data: rows, error: null };
  } catch (error) {
    console.log('Could not reset day themes', error);
    return {
      data: [] as DayTheme[],
      error: 'Could not reset calendar themes',
    };
  }
};

export const updateSingleDayTheme = async (
  workspaceId: string,
  weekday: Weekday,
  theme: string,
  focus: string
) => {
  if (!validate(workspaceId) || !isWeekday(weekday)) {
    return { data: null as DayTheme | null, error: 'Invalid day theme' };
  }

  try {
    await ensureAppSchema();
    const saved = await db
      .insert(dayThemes)
      .values({
        workspaceId,
        weekday,
        theme: cleanText(theme, MAX_THEME_LENGTH),
        focus: cleanText(focus, MAX_FOCUS_LENGTH),
      })
      .onConflictDoUpdate({
        target: [dayThemes.workspaceId, dayThemes.weekday],
        set: {
          theme: cleanText(theme, MAX_THEME_LENGTH),
          focus: cleanText(focus, MAX_FOCUS_LENGTH),
          updatedAt: new Date().toISOString(),
        },
      })
      .returning();
    return { data: (saved[0] as DayTheme) || null, error: null };
  } catch (error) {
    console.log('Could not save day theme', error);
    return { data: null, error: 'Could not save the day theme' };
  }
};

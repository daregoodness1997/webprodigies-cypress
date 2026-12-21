'use server';

import { validate } from 'uuid';
import { asc, eq } from 'drizzle-orm';
import db from './db';
import { checklistItems, goals } from '../../../migrations/schema';
import { ensureAppSchema } from './ensure-schema';
import { ChecklistItem, Goal, GoalPeriod } from './supabase.types';

export type NewGoalInput = {
  id: string;
  workspaceId: string;
  title: string;
  period: GoalPeriod;
  dueDate: string | null;
};

export type GoalUpdateInput = {
  title?: string;
  period?: GoalPeriod;
  dueDate?: string | null;
  completed?: boolean;
};

export type NewChecklistItemInput = {
  id: string;
  workspaceId: string;
  title: string;
  checklistDate: string;
};

export type ChecklistItemUpdateInput = {
  title?: string;
  completed?: boolean;
};

const periods: GoalPeriod[] = ['daily', 'weekly', 'monthly', 'overall'];
const dateKeyPattern = /^\d{4}-\d{2}-\d{2}$/;

const isDateKey = (value: unknown): value is string =>
  typeof value === 'string' &&
  dateKeyPattern.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00`));

const cleanTitle = (value: unknown) =>
  typeof value === 'string' ? value.trim().slice(0, 300) : '';

// postgres.js parses SQL date/timestamp columns into JS Date objects even
// though the Drizzle columns are declared with `mode: 'string'`. Client
// components expect plain strings, so normalize every row before returning.
const toDateKeyString = (value: unknown): string => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? ''
      : value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? ''
      : parsed.toISOString().slice(0, 10);
  }
  return '';
};

const toIsoString = (value: unknown): string => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }
  return typeof value === 'string' ? value : '';
};

const toNullableIsoString = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  const iso = toIsoString(value);
  return iso || null;
};

const normalizeGoal = (row: any): Goal => ({
  ...row,
  createdAt: toIsoString(row.createdAt),
  dueDate:
    row.dueDate === null || row.dueDate === undefined
      ? null
      : toDateKeyString(row.dueDate) || null,
  completedAt: toNullableIsoString(row.completedAt),
});

const normalizeChecklistItem = (row: any): ChecklistItem => ({
  ...row,
  createdAt: toIsoString(row.createdAt),
  checklistDate: toDateKeyString(row.checklistDate),
  completedAt: toNullableIsoString(row.completedAt),
});

export const getGoals = async (workspaceId: string) => {
  if (!validate(workspaceId)) {
    return { data: [] as Goal[], error: 'Invalid workspace id' };
  }

  try {
    await ensureAppSchema();
    const rows = await db
      .select()
      .from(goals)
      .where(eq(goals.workspaceId, workspaceId))
      .orderBy(asc(goals.createdAt));
    return { data: rows.map(normalizeGoal), error: null };
  } catch (error) {
    console.log('Could not load goals', error);
    return { data: [] as Goal[], error: 'Could not load goals' };
  }
};

export const getChecklistItems = async (workspaceId: string) => {
  if (!validate(workspaceId)) {
    return { data: [] as ChecklistItem[], error: 'Invalid workspace id' };
  }

  try {
    await ensureAppSchema();
    const rows = await db
      .select()
      .from(checklistItems)
      .where(eq(checklistItems.workspaceId, workspaceId))
      .orderBy(asc(checklistItems.createdAt))
      .limit(2000);
    return { data: rows.map(normalizeChecklistItem), error: null };
  } catch (error) {
    console.log('Could not load checklist items', error);
    return {
      data: [] as ChecklistItem[],
      error: 'Could not load checklist items',
    };
  }
};

export const createGoal = async (goal: NewGoalInput) => {
  if (!validate(goal.id) || !validate(goal.workspaceId)) {
    return { data: null as Goal | null, error: 'Invalid goal id' };
  }
  const title = cleanTitle(goal.title);
  if (!title) return { data: null, error: 'Goal title is required' };
  if (!periods.includes(goal.period)) {
    return { data: null, error: 'Invalid goal period' };
  }

  let dueDate: string | null = null;
  if (goal.dueDate !== null && goal.dueDate !== undefined && goal.dueDate !== '') {
    if (!isDateKey(goal.dueDate)) {
      return { data: null, error: 'Invalid due date' };
    }
    dueDate = goal.dueDate;
  } else if (goal.period !== 'overall') {
    return { data: null, error: 'Due date is required' };
  }

  try {
    await ensureAppSchema();
    const created = await db
      .insert(goals)
      .values({
        id: goal.id,
        workspaceId: goal.workspaceId,
        title,
        period: goal.period,
        dueDate,
        completed: false,
      })
      .returning();
    return {
      data: created[0] ? normalizeGoal(created[0]) : null,
      error: null,
    };
  } catch (error) {
    console.log('Could not create goal', error);
    return { data: null, error: 'Could not create the goal' };
  }
};

export const updateGoal = async (goalId: string, updates: GoalUpdateInput) => {
  if (!validate(goalId)) {
    return { data: null as Goal | null, error: 'Invalid goal id' };
  }

  const values: {
    title?: string;
    period?: GoalPeriod;
    dueDate?: string | null;
    completed?: boolean;
    completedAt?: string | null;
  } = {};

  if (updates.title !== undefined) {
    const title = cleanTitle(updates.title);
    if (!title) return { data: null, error: 'Goal title is required' };
    values.title = title;
  }
  if (updates.period !== undefined) {
    if (!periods.includes(updates.period)) {
      return { data: null, error: 'Invalid goal period' };
    }
    values.period = updates.period;
  }
  if (updates.dueDate !== undefined) {
    if (updates.dueDate === null || updates.dueDate === '') {
      values.dueDate = null;
    } else if (!isDateKey(updates.dueDate)) {
      return { data: null, error: 'Invalid due date' };
    } else {
      values.dueDate = updates.dueDate;
    }
  }
  if (updates.completed !== undefined) {
    values.completed = updates.completed;
    values.completedAt = updates.completed ? new Date().toISOString() : null;
  }

  if (!Object.keys(values).length) {
    return { data: null, error: 'No changes to save' };
  }

  try {
    await ensureAppSchema();
    const updated = await db
      .update(goals)
      .set(values)
      .where(eq(goals.id, goalId))
      .returning();
    return {
      data: updated[0] ? normalizeGoal(updated[0]) : null,
      error: null,
    };
  } catch (error) {
    console.log('Could not update goal', error);
    return { data: null, error: 'Could not update the goal' };
  }
};

export const deleteGoal = async (goalId: string) => {
  if (!validate(goalId)) {
    return { data: null as Goal | null, error: 'Invalid goal id' };
  }

  try {
    await ensureAppSchema();
    const deleted = await db
      .delete(goals)
      .where(eq(goals.id, goalId))
      .returning();
    return {
      data: deleted[0] ? normalizeGoal(deleted[0]) : null,
      error: null,
    };
  } catch (error) {
    console.log('Could not delete goal', error);
    return { data: null, error: 'Could not delete the goal' };
  }
};

export const createChecklistItem = async (item: NewChecklistItemInput) => {
  if (!validate(item.id) || !validate(item.workspaceId)) {
    return { data: null as ChecklistItem | null, error: 'Invalid item id' };
  }
  const title = cleanTitle(item.title);
  if (!title) return { data: null, error: 'Checklist item is required' };
  if (!isDateKey(item.checklistDate)) {
    return { data: null, error: 'Invalid checklist date' };
  }

  try {
    await ensureAppSchema();
    const created = await db
      .insert(checklistItems)
      .values({
        id: item.id,
        workspaceId: item.workspaceId,
        title,
        checklistDate: item.checklistDate,
        completed: false,
      })
      .returning();
    return {
      data: created[0] ? normalizeChecklistItem(created[0]) : null,
      error: null,
    };
  } catch (error) {
    console.log('Could not create checklist item', error);
    return { data: null, error: 'Could not add the checklist item' };
  }
};

export const updateChecklistItem = async (
  itemId: string,
  updates: ChecklistItemUpdateInput
) => {
  if (!validate(itemId)) {
    return { data: null as ChecklistItem | null, error: 'Invalid item id' };
  }

  const values: {
    title?: string;
    completed?: boolean;
    completedAt?: string | null;
  } = {};

  if (updates.title !== undefined) {
    const title = cleanTitle(updates.title);
    if (!title) return { data: null, error: 'Checklist item is required' };
    values.title = title;
  }
  if (updates.completed !== undefined) {
    values.completed = updates.completed;
    values.completedAt = updates.completed ? new Date().toISOString() : null;
  }

  if (!Object.keys(values).length) {
    return { data: null, error: 'No changes to save' };
  }

  try {
    await ensureAppSchema();
    const updated = await db
      .update(checklistItems)
      .set(values)
      .where(eq(checklistItems.id, itemId))
      .returning();
    return {
      data: updated[0] ? normalizeChecklistItem(updated[0]) : null,
      error: null,
    };
  } catch (error) {
    console.log('Could not update checklist item', error);
    return { data: null, error: 'Could not update the checklist item' };
  }
};

export const deleteChecklistItem = async (itemId: string) => {
  if (!validate(itemId)) {
    return { data: null as ChecklistItem | null, error: 'Invalid item id' };
  }

  try {
    await ensureAppSchema();
    const deleted = await db
      .delete(checklistItems)
      .where(eq(checklistItems.id, itemId))
      .returning();
    return {
      data: deleted[0] ? normalizeChecklistItem(deleted[0]) : null,
      error: null,
    };
  } catch (error) {
    console.log('Could not delete checklist item', error);
    return { data: null, error: 'Could not delete the checklist item' };
  }
};

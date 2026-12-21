'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { v4 } from 'uuid';
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Target,
  Trash2,
} from 'lucide-react';

import type {
  ChecklistItem,
  Goal,
  GoalPeriod,
} from '@/lib/supabase/supabase.types';
import {
  createChecklistItem,
  createGoal,
  deleteChecklistItem,
  deleteGoal,
  updateChecklistItem,
  updateGoal,
} from '@/lib/supabase/goals';
import {
  addDaysToKey,
  formatDateKeyFull,
  formatDateKeyLong,
  formatDateKeyShort,
  getDefaultDueDate,
  toDateKey,
} from '@/lib/date-utils';
import { useToast } from '@/components/ui/use-toast';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface GoalsPlannerProps {
  workspaceId: string;
  workspaceTitle: string;
  initialGoals: Goal[];
  initialChecklist: ChecklistItem[];
  setupError?: string | null;
}

const periodTabs: GoalPeriod[] = ['daily', 'weekly', 'monthly', 'overall'];

const GoalsPlanner: React.FC<GoalsPlannerProps> = ({
  workspaceId,
  workspaceTitle,
  initialGoals,
  initialChecklist,
  setupError,
}) => {
  const { toast } = useToast();

  const [todayKey, setTodayKey] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [activePeriod, setActivePeriod] = useState<GoalPeriod>('daily');

  const [goals, setGoals] = useState<Goal[]>(initialGoals);
  const [items, setItems] = useState<ChecklistItem[]>(initialChecklist);

  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [newItemTitle, setNewItemTitle] = useState('');

  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editGoalDraft, setEditGoalDraft] = useState('');
  const cancelGoalEditRef = useRef(false);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemDraft, setEditItemDraft] = useState('');
  const cancelItemEditRef = useRef(false);

  const [deleteGoalTarget, setDeleteGoalTarget] = useState<Goal | null>(null);
  const [carryingOver, setCarryingOver] = useState(false);

  // Resolve "today" on the client so server and browser timezones never clash.
  useEffect(() => {
    const key = toDateKey(new Date());
    setTodayKey(key);
    setSelectedDate(key);
  }, []);

  useEffect(() => {
    if (!todayKey) return;
    setDueDate(
      activePeriod === 'overall' ? '' : getDefaultDueDate(activePeriod, todayKey)
    );
  }, [activePeriod, todayKey]);

  const goalsForPeriod = useMemo(() => {
    const periodGoals = goals.filter((goal) => goal.period === activePeriod);
    const active = periodGoals
      .filter((goal) => !goal.completed)
      .sort(
        (a, b) =>
          (a.dueDate || '9999-12-31').localeCompare(
            b.dueDate || '9999-12-31'
          ) || a.createdAt.localeCompare(b.createdAt)
      );
    const completed = periodGoals
      .filter((goal) => goal.completed)
      .sort((a, b) =>
        (b.completedAt || b.createdAt).localeCompare(
          a.completedAt || a.createdAt
        )
      );
    return {
      active,
      completed,
      total: periodGoals.length,
      done: completed.length,
    };
  }, [goals, activePeriod]);

  const goalPercent = goalsForPeriod.total
    ? Math.round((goalsForPeriod.done / goalsForPeriod.total) * 100)
    : 0;

  const dayItems = useMemo(
    () =>
      items
        .filter((item) => item.checklistDate === selectedDate)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [items, selectedDate]
  );

  const doneCount = dayItems.filter((item) => item.completed).length;
  const dayPercent = dayItems.length
    ? Math.round((doneCount / dayItems.length) * 100)
    : 0;

  const previousDayKey = selectedDate
    ? addDaysToKey(selectedDate, -1)
    : '';
  const previousUnfinished = useMemo(
    () =>
      items.filter(
        (item) =>
          item.checklistDate === previousDayKey && !item.completed
      ),
    [items, previousDayKey]
  );

  const dueDateHint = useMemo(() => {
    if (activePeriod === 'overall' && !dueDate) {
      return 'Overall goal with no target date';
    }
    if (!dueDate) return '';
    const formatted = formatDateKeyShort(dueDate, todayKey);
    if (activePeriod === 'daily') return `Daily goal for ${formatted}`;
    if (activePeriod === 'weekly') return `Weekly goal due ${formatted}`;
    if (activePeriod === 'monthly') return `Monthly goal due ${formatted}`;
    return `Overall goal target ${formatted}`;
  }, [activePeriod, dueDate, todayKey]);

  const addGoal = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = newGoalTitle.trim();
    if (!title || !todayKey) return;

    const id = v4();
    const targetDate =
      dueDate ||
      (activePeriod === 'overall'
        ? null
        : getDefaultDueDate(activePeriod, todayKey));
    const optimistic: Goal = {
      id,
      createdAt: new Date().toISOString(),
      workspaceId,
      title,
      period: activePeriod,
      dueDate: targetDate,
      completed: false,
      completedAt: null,
    };

    setGoals((previous) => [...previous, optimistic]);
    setNewGoalTitle('');

    const { data, error } = await createGoal({
      id,
      workspaceId,
      title,
      period: activePeriod,
      dueDate: targetDate,
    });

    if (error || !data) {
      setGoals((previous) => previous.filter((goal) => goal.id !== id));
      setNewGoalTitle(title);
      toast({
        title: 'Could not add goal',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    setGoals((previous) =>
      previous.map((goal) => (goal.id === id ? data : goal))
    );
  };

  const toggleGoal = async (goal: Goal) => {
    const nextCompleted = !goal.completed;
    const completedAt = nextCompleted ? new Date().toISOString() : null;

    setGoals((previous) =>
      previous.map((item) =>
        item.id === goal.id
          ? { ...item, completed: nextCompleted, completedAt }
          : item
      )
    );

    const { data, error } = await updateGoal(goal.id, {
      completed: nextCompleted,
    });

    if (error || !data) {
      setGoals((previous) =>
        previous.map((item) => (item.id === goal.id ? goal : item))
      );
      toast({
        title: 'Could not update goal',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    setGoals((previous) =>
      previous.map((item) => (item.id === goal.id ? data : item))
    );
  };

  const startEditingGoal = (goal: Goal) => {
    cancelGoalEditRef.current = false;
    setEditingGoalId(goal.id);
    setEditGoalDraft(goal.title);
  };

  const commitGoalEdit = async (goal: Goal) => {
    if (editingGoalId !== goal.id) return;
    setEditingGoalId(null);
    const nextTitle = editGoalDraft.trim();
    if (!nextTitle || nextTitle === goal.title) {
      setEditGoalDraft('');
      return;
    }

    setGoals((previous) =>
      previous.map((item) =>
        item.id === goal.id ? { ...item, title: nextTitle } : item
      )
    );

    const { data, error } = await updateGoal(goal.id, { title: nextTitle });
    if (error || !data) {
      setGoals((previous) =>
        previous.map((item) =>
          item.id === goal.id ? { ...item, title: goal.title } : item
        )
      );
      toast({
        title: 'Could not rename goal',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    setGoals((previous) =>
      previous.map((item) => (item.id === goal.id ? data : item))
    );
  };

  const confirmDeleteGoal = async () => {
    if (!deleteGoalTarget) return;
    const target = deleteGoalTarget;
    const { error } = await deleteGoal(target.id);

    if (error) {
      toast({
        title: 'Could not delete goal',
        description: error,
        variant: 'destructive',
      });
      throw new Error(error);
    }

    setGoals((previous) => previous.filter((goal) => goal.id !== target.id));
    setDeleteGoalTarget(null);
    toast({
      title: 'Goal deleted',
      description: `“${target.title}” was removed.`,
    });
  };

  const addChecklistItem = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = newItemTitle.trim();
    if (!title || !selectedDate) return;

    const id = v4();
    const targetDate = selectedDate;
    const optimistic: ChecklistItem = {
      id,
      createdAt: new Date().toISOString(),
      workspaceId,
      title,
      checklistDate: targetDate,
      completed: false,
      completedAt: null,
    };

    setItems((previous) => [...previous, optimistic]);
    setNewItemTitle('');

    const { data, error } = await createChecklistItem({
      id,
      workspaceId,
      title,
      checklistDate: targetDate,
    });

    if (error || !data) {
      setItems((previous) => previous.filter((item) => item.id !== id));
      setNewItemTitle(title);
      toast({
        title: 'Could not add task',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    setItems((previous) =>
      previous.map((item) => (item.id === id ? data : item))
    );
  };

  const toggleChecklistItem = async (item: ChecklistItem) => {
    const nextCompleted = !item.completed;
    const completedAt = nextCompleted ? new Date().toISOString() : null;

    setItems((previous) =>
      previous.map((entry) =>
        entry.id === item.id
          ? { ...entry, completed: nextCompleted, completedAt }
          : entry
      )
    );

    const { data, error } = await updateChecklistItem(item.id, {
      completed: nextCompleted,
    });

    if (error || !data) {
      setItems((previous) =>
        previous.map((entry) => (entry.id === item.id ? item : entry))
      );
      toast({
        title: 'Could not update task',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    setItems((previous) =>
      previous.map((entry) => (entry.id === item.id ? data : entry))
    );
  };

  const startEditingItem = (item: ChecklistItem) => {
    cancelItemEditRef.current = false;
    setEditingItemId(item.id);
    setEditItemDraft(item.title);
  };

  const commitItemEdit = async (item: ChecklistItem) => {
    if (editingItemId !== item.id) return;
    setEditingItemId(null);
    const nextTitle = editItemDraft.trim();
    if (!nextTitle || nextTitle === item.title) {
      setEditItemDraft('');
      return;
    }

    setItems((previous) =>
      previous.map((entry) =>
        entry.id === item.id ? { ...entry, title: nextTitle } : entry
      )
    );

    const { data, error } = await updateChecklistItem(item.id, {
      title: nextTitle,
    });
    if (error || !data) {
      setItems((previous) =>
        previous.map((entry) =>
          entry.id === item.id ? { ...entry, title: item.title } : entry
        )
      );
      toast({
        title: 'Could not rename task',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    setItems((previous) =>
      previous.map((entry) => (entry.id === item.id ? data : entry))
    );
  };

  const removeChecklistItem = async (item: ChecklistItem) => {
    setItems((previous) => previous.filter((entry) => entry.id !== item.id));
    const { error } = await deleteChecklistItem(item.id);
    if (error) {
      setItems((previous) =>
        [...previous, item].sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt)
        )
      );
      toast({
        title: 'Could not delete task',
        description: error,
        variant: 'destructive',
      });
    }
  };

  const carryOver = async () => {
    if (!selectedDate || carryingOver || !previousUnfinished.length) return;
    setCarryingOver(true);

    const copies: ChecklistItem[] = previousUnfinished.map((item) => ({
      id: v4(),
      createdAt: new Date().toISOString(),
      workspaceId,
      title: item.title,
      checklistDate: selectedDate,
      completed: false,
      completedAt: null,
    }));

    setItems((previous) => [...previous, ...copies]);

    const results = await Promise.all(
      copies.map(async (copy) => {
        const result = await createChecklistItem({
          id: copy.id,
          workspaceId,
          title: copy.title,
          checklistDate: copy.checklistDate,
        });
        return { copy, result };
      })
    );

    const failedIds = new Set<string>();
    results.forEach(({ copy, result }) => {
      if (result.error || !result.data) {
        failedIds.add(copy.id);
        return;
      }
      const saved = result.data;
      setItems((previous) =>
        previous.map((entry) => (entry.id === copy.id ? saved : entry))
      );
    });

    if (failedIds.size) {
      setItems((previous) =>
        previous.filter((entry) => !failedIds.has(entry.id))
      );
      toast({
        title: 'Could not carry over some tasks',
        description: 'Please try again.',
        variant: 'destructive',
      });
    } else {
      toast({
        title: `${copies.length} task${copies.length === 1 ? '' : 's'} carried over`,
        description: `Added to ${formatDateKeyShort(selectedDate, todayKey)}.`,
      });
    }

    setCarryingOver(false);
  };

  if (!todayKey || !selectedDate) {
    return (
      <div
        className="mx-auto w-full max-w-[980px] px-5 py-7 sm:px-8 sm:py-9"
        role="status"
        aria-label="Loading goals and checklist"
      >
        <div className="space-y-2">
          <Skeleton className="h-3 w-24 rounded-full" />
          <Skeleton className="h-8 w-56 max-w-full" />
          <Skeleton className="h-3.5 w-72 max-w-full" />
        </div>
        <div className="mt-7 grid gap-5 2xl:grid-cols-2">
          {[0, 1].map((card) => (
            <div
              key={card}
              className="surface-card space-y-4 p-5"
            >
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-9 w-9 rounded-xl" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-44 max-w-full" />
                </div>
              </div>
              <Skeleton className="h-9 w-full rounded-xl" />
              <Skeleton className="h-9 w-full rounded-xl" />
              <div className="space-y-2 pt-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
          ))}
        </div>
        <span className="sr-only">Loading goals and checklist…</span>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[980px] px-5 py-7 sm:px-8 sm:py-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <span className="section-label px-0">Plan &amp; track</span>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
            Goals &amp; checklist
          </h1>
          <p className="text-[13px] text-muted-foreground">
            Daily, weekly and monthly goals for “{workspaceTitle}”
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5" />
          {formatDateKeyLong(todayKey)}
        </span>
      </div>

      {setupError && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-amber-800 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Could not reach goals storage</p>
            <p className="text-amber-800/80 dark:text-amber-200/80">
              {setupError}. Make sure the database is connected and the
              Supabase migration has been applied.
            </p>
          </div>
        </div>
      )}

      <div className="mt-7 grid gap-5 2xl:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
        {/* Goals */}
        <section className="surface-card flex min-w-0 flex-col overflow-hidden">
          <div className="border-b border-line/70 px-4 py-4 sm:px-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
                  <Target className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-[15px] font-semibold text-ink">
                    Goals
                  </h2>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">
                    Set daily, weekly, monthly and long-term overall goals.
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-ink/[0.04] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {goalsForPeriod.done}/{goalsForPeriod.total} done
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-ink/[0.04] p-1 sm:grid-cols-4">
              {periodTabs.map((period) => {
                const periodGoals = goals.filter(
                  (goal) => goal.period === period
                );
                const done = periodGoals.filter((goal) => goal.completed).length;
                const isActive = activePeriod === period;
                return (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setActivePeriod(period)}
                    aria-pressed={isActive}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[12.5px] font-medium capitalize transition-all',
                      isActive
                        ? 'bg-surface text-ink shadow-pill'
                        : 'text-muted-foreground hover:text-ink'
                    )}
                  >
                    <span>{period}</span>
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none',
                        isActive
                          ? 'bg-ink/[0.06] text-muted-foreground'
                          : 'bg-ink/[0.05] text-muted-foreground/80'
                      )}
                    >
                      {done}/{periodGoals.length}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center gap-3">
              <Progress
                value={goalPercent}
                className="h-1.5 flex-1"
                aria-label={`${activePeriod} goal progress`}
              />
              <span className="w-9 shrink-0 text-right text-[11px] font-medium text-muted-foreground">
                {goalPercent}%
              </span>
            </div>
          </div>

          <div className="border-b border-line/70 px-4 py-4 sm:px-5">
            <form
              onSubmit={addGoal}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={newGoalTitle}
                onChange={(event) => setNewGoalTitle(event.target.value)}
                placeholder={
                  activePeriod === 'overall'
                    ? 'Add an overall goal…'
                    : `Add a ${activePeriod} goal…`
                }
                aria-label={`New ${activePeriod} goal`}
                maxLength={300}
                className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-surface-muted/60 px-3 text-[13px] text-ink placeholder:text-muted-foreground/60 focus:border-ink/20 focus:bg-surface focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <label htmlFor="goal-due-date" className="sr-only">
                  {activePeriod === 'overall'
                    ? 'Target date (optional)'
                    : 'Target date'}
                </label>
                <input
                  id="goal-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value) {
                      setDueDate(value);
                    } else if (activePeriod === 'overall') {
                      setDueDate('');
                    } else {
                      setDueDate(getDefaultDueDate(activePeriod, todayKey));
                    }
                  }}
                  className="h-9 w-[140px] rounded-xl border border-line bg-surface-muted/60 px-2.5 text-[12px] text-ink focus:border-ink/20 focus:bg-surface focus:outline-none"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={!newGoalTitle.trim()}
                  className="h-9 shrink-0 rounded-xl bg-brand px-3.5 text-white hover:bg-brand-deep"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </div>
            </form>
            {dueDateHint && (
              <p className="mt-2 text-[11px] text-muted-foreground/80">
                {dueDateHint}
              </p>
            )}
          </div>

          <div className="min-h-0 flex-1 px-3 py-3 sm:px-4">
            {goalsForPeriod.active.length === 0 &&
            goalsForPeriod.completed.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-muted/40 px-4 py-10 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                  <Target className="h-5 w-5" />
                </span>
                <p className="text-[13px] font-medium text-ink">
                  No {activePeriod} goals yet
                </p>
                <p className="max-w-[280px] text-xs leading-relaxed text-muted-foreground">
                  Add one above and check it off when it&apos;s done.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {goalsForPeriod.active.length > 0 && (
                  <div>
                    {goalsForPeriod.completed.length > 0 && (
                      <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                        In progress
                      </p>
                    )}
                    <div className="space-y-0.5">
                      {goalsForPeriod.active.map((goal) => {
                        const isEditing = editingGoalId === goal.id;
                        const isOverdue = Boolean(
                          goal.dueDate && goal.dueDate < todayKey
                        );
                        return (
                          <div
                            key={goal.id}
                            className="group flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-ink/[0.025]"
                          >
                            <button
                              type="button"
                              onClick={() => void toggleGoal(goal)}
                              aria-label={`Complete ${goal.title}`}
                              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-ink/20 text-transparent transition-colors hover:border-brand hover:bg-brand/10"
                            >
                              <Check className="h-3 w-3" strokeWidth={3} />
                            </button>
                            <div className="min-w-0 flex-1">
                              {isEditing ? (
                                <input
                                  autoFocus
                                  value={editGoalDraft}
                                  onChange={(event) =>
                                    setEditGoalDraft(event.target.value)
                                  }
                                  onFocus={(event) =>
                                    event.currentTarget.select()
                                  }
                                  onBlur={() => {
                                    if (cancelGoalEditRef.current) {
                                      cancelGoalEditRef.current = false;
                                      return;
                                    }
                                    void commitGoalEdit(goal);
                                  }}
                                  onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                      event.preventDefault();
                                      event.currentTarget.blur();
                                    }
                                    if (event.key === 'Escape') {
                                      cancelGoalEditRef.current = true;
                                      setEditingGoalId(null);
                                      setEditGoalDraft('');
                                    }
                                  }}
                                  aria-label="Edit goal title"
                                  maxLength={300}
                                  className="w-full rounded-lg border border-brand/40 bg-surface px-2 py-0.5 text-[13px] font-medium text-ink outline-none ring-2 ring-brand/15"
                                />
                              ) : (
                                <p
                                  onDoubleClick={() => startEditingGoal(goal)}
                                  className="break-words text-[13px] font-medium leading-snug text-ink"
                                >
                                  {goal.title}
                                </p>
                              )}
                              <span
                                className={cn(
                                  'mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium',
                                  isOverdue
                                    ? 'bg-destructive/10 text-destructive'
                                    : 'bg-ink/[0.04] text-muted-foreground'
                                )}
                              >
                                <CalendarDays className="h-3 w-3" />
                                {goal.dueDate
                                  ? formatDateKeyShort(goal.dueDate, todayKey)
                                  : 'No target date'}
                                {isOverdue ? ' · overdue' : ''}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => startEditingGoal(goal)}
                                aria-label={`Edit ${goal.title}`}
                                title="Edit goal"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteGoalTarget(goal)}
                                aria-label={`Delete ${goal.title}`}
                                title="Delete goal"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {goalsForPeriod.completed.length > 0 && (
                  <div>
                    {goalsForPeriod.active.length > 0 && (
                      <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                        Completed
                      </p>
                    )}
                    <div className="space-y-0.5">
                      {goalsForPeriod.completed.map((goal) => {
                        const isEditing = editingGoalId === goal.id;
                        return (
                          <div
                            key={goal.id}
                            className="group flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-ink/[0.025]"
                          >
                            <button
                              type="button"
                              onClick={() => void toggleGoal(goal)}
                              aria-label={`Mark ${goal.title} as not complete`}
                              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-brand bg-brand text-white transition-colors hover:bg-brand-deep"
                            >
                              <Check className="h-3 w-3" strokeWidth={3} />
                            </button>
                            <div className="min-w-0 flex-1">
                              {isEditing ? (
                                <input
                                  autoFocus
                                  value={editGoalDraft}
                                  onChange={(event) =>
                                    setEditGoalDraft(event.target.value)
                                  }
                                  onFocus={(event) =>
                                    event.currentTarget.select()
                                  }
                                  onBlur={() => {
                                    if (cancelGoalEditRef.current) {
                                      cancelGoalEditRef.current = false;
                                      return;
                                    }
                                    void commitGoalEdit(goal);
                                  }}
                                  onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                      event.preventDefault();
                                      event.currentTarget.blur();
                                    }
                                    if (event.key === 'Escape') {
                                      cancelGoalEditRef.current = true;
                                      setEditingGoalId(null);
                                      setEditGoalDraft('');
                                    }
                                  }}
                                  aria-label="Edit goal title"
                                  maxLength={300}
                                  className="w-full rounded-lg border border-brand/40 bg-surface px-2 py-0.5 text-[13px] font-medium text-ink outline-none ring-2 ring-brand/15"
                                />
                              ) : (
                                <p
                                  onDoubleClick={() => startEditingGoal(goal)}
                                  className="break-words text-[13px] font-medium leading-snug text-muted-foreground line-through"
                                >
                                  {goal.title}
                                </p>
                              )}
                              <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-ink/[0.04] px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                                <CalendarDays className="h-3 w-3" />
                                {goal.dueDate
                                  ? formatDateKeyShort(goal.dueDate, todayKey)
                                  : 'No target date'}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => startEditingGoal(goal)}
                                aria-label={`Edit ${goal.title}`}
                                title="Edit goal"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteGoalTarget(goal)}
                                aria-label={`Delete ${goal.title}`}
                                title="Delete goal"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Daily checklist */}
        <section className="surface-card flex min-w-0 flex-col overflow-hidden">
          <div className="border-b border-line/70 px-4 py-4 sm:px-5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
                <ListChecks className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold text-ink">
                  Daily checklist
                </h2>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  Check things off as you go — each day has its own list.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-line bg-surface-muted/60 p-1">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDate((current) =>
                      addDaysToKey(current, -1)
                    )
                  }
                  aria-label="Previous day"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(event) => {
                    if (event.target.value) setSelectedDate(event.target.value);
                  }}
                  aria-label="Checklist date"
                  className="h-7 bg-transparent px-1 text-[12.5px] font-medium text-ink focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDate((current) =>
                      addDaysToKey(current, 1)
                    )
                  }
                  aria-label="Next day"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              {selectedDate !== todayKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayKey)}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-line bg-surface px-2.5 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Today
                </button>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 text-[12px]">
              <span className="truncate font-medium text-ink">
                {formatDateKeyFull(selectedDate)}
              </span>
              <span className="shrink-0 text-muted-foreground">
                {doneCount} of {dayItems.length} done
              </span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <Progress
                value={dayPercent}
                className="h-1.5 flex-1"
                aria-label="Daily checklist progress"
              />
              <span className="w-9 shrink-0 text-right text-[11px] font-medium text-muted-foreground">
                {dayPercent}%
              </span>
            </div>
          </div>

          <div className="border-b border-line/70 px-4 py-4 sm:px-5">
            <form
              onSubmit={addChecklistItem}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={newItemTitle}
                onChange={(event) => setNewItemTitle(event.target.value)}
                placeholder="Add a task for this day…"
                aria-label="New checklist item"
                maxLength={300}
                className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-surface-muted/60 px-3 text-[13px] text-ink placeholder:text-muted-foreground/60 focus:border-ink/20 focus:bg-surface focus:outline-none"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!newItemTitle.trim()}
                className="h-9 shrink-0 rounded-xl bg-brand px-3 text-white hover:bg-brand-deep"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </form>
          </div>

          <div className="min-h-0 flex-1 px-3 py-3 sm:px-4">
            {dayItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-muted/40 px-4 py-10 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                  <ListChecks className="h-5 w-5" />
                </span>
                <p className="text-[13px] font-medium text-ink">
                  No tasks for this day yet
                </p>
                <p className="max-w-[280px] text-xs leading-relaxed text-muted-foreground">
                  Add a task above to start your checklist.
                </p>
                {previousUnfinished.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void carryOver()}
                    disabled={carryingOver}
                    className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50"
                  >
                    {carryingOver ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                    Carry over {previousUnfinished.length} unfinished from{' '}
                    {formatDateKeyShort(previousDayKey, todayKey)}
                  </button>
                )}
              </div>
            ) : (
              <>
                <ul className="space-y-0.5">
                  {dayItems.map((item) => {
                    const isEditing = editingItemId === item.id;
                    return (
                      <li
                        key={item.id}
                        className="group flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-ink/[0.025]"
                      >
                        <button
                          type="button"
                          onClick={() => void toggleChecklistItem(item)}
                          aria-label={
                            item.completed
                              ? `Mark ${item.title} as not done`
                              : `Mark ${item.title} as done`
                          }
                          className={cn(
                            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                            item.completed
                              ? 'border-brand bg-brand text-white hover:bg-brand-deep'
                              : 'border-ink/20 text-transparent hover:border-brand hover:bg-brand/10'
                          )}
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </button>
                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <input
                              autoFocus
                              value={editItemDraft}
                              onChange={(event) =>
                                setEditItemDraft(event.target.value)
                              }
                              onFocus={(event) =>
                                event.currentTarget.select()
                              }
                              onBlur={() => {
                                if (cancelItemEditRef.current) {
                                  cancelItemEditRef.current = false;
                                  return;
                                }
                                void commitItemEdit(item);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  event.currentTarget.blur();
                                }
                                if (event.key === 'Escape') {
                                  cancelItemEditRef.current = true;
                                  setEditingItemId(null);
                                  setEditItemDraft('');
                                }
                              }}
                              aria-label="Edit task"
                              maxLength={300}
                              className="w-full rounded-lg border border-brand/40 bg-surface px-2 py-0.5 text-[13px] font-medium text-ink outline-none ring-2 ring-brand/15"
                            />
                          ) : (
                            <p
                              onDoubleClick={() => startEditingItem(item)}
                              className={cn(
                                'break-words text-[13px] font-medium leading-snug',
                                item.completed
                                  ? 'text-muted-foreground line-through'
                                  : 'text-ink'
                              )}
                            >
                              {item.title}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => startEditingItem(item)}
                            aria-label={`Edit ${item.title}`}
                            title="Edit task"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeChecklistItem(item)}
                            aria-label={`Delete ${item.title}`}
                            title="Delete task"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {previousUnfinished.length > 0 && (
                  <div className="mt-3 flex justify-center border-t border-line/60 pt-3">
                    <button
                      type="button"
                      onClick={() => void carryOver()}
                      disabled={carryingOver}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50"
                    >
                      {carryingOver ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      Carry over {previousUnfinished.length} unfinished from{' '}
                      {formatDateKeyShort(previousDayKey, todayKey)}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={!!deleteGoalTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteGoalTarget(null);
        }}
        destructive
        title={`Delete “${deleteGoalTarget?.title || 'goal'}”?`}
        description="This goal will be permanently removed. This action cannot be undone."
        confirmLabel="Delete goal"
        onConfirm={confirmDeleteGoal}
      />
    </div>
  );
};

export default GoalsPlanner;

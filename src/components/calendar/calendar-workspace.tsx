'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { v4 } from 'uuid';
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';

import type {
  ChecklistItem,
  DayTheme,
  Goal,
  Weekday,
} from '@/lib/supabase/supabase.types';
import {
  createChecklistItem,
  deleteChecklistItem,
  updateChecklistItem,
  updateGoal,
} from '@/lib/supabase/goals';
import { resetDayThemes, saveDayThemes } from '@/lib/supabase/day-themes';
import { formatDateKeyFull, parseDateKey, toDateKey } from '@/lib/date-utils';
import {
  CALENDAR_HEADER_WEEKDAYS,
  DEFAULT_WEEKLY_THEMES,
  getMonthGrid,
  getMonthLabel,
  getWeekdayInfo,
  shiftMonth,
  WEEKDAY_ORDER,
} from '@/lib/calendar-utils';
import { useToast } from '@/components/ui/use-toast';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface CalendarWorkspaceProps {
  workspaceId: string;
  workspaceTitle: string;
  initialThemes: DayTheme[];
  initialChecklist: ChecklistItem[];
  initialGoals: Goal[];
  initialSeeded: boolean;
  setupError?: string | null;
}

type ThemeEntry = { theme: string; focus: string };
type ThemeMap = Record<Weekday, ThemeEntry>;

const emptyThemeMap = (): ThemeMap => ({
  0: { theme: '', focus: '' },
  1: { theme: '', focus: '' },
  2: { theme: '', focus: '' },
  3: { theme: '', focus: '' },
  4: { theme: '', focus: '' },
  5: { theme: '', focus: '' },
  6: { theme: '', focus: '' },
});

const toThemeMap = (rows: DayTheme[]): ThemeMap => {
  const map = emptyThemeMap();
  rows.forEach((row) => {
    if (row.weekday >= 0 && row.weekday <= 6) {
      map[row.weekday as Weekday] = {
        theme: row.theme || '',
        focus: row.focus || '',
      };
    }
  });
  return map;
};

const CalendarWorkspace: React.FC<CalendarWorkspaceProps> = ({
  workspaceId,
  workspaceTitle,
  initialThemes,
  initialChecklist,
  initialGoals,
  initialSeeded,
  setupError,
}) => {
  const { toast } = useToast();

  const [todayKey, setTodayKey] = useState('');
  const [viewYear, setViewYear] = useState(0);
  const [viewMonth, setViewMonth] = useState(0);
  const [selectedDate, setSelectedDate] = useState('');

  const [themes, setThemes] = useState<ThemeMap>(() =>
    toThemeMap(initialThemes)
  );
  const [draftThemes, setDraftThemes] = useState<ThemeMap>(() =>
    toThemeMap(initialThemes)
  );
  const [seededNotice, setSeededNotice] = useState(initialSeeded);
  const [savingThemes, setSavingThemes] = useState(false);
  const [resettingThemes, setResettingThemes] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const [items, setItems] = useState<ChecklistItem[]>(initialChecklist);
  const [goals, setGoals] = useState<Goal[]>(initialGoals);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  // Resolve "today" on the client so server and browser timezones agree.
  useEffect(() => {
    const now = new Date();
    const key = toDateKey(now);
    setTodayKey(key);
    setSelectedDate(key);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  }, []);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, ChecklistItem[]>();
    items.forEach((item) => {
      const list = map.get(item.checklistDate) || [];
      list.push(item);
      map.set(item.checklistDate, list);
    });
    return map;
  }, [items]);

  const openGoalsByDate = useMemo(() => {
    const map = new Map<string, Goal[]>();
    goals
      .filter((goal) => !goal.completed && goal.dueDate)
      .forEach((goal) => {
        const dueDate = goal.dueDate as string;
        const list = map.get(dueDate) || [];
        list.push(goal);
        map.set(dueDate, list);
      });
    return map;
  }, [goals]);

  const monthCells = useMemo(
    () => (todayKey ? getMonthGrid(viewYear, viewMonth, todayKey) : []),
    [viewYear, viewMonth, todayKey]
  );

  const selectedWeekday = selectedDate
    ? (parseDateKey(selectedDate).getDay() as Weekday)
    : 0;
  const selectedTheme = themes[selectedWeekday];
  const selectedWeekdayInfo = getWeekdayInfo(selectedWeekday);

  const selectedDayItems = useMemo(
    () =>
      (itemsByDate.get(selectedDate) || [])
        .slice()
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [itemsByDate, selectedDate]
  );

  const selectedDayGoals = useMemo(
    () =>
      goals
        .filter((goal) => goal.dueDate === selectedDate)
        .sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          return a.createdAt.localeCompare(b.createdAt);
        }),
    [goals, selectedDate]
  );

  const themesDirty = useMemo(
    () =>
      WEEKDAY_ORDER.some(
        (weekday) =>
          draftThemes[weekday].theme !== themes[weekday].theme ||
          draftThemes[weekday].focus !== themes[weekday].focus
      ),
    [draftThemes, themes]
  );

  const goToMonth = (delta: number) => {
    const next = shiftMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.monthIndex);
  };

  const goToToday = () => {
    if (!todayKey) return;
    const date = parseDateKey(todayKey);
    setViewYear(date.getFullYear());
    setViewMonth(date.getMonth());
    setSelectedDate(todayKey);
  };

  const selectDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    const date = parseDateKey(dateKey);
    setViewYear(date.getFullYear());
    setViewMonth(date.getMonth());
  };

  const updateDraftTheme = (
    weekday: Weekday,
    field: keyof ThemeEntry,
    value: string
  ) => {
    setDraftThemes((previous) => ({
      ...previous,
      [weekday]: { ...previous[weekday], [field]: value },
    }));
  };

  const handleSaveThemes = async () => {
    if (savingThemes || !themesDirty) return;
    setSavingThemes(true);

    const entries = WEEKDAY_ORDER.map((weekday) => ({
      weekday,
      theme: draftThemes[weekday].theme.trim(),
      focus: draftThemes[weekday].focus.trim(),
    }));

    const { data, error } = await saveDayThemes(workspaceId, entries);
    setSavingThemes(false);

    if (error || !data) {
      toast({
        title: 'Could not save themes',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    const savedMap = toThemeMap(data);
    setThemes(savedMap);
    setDraftThemes(savedMap);
    setSeededNotice(false);
    toast({
      title: 'Weekly themes saved',
      description: 'Your calendar now follows the new weekly rhythm.',
    });
  };

  const handleResetThemes = async () => {
    if (resettingThemes) return;
    setResettingThemes(true);

    const { data, error } = await resetDayThemes(workspaceId);
    setResettingThemes(false);

    if (error || !data) {
      toast({
        title: 'Could not reset themes',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      throw new Error(error || 'Could not reset themes');
    }

    const resetMap = toThemeMap(data);
    setThemes(resetMap);
    setDraftThemes(resetMap);
    setSeededNotice(false);
    setConfirmResetOpen(false);
    toast({
      title: 'Themes reset',
      description:
        'Restored the weekly robotics learning schedule for every weekday.',
    });
  };

  const addTask = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = newTaskTitle.trim();
    if (!title || !selectedDate) return;

    const id = v4();
    const optimistic: ChecklistItem = {
      id,
      createdAt: new Date().toISOString(),
      workspaceId,
      title,
      checklistDate: selectedDate,
      completed: false,
      completedAt: null,
    };

    setItems((previous) => [...previous, optimistic]);
    setNewTaskTitle('');

    const { data, error } = await createChecklistItem({
      id,
      workspaceId,
      title,
      checklistDate: selectedDate,
    });

    if (error || !data) {
      setItems((previous) => previous.filter((entry) => entry.id !== id));
      setNewTaskTitle(title);
      toast({
        title: 'Could not add task',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    setItems((previous) =>
      previous.map((entry) => (entry.id === id ? data : entry))
    );
  };

  const toggleTask = async (item: ChecklistItem) => {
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

  const removeTask = async (item: ChecklistItem) => {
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

  const toggleGoal = async (goal: Goal) => {
    const nextCompleted = !goal.completed;
    const completedAt = nextCompleted ? new Date().toISOString() : null;

    setGoals((previous) =>
      previous.map((entry) =>
        entry.id === goal.id
          ? { ...entry, completed: nextCompleted, completedAt }
          : entry
      )
    );

    const { data, error } = await updateGoal(goal.id, {
      completed: nextCompleted,
    });

    if (error || !data) {
      setGoals((previous) =>
        previous.map((entry) => (entry.id === goal.id ? goal : entry))
      );
      toast({
        title: 'Could not update goal',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    setGoals((previous) =>
      previous.map((entry) => (entry.id === goal.id ? data : entry))
    );
  };

  if (!todayKey || !selectedDate) {
    return (
      <div
        className="mx-auto w-full max-w-[1100px] px-5 py-7 sm:px-8 sm:py-9"
        role="status"
        aria-label="Loading calendar"
      >
        <div className="space-y-2">
          <Skeleton className="h-3 w-24 rounded-full" />
          <Skeleton className="h-8 w-56 max-w-full" />
          <Skeleton className="h-3.5 w-72 max-w-full" />
        </div>
        <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <div className="surface-card space-y-3 p-4 sm:p-5">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-[420px] w-full rounded-xl" />
          </div>
          <div className="space-y-5">
            <div className="surface-card space-y-3 p-5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
            <div className="surface-card space-y-3 p-5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-64 w-full rounded-xl" />
            </div>
          </div>
        </div>
        <span className="sr-only">Loading calendar…</span>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 py-7 sm:px-8 sm:py-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <span className="section-label px-0">Plan &amp; track</span>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
            Calendar
          </h1>
          <p className="text-[13px] text-muted-foreground">
            Weekly themes, tasks and goals for “{workspaceTitle}”
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5" />
          {formatDateKeyFull(todayKey)}
        </span>
      </div>

      {setupError && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-amber-800 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Could not reach calendar storage</p>
            <p className="text-amber-800/80 dark:text-amber-200/80">
              {setupError}. Make sure the database is connected and the
              Supabase migration has been applied.
            </p>
          </div>
        </div>
      )}

      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Month calendar */}
        <section
          className="surface-card min-w-0 overflow-hidden"
          aria-labelledby="month-calendar-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <h2
                id="month-calendar-heading"
                className="text-[16px] font-semibold text-ink"
              >
                {getMonthLabel(viewYear, viewMonth)}
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Pick a day to see its theme, tasks and goals.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToMonth(-1)}
                aria-label="Previous month"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => goToMonth(1)}
                aria-label="Next month"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goToToday}
                className="ml-1 inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Today
              </button>
            </div>
          </div>

          <div className="px-2 pb-3 pt-3 sm:px-3">
            <div className="grid grid-cols-7 gap-1">
              {CALENDAR_HEADER_WEEKDAYS.map((weekday) => (
                <div
                  key={weekday.value}
                  className="px-1 py-1 text-center text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground/80"
                >
                  <span className="hidden sm:inline">{weekday.name}</span>
                  <span className="sm:hidden">{weekday.short}</span>
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {monthCells.map((cell) => {
                const dayItems = itemsByDate.get(cell.dateKey) || [];
                const dayOpenTasks = dayItems.filter(
                  (item) => !item.completed
                ).length;
                const dayOpenGoals = (
                  openGoalsByDate.get(cell.dateKey) || []
                ).length;
                const openCount = dayOpenTasks + dayOpenGoals;
                const hasDoneTasks = dayItems.some((item) => item.completed);
                const themeEntry = themes[cell.weekday];
                const weekdayInfo = getWeekdayInfo(cell.weekday);
                const isSelected = cell.dateKey === selectedDate;
                const cellLabel = [
                  formatDateKeyFull(cell.dateKey),
                  themeEntry.theme || 'No theme',
                  openCount > 0
                    ? `${openCount} open item${openCount === 1 ? '' : 's'}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => selectDate(cell.dateKey)}
                    aria-label={cellLabel}
                    aria-pressed={isSelected}
                    title={
                      themeEntry.focus
                        ? `${weekdayInfo.name}: ${themeEntry.theme || 'No theme'} — ${themeEntry.focus}`
                        : `${weekdayInfo.name}: ${themeEntry.theme || 'No theme'}`
                    }
                    className={cn(
                      'flex min-h-[82px] min-w-0 flex-col items-stretch rounded-xl border px-1.5 py-1.5 text-left transition-all sm:min-h-[104px] sm:px-2',
                      isSelected
                        ? 'border-brand/60 bg-brand-soft/40 ring-2 ring-brand/15'
                        : cell.inMonth
                        ? 'border-line/70 bg-surface hover:border-line hover:bg-ink/[0.025]'
                        : 'border-transparent bg-surface-muted/30 hover:bg-ink/[0.025]',
                      !cell.inMonth && 'opacity-60'
                    )}
                  >
                    <span className="flex items-center justify-between gap-1">
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold sm:h-6.5 sm:w-6.5',
                          cell.isToday
                            ? 'bg-brand text-white'
                            : isSelected
                            ? 'bg-surface text-ink shadow-pill'
                            : 'text-ink/80'
                        )}
                      >
                        {cell.day}
                      </span>
                      {openCount > 0 ? (
                        <span
                          className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-ink/[0.06] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-muted-foreground"
                          title={`${openCount} open item${
                            openCount === 1 ? '' : 's'
                          }`}
                        >
                          {openCount}
                        </span>
                      ) : hasDoneTasks ? (
                        <Check
                          className="h-3 w-3 shrink-0 text-brand-deep"
                          aria-hidden="true"
                        />
                      ) : null}
                    </span>

                    {themeEntry.theme ? (
                      <span
                        className={cn(
                          'mt-1.5 block truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-snug sm:text-[10.5px]',
                          isSelected
                            ? 'bg-surface/80 text-brand-deep'
                            : 'bg-brand-soft text-brand-deep'
                        )}
                      >
                        {themeEntry.theme}
                      </span>
                    ) : (
                      <span className="mt-1.5 block truncate px-1.5 py-0.5 text-[10px] text-muted-foreground/60">
                        No theme
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right column: selected day + weekly themes */}
        <div className="min-w-0 space-y-5">
          <section
            className="surface-card min-w-0 overflow-hidden"
            aria-labelledby="selected-day-heading"
          >
            <div className="border-b border-line/70 px-4 py-4 sm:px-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
                    <CalendarDays className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id="selected-day-heading"
                      className="truncate text-[14.5px] font-semibold text-ink"
                    >
                      {formatDateKeyFull(selectedDate)}
                    </h2>
                    <p className="mt-0.5 text-[12px] text-muted-foreground">
                      {selectedDayItems.length} task
                      {selectedDayItems.length === 1 ? '' : 's'} ·{' '}
                      {selectedDayGoals.length} goal
                      {selectedDayGoals.length === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                {selectedDate !== todayKey && (
                  <button
                    type="button"
                    onClick={goToToday}
                    className="shrink-0 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                  >
                    Today
                  </button>
                )}
              </div>

              <div className="mt-3 rounded-xl border border-brand/15 bg-brand-soft/40 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-deep/70">
                  {selectedWeekdayInfo.name} theme
                </p>
                <p className="mt-0.5 text-[13px] font-semibold leading-snug text-ink">
                  {selectedTheme.theme || 'No theme set'}
                </p>
                {selectedTheme.focus ? (
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
                    {selectedTheme.focus}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-4 px-4 py-4 sm:px-5">
              {selectedDayGoals.length > 0 && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                    <Target className="h-3 w-3" />
                    Goals due
                  </p>
                  <div className="space-y-0.5">
                    {selectedDayGoals.map((goal) => (
                      <div
                        key={goal.id}
                        className="group flex items-start gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-ink/[0.025]"
                      >
                        <button
                          type="button"
                          onClick={() => void toggleGoal(goal)}
                          aria-label={
                            goal.completed
                              ? `Mark ${goal.title} as not complete`
                              : `Complete ${goal.title}`
                          }
                          className={cn(
                            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                            goal.completed
                              ? 'border-brand bg-brand text-white hover:bg-brand-deep'
                              : 'border-ink/20 text-transparent hover:border-brand hover:bg-brand/10'
                          )}
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              'break-words text-[13px] font-medium leading-snug',
                              goal.completed
                                ? 'text-muted-foreground line-through'
                                : 'text-ink'
                            )}
                          >
                            {goal.title}
                          </p>
                          <span className="mt-0.5 inline-flex rounded-md bg-ink/[0.04] px-1.5 py-0.5 text-[10px] font-medium capitalize text-muted-foreground">
                            {goal.period} goal
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  <ListChecks className="h-3 w-3" />
                  Daily checklist
                </p>

                {selectedDayItems.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-line bg-surface-muted/40 px-3 py-3 text-[12px] text-muted-foreground">
                    No tasks for this day yet.
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {selectedDayItems.map((item) => (
                      <div
                        key={item.id}
                        className="group flex items-start gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-ink/[0.025]"
                      >
                        <button
                          type="button"
                          onClick={() => void toggleTask(item)}
                          aria-label={
                            item.completed
                              ? `Mark ${item.title} as not complete`
                              : `Complete ${item.title}`
                          }
                          className={cn(
                            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                            item.completed
                              ? 'border-brand bg-brand text-white hover:bg-brand-deep'
                              : 'border-ink/20 text-transparent hover:border-brand hover:bg-brand/10'
                          )}
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </button>
                        <p
                          className={cn(
                            'min-w-0 flex-1 break-words text-[13px] font-medium leading-snug',
                            item.completed
                              ? 'text-muted-foreground line-through'
                              : 'text-ink'
                          )}
                        >
                          {item.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => void removeTask(item)}
                          aria-label={`Delete ${item.title}`}
                          title="Delete task"
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground/70 opacity-100 transition-colors hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={addTask} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(event) => setNewTaskTitle(event.target.value)}
                    placeholder="Add a task for this day…"
                    aria-label="New task for selected day"
                    maxLength={300}
                    className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-surface-muted/60 px-3 text-[13px] text-ink placeholder:text-muted-foreground/60 focus:border-ink/20 focus:bg-surface focus:outline-none"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!newTaskTitle.trim()}
                    className="h-9 shrink-0 rounded-xl bg-brand px-3 text-white hover:bg-brand-deep"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </Button>
                </form>
              </div>
            </div>
          </section>

          <section
            className="surface-card min-w-0 overflow-hidden"
            aria-labelledby="weekly-themes-heading"
          >
            <div className="border-b border-line/70 px-4 py-4 sm:px-5">
              <div className="flex items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
                  <Palette className="h-4 w-4" />
                </span>
                <div>
                  <h2
                    id="weekly-themes-heading"
                    className="text-[14.5px] font-semibold text-ink"
                  >
                    Weekly themes
                  </h2>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">
                    Give each day of the week its own theme and primary focus.
                  </p>
                </div>
              </div>
              {seededNotice ? (
                <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-ink/[0.035] px-2.5 py-2 text-[11.5px] leading-snug text-muted-foreground">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-deep" />
                  <span>
                    Seeded with the weekly robotics learning schedule. Edit any
                    day and save to make it yours.
                  </span>
                </p>
              ) : null}
            </div>

            <div className="space-y-2.5 px-4 py-4 sm:px-5">
              {WEEKDAY_ORDER.map((weekday) => {
                const info = getWeekdayInfo(weekday);
                const isTodayWeekday = Boolean(todayKey) && weekday === selectedWeekday;
                return (
                  <div
                    key={weekday}
                    className="grid gap-1.5 sm:grid-cols-[72px_minmax(0,1fr)] sm:items-start sm:gap-2.5"
                  >
                    <div className="flex items-center gap-1.5 pt-1.5">
                      <span className="text-[12px] font-semibold text-ink">
                        {info.name}
                      </span>
                      {isTodayWeekday ? (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand"
                          title="Selected day's weekday"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <label className="sr-only" htmlFor={`theme-${weekday}`}>
                        {info.name} theme
                      </label>
                      <input
                        id={`theme-${weekday}`}
                        type="text"
                        value={draftThemes[weekday].theme}
                        onChange={(event) =>
                          updateDraftTheme(weekday, 'theme', event.target.value)
                        }
                        placeholder={`${info.name} theme`}
                        maxLength={140}
                        className="h-8 w-full rounded-lg border border-line bg-surface-muted/60 px-2.5 text-[12.5px] font-medium text-ink placeholder:text-muted-foreground/55 focus:border-ink/20 focus:bg-surface focus:outline-none"
                      />
                      <label className="sr-only" htmlFor={`focus-${weekday}`}>
                        {info.name} primary focus
                      </label>
                      <input
                        id={`focus-${weekday}`}
                        type="text"
                        value={draftThemes[weekday].focus}
                        onChange={(event) =>
                          updateDraftTheme(weekday, 'focus', event.target.value)
                        }
                        placeholder="Primary focus"
                        maxLength={500}
                        className="h-8 w-full rounded-lg border border-line bg-surface-muted/40 px-2.5 text-[12px] text-muted-foreground placeholder:text-muted-foreground/50 focus:border-ink/20 focus:bg-surface focus:text-ink focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 px-4 py-3.5 sm:px-5">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                disabled={resettingThemes || savingThemes}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-60"
              >
                {resettingThemes ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                Reset schedule
              </button>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleSaveThemes()}
                disabled={!themesDirty || savingThemes || resettingThemes}
                className="h-8 rounded-lg bg-brand px-3 text-[12px] text-white hover:bg-brand-deep"
              >
                {savingThemes ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
                Save themes
              </Button>
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        onOpenChange={setConfirmResetOpen}
        destructive
        title="Reset weekly themes?"
        description={`This replaces all seven day themes with the default robotics learning schedule: ${DEFAULT_WEEKLY_THEMES.map(
          (entry) => getWeekdayInfo(entry.weekday).name
        ).join(', ')}.`}
        confirmLabel="Reset to robotics schedule"
        cancelLabel="Cancel"
        onConfirm={handleResetThemes}
      />
    </div>
  );
};

export default CalendarWorkspace;

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Sparkles } from 'lucide-react';

import type { DayTheme, Weekday } from '@/lib/supabase/supabase.types';
import { getWeekdayInfo } from '@/lib/calendar-utils';

interface TodayThemeBadgeProps {
  workspaceId: string;
  themes: DayTheme[];
}

/**
 * Shows the current day's theme at the top of the workspace dashboard. "Today"
 * is resolved on the client so it matches the user's local calendar day.
 */
const TodayThemeBadge: React.FC<TodayThemeBadgeProps> = ({
  workspaceId,
  themes,
}) => {
  const [weekday, setWeekday] = useState<Weekday | null>(null);
  const [todayLabel, setTodayLabel] = useState('');

  useEffect(() => {
    const now = new Date();
    setWeekday(now.getDay() as Weekday);
    setTodayLabel(
      now.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      })
    );
  }, []);

  if (weekday === null) return null;

  const theme = themes.find((entry) => entry.weekday === weekday);
  const info = getWeekdayInfo(weekday);
  if (!theme || (!theme.theme && !theme.focus)) return null;

  return (
    <div className="mt-6">
      <div className="flex items-start gap-3 rounded-2xl border border-brand/20 bg-brand-soft/50 px-4 py-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface/70 text-brand-deep">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-deep/70">
            <span>{info.name} theme</span>
            {todayLabel ? (
              <span className="font-medium normal-case tracking-normal text-muted-foreground">
                · {todayLabel}
              </span>
            ) : null}
          </p>
          <p className="mt-0.5 break-words text-[14px] font-semibold leading-snug text-ink">
            {theme.theme || 'No theme set for today'}
          </p>
          {theme.focus ? (
            <p className="mt-0.5 break-words text-[12px] leading-relaxed text-muted-foreground">
              {theme.focus}
            </p>
          ) : null}
        </div>
        <Link
          href={`/dashboard/${workspaceId}/calendar`}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-brand/20 bg-surface/70 px-2.5 py-1.5 text-[11.5px] font-medium text-brand-deep transition-colors hover:bg-surface"
          aria-label="Open calendar"
          title="Open calendar"
        >
          <CalendarDays className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Calendar</span>
        </Link>
      </div>
    </div>
  );
};

export default TodayThemeBadge;

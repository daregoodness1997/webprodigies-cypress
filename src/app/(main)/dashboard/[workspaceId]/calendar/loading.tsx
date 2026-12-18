import React from 'react';

import { Skeleton } from '@/components/ui/skeleton';

const CalendarLoading = () => {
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
};

export default CalendarLoading;

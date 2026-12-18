import React from 'react';

import { Skeleton } from '@/components/ui/skeleton';

const GoalsLoading = () => {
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
          <div key={card} className="surface-card space-y-4 p-5">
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
};

export default GoalsLoading;

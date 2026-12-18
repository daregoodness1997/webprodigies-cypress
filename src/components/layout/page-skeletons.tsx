import React from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export const EditorPageSkeleton: React.FC = () => {
  return (
    <div
      className="mx-auto w-full max-w-[860px] px-5 py-7 sm:px-8 sm:py-9 lg:px-10"
      role="status"
      aria-label="Loading document"
    >
      <div className="flex items-start gap-3.5">
        <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-3 w-16 rounded-full" />
          <Skeleton className="h-8 w-64 max-w-full" />
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Skeleton className="h-7 w-24 rounded-lg" />
        <Skeleton className="h-7 w-28 rounded-lg" />
      </div>
      <div className="mt-6 space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-8">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-4/5" />
        <div className="space-y-3 pt-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </div>
      <span className="sr-only">Loading document…</span>
    </div>
  );
};

export const FilesPageSkeleton: React.FC = () => {
  return (
    <div
      className="mx-auto w-full max-w-[900px] px-5 py-7 sm:px-8 sm:py-9"
      role="status"
      aria-label="Loading files"
    >
      <div className="space-y-2">
        <Skeleton className="h-3 w-28 rounded-full" />
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-3.5 w-56 max-w-full" />
      </div>
      <div className="mt-7 space-y-4">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="surface-card overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-8 w-8 rounded-xl" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-2.5 w-16" />
                </div>
              </div>
              <Skeleton className="h-7 w-24 rounded-lg" />
            </div>
            <div className="space-y-2 px-4 py-3 sm:px-5">
              {[0, 1].map((row) => (
                <div
                  key={row}
                  className="flex items-center gap-2.5 py-1.5"
                >
                  <Skeleton className="h-7 w-7 rounded-lg" />
                  <Skeleton
                    className={cn(
                      'h-3.5',
                      row === 0 ? 'w-1/2' : 'w-2/5'
                    )}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Loading files…</span>
    </div>
  );
};

export const OverviewPageSkeleton: React.FC = () => {
  return (
    <div
      className="mx-auto w-full max-w-[900px] px-5 py-7 sm:px-8 sm:py-9"
      role="status"
      aria-label="Loading overview"
    >
      <div className="flex items-start gap-3.5">
        <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-3 w-20 rounded-full" />
          <Skeleton className="h-8 w-56 max-w-full" />
          <Skeleton className="h-3.5 w-64 max-w-full" />
        </div>
      </div>

      <div className="mt-7 space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-48 max-w-full" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1].map((card) => (
              <div
                key={card}
                className="surface-card flex items-start gap-3 p-4"
              >
                <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-32 max-w-full" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {[0, 1].map((section) => (
          <div key={section} className="surface-card overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-line/70 px-4 py-3.5 sm:px-5">
              <Skeleton className="h-8 w-8 shrink-0 rounded-xl" />
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-2.5 w-40 max-w-full" />
              </div>
            </div>
            <div className="divide-y divide-line/60">
              {[0, 1].map((row) => (
                <div
                  key={row}
                  className="flex items-center gap-3 px-4 py-3 sm:px-5"
                >
                  <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton
                      className={cn(
                        'h-3.5',
                        row === 0 ? 'w-1/2' : 'w-2/5'
                      )}
                    />
                    <Skeleton className="h-2.5 w-28" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Loading overview…</span>
    </div>
  );
};

export const FolderFilesSkeleton: React.FC = () => {
  return (
    <div
      className="ml-5 space-y-2 rounded-lg px-1.5 py-1.5"
      role="status"
      aria-label="Loading files in folder"
    >
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="flex items-center gap-2"
        >
          <Skeleton className="h-4 w-4 shrink-0 rounded-md" />
          <Skeleton
            className={cn(
              'h-3 rounded-md',
              row === 1 ? 'w-2/3' : 'w-4/5'
            )}
          />
        </div>
      ))}
      <span className="sr-only">Loading files…</span>
    </div>
  );
};

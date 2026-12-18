'use client';

import React from 'react';
import { Check } from 'lucide-react';

import { FOLDER_TYPE_LIST, FolderType } from '@/lib/folder-types';
import { cn } from '@/lib/utils';

interface FolderTypePickerProps {
  value: FolderType;
  onChange: (value: FolderType) => void;
  className?: string;
}

const FolderTypePicker: React.FC<FolderTypePickerProps> = ({
  value,
  onChange,
  className,
}) => {
  return (
    <div
      role="radiogroup"
      aria-label="Folder type"
      className={cn('grid gap-2 sm:grid-cols-2', className)}
    >
      {FOLDER_TYPE_LIST.map((definition) => {
        const active = definition.value === value;
        return (
          <button
            key={definition.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(definition.value)}
            className={cn(
              'flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors',
              active
                ? 'border-brand/50 bg-brand-soft/60 ring-1 ring-brand/20'
                : 'border-line bg-surface hover:bg-ink/[0.03]'
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-[16px] shadow-pill">
              {definition.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-[13px] font-semibold text-ink">
                  {definition.label}
                </span>
                {active ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-brand-deep" />
                ) : null}
              </span>
              <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">
                {definition.description}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default FolderTypePicker;

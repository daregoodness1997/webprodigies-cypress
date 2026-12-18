'use client';
import { useAppState } from '@/lib/providers/state-provider';
import { workspace } from '@/lib/supabase/supabase.types';
import React, { useEffect, useState } from 'react';
import SelectedWorkspace from './selected-workspace';
import CustomDialogTrigger from '../global/custom-dialog-trigger';
import WorkspaceCreator from '../global/workspace-creator';
import { ChevronDown, Plus } from 'lucide-react';
import Image from 'next/image';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';

interface WorkspaceDropdownProps {
  privateWorkspaces: workspace[] | [];
  sharedWorkspaces: workspace[] | [];
  collaboratingWorkspaces: workspace[] | [];
  defaultValue: workspace | undefined;
  compact?: boolean;
}

const WorkspaceDropdown: React.FC<WorkspaceDropdownProps> = ({
  privateWorkspaces,
  collaboratingWorkspaces,
  sharedWorkspaces,
  defaultValue,
  compact = false,
}) => {
  const supabase = createClientComponentClient();
  const { dispatch, state } = useAppState();
  const [selectedOption, setSelectedOption] = useState(defaultValue);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!state.workspaces.length) {
      dispatch({
        type: 'SET_WORKSPACES',
        payload: {
          workspaces: [
            ...privateWorkspaces,
            ...sharedWorkspaces,
            ...collaboratingWorkspaces,
          ].map((workspace) => ({ ...workspace, folders: [] })),
        },
      });
    }
  }, [privateWorkspaces, collaboratingWorkspaces, sharedWorkspaces]);

  const handleSelect = (option: workspace) => {
    setSelectedOption(option);
    setIsOpen(false);
  };

  useEffect(() => {
    const findSelectedWorkspace = state.workspaces.find(
      (workspace) => workspace.id === defaultValue?.id
    );
    if (findSelectedWorkspace) setSelectedOption(findSelectedWorkspace);
  }, [state, defaultValue]);

  const renderGroup = (label: string, options: workspace[]) => {
    if (!options.length) return null;
    return (
      <div className="space-y-0.5">
        <p className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
          {label}
        </p>
        {options.map((option) => (
          <SelectedWorkspace
            key={option.id}
            workspace={option}
            onClick={handleSelect}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        title={selectedOption?.title || 'Select a workspace'}
        className={`flex w-full items-center rounded-xl border border-line/80 bg-surface text-left shadow-pill transition-colors hover:border-ink/15 ${
          compact
            ? 'justify-center px-1.5 py-1.5'
            : 'justify-between gap-2 px-2 py-2'
        }`}
      >
        {selectedOption ? (
          <span
            className={`flex min-w-0 items-center ${
              compact ? 'justify-center' : 'flex-1 gap-2.5'
            }`}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface text-sm">
              {selectedOption.logo ? (
                <Image
                  src={
                    supabase.storage
                      .from('workspace-logos')
                      .getPublicUrl(selectedOption.logo).data.publicUrl
                  }
                  alt={`${selectedOption.title} logo`}
                  width={24}
                  height={24}
                  className="h-6 w-6 rounded-md object-cover"
                />
              ) : (
                <span>{selectedOption.iconId || '💼'}</span>
              )}
            </span>
            {!compact && (
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
                {selectedOption.title}
              </span>
            )}
          </span>
        ) : (
          <span className="truncate px-1 text-[13px] font-medium text-muted-foreground">
            Select workspace
          </span>
        )}
        {!compact && (
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-muted-foreground/70 transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        )}
      </button>
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          <div
            className={`absolute z-50 max-h-[320px] overflow-y-auto rounded-xl border border-line bg-popover p-1.5 text-popover-foreground shadow-float ${
              compact
                ? 'left-full top-0 ml-2 w-64'
                : 'left-0 top-full mt-1.5 w-full min-w-[220px]'
            }`}
          >
            {renderGroup('Private', privateWorkspaces)}
            {renderGroup('Shared', sharedWorkspaces)}
            {renderGroup('Collaborating', collaboratingWorkspaces)}
            <div className="mt-1 border-t border-line/70 pt-1">
              <CustomDialogTrigger
                header="Create A Workspace"
                content={<WorkspaceCreator />}
                description="Workspaces give you the power to collaborate with others. You can change your workspace privacy settings after creating the workspace too."
                className="w-full"
              >
                <div className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand/10 text-brand-deep">
                    <Plus className="h-3.5 w-3.5" />
                  </span>
                  Create workspace
                </div>
              </CustomDialogTrigger>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default WorkspaceDropdown;

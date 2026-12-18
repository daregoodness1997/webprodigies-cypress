'use client';

import React from 'react';
import Link from 'next/link';
import { FolderOpen, PanelLeft } from 'lucide-react';
import CypressDiamondIcon from '../icons/cypressDiamongIcon';
import WorkspaceDropdown from './workspace-dropdown';
import NativeNavigation from './native-navigation';
import FoldersDropdownList from './folders-dropdown-list';
import UserCard from './user-card';
import { SidebarData } from './sidebar-types';
import { cn } from '@/lib/utils';

interface SidebarContentProps extends SidebarData {
  collapsed?: boolean;
  showCollapse?: boolean;
  onToggleCollapse?: () => void;
}

const SidebarContent: React.FC<SidebarContentProps> = ({
  workspaceId,
  privateWorkspaces,
  sharedWorkspaces,
  collaboratingWorkspaces,
  workspaceFolders,
  profile,
  collapsed = false,
  showCollapse = true,
  onToggleCollapse,
}) => {
  const allWorkspaces = [
    ...privateWorkspaces,
    ...collaboratingWorkspaces,
    ...sharedWorkspaces,
  ];
  const defaultWorkspace = allWorkspaces.find(
    (workspace) => workspace.id === workspaceId
  );

  const collapseButton = (
    <button
      type="button"
      onClick={onToggleCollapse}
      title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
    >
      <PanelLeft className="h-4 w-4" />
    </button>
  );

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-3">
      <div
        className={cn(
          'min-h-0 flex-1 space-y-5 pb-1 pr-0.5',
          collapsed ? 'overflow-visible' : 'overflow-y-auto overflow-x-hidden'
        )}
      >
        <div
          className={cn(
            'flex items-center',
            collapsed ? 'justify-center' : 'justify-between px-0.5'
          )}
        >
          <Link
            href={`/dashboard/${workspaceId}`}
            className="flex items-center gap-2.5 overflow-hidden"
            title="cypress."
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand shadow-sm [&_svg_path]:fill-white">
              <CypressDiamondIcon className="h-4 w-4" />
            </span>
            {!collapsed && (
              <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight text-ink">
                cypress.
              </span>
            )}
          </Link>
          {!collapsed && showCollapse && collapseButton}
        </div>

        {collapsed && showCollapse && (
          <div className="flex justify-center">{collapseButton}</div>
        )}

        <WorkspaceDropdown
          privateWorkspaces={privateWorkspaces}
          sharedWorkspaces={sharedWorkspaces}
          collaboratingWorkspaces={collaboratingWorkspaces}
          defaultValue={defaultWorkspace}
          compact={collapsed}
        />

        <NativeNavigation
          myWorkspaceId={workspaceId}
          collapsed={collapsed}
        />

        {!collapsed ? (
          <div className="min-h-0">
            <FoldersDropdownList
              workspaceFolders={workspaceFolders}
              workspaceId={workspaceId}
            />
          </div>
        ) : (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand to view folders"
              aria-label="Expand to view folders"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <FolderOpen className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <UserCard
        profile={profile}
        collapsed={collapsed}
      />
    </div>
  );
};

export default SidebarContent;

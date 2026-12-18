'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { twMerge } from 'tailwind-merge';
import {
  BookMarked,
  CalendarDays,
  Home,
  ListChecks,
  Network,
  Plus,
  Settings as SettingsIcon,
  Trash2,
} from 'lucide-react';
import Settings from '../settings/settings';
import Trash from '../trash/trash';
import ModeToggle from '../global/mode-toggle';
import CustomDialogTrigger from '../global/custom-dialog-trigger';
import WorkspaceCreator from '../global/workspace-creator';
import { cn } from '@/lib/utils';

interface NativeNavigationProps {
  myWorkspaceId: string;
  className?: string;
  collapsed?: boolean;
}

const NativeNavigation: React.FC<NativeNavigationProps> = ({
  myWorkspaceId,
  className,
  collapsed = false,
}) => {
  const pathname = usePathname();
  const workspaceHref = `/dashboard/${myWorkspaceId}`;
  const calendarHref = `/dashboard/${myWorkspaceId}/calendar`;
  const goalsHref = `/dashboard/${myWorkspaceId}/goals`;
  const mindMapHref = `/dashboard/${myWorkspaceId}/mind-map`;
  const referencesHref = `/dashboard/${myWorkspaceId}/references`;
  const isHomeActive = pathname === workspaceHref;
  const isCalendarActive = pathname === calendarHref;
  const isGoalsActive = pathname === goalsHref;
  const isMindMapActive = pathname === mindMapHref;
  const isReferencesActive = pathname === referencesHref;

  const itemClassName = (active = false) =>
    cn(
      'flex w-full items-center rounded-xl border text-[13px] font-medium transition-all',
      collapsed ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-2.5 py-2',
      active
        ? 'border-line/80 bg-surface text-ink shadow-pill'
        : 'border-transparent text-muted-foreground hover:bg-ink/5 hover:text-ink'
    );

  const sectionLabel = (label: string) =>
    !collapsed ? (
      <p className="section-label mb-1.5">{label}</p>
    ) : null;

  return (
    <nav className={twMerge('space-y-4', className)}>
      <div>
        {sectionLabel('Menu')}
        <div className="space-y-0.5">
          <Link
            href={workspaceHref}
            title={collapsed ? 'My Workspace' : undefined}
            className={itemClassName(isHomeActive)}
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">My Workspace</span>}
          </Link>
          <Link
            href={calendarHref}
            title={collapsed ? 'Calendar' : undefined}
            className={itemClassName(isCalendarActive)}
          >
            <CalendarDays className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">Calendar</span>}
          </Link>
          <Link
            href={goalsHref}
            title={collapsed ? 'Goals & checklist' : undefined}
            className={itemClassName(isGoalsActive)}
          >
            <ListChecks className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">Goals &amp; checklist</span>}
          </Link>
          <Link
            href={mindMapHref}
            title={collapsed ? 'Mind map' : undefined}
            className={itemClassName(isMindMapActive)}
          >
            <Network className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">Mind map</span>}
          </Link>
          <Link
            href={referencesHref}
            title={collapsed ? 'Reference manager' : undefined}
            className={itemClassName(isReferencesActive)}
          >
            <BookMarked className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">References</span>}
          </Link>
          <CustomDialogTrigger
            header="Create A Workspace"
            content={<WorkspaceCreator />}
            description="Workspaces give you the power to collaborate with others. You can change your workspace privacy settings after creating the workspace too."
            className={itemClassName(false)}
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">New workspace</span>}
          </CustomDialogTrigger>
        </div>
      </div>

      <div>
        {sectionLabel('Group')}
        <div className="space-y-0.5">
          <Settings className={itemClassName(false)}>
            <SettingsIcon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">Settings</span>}
          </Settings>
          <Trash className={itemClassName(false)}>
            <Trash2 className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">Trash</span>}
          </Trash>
          <ModeToggle
            showLabel={!collapsed}
            variant="ghost"
            size={collapsed ? 'icon' : 'sm'}
            className={cn(
              'w-full justify-start gap-2.5 border border-transparent text-muted-foreground hover:bg-ink/5 hover:text-ink',
              collapsed
                ? 'h-9 w-full justify-center px-0'
                : 'h-auto rounded-xl px-2.5 py-2 text-[13px] font-medium'
            )}
          />
        </div>
      </div>
    </nav>
  );
};

export default NativeNavigation;

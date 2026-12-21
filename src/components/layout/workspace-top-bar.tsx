'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  FileText,
  FolderOpen,
  ListChecks,
  Network,
  Share2,
} from 'lucide-react';
import { useAppState } from '@/lib/providers/state-provider';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { getFolderAncestors } from '@/lib/folder-tree';
import {
  File as WorkspaceFile,
  Folder,
} from '@/lib/supabase/supabase.types';

interface WorkspaceTopBarProps {
  workspaceId: string;
  workspaceTitle?: string;
  workspaceIcon?: string | null;
  folders?: Folder[];
  files?: WorkspaceFile[];
}

interface Crumb {
  key: string;
  label: string;
  href: string;
  icon: React.ReactNode;
  current: boolean;
}

const emojiIcon = (emoji?: string | null, fallback = '📄') => (
  <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[13px] leading-none">
    {emoji || fallback}
  </span>
);

const WorkspaceTopBar: React.FC<WorkspaceTopBarProps> = ({
  workspaceId,
  workspaceTitle,
  workspaceIcon,
  folders = [],
  files = [],
}) => {
  const pathname = usePathname();
  const { state } = useAppState();
  const { toast } = useToast();
  const [copied, setCopied] = React.useState(false);

  // Server-loaded data gives an immediate, correct breadcrumb; the live app
  // state layers on newly created or renamed folders and files.
  const stateWorkspace = state.workspaces.find((w) => w.id === workspaceId);

  const mergedFolders = React.useMemo(() => {
    const byId = new Map<string, Folder>();
    folders.forEach((folder) => byId.set(folder.id, folder));
    stateWorkspace?.folders?.forEach((folder) => {
      const base = byId.get(folder.id);
      byId.set(folder.id, { ...(base || {}), ...folder } as Folder);
    });
    return Array.from(byId.values());
  }, [folders, stateWorkspace]);

  const mergedFiles = React.useMemo(() => {
    const byId = new Map<string, WorkspaceFile>();
    files.forEach((file) => byId.set(file.id, file));
    stateWorkspace?.folders?.forEach((folder) => {
      folder.files?.forEach((file) => {
        const base = byId.get(file.id);
        byId.set(file.id, {
          ...(base || {}),
          ...file,
          folderId: file.folderId || folder.id,
        } as WorkspaceFile);
      });
    });
    return Array.from(byId.values());
  }, [files, stateWorkspace]);

  const workspaceHref = `/dashboard/${workspaceId}`;
  const segments = (pathname || '').split('/').filter(Boolean);
  const sectionSegment = segments[2];
  const nestedSegment = segments[3];

  const isFilesPage = sectionSegment === 'files';
  const isCalendarPage = sectionSegment === 'calendar';
  const isGoalsPage = sectionSegment === 'goals';
  const isNotesPage = sectionSegment === 'notes';
  const isMindMapPage = sectionSegment === 'mind-map';
  const isReferencesPage = sectionSegment === 'references';
  const isSpecialSection =
    isFilesPage ||
    isCalendarPage ||
    isGoalsPage ||
    isNotesPage ||
    isMindMapPage ||
    isReferencesPage;

  const readerUploadId =
    nestedSegment === 'uploads' && segments[4] ? segments[4] : null;

  const activeFolder =
    sectionSegment && !isSpecialSection
      ? mergedFolders.find((folder) => folder.id === sectionSegment)
      : undefined;
  const activeFile =
    activeFolder && nestedSegment && !readerUploadId
      ? mergedFiles.find(
          (file) =>
            file.id === nestedSegment && file.folderId === activeFolder.id
        )
      : undefined;

  const workspaceName =
    stateWorkspace?.title || workspaceTitle || 'My workspace';
  const workspaceEmoji = stateWorkspace?.iconId || workspaceIcon || '💼';

  const crumbs: Crumb[] = [
    {
      key: 'workspace',
      label: workspaceName,
      href: workspaceHref,
      icon: emojiIcon(workspaceEmoji),
      current: !sectionSegment,
    },
  ];

  if (isFilesPage) {
    crumbs.push({
      key: 'files',
      label: 'Files',
      href: `${workspaceHref}/files`,
      icon: (
        <FolderOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
      ),
      current: true,
    });
  } else if (isGoalsPage) {
    crumbs.push({
      key: 'goals',
      label: 'Goals & checklist',
      href: `${workspaceHref}/goals`,
      icon: (
        <ListChecks className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
      ),
      current: true,
    });
  } else if (isNotesPage) {
    crumbs.push({
      key: 'notes',
      label: 'Workspace notes',
      href: `${workspaceHref}/notes`,
      icon: (
        <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
      ),
      current: true,
    });
  } else if (isMindMapPage) {
    crumbs.push({
      key: 'mind-map',
      label: 'Mind map',
      href: `${workspaceHref}/mind-map`,
      icon: <Network className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />,
      current: true,
    });
  } else if (isReferencesPage) {
    crumbs.push({
      key: 'references',
      label: 'Reference manager',
      href: `${workspaceHref}/references`,
      icon: (
        <BookMarked className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
      ),
      current: true,
    });
  } else if (isCalendarPage) {
    crumbs.push({
      key: 'calendar',
      label: 'Calendar',
      href: `${workspaceHref}/calendar`,
      icon: (
        <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
      ),
      current: true,
    });
  } else if (sectionSegment) {
    const folderAncestors = activeFolder
      ? getFolderAncestors(activeFolder.id, mergedFolders)
      : [];
    folderAncestors.forEach((ancestor) => {
      crumbs.push({
        key: `folder-${ancestor.id}`,
        label: ancestor.title || 'Folder',
        href: `${workspaceHref}/${ancestor.id}`,
        icon: emojiIcon(ancestor.iconId, '📁'),
        current: false,
      });
    });

    crumbs.push({
      key: `folder-${activeFolder?.id || sectionSegment}`,
      label: activeFolder?.title || 'Folder',
      href: activeFolder
        ? `${workspaceHref}/${activeFolder.id}`
        : `${workspaceHref}/${sectionSegment}`,
      icon: emojiIcon(activeFolder?.iconId, '📁'),
      current: !nestedSegment,
    });

    if (readerUploadId) {
      crumbs.push({
        key: 'reader',
        label: 'Reader',
        href: `${workspaceHref}/${sectionSegment}/uploads/${readerUploadId}`,
        icon: (
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
        ),
        current: true,
      });
    } else if (nestedSegment) {
      crumbs.push({
        key: 'file',
        label: activeFile?.title || 'Note',
        href: activeFile
          ? `${workspaceHref}/${activeFolder?.id || sectionSegment}/${activeFile.id}`
          : `${workspaceHref}/${sectionSegment}/${nestedSegment}`,
        icon: emojiIcon(activeFile?.iconId, '📄'),
        current: true,
      });
    }
  }

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast({
        title: 'Link copied',
        description: 'Workspace link copied to clipboard.',
      });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({
        title: 'Could not copy link',
        variant: 'destructive',
      });
    }
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line/70 px-4 sm:px-6">
      <nav
        aria-label="Breadcrumb"
        className="flex min-w-0 flex-1 items-center gap-0.5 text-[13px]"
      >
        {crumbs.map((crumb, index) => (
          <React.Fragment key={crumb.key}>
            {index > 0 && (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40" />
            )}
            {crumb.current ? (
              <span
                aria-current="page"
                className="flex min-w-0 items-center gap-1.5 rounded-lg bg-ink/[0.05] px-2 py-1 font-medium text-ink"
              >
                {crumb.icon}
                <span className="truncate">{crumb.label}</span>
              </span>
            ) : (
              <Link
                href={crumb.href}
                className="flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
              >
                {crumb.icon}
                <span className="truncate">{crumb.label}</span>
              </Link>
            )}
          </React.Fragment>
        ))}
      </nav>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <Link
          href={`/dashboard/${workspaceId}/mind-map`}
          aria-current={isMindMapPage ? 'page' : undefined}
          title="Mind map"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium transition-colors sm:px-3',
            isMindMapPage
              ? 'bg-ink/[0.06] text-ink'
              : 'text-muted-foreground hover:bg-ink/5 hover:text-ink'
          )}
        >
          <Network className="h-4 w-4 text-muted-foreground/60" />
          <span className="hidden lg:inline">Mind map</span>
        </Link>
        <Link
          href={`/dashboard/${workspaceId}/references`}
          aria-current={isReferencesPage ? 'page' : undefined}
          title="Reference manager"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium transition-colors sm:px-3',
            isReferencesPage
              ? 'bg-ink/[0.06] text-ink'
              : 'text-muted-foreground hover:bg-ink/5 hover:text-ink'
          )}
        >
          <BookMarked className="h-4 w-4 text-muted-foreground/60" />
          <span className="hidden lg:inline">References</span>
        </Link>
        <Link
          href={`/dashboard/${workspaceId}/calendar`}
          aria-current={isCalendarPage ? 'page' : undefined}
          title="Calendar"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium transition-colors sm:px-3',
            isCalendarPage
              ? 'bg-ink/[0.06] text-ink'
              : 'text-muted-foreground hover:bg-ink/5 hover:text-ink'
          )}
        >
          <CalendarDays className="h-4 w-4 text-muted-foreground/60" />
          <span className="hidden xl:inline">Calendar</span>
        </Link>
        <Link
          href={`/dashboard/${workspaceId}/goals`}
          aria-current={isGoalsPage ? 'page' : undefined}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors sm:px-3',
            isGoalsPage
              ? 'bg-ink/[0.06] text-ink'
              : 'text-muted-foreground hover:bg-ink/5 hover:text-ink'
          )}
        >
          <ListChecks className="h-4 w-4 text-muted-foreground/60" />
          <span className="hidden sm:inline">Goals</span>
        </Link>
        <Link
          href={`/dashboard/${workspaceId}/files`}
          aria-current={isFilesPage ? 'page' : undefined}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors sm:px-3',
            isFilesPage
              ? 'bg-ink/[0.06] text-ink'
              : 'text-muted-foreground hover:bg-ink/5 hover:text-ink'
          )}
        >
          <FolderOpen className="h-4 w-4 text-muted-foreground/60" />
          <span className="hidden sm:inline">Files</span>
        </Link>
        <button
          type="button"
          onClick={handleShare}
          className="flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-medium text-canvas shadow-pill transition-colors hover:bg-ink/90"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Share2 className="h-3.5 w-3.5" />
          )}
          <span>{copied ? 'Copied' : 'Share'}</span>
        </button>
      </div>
    </header>
  );
};

export default WorkspaceTopBar;

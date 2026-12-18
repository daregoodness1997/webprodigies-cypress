'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Check,
  ChevronRight,
  FileText,
  FolderOpen,
  LayoutGrid,
  Share2,
} from 'lucide-react';
import { useAppState } from '@/lib/providers/state-provider';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

interface WorkspaceTopBarProps {
  workspaceId: string;
}

const WorkspaceTopBar: React.FC<WorkspaceTopBarProps> = ({ workspaceId }) => {
  const pathname = usePathname();
  const { state } = useAppState();
  const { toast } = useToast();
  const [copied, setCopied] = React.useState(false);

  const workspace = state.workspaces.find((w) => w.id === workspaceId);
  const segments = (pathname || '').split('/').filter(Boolean);
  const folderSegment = segments[2];
  const fileSegment = segments[3];

  const folder = workspace?.folders.find((f) => f.id === folderSegment);
  const file = folder?.files.find((f) => f.id === fileSegment);

  const folderCount = workspace?.folders.filter((f) => !f.inTrash).length ?? 0;
  const isFilesPage = pathname === `/dashboard/${workspaceId}/files`;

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
      <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
        <Link
          href={`/dashboard/${workspaceId}`}
          className="hidden items-center gap-1.5 whitespace-nowrap text-muted-foreground transition-colors hover:text-ink sm:flex"
        >
          <LayoutGrid className="h-4 w-4 text-muted-foreground/60" />
          <span className="font-medium">Workspace</span>
          <span className="rounded-md bg-ink/[0.05] px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
            {folderCount}
          </span>
        </Link>
        <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/40 sm:block" />
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[13px]">
            {folder || file ? (
              <FileText className="h-4 w-4 text-muted-foreground/60" />
            ) : (
              <span>{workspace?.iconId || '💼'}</span>
            )}
          </span>
          <Link
            href={`/dashboard/${workspaceId}`}
            className={`truncate font-medium transition-colors hover:text-ink ${
              folder ? 'text-muted-foreground' : 'text-ink'
            }`}
          >
            {workspace?.title || 'My workspace'}
          </Link>
        </div>
        {folder && (
          <>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40" />
            <Link
              href={`/dashboard/${workspaceId}/${folder.id}`}
              className={`flex min-w-0 items-center gap-1.5 font-medium transition-colors hover:text-ink ${
                file ? 'text-muted-foreground' : 'text-ink'
              }`}
            >
              <span>{folder.iconId || '📁'}</span>
              <span className="truncate">{folder.title}</span>
            </Link>
          </>
        )}
        {file && (
          <>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40" />
            <div className="flex min-w-0 items-center gap-1.5 font-medium text-ink">
              <span>{file.iconId || '📄'}</span>
              <span className="truncate">{file.title}</span>
            </div>
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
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
          <span>Files</span>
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

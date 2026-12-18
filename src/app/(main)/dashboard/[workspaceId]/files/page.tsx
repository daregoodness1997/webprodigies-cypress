export const dynamic = 'force-dynamic';

import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, FileText, FolderOpen, Inbox } from 'lucide-react';

import {
  getFolders,
  getWorkspaceDetails,
  getWorkspaceFiles,
} from '@/lib/supabase/queries';
import { File, Folder } from '@/lib/supabase/supabase.types';

interface FilesPageProps {
  params: { workspaceId: string };
}

const FilesPage: React.FC<FilesPageProps> = async ({ params }) => {
  const [workspaceResult, foldersResult, filesResult] = await Promise.all([
    getWorkspaceDetails(params.workspaceId),
    getFolders(params.workspaceId),
    getWorkspaceFiles(params.workspaceId),
  ]);

  const workspace = workspaceResult.data?.[0];
  if (!workspace) redirect('/dashboard');

  const folders = ((foldersResult.data || []) as Folder[]).filter(
    (folder) => !folder.inTrash
  );
  const files = ((filesResult.data || []) as File[]).filter(
    (file) => !file.inTrash
  );

  const filesByFolder = new Map<string, File[]>();
  files.forEach((file) => {
    const folderFiles = filesByFolder.get(file.folderId) || [];
    folderFiles.push(file);
    filesByFolder.set(file.folderId, folderFiles);
  });

  const folderIds = new Set(folders.map((folder) => folder.id));
  const ungroupedFiles = files.filter((file) => !folderIds.has(file.folderId));

  const fileCountLabel = `${files.length} file${files.length === 1 ? '' : 's'}`;
  const folderCountLabel = `${folders.length} folder${
    folders.length === 1 ? '' : 's'
  }`;

  return (
    <div className="mx-auto w-full max-w-[900px] px-5 py-7 sm:px-8 sm:py-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <span className="section-label">Workspace files</span>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
            Files
          </h1>
          <p className="text-[13px] text-muted-foreground">
            {folderCountLabel} · {fileCountLabel} in “{workspace.title}”
          </p>
        </div>
        <Link
          href={`/dashboard/${params.workspaceId}`}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-ink/5"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          Open workspace
        </Link>
      </div>

      {!folders.length && !files.length ? (
        <div className="mt-7 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-muted/50 px-4 py-12 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
            <Inbox className="h-5 w-5" />
          </span>
          <p className="text-[13px] font-medium text-ink">No files yet</p>
          <p className="max-w-[280px] text-xs leading-relaxed text-muted-foreground">
            Create a folder in the sidebar, then hover it and press + to add
            your first file.
          </p>
        </div>
      ) : (
        <div className="mt-7 space-y-4">
          {folders.map((folder) => {
            const folderFiles = filesByFolder.get(folder.id) || [];
            return (
              <section
                key={folder.id}
                className="surface-card overflow-hidden"
              >
                <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3.5 sm:px-5">
                  <Link
                    href={`/dashboard/${params.workspaceId}/${folder.id}`}
                    className="group flex min-w-0 items-center gap-2.5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-[15px]">
                      {folder.iconId || '📁'}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-brand-deep">
                        {folder.title}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        {folderFiles.length} file
                        {folderFiles.length === 1 ? '' : 's'}
                      </span>
                    </span>
                  </Link>
                  <Link
                    href={`/dashboard/${params.workspaceId}/${folder.id}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                  >
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {folderFiles.length ? (
                  <ul className="divide-y divide-line/60">
                    {folderFiles.map((file) => (
                      <li key={file.id}>
                        <Link
                          href={`/dashboard/${params.workspaceId}/${folder.id}/${file.id}`}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-ink/[0.03] hover:text-ink sm:px-5"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink/[0.04] text-muted-foreground">
                            <FileText className="h-3.5 w-3.5" />
                          </span>
                          <span className="truncate font-medium">
                            {file.iconId || '📄'} {file.title}
                          </span>
                          <span className="ml-auto shrink-0 text-[11px] text-muted-foreground/70">
                            Open
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-3 text-[12px] text-muted-foreground/80 sm:px-5">
                    No files in this folder yet. Hover it in the sidebar and
                    press + to add one.
                  </p>
                )}
              </section>
            );
          })}

          {ungroupedFiles.length > 0 && (
            <section className="surface-card overflow-hidden">
              <div className="border-b border-line/70 px-4 py-3.5 sm:px-5">
                <p className="text-[13px] font-semibold text-ink">
                  Other files
                </p>
              </div>
              <ul className="divide-y divide-line/60">
                {ungroupedFiles.map((file) => (
                  <li key={file.id}>
                    <Link
                      href={`/dashboard/${params.workspaceId}/${file.folderId}/${file.id}`}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-ink/[0.03] hover:text-ink sm:px-5"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink/[0.04] text-muted-foreground">
                        <FileText className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate font-medium">
                        {file.iconId || '📄'} {file.title}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

export default FilesPage;

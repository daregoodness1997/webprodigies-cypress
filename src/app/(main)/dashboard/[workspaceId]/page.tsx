export const dynamic = 'force-dynamic';

import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowRight,
  BookMarked,
  FileArchive,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  FolderOpen,
  Inbox,
  Network,
  UploadCloud,
} from 'lucide-react';

import {
  getFolders,
  getWorkspaceDetails,
  getWorkspaceFiles,
} from '@/lib/supabase/queries';
import { getWorkspaceUploads } from '@/lib/supabase/uploads';
import { getDayThemes } from '@/lib/supabase/day-themes';
import TodayThemeBadge from '@/components/calendar/today-theme-badge';
import { File, Folder, FolderUpload } from '@/lib/supabase/supabase.types';
import {
  buildFolderTree,
  flattenFolderTree,
  getVisibleFolders,
} from '@/lib/folder-tree';
import {
  formatBytes,
  getUploadKind,
  getUploadKindLabel,
  UploadKind,
} from '@/lib/file-utils';

const uploadKindIcon = (kind: UploadKind) => {
  switch (kind) {
    case 'image':
      return FileImage;
    case 'video':
      return FileVideo;
    case 'audio':
      return FileAudio;
    case 'archive':
      return FileArchive;
    default:
      return FileText;
  }
};

const Workspace = async ({ params }: { params: { workspaceId: string } }) => {
  const [
    workspaceResult,
    foldersResult,
    filesResult,
    uploadsResult,
    themesResult,
  ] = await Promise.all([
    getWorkspaceDetails(params.workspaceId),
    getFolders(params.workspaceId),
    getWorkspaceFiles(params.workspaceId),
    getWorkspaceUploads(params.workspaceId),
    getDayThemes(params.workspaceId),
  ]);

  const workspace = workspaceResult.data?.[0];
  if (!workspace) redirect('/dashboard');

  const folders = getVisibleFolders(
    (foldersResult.data || []) as Folder[]
  );
  const folderTree = flattenFolderTree(buildFolderTree(folders));
  const files = ((filesResult.data || []) as File[]).filter(
    (file) => !file.inTrash
  );
  const uploads = (uploadsResult.data || []) as FolderUpload[];

  const folderIds = new Set(folders.map((folder) => folder.id));
  const folderById = new Map(folders.map((folder) => [folder.id, folder]));

  const visibleFiles = files
    .filter((file) => folderIds.has(file.folderId))
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  const visibleUploads = uploads.filter((upload) =>
    folderIds.has(upload.folderId)
  );

  const filesByFolder = new Map<string, File[]>();
  visibleFiles.forEach((file) => {
    const folderFiles = filesByFolder.get(file.folderId) || [];
    folderFiles.push(file);
    filesByFolder.set(file.folderId, folderFiles);
  });

  const uploadsByFolder = new Map<string, FolderUpload[]>();
  visibleUploads.forEach((upload) => {
    const folderUploads = uploadsByFolder.get(upload.folderId) || [];
    folderUploads.push(upload);
    uploadsByFolder.set(upload.folderId, folderUploads);
  });

  const folderCountLabel = `${folders.length} folder${
    folders.length === 1 ? '' : 's'
  }`;
  const noteCountLabel = `${visibleFiles.length} note${
    visibleFiles.length === 1 ? '' : 's'
  }`;
  const uploadCountLabel = `${visibleUploads.length} upload${
    visibleUploads.length === 1 ? '' : 's'
  }`;
  const isEmpty =
    folders.length === 0 && visibleFiles.length === 0 && visibleUploads.length === 0;

  return (
    <div className="mx-auto w-full max-w-[900px] px-5 py-7 sm:px-8 sm:py-9">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-muted text-2xl shadow-pill">
            {workspace.iconId || '💼'}
          </span>
          <div className="min-w-0 space-y-1">
            <span className="inline-flex items-center rounded-full bg-ink/[0.05] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Workspace
            </span>
            <h1 className="break-words text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
              {workspace.title}
            </h1>
            <p className="text-[13px] text-muted-foreground">
              {`${folderCountLabel} · ${noteCountLabel} · ${uploadCountLabel}`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/${params.workspaceId}/notes`}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
          >
            <FileText className="h-4 w-4 text-muted-foreground/70" />
            Workspace notes
          </Link>
          <Link
            href={`/dashboard/${params.workspaceId}/mind-map`}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
          >
            <Network className="h-4 w-4 text-muted-foreground/70" />
            Mind map
          </Link>
          <Link
            href={`/dashboard/${params.workspaceId}/references`}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
          >
            <BookMarked className="h-4 w-4 text-muted-foreground/70" />
            References
          </Link>
        </div>
      </header>

      <TodayThemeBadge
        workspaceId={params.workspaceId}
        themes={themesResult.data?.themes || []}
      />

      {isEmpty ? (
        <div className="mt-7 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-muted/50 px-4 py-14 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
            <FolderOpen className="h-5 w-5" />
          </span>
          <p className="text-[13px] font-medium text-ink">
            This workspace is empty
          </p>
          <p className="max-w-[320px] text-xs leading-relaxed text-muted-foreground">
            Create a folder in the sidebar, then open it to write notes and
            upload images, PDFs or documents.
          </p>
        </div>
      ) : (
        <div className="mt-7 space-y-6">
          <section aria-labelledby="workspace-folders-heading">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="workspace-folders-heading"
                  className="text-[14px] font-semibold text-ink"
                >
                  Folders
                </h2>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  Open a folder to see its subfolders, notes and uploads
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-ink/[0.04] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {folderCountLabel}
              </span>
            </div>

            {folders.length ? (
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(240px,1fr))]">
                {folderTree.map(({ folder, depth, descendantCount }) => {
                  const folderNoteCount =
                    filesByFolder.get(folder.id)?.length || 0;
                  const folderUploadCount =
                    uploadsByFolder.get(folder.id)?.length || 0;
                  const parent = folder.parentFolderId
                    ? folderById.get(folder.parentFolderId)
                    : undefined;
                  return (
                    <Link
                      key={folder.id}
                      href={`/dashboard/${params.workspaceId}/${folder.id}`}
                      className="surface-card group block p-4 transition-shadow hover:shadow-float"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-[17px]">
                          {folder.iconId || '📁'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-ink transition-colors group-hover:text-brand-deep">
                            {folder.title}
                          </p>
                          {depth > 0 && parent ? (
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground/80">
                              ↳ in {parent.title || 'Untitled'}
                            </p>
                          ) : null}
                          <p className="mt-1 text-[11.5px] text-muted-foreground">
                            {`${folderNoteCount} note${
                              folderNoteCount === 1 ? '' : 's'
                            } · ${folderUploadCount} upload${
                              folderUploadCount === 1 ? '' : 's'
                            }${
                              descendantCount
                                ? ` · ${descendantCount} subfolder${
                                    descendantCount === 1 ? '' : 's'
                                  }`
                                : ''
                            }`}
                          </p>
                        </div>
                        <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="surface-card px-4 py-5 text-[12.5px] text-muted-foreground">
                No folders yet. Use the + next to Folders in the sidebar to
                create your first one.
              </div>
            )}
          </section>

          <section
            className="surface-card overflow-hidden"
            aria-labelledby="workspace-notes-heading"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="workspace-notes-heading"
                    className="text-[13.5px] font-semibold text-ink"
                  >
                    Notes
                  </h2>
                  <p className="text-[11.5px] text-muted-foreground">
                    Documents across all folders
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-ink/[0.04] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {noteCountLabel}
              </span>
            </div>

            {visibleFiles.length ? (
              <ul className="divide-y divide-line/60">
                {visibleFiles.map((file) => {
                  const folder = folderById.get(file.folderId);
                  return (
                    <li key={file.id}>
                      <Link
                        href={`/dashboard/${params.workspaceId}/${file.folderId}/${file.id}`}
                        className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-ink/[0.025] sm:px-5"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink/[0.04] text-[15px]">
                          {file.iconId || '📄'}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-ink transition-colors group-hover:text-brand-deep">
                            {file.title || 'Untitled'}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                            {folder?.iconId || '📁'}{' '}
                            {folder?.title || 'Folder'}
                          </span>
                        </span>
                        <span className="hidden shrink-0 items-center gap-1 text-[12px] font-medium text-muted-foreground transition-colors group-hover:text-ink sm:inline-flex">
                          Open note
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                  <Inbox className="h-4 w-4" />
                </span>
                <p className="text-[12.5px] text-muted-foreground">
                  No notes yet. Open a folder and press New note to start
                  writing.
                </p>
              </div>
            )}
          </section>

          <section
            className="surface-card overflow-hidden"
            aria-labelledby="workspace-uploads-heading"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                  <UploadCloud className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="workspace-uploads-heading"
                    className="text-[13.5px] font-semibold text-ink"
                  >
                    Uploads
                  </h2>
                  <p className="text-[11.5px] text-muted-foreground">
                    Images, PDFs, documents and more across all folders
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-ink/[0.04] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {uploadCountLabel}
              </span>
            </div>

            {visibleUploads.length ? (
              <ul className="divide-y divide-line/60">
                {visibleUploads.map((upload) => {
                  const folder = folderById.get(upload.folderId);
                  const kind = getUploadKind(upload.mimeType, upload.name);
                  const Icon = uploadKindIcon(kind);
                  return (
                    <li key={upload.id}>
                      <Link
                        href={`/dashboard/${params.workspaceId}/${upload.folderId}#uploads`}
                        className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-ink/[0.025] sm:px-5"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink/[0.04] text-muted-foreground">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className="block truncate text-[13px] font-medium text-ink transition-colors group-hover:text-brand-deep"
                            title={upload.name}
                          >
                            {upload.name}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                            {`${folder?.iconId || '📁'} ${
                              folder?.title || 'Folder'
                            } · ${getUploadKindLabel(
                              kind,
                              upload.name
                            )} · ${formatBytes(Number(upload.size))}`}
                          </span>
                        </span>
                        <span className="hidden shrink-0 items-center gap-1 text-[12px] font-medium text-muted-foreground transition-colors group-hover:text-ink sm:inline-flex">
                          View in folder
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                  <UploadCloud className="h-4 w-4" />
                </span>
                <p className="text-[12.5px] text-muted-foreground">
                  No uploads yet. Open a folder to drag in images, PDFs or
                  documents.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default Workspace;

'use client';
import { appFoldersType, useAppState } from '@/lib/providers/state-provider';
import { File } from '@/lib/supabase/supabase.types';
import { FileIcon, FolderIcon, Inbox } from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';

const TrashRestore = () => {
  const { state, workspaceId } = useAppState();
  const [folders, setFolders] = useState<appFoldersType[] | []>([]);
  const [files, setFiles] = useState<File[] | []>([]);

  useEffect(() => {
    const stateFolders =
      state.workspaces
        .find((workspace) => workspace.id === workspaceId)
        ?.folders.filter((folder) => folder.inTrash) || [];
    setFolders(stateFolders);

    let stateFiles: File[] = [];
    state.workspaces
      .find((workspace) => workspace.id === workspaceId)
      ?.folders.forEach((folder) => {
        folder.files.forEach((file) => {
          if (file.inTrash) {
            stateFiles.push(file);
          }
        });
      });
    setFiles(stateFiles);
  }, [state, workspaceId]);

  return (
    <section className="space-y-2">
      {!!folders.length && (
        <div className="space-y-1">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            Folders
          </h3>
          {folders.map((folder) => (
            <Link
              className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
              href={`/dashboard/${folder.workspaceId}/${folder.id}`}
              key={folder.id}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink/[0.04] text-muted-foreground">
                  <FolderIcon className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">{folder.title}</span>
              </span>
            </Link>
          ))}
        </div>
      )}

      {!!files.length && (
        <div className="space-y-1">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            Files
          </h3>
          {files.map((file) => (
            <Link
              key={file.id}
              className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
              href={`/dashboard/${file.workspaceId}/${file.folderId}/${file.id}`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink/[0.04] text-muted-foreground">
                  <FileIcon className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">{file.title}</span>
              </span>
            </Link>
          ))}
        </div>
      )}

      {!files.length && !folders.length && (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-surface-muted/50 px-4 py-8 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
            <Inbox className="h-5 w-5" />
          </span>
          <p className="text-[13px] font-medium text-ink">No items in trash</p>
          <p className="max-w-[240px] text-xs leading-relaxed text-muted-foreground">
            Deleted folders and files will appear here so you can restore them
            later.
          </p>
        </div>
      )}
    </section>
  );
};

export default TrashRestore;

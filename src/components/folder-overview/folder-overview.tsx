'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { v4 } from 'uuid';
import {
  ArrowRight,
  ChevronRight,
  FileText,
  FolderPlus,
  FolderTree,
  Inbox,
  Loader2,
  Network,
  Plus,
  UploadCloud,
} from 'lucide-react';

import FolderUploads from '@/components/folder-uploads/folder-uploads';
import ItemConnections from '@/components/links/item-connections';
import { useAppState } from '@/lib/providers/state-provider';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { createFile, updateFolder } from '@/lib/supabase/queries';
import {
  File,
  Folder,
  FolderUpload,
} from '@/lib/supabase/supabase.types';
import {
  createNoteTemplateData,
  FolderType,
  getFolderType,
  getUntitledLabel,
} from '@/lib/folder-types';
import { countWords, extractTextFromData } from '@/lib/workspace-content';
import {
  getFolderAncestors,
  getFolderChildren,
  getVisibleFolders,
} from '@/lib/folder-tree';
import FolderTypePicker from '@/components/folders/folder-type-picker';
import FolderCreateDialog from '@/components/folders/folder-create-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface FolderOverviewProps {
  workspaceId: string;
  folder: Folder;
  folders: Folder[];
  initialFiles: File[];
  initialUploads: FolderUpload[];
}

const FolderOverview: React.FC<FolderOverviewProps> = ({
  workspaceId,
  folder,
  folders,
  initialFiles,
  initialUploads,
}) => {
  const router = useRouter();
  const { toast } = useToast();
  const { state, dispatch } = useAppState();

  const [files, setFiles] = useState<File[]>(initialFiles);
  const [uploads, setUploads] = useState<FolderUpload[]>(initialUploads);
  const [creatingNote, setCreatingNote] = useState(false);
  const [typeDialogOpen, setTypeDialogOpen] = useState(false);
  const [draftType, setDraftType] = useState<FolderType>('general');
  const [savingType, setSavingType] = useState(false);
  const [subfolderDialogOpen, setSubfolderDialogOpen] = useState(false);
  const [extraFolders, setExtraFolders] = useState<Folder[]>([]);

  useEffect(() => {
    setFiles(initialFiles);
  }, [initialFiles]);

  useEffect(() => {
    setUploads(initialUploads);
  }, [initialUploads]);

  useEffect(() => {
    setExtraFolders([]);
  }, [folder.id]);

  const stateWorkspace = state.workspaces.find(
    (workspace) => workspace.id === workspaceId
  );
  const stateFolder = stateWorkspace?.folders.find(
    (entry) => entry.id === folder.id
  );

  const title = stateFolder?.title || folder.title;
  const iconId = stateFolder?.iconId || folder.iconId;
  const folderTypeValue = stateFolder?.folderType || folder.folderType;
  const folderTypeDef = getFolderType(folderTypeValue);

  const mergedFolders = useMemo(() => {
    const byId = new Map<string, Folder>();
    folders.forEach((entry) => byId.set(entry.id, entry));
    extraFolders.forEach((entry) => byId.set(entry.id, entry));
    stateWorkspace?.folders?.forEach((entry) => {
      const base = byId.get(entry.id);
      byId.set(entry.id, { ...(base || {}), ...entry } as Folder);
    });
    return Array.from(byId.values());
  }, [folders, extraFolders, stateWorkspace]);

  const visibleFolders = useMemo(
    () => getVisibleFolders(mergedFolders),
    [mergedFolders]
  );
  const ancestors = useMemo(
    () => getFolderAncestors(folder.id, mergedFolders),
    [folder.id, mergedFolders]
  );
  const childFolders = useMemo(
    () => getFolderChildren(folder.id, visibleFolders),
    [folder.id, visibleFolders]
  );

  const openTypeDialog = () => {
    setDraftType(folderTypeDef.value);
    setTypeDialogOpen(true);
  };

  const saveFolderType = async () => {
    if (savingType) return;
    setSavingType(true);
    const { error } = await updateFolder({ folderType: draftType }, folder.id);
    setSavingType(false);
    if (error) {
      toast({
        title: 'Could not update folder type',
        description: 'Please try again.',
        variant: 'destructive',
      });
      return;
    }
    dispatch({
      type: 'UPDATE_FOLDER',
      payload: {
        workspaceId,
        folderId: folder.id,
        folder: { folderType: draftType },
      },
    });
    setTypeDialogOpen(false);
    toast({
      title: 'Folder type updated',
      description: `New notes will use the ${getFolderType(draftType).label} template.`,
    });
  };

  // Layer live state edits (renames, new notes, trash) on top of the
  // server-rendered files for this folder.
  const mergedFiles = useMemo(() => {
    const byId = new Map<string, File>();
    files.forEach((file) => byId.set(file.id, file));
    stateFolder?.files?.forEach((file) => {
      const base = byId.get(file.id);
      byId.set(file.id, {
        ...(base || {}),
        ...file,
        folderId: file.folderId || folder.id,
      } as File);
    });

    return Array.from(byId.values())
      .filter((file) => !file.inTrash)
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
  }, [files, stateFolder, folder.id]);

  const createNote = async () => {
    if (creatingNote) return;
    setCreatingNote(true);

    const newFile: File = {
      id: v4(),
      folderId: folder.id,
      workspaceId,
      title: getUntitledLabel(folderTypeValue),
      iconId: '📄',
      data: createNoteTemplateData(folderTypeValue),
      inTrash: null,
      createdAt: new Date().toISOString(),
      bannerUrl: '',
    };

    const { error } = await createFile(newFile);
    if (error) {
      setCreatingNote(false);
      toast({
        title: 'Could not create note',
        description: 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    setFiles((previous) => [...previous, newFile]);
    dispatch({
      type: 'ADD_FILE',
      payload: { workspaceId, folderId: folder.id, file: newFile },
    });
    toast({
      title: 'Note created',
      description: 'Opening the editor…',
    });
    router.push(`/dashboard/${workspaceId}/${folder.id}/${newFile.id}`);
  };

  const noteCountLabel = `${mergedFiles.length} ${folderTypeDef.entryNoun}${
    mergedFiles.length === 1 ? '' : 's'
  }`;
  const uploadCountLabel = `${uploads.length} upload${
    uploads.length === 1 ? '' : 's'
  }`;
  const subfolderCountLabel = `${childFolders.length} subfolder${
    childFolders.length === 1 ? '' : 's'
  }`;

  return (
    <div className="mx-auto w-full max-w-[900px] px-5 py-7 sm:px-8 sm:py-9">
      <nav
        aria-label="Folder path"
        className="mb-4 flex flex-wrap items-center gap-1 text-[12px] text-muted-foreground"
      >
        <Link
          href={`/dashboard/${workspaceId}`}
          className="rounded-md px-1 py-0.5 transition-colors hover:bg-ink/5 hover:text-ink"
        >
          Workspace
        </Link>
        {ancestors.map((ancestor) => (
          <React.Fragment key={ancestor.id}>
            <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/40" />
            <Link
              href={`/dashboard/${workspaceId}/${ancestor.id}`}
              className="inline-flex max-w-[180px] items-center gap-1 rounded-md px-1 py-0.5 transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <span>{ancestor.iconId || '📁'}</span>
              <span className="truncate">{ancestor.title || 'Untitled'}</span>
            </Link>
          </React.Fragment>
        ))}
        <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/40" />
        <span className="inline-flex max-w-[220px] items-center gap-1 rounded-md bg-ink/[0.05] px-1.5 py-0.5 font-medium text-ink">
          <span>{iconId || '📁'}</span>
          <span className="truncate">{title || 'Untitled'}</span>
        </span>
      </nav>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-muted text-2xl shadow-pill">
            {iconId || '📁'}
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/[0.05] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {folderTypeDef.label}
              </span>
              <button
                type="button"
                onClick={openTypeDialog}
                className="text-[11px] font-medium text-muted-foreground underline decoration-line underline-offset-2 transition-colors hover:text-ink"
              >
                Change type
              </button>
            </div>
            <h1 className="break-words text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
              {title}
            </h1>
            <p className="text-[13px] text-muted-foreground">
              {`${subfolderCountLabel} · ${noteCountLabel} · ${uploadCountLabel}`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <a
            href="#uploads"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
          >
            <UploadCloud className="h-4 w-4 text-muted-foreground/70" />
            Upload files
          </a>
          <Button
            type="button"
            size="sm"
            onClick={() => void createNote()}
            disabled={creatingNote}
            className="h-9 rounded-xl bg-brand px-3.5 text-white hover:bg-brand-deep"
          >
            {creatingNote ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {folderTypeDef.newEntryLabel}
          </Button>
        </div>
      </header>

      <div className="mt-7 space-y-5">
        <section
          className="surface-card overflow-hidden"
          aria-labelledby="folder-subfolders-heading"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                <FolderTree className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2
                  id="folder-subfolders-heading"
                  className="text-[13.5px] font-semibold text-ink"
                >
                  Subfolders
                </h2>
                <p className="text-[11.5px] text-muted-foreground">
                  Organize this folder into smaller sections
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden rounded-full bg-ink/[0.04] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground sm:inline-flex">
                {subfolderCountLabel}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSubfolderDialogOpen(true)}
                className="h-8 rounded-lg px-2.5 text-[12px]"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                New subfolder
              </Button>
            </div>
          </div>

          {childFolders.length ? (
            <div className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5">
              {childFolders.map((child) => {
                const childDef = getFolderType(child.folderType);
                const nestedCount = visibleFolders.filter(
                  (entry) => entry.parentFolderId === child.id
                ).length;
                return (
                  <Link
                    key={child.id}
                    href={`/dashboard/${workspaceId}/${child.id}`}
                    className="group flex items-center gap-2.5 rounded-xl border border-line/70 bg-surface px-3 py-2.5 transition-colors hover:border-line hover:bg-ink/[0.025]"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink/[0.04] text-[15px]">
                      {child.iconId || '📁'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink transition-colors group-hover:text-brand-deep">
                        {child.title || 'Untitled'}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                        {childDef.label}
                        {nestedCount
                          ? ` · ${nestedCount} subfolder${
                              nestedCount === 1 ? '' : 's'
                            }`
                          : ''}
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-7 text-center">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                <FolderTree className="h-4 w-4" />
              </span>
              <p className="text-[12.5px] text-muted-foreground">
                No subfolders yet. Create one to group related notes and
                uploads inside “{title}”.
              </p>
            </div>
          )}
        </section>

        <section
          className="surface-card overflow-hidden"
          aria-labelledby="folder-notes-heading"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                <FileText className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2
                  id="folder-notes-heading"
                  className="text-[13.5px] font-semibold text-ink"
                >
                  {folderTypeDef.label}
                </h2>
                <p className="text-[11.5px] text-muted-foreground">
                  {folderTypeDef.description}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-ink/[0.04] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
              {noteCountLabel}
            </span>
          </div>

          {mergedFiles.length ? (
            <ul className="divide-y divide-line/60">
              {mergedFiles.map((file) => {
                const words = countWords(extractTextFromData(file.data));
                return (
                  <li key={file.id}>
                    <Link
                      href={`/dashboard/${workspaceId}/${folder.id}/${file.id}`}
                      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-ink/[0.025] sm:px-5"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink/[0.04] text-[15px]">
                        {file.iconId || '📄'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-ink transition-colors group-hover:text-brand-deep">
                          {file.title || 'Untitled'}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {words > 0
                            ? `${words.toLocaleString()} word${
                                words === 1 ? '' : 's'
                              }`
                            : 'Empty note'}
                        </span>
                      </span>
                      <span className="hidden shrink-0 items-center gap-1 text-[12px] font-medium text-muted-foreground transition-colors group-hover:text-ink sm:inline-flex">
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-9 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                <Inbox className="h-5 w-5" />
              </span>
              <p className="text-[13px] font-medium text-ink">
                No notes in this folder yet
              </p>
              <p className="max-w-[320px] text-xs leading-relaxed text-muted-foreground">
                Press {folderTypeDef.newEntryLabel} to start a{' '}
                {folderTypeDef.entryNoun} with its BlockNote template, or hover
                this folder in the sidebar and press +.
              </p>
            </div>
          )}
        </section>

        <section
          className="surface-card overflow-hidden"
          aria-labelledby="folder-links-heading"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                <Network className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2
                  id="folder-links-heading"
                  className="text-[13.5px] font-semibold text-ink"
                >
                  Linked items
                </h2>
                <p className="text-[11.5px] text-muted-foreground">
                  Connect this folder to notes, other folders or references
                </p>
              </div>
            </div>
            <Link
              href={`/dashboard/${workspaceId}/mind-map`}
              className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-muted-foreground transition-colors hover:text-ink"
            >
              Mind map
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="px-4 py-4 sm:px-5">
            <ItemConnections
              workspaceId={workspaceId}
              itemType="folder"
              itemId={folder.id}
            />
          </div>
        </section>

        <section
          id="uploads"
          className="surface-card scroll-mt-4 overflow-hidden"
          aria-labelledby="folder-uploads-heading"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                <UploadCloud className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2
                  id="folder-uploads-heading"
                  className="text-[13.5px] font-semibold text-ink"
                >
                  Uploads
                </h2>
                <p className="text-[11.5px] text-muted-foreground">
                  Images, PDFs, documents and more in this folder
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-ink/[0.04] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
              {uploadCountLabel}
            </span>
          </div>

          <div className="px-4 py-4 sm:px-5">
            <FolderUploads
              workspaceId={workspaceId}
              folderId={folder.id}
              uploads={uploads}
              onUploadsChange={setUploads}
            />
          </div>
        </section>
      </div>

      <FolderCreateDialog
        open={subfolderDialogOpen}
        onOpenChange={setSubfolderDialogOpen}
        workspaceId={workspaceId}
        folders={mergedFolders}
        defaultParentId={folder.id}
        defaultType={getFolderType(folderTypeValue).value}
        onCreated={(created) =>
          setExtraFolders((previous) => [...previous, created])
        }
      />

      <Dialog open={typeDialogOpen} onOpenChange={setTypeDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle>Folder type</DialogTitle>
              <DialogDescription>
                Choose what the files in “{title}” represent. New notes start
                with the matching BlockNote template; existing notes stay as
                they are.
              </DialogDescription>
            </DialogHeader>
            <FolderTypePicker value={draftType} onChange={setDraftType} />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTypeDialogOpen(false)}
                disabled={savingType}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => void saveFolderType()}
                disabled={savingType}
                className="bg-brand text-white hover:bg-brand-deep"
              >
                {savingType ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Save type
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FolderOverview;

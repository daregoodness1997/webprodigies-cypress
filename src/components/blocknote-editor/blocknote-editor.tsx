'use client';

import { useAppState } from '@/lib/providers/state-provider';
import { File, Folder, workspace } from '@/lib/supabase/supabase.types';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../ui/button';
import {
  deleteFile,
  deleteFolder,
  findUser,
  updateFile,
  updateFolder,
  updateWorkspace,
} from '@/lib/supabase/queries';
import { useRouter } from 'next/navigation';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Badge } from '../ui/badge';
import Image from 'next/image';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import EmojiPicker from '../global/emoji-picker';
import BannerUpload from '../banner-upload/banner-upload';
import { BookMarked, Network, Pencil, XCircleIcon } from 'lucide-react';
import Link from 'next/link';
import ItemConnections from '../links/item-connections';
import { useSocket } from '@/lib/providers/socket-provider';
import { useSupabaseUser } from '@/lib/providers/supabase-user-provider';
import dynamic from 'next/dynamic';

// BlockNote reads `window` while creating the editor instance, so it must only
// render in the browser. Server-rendering it throws "window is not defined".
const BlockNoteSurface = dynamic(() => import('./blocknote-surface'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[240px] items-center justify-center px-6 py-10 text-[13px] text-muted-foreground">
      Loading editor…
    </div>
  ),
});
import { parseDocumentToBlocks } from '@/lib/workspace-content';
import {
  DocumentReference,
  extractReferencesFromBlocks,
  getReferencesSignature,
} from '@/lib/document-references';
import { useToast } from '../ui/use-toast';
import ConfirmDialog from '../ui/confirm-dialog';

interface BlockNoteEditorProps {
  dirDetails: File | Folder | workspace;
  fileId: string;
  dirType: 'workspace' | 'folder' | 'file';
}

type RemoteChange = { blocks: any[]; token: number };

const BlockNoteEditor: React.FC<BlockNoteEditorProps> = ({
  dirDetails,
  dirType,
  fileId,
}) => {
  const supabase = createClientComponentClient();
  const { state, workspaceId, folderId, dispatch } = useAppState();
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingBlocksRef = useRef<any[] | null>(null);
  const clientIdRef = useRef(
    `client-${Math.random().toString(36).slice(2)}-${Date.now()}`
  );
  const { user } = useSupabaseUser();
  const router = useRouter();
  const { toast } = useToast();
  const { socket } = useSocket();
  const [collaborators, setCollaborators] = useState<
    { id: string; email: string; avatarUrl: string }[]
  >([]);
  const [deletingBanner, setDeletingBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [remoteChange, setRemoteChange] = useState<RemoteChange | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmBannerDeleteOpen, setConfirmBannerDeleteOpen] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const titleInputRef = useRef<HTMLInputElement>(null);
  const cancelTitleRef = useRef(false);

  const details = useMemo(() => {
    let selectedDir;
    const currentWorkspace = state.workspaces.find(
      (workspace) => workspace.id === workspaceId
    );
    if (dirType === 'file') {
      selectedDir = currentWorkspace?.folders
        .find((folder) => folder.id === folderId)
        ?.files.find((file) => file.id === fileId);
    }
    if (dirType === 'folder') {
      selectedDir = currentWorkspace?.folders.find(
        (folder) => folder.id === fileId
      );
    }
    if (dirType === 'workspace') {
      selectedDir = currentWorkspace;
    }

    if (selectedDir) {
      return selectedDir;
    }

    return {
      title: dirDetails.title,
      iconId: dirDetails.iconId,
      createdAt: dirDetails.createdAt,
      data: dirDetails.data,
      inTrash: dirDetails.inTrash,
      bannerUrl: dirDetails.bannerUrl,
    } as workspace | Folder | File;
  }, [state, workspaceId, folderId, fileId, dirType, dirDetails]);

  const initialBlocks = useMemo(
    () => parseDocumentToBlocks(dirDetails?.data),
    [dirDetails]
  );

  const initialReferences = useMemo(
    () => extractReferencesFromBlocks(initialBlocks),
    [initialBlocks]
  );
  const [documentReferences, setDocumentReferences] =
    useState<DocumentReference[]>(initialReferences);
  const referencesSignatureRef = useRef(
    getReferencesSignature(initialReferences)
  );

  useEffect(() => {
    referencesSignatureRef.current = getReferencesSignature(initialReferences);
    setDocumentReferences(initialReferences);
  }, [initialReferences]);

  const handleReferencesChange = useCallback((blocks: any[]) => {
    const nextReferences = extractReferencesFromBlocks(blocks);
    const nextSignature = getReferencesSignature(nextReferences);
    if (nextSignature === referencesSignatureRef.current) return;
    referencesSignatureRef.current = nextSignature;
    setDocumentReferences(nextReferences);
  }, []);

  useEffect(() => {
    setEditingTitle(false);
    cancelTitleRef.current = false;
    setTitleDraft(details.title || '');
  }, [fileId, details.title]);

  const startEditingTitle = () => {
    cancelTitleRef.current = false;
    setTitleDraft(details.title || '');
    setEditingTitle(true);
  };

  const saveTitle = async () => {
    if (!editingTitle) return;
    const nextTitle = titleDraft.trim();
    setEditingTitle(false);
    if (!nextTitle || nextTitle === details.title) {
      setTitleDraft(details.title || '');
      return;
    }
    if (dirType === 'file' && (!workspaceId || !folderId)) return;
    if (dirType === 'folder' && !workspaceId) return;

    const previousTitle = details.title;
    setTitleDraft(nextTitle);
    let saveError: string | null = null;

    if (dirType === 'file') {
      dispatch({
        type: 'UPDATE_FILE',
        payload: {
          file: { title: nextTitle },
          fileId,
          folderId: folderId!,
          workspaceId: workspaceId!,
        },
      });
      const result = await updateFile({ title: nextTitle }, fileId);
      saveError = result?.error || null;
      if (saveError) {
        dispatch({
          type: 'UPDATE_FILE',
          payload: {
            file: { title: previousTitle },
            fileId,
            folderId: folderId!,
            workspaceId: workspaceId!,
          },
        });
      }
    }

    if (dirType === 'folder') {
      dispatch({
        type: 'UPDATE_FOLDER',
        payload: {
          folder: { title: nextTitle },
          folderId: fileId,
          workspaceId: workspaceId!,
        },
      });
      const result = await updateFolder({ title: nextTitle }, fileId);
      saveError = result?.error || null;
      if (saveError) {
        dispatch({
          type: 'UPDATE_FOLDER',
          payload: {
            folder: { title: previousTitle },
            folderId: fileId,
            workspaceId: workspaceId!,
          },
        });
      }
    }

    if (dirType === 'workspace') {
      dispatch({
        type: 'UPDATE_WORKSPACE',
        payload: {
          workspace: { title: nextTitle },
          workspaceId: fileId,
        },
      });
      const result = await updateWorkspace({ title: nextTitle }, fileId);
      saveError = result?.error || null;
      if (saveError) {
        dispatch({
          type: 'UPDATE_WORKSPACE',
          payload: {
            workspace: { title: previousTitle },
            workspaceId: fileId,
          },
        });
      }
    }

    if (saveError) {
      setTitleDraft(previousTitle || '');
      toast({
        title: 'Could not update title',
        description: 'Your previous title was kept. Please try again.',
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Title updated',
        description: `Renamed to “${nextTitle}”.`,
      });
    }
  };

  const uploadFile = useCallback(
    async (file: globalThis.File) => {
      const safeName = (file.name || 'attachment')
        .replace(/[^a-zA-Z0-9._-]/g, '-')
        .slice(-80);
      const path = `${workspaceId || 'workspace'}/${fileId}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}-${safeName}`;
      const buckets = Array.from(
        new Set(
          [
            process.env.NEXT_PUBLIC_SUPABASE_ATTACHMENTS_BUCKET,
            'file-attachments',
            'file-banners',
          ].filter(Boolean) as string[]
        )
      );

      for (const bucket of buckets) {
        const { error } = await supabase.storage
          .from(bucket)
          .upload(path, file, {
            cacheControl: '3600',
            upsert: false,
            contentType: file.type || 'application/octet-stream',
          });
        if (!error) {
          return supabase.storage.from(bucket).getPublicUrl(path).data
            .publicUrl;
        }

        const errorDetails = `${(error as any)?.statusCode || ''} ${
          (error as any)?.error || ''
        } ${(error as any)?.message || ''}`;
        const bucketMissing =
          /bucket not found|no such bucket|\b404\b/i.test(errorDetails);
        if (!bucketMissing) {
          throw new Error(
            (error as any)?.message ||
              'Could not upload the file to Supabase Storage'
          );
        }
      }

      // If no storage bucket is configured yet, keep small attachments inside
      // the Supabase document payload so uploads still persist safely.
      const MAX_EMBEDDED_BYTES = 2 * 1024 * 1024;
      if (file.size > MAX_EMBEDDED_BYTES) {
        throw new Error(
          'Attachments over 2MB require the Supabase file-attachments bucket. Run migrations/storage_file_attachments.sql.'
        );
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read the file'));
        reader.readAsDataURL(file);
      });
      if (!dataUrl) {
        throw new Error('Could not read the file');
      }
      toast({
        title: 'File saved to Supabase',
        description:
          'Attachment storage bucket is not set up yet, so this file was embedded in the document. Run the storage migration for full file hosting.',
      });
      return dataUrl;
    },
    [supabase, workspaceId, fileId, toast]
  );

  // Keep the shared app state in sync with the document fetched on the server.
  useEffect(() => {
    if (!fileId) return;
    if (dirType === 'file') {
      if (!workspaceId || !folderId) return;
      dispatch({
        type: 'UPDATE_FILE',
        payload: {
          file: { data: dirDetails?.data ?? null },
          fileId,
          folderId,
          workspaceId,
        },
      });
    }
    if (dirType === 'folder') {
      if (!workspaceId) return;
      dispatch({
        type: 'UPDATE_FOLDER',
        payload: {
          folder: { data: dirDetails?.data ?? null },
          folderId: fileId,
          workspaceId,
        },
      });
    }
    if (dirType === 'workspace') {
      dispatch({
        type: 'UPDATE_WORKSPACE',
        payload: {
          workspace: { data: dirDetails?.data ?? null },
          workspaceId: fileId,
        },
      });
    }
  }, [dirType, fileId, workspaceId, folderId, dirDetails, dispatch]);

  useEffect(() => {
    setRemoteChange(null);
  }, [fileId]);

  const saveContent = useCallback(
    async (blocks: any[]) => {
      const data = JSON.stringify(blocks);
      if (dirType === 'file') {
        if (!workspaceId || !folderId) return;
        dispatch({
          type: 'UPDATE_FILE',
          payload: { file: { data }, fileId, folderId, workspaceId },
        });
        await updateFile({ data }, fileId);
      }
      if (dirType === 'folder') {
        if (!workspaceId) return;
        dispatch({
          type: 'UPDATE_FOLDER',
          payload: {
            folder: { data },
            folderId: fileId,
            workspaceId,
          },
        });
        await updateFolder({ data }, fileId);
      }
      if (dirType === 'workspace') {
        dispatch({
          type: 'UPDATE_WORKSPACE',
          payload: {
            workspace: { data },
            workspaceId: fileId,
          },
        });
        await updateWorkspace({ data }, fileId);
      }
    },
    [dirType, fileId, workspaceId, folderId, dispatch]
  );

  const handleContentChange = useCallback(
    (blocks: any[]) => {
      pendingBlocksRef.current = blocks;
      setSaving(true);
      if (socket && fileId) {
        socket.emit(
          'send-changes',
          { blocks, senderId: clientIdRef.current },
          fileId
        );
      }
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        const latest = pendingBlocksRef.current;
        pendingBlocksRef.current = null;
        if (latest) {
          await saveContent(latest);
        }
        setSaving(false);
      }, 700);
    },
    [socket, fileId, saveContent]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      const pending = pendingBlocksRef.current;
      pendingBlocksRef.current = null;
      if (pending) {
        void saveContent(pending);
      }
    };
  }, [saveContent]);

  const restoreFileHandler = async () => {
    if (dirType === 'file') {
      if (!folderId || !workspaceId) return;
      dispatch({
        type: 'UPDATE_FILE',
        payload: { file: { inTrash: '' }, fileId, folderId, workspaceId },
      });
      await updateFile({ inTrash: '' }, fileId);
    }
    if (dirType === 'folder') {
      if (!workspaceId) return;
      dispatch({
        type: 'UPDATE_FOLDER',
        payload: { folder: { inTrash: '' }, folderId: fileId, workspaceId },
      });
      await updateFolder({ inTrash: '' }, fileId);
    }
  };

  const deleteFileHandler = async () => {
    if (dirType === 'file') {
      if (!folderId || !workspaceId) return;
      const { error } = await deleteFile(fileId);
      if (error) {
        toast({
          title: 'Could not delete file',
          description: 'Nothing was removed. Please try again.',
          variant: 'destructive',
        });
        throw new Error('Could not delete file');
      }
      dispatch({
        type: 'DELETE_FILE',
        payload: { fileId, folderId, workspaceId },
      });
      toast({ title: 'File deleted permanently' });
      router.replace(`/dashboard/${workspaceId}`);
    }
    if (dirType === 'folder') {
      if (!workspaceId) return;
      const { error } = await deleteFolder(fileId);
      if (error) {
        toast({
          title: 'Could not delete folder',
          description: 'Nothing was removed. Please try again.',
          variant: 'destructive',
        });
        throw new Error('Could not delete folder');
      }
      dispatch({
        type: 'DELETE_FOLDER',
        payload: { folderId: fileId, workspaceId },
      });
      toast({ title: 'Folder deleted permanently' });
      router.replace(`/dashboard/${workspaceId}`);
    }
  };

  const iconOnChange = async (icon: string) => {
    if (!fileId) return;
    if (dirType === 'workspace') {
      dispatch({
        type: 'UPDATE_WORKSPACE',
        payload: { workspace: { iconId: icon }, workspaceId: fileId },
      });
      await updateWorkspace({ iconId: icon }, fileId);
    }
    if (dirType === 'folder') {
      if (!workspaceId) return;
      dispatch({
        type: 'UPDATE_FOLDER',
        payload: {
          folder: { iconId: icon },
          workspaceId,
          folderId: fileId,
        },
      });
      await updateFolder({ iconId: icon }, fileId);
    }
    if (dirType === 'file') {
      if (!workspaceId || !folderId) return;

      dispatch({
        type: 'UPDATE_FILE',
        payload: { file: { iconId: icon }, workspaceId, folderId, fileId },
      });
      await updateFile({ iconId: icon }, fileId);
    }
  };

  const deleteBanner = async () => {
    if (!fileId) return;
    setDeletingBanner(true);
    try {
      if (dirType === 'file') {
        if (!folderId || !workspaceId) return;
        await supabase.storage
          .from('file-banners')
          .remove([`banner-${fileId}`]);
        const { error } = await updateFile({ bannerUrl: '' }, fileId);
        if (error) throw new Error('Could not remove banner');
        dispatch({
          type: 'UPDATE_FILE',
          payload: { file: { bannerUrl: '' }, fileId, folderId, workspaceId },
        });
      }
      if (dirType === 'folder') {
        if (!workspaceId) return;
        await supabase.storage
          .from('file-banners')
          .remove([`banner-${fileId}`]);
        const { error } = await updateFolder({ bannerUrl: '' }, fileId);
        if (error) throw new Error('Could not remove banner');
        dispatch({
          type: 'UPDATE_FOLDER',
          payload: {
            folder: { bannerUrl: '' },
            folderId: fileId,
            workspaceId,
          },
        });
      }
      if (dirType === 'workspace') {
        await supabase.storage
          .from('file-banners')
          .remove([`banner-${fileId}`]);
        const result = await updateWorkspace({ bannerUrl: '' }, fileId);
        if (result?.error) throw new Error('Could not remove banner');
        dispatch({
          type: 'UPDATE_WORKSPACE',
          payload: {
            workspace: { bannerUrl: '' },
            workspaceId: fileId,
          },
        });
      }
      toast({ title: 'Banner removed' });
    } catch {
      toast({
        title: 'Could not remove banner',
        description: 'Please try again.',
        variant: 'destructive',
      });
      throw new Error('Could not remove banner');
    } finally {
      setDeletingBanner(false);
    }
  };

  // Join the collaboration room and relay live block snapshots between editors.
  useEffect(() => {
    if (socket === null || !fileId) return;
    socket.emit('create-room', fileId);
    const socketHandler = (payload: any, id: string) => {
      if (id !== fileId || !payload) return;
      if (payload.senderId === clientIdRef.current) return;
      if (Array.isArray(payload.blocks)) {
        setRemoteChange({ blocks: payload.blocks, token: Date.now() });
      }
    };
    socket.on('receive-changes', socketHandler);
    return () => {
      socket.off('receive-changes', socketHandler);
    };
  }, [socket, fileId]);

  // Presence list for collaborator avatars.
  useEffect(() => {
    if (!fileId || !user) return;
    const room = supabase.channel(`presence-${fileId}`);
    const subscription = room
      .on('presence', { event: 'sync' }, () => {
        const newState = room.presenceState();
        const nextCollaborators = (
          Object.values(newState).flat() as any[]
        ).map((collaborator) => ({
          id: collaborator.id,
          email: collaborator.email || 'collaborator',
          avatarUrl: collaborator.avatarUrl || '',
        }));
        setCollaborators(nextCollaborators);
      })
      .subscribe(async (status) => {
        if (status !== 'SUBSCRIBED' || !user) return;
        const response = await findUser(user.id);
        if (!response) return;

        room.track({
          id: user.id,
          email: (user.email || 'user').split('@')[0],
          avatarUrl: response.avatarUrl
            ? supabase.storage.from('avatars').getPublicUrl(response.avatarUrl)
                .data.publicUrl
            : '',
        });
      });
    return () => {
      supabase.removeChannel(room);
      void subscription;
    };
  }, [fileId, supabase, user]);

  return (
    <div className="relative">
      {details.inTrash && (
        <article className="z-40 flex flex-col flex-wrap items-center justify-center gap-3 border-b border-destructive/20 bg-destructive/[0.06] px-5 py-2.5 md:flex-row">
          <div className="flex flex-col items-center justify-center gap-2 md:flex-row">
            <span className="text-[13px] font-medium text-destructive">
              This {dirType} is in the trash.
            </span>
            <Button
              size="sm"
              variant="outline"
              className="h-7 border-destructive/30 bg-transparent px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={restoreFileHandler}
            >
              Restore
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 border-destructive/30 bg-transparent px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              Delete
            </Button>
          </div>
          <span className="text-xs text-destructive/80">{details.inTrash}</span>
        </article>
      )}

      {details.bannerUrl && (
        <div className="mx-auto mt-6 h-44 w-[calc(100%-2.5rem)] max-w-[860px] overflow-hidden rounded-2xl border border-line lg:h-48">
          <div className="relative h-full w-full">
            <Image
              src={
                supabase.storage
                  .from('file-banners')
                  .getPublicUrl(details.bannerUrl).data.publicUrl
              }
              fill
              className="object-cover"
              alt="Banner Image"
            />
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-[860px] px-5 py-7 sm:px-8 sm:py-9 lg:px-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="shrink-0">
              <EmojiPicker getValue={iconOnChange}>
                <span className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface-muted text-2xl shadow-pill transition-colors hover:bg-ink/5">
                  {details.iconId}
                </span>
              </EmojiPicker>
            </div>
            <div className="min-w-0 space-y-1">
              <span className="inline-flex items-center rounded-full bg-ink/[0.05] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {dirType}
              </span>
              {editingTitle ? (
                <input
                  ref={titleInputRef}
                  autoFocus
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={() => {
                    if (cancelTitleRef.current) {
                      cancelTitleRef.current = false;
                      return;
                    }
                    void saveTitle();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                    if (e.key === 'Escape') {
                      cancelTitleRef.current = true;
                      setEditingTitle(false);
                      setTitleDraft(details.title || '');
                    }
                  }}
                  aria-label="Edit title"
                  className="w-full min-w-0 rounded-lg border border-brand/40 bg-surface px-2 py-0.5 text-2xl font-bold leading-tight tracking-tight text-ink shadow-sm outline-none ring-2 ring-brand/15 sm:text-[30px]"
                />
              ) : (
                <h1 className="flex min-w-0 max-w-full items-center gap-1.5">
                  <button
                    type="button"
                    onClick={startEditingTitle}
                    title="Click to edit title"
                    className="-ml-1.5 min-w-0 max-w-full truncate rounded-lg px-1.5 py-0.5 text-left text-2xl font-bold leading-tight tracking-tight text-ink transition-colors hover:bg-ink/5 sm:text-[30px]"
                  >
                    {details.title}
                  </button>
                  <button
                    type="button"
                    onClick={startEditingTitle}
                    aria-label="Edit title"
                    title="Edit title"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </h1>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {collaborators.length > 0 && (
              <div className="flex h-8 items-center justify-center">
                {collaborators.map((collaborator) => (
                  <TooltipProvider key={collaborator.id}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Avatar className="-ml-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-ink/[0.06]">
                          <AvatarImage
                            src={
                              collaborator.avatarUrl
                                ? collaborator.avatarUrl
                                : ''
                            }
                            className="rounded-full"
                          />
                          <AvatarFallback className="text-[11px] font-semibold">
                            {collaborator.email
                              .substring(0, 2)
                              .toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </TooltipTrigger>
                      <TooltipContent>{collaborator.email}</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ))}
              </div>
            )}
            {saving ? (
              <Badge
                variant="secondary"
                className="border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              >
                Saving...
              </Badge>
            ) : (
              <Badge
                variant="secondary"
                className="border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              >
                Saved
              </Badge>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <BannerUpload
            id={fileId}
            dirType={dirType}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
          >
            {details.bannerUrl ? 'Update banner' : 'Add banner'}
          </BannerUpload>
          {details.bannerUrl && (
            <Button
              disabled={deletingBanner}
              onClick={() => setConfirmBannerDeleteOpen(true)}
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 px-2 text-xs font-medium text-muted-foreground"
            >
              <XCircleIcon size={14} />
              <span className="whitespace-nowrap font-normal">
                Remove banner
              </span>
            </Button>
          )}
        </div>

        <div className="lumen-editor-shell mt-6 overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          <BlockNoteSurface
            key={fileId}
            initialContent={initialBlocks}
            onChange={handleContentChange}
            onReferencesChange={handleReferencesChange}
            remoteChange={remoteChange}
            uploadFile={uploadFile}
            workspaceId={workspaceId}
          />
          {documentReferences.length > 0 && (
            <section
              aria-labelledby="document-citations-heading"
              className="border-t border-line/70 bg-surface-muted/30 px-5 py-4 sm:px-8"
            >
              <div className="flex items-center gap-2">
                <BookMarked className="h-3.5 w-3.5 shrink-0 text-brand-deep" />
                <h2
                  id="document-citations-heading"
                  className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Citations
                </h2>
                <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-ink/[0.06] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-muted-foreground">
                  {documentReferences.length}
                </span>
              </div>
              <ol className="mt-3 space-y-2.5">
                {documentReferences.map((reference, index) => {
                  const byline = [reference.authors, reference.year]
                    .filter(Boolean)
                    .join(' · ');
                  const externalUrl =
                    reference.url ||
                    (reference.doi
                      ? `https://doi.org/${reference.doi.replace(
                          /^https?:\/\/(dx\.)?doi\.org\//i,
                          ''
                        )}`
                      : '');
                  return (
                    <li
                      key={reference.key}
                      className="flex items-start gap-2.5 text-[12.5px] leading-relaxed"
                    >
                      <span className="mt-px w-6 shrink-0 text-right font-mono text-[11px] font-semibold text-muted-foreground">
                        [{index + 1}]
                      </span>
                      <div className="min-w-0 flex-1">
                        {reference.href ? (
                          <a
                            href={reference.href}
                            className="break-words font-medium text-ink underline decoration-line underline-offset-2 transition-colors hover:text-brand-deep hover:decoration-brand/50"
                          >
                            {reference.title}
                          </a>
                        ) : (
                          <span className="break-words font-medium text-ink">
                            {reference.title}
                          </span>
                        )}
                        {byline ? (
                          <span className="block break-words text-[11.5px] text-muted-foreground">
                            {byline}
                          </span>
                        ) : null}
                        {externalUrl ? (
                          <a
                            href={externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-block max-w-full truncate text-[11px] text-muted-foreground underline decoration-line/70 underline-offset-2 transition-colors hover:text-brand-deep"
                          >
                            {reference.doi
                              ? `doi:${reference.doi}`
                              : reference.url}
                          </a>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
        </div>

        {(dirType === 'file' || dirType === 'folder') && workspaceId && (
          <section
            className="surface-card mt-5 overflow-hidden"
            aria-labelledby="editor-links-heading"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                  <Network className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="editor-links-heading"
                    className="text-[13.5px] font-semibold text-ink"
                  >
                    Linked items
                  </h2>
                  <p className="text-[11.5px] text-muted-foreground">
                    Connect this {dirType === 'file' ? 'note' : 'folder'} to
                    other notes, folders or references
                  </p>
                </div>
              </div>
              <Link
                href={`/dashboard/${workspaceId}/mind-map`}
                className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-muted-foreground transition-colors hover:text-ink"
              >
                Mind map
                <Network className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="px-4 py-4 sm:px-5">
              <ItemConnections
                workspaceId={workspaceId}
                itemType={dirType}
                itemId={fileId}
              />
            </div>
          </section>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        destructive
        title={
          dirType === 'folder'
            ? 'Delete folder permanently?'
            : 'Delete file permanently?'
        }
        description={
          dirType === 'folder'
            ? 'This action cannot be undone. The folder and every file inside it will be permanently removed from Supabase.'
            : 'This action cannot be undone. This file and its content will be permanently removed from Supabase.'
        }
        confirmLabel="Delete permanently"
        onConfirm={deleteFileHandler}
      />

      <ConfirmDialog
        open={confirmBannerDeleteOpen}
        onOpenChange={setConfirmBannerDeleteOpen}
        destructive
        title="Remove this banner?"
        description={`The banner image will be removed from this ${dirType}. You can upload a new banner later.`}
        confirmLabel="Remove banner"
        onConfirm={deleteBanner}
      />
    </div>
  );
};

export default BlockNoteEditor;

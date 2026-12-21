'use client';
import { useAppState } from '@/lib/providers/state-provider';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../ui/accordion';
import clsx from 'clsx';
import EmojiPicker from '../global/emoji-picker';
import {
  createFile,
  setFolderTrash,
  updateFile,
  updateFolder,
} from '@/lib/supabase/queries';
import { useToast } from '../ui/use-toast';
import TooltipComponent from '../global/tooltip-component';
import { FolderPlus, PlusIcon, Trash } from 'lucide-react';
import { File } from '@/lib/supabase/supabase.types';
import { getFolderDescendantIds } from '@/lib/folder-tree';
import { v4 } from 'uuid';
import { useSupabaseUser } from '@/lib/providers/supabase-user-provider';
import ConfirmDialog from '../ui/confirm-dialog';
import { FolderFilesSkeleton } from '../layout/page-skeletons';
import {
  createNoteTemplateData,
  getFolderType,
  getUntitledLabel,
} from '@/lib/folder-types';

interface DropdownProps {
  title: string;
  id: string;
  listType: 'folder' | 'file';
  iconId: string;
  children?: React.ReactNode;
  disabled?: boolean;
  onRequestOpenFolder?: (folderId: string) => void;
  onRequestCreateSubfolder?: (folderId: string) => void;
  nestedContent?: React.ReactNode;
  hasChildFolders?: boolean;
}

const Dropdown: React.FC<DropdownProps> = ({
  title,
  id,
  listType,
  iconId,
  children,
  disabled,
  onRequestOpenFolder,
  onRequestCreateSubfolder,
  nestedContent,
  hasChildFolders = false,
  ...props
}) => {
  const supabase = createClientComponentClient();
  const { toast } = useToast();
  const { user } = useSupabaseUser();
  const {
    state,
    dispatch,
    workspaceId,
    folderId,
    folderFilesLoading,
    folderFilesLoaded,
  } = useAppState();
  const [isEditing, setIsEditing] = useState(false);
  const [confirmTrashOpen, setConfirmTrashOpen] = useState(false);
  const router = useRouter();

  //folder Title synced with server data and local
  const folderTitle: string | undefined = useMemo(() => {
    if (listType === 'folder') {
      const stateTitle = state.workspaces
        .find((workspace) => workspace.id === workspaceId)
        ?.folders.find((folder) => folder.id === id)?.title;
      if (title === stateTitle || !stateTitle) return title;
      return stateTitle;
    }
  }, [state, listType, workspaceId, id, title]);

  //fileItitle

  const fileTitle: string | undefined = useMemo(() => {
    if (listType === 'file') {
      const fileAndFolderId = id.split('folder');
      const stateTitle = state.workspaces
        .find((workspace) => workspace.id === workspaceId)
        ?.folders.find((folder) => folder.id === fileAndFolderId[0])
        ?.files.find((file) => file.id === fileAndFolderId[1])?.title;
      if (title === stateTitle || !stateTitle) return title;
      return stateTitle;
    }
  }, [state, listType, workspaceId, id, title]);

  //Navigate the user to a different page
  const navigatatePage = (accordionId: string, type: string) => {
    if (type === 'folder') {
      router.push(`/dashboard/${workspaceId}/${accordionId}`);
    }
    if (type === 'file') {
      const [targetFolderId, targetFileId] = accordionId.split('folder');
      if (!targetFolderId || !targetFileId) return;
      router.push(`/dashboard/${workspaceId}/${targetFolderId}/${targetFileId}`);
    }
  };

  //double click handler
  const handleDoubleClick = () => {
    setIsEditing(true);
  };
  //blur

  const handleBlur = async () => {
    if (!isEditing) return;
    setIsEditing(false);
    const fId = id.split('folder');
    if (fId?.length === 1) {
      if (!folderTitle) return;
      toast({
        title: 'Success',
        description: 'Folder title changed.',
      });
      await updateFolder({ title }, fId[0]);
    }

    if (fId.length === 2 && fId[1]) {
      if (!fileTitle) return;
      const { data, error } = await updateFile({ title: fileTitle }, fId[1]);
      if (error) {
        toast({
          title: 'Error',
          variant: 'destructive',
          description: 'Could not update the title for this file',
        });
      } else
        toast({
          title: 'Success',
          description: 'File title changed.',
        });
    }
  };

  //onchanges
  const onChangeEmoji = async (selectedEmoji: string) => {
    if (!workspaceId) return;
    if (listType === 'folder') {
      dispatch({
        type: 'UPDATE_FOLDER',
        payload: {
          workspaceId,
          folderId: id,
          folder: { iconId: selectedEmoji },
        },
      });
      const { data, error } = await updateFolder({ iconId: selectedEmoji }, id);
      if (error) {
        toast({
          title: 'Error',
          variant: 'destructive',
          description: 'Could not update the emoji for this folder',
        });
      } else {
        toast({
          title: 'Success',
          description: 'Update emoji for the folder',
        });
      }
    }
  };
  const folderTitleChange = (e: any) => {
    if (!workspaceId) return;
    const fid = id.split('folder');
    if (fid.length === 1) {
      dispatch({
        type: 'UPDATE_FOLDER',
        payload: {
          folder: { title: e.target.value },
          folderId: fid[0],
          workspaceId,
        },
      });
    }
  };
  const fileTitleChange = (e: any) => {
    if (!workspaceId) return;
    const fid = id.split('folder');
    if (fid.length === 2 && fid[0] && fid[1]) {
      dispatch({
        type: 'UPDATE_FILE',
        payload: {
          file: { title: e.target.value },
          folderId: fid[0],
          workspaceId,
          fileId: fid[1],
        },
      });
    }
  };

  //move to trash
  const moveToTrash = async () => {
    if (!workspaceId) return;
    const pathId = id.split('folder');
    const deletedBy = `Deleted by ${user?.email || 'you'}`;
    if (listType === 'folder') {
      const targetFolderId = pathId[0];
      const workspaceFolders =
        state.workspaces.find((workspace) => workspace.id === workspaceId)
          ?.folders || [];
      const affectedIds = [
        targetFolderId,
        ...getFolderDescendantIds(targetFolderId, workspaceFolders),
      ];
      affectedIds.forEach((affectedId) => {
        dispatch({
          type: 'UPDATE_FOLDER',
          payload: {
            folder: { inTrash: deletedBy },
            folderId: affectedId,
            workspaceId,
          },
        });
      });
      const { error } = await setFolderTrash(targetFolderId, deletedBy);
      if (error) {
        affectedIds.forEach((affectedId) => {
          dispatch({
            type: 'UPDATE_FOLDER',
            payload: {
              folder: { inTrash: null },
              folderId: affectedId,
              workspaceId,
            },
          });
        });
        toast({
          title: 'Error',
          variant: 'destructive',
          description: 'Could not move the folder to trash',
        });
        throw new Error('Could not move the folder to trash');
      }
      toast({
        title: 'Moved to Trash',
        description:
          affectedIds.length > 1
            ? 'This folder and its subfolders were moved to Trash. You can restore them later.'
            : 'You can restore this folder from Trash later.',
      });
      return;
    }

    if (listType === 'file') {
      const [targetFolderId, fileId] = pathId;
      if (!targetFolderId || !fileId) return;
      dispatch({
        type: 'UPDATE_FILE',
        payload: {
          file: { inTrash: deletedBy },
          folderId: targetFolderId,
          workspaceId,
          fileId,
        },
      });
      const { error } = await updateFile({ inTrash: deletedBy }, fileId);
      if (error) {
        dispatch({
          type: 'UPDATE_FILE',
          payload: {
            file: { inTrash: null },
            folderId: targetFolderId,
            workspaceId,
            fileId,
          },
        });
        toast({
          title: 'Error',
          variant: 'destructive',
          description: 'Could not move the file to trash',
        });
        throw new Error('Could not move the file to trash');
      }
      toast({
        title: 'Moved to Trash',
        description: 'You can restore this file from Trash later.',
      });
    }
  };

  const isFolder = listType === 'folder';
  const groupIdentifies = clsx(
    'relative flex w-full items-center justify-between gap-2 whitespace-nowrap rounded-lg px-1.5 text-ink transition-colors hover:bg-ink/5',
    {
      'group/folder py-1.5': isFolder,
      'group/file py-1': !isFolder,
    }
  );

  const listStyles = useMemo(
    () =>
      clsx('relative border-none', {
        'text-[13px]': isFolder,
        'ml-5 text-[12.5px]': !isFolder,
      }),
    [isFolder]
  );

  const hoverStyles = useMemo(
    () =>
      clsx(
        'absolute right-1.5 hidden h-full items-center justify-center gap-2 text-muted-foreground/70',
        {
          'group-hover/file:flex': listType === 'file',
          'group-hover/folder:flex': listType === 'folder',
        }
      ),
    [isFolder]
  );

  const addNewFile = async () => {
    if (!workspaceId) return;
    const parentFolder = state.workspaces
      .find((workspace) => workspace.id === workspaceId)
      ?.folders.find((folder) => folder.id === id);
    const folderType = parentFolder?.folderType;
    const newFile: File = {
      folderId: id,
      data: createNoteTemplateData(folderType),
      createdAt: new Date().toISOString(),
      inTrash: null,
      title: getUntitledLabel(folderType),
      iconId: '📄',
      id: v4(),
      workspaceId,
      bannerUrl: '',
    };
    dispatch({
      type: 'ADD_FILE',
      payload: { file: newFile, folderId: id, workspaceId },
    });
    onRequestOpenFolder?.(id);
    const { data, error } = await createFile(newFile);
    if (error) {
      toast({
        title: 'Error',
        variant: 'destructive',
        description: 'Could not create a file',
      });
    } else {
      toast({
        title: 'Success',
        description: 'File created.',
      });
    }
  };

  const folderFiles =
    listType === 'folder'
      ? state.workspaces
          .find((workspace) => workspace.id === workspaceId)
          ?.folders.find((folder) => folder.id === id)
          ?.files.filter((file) => !file.inTrash) || []
      : [];
  const folderTypeDef = useMemo(() => {
    if (listType !== 'folder') return getFolderType(null);
    const folder = state.workspaces
      .find((workspace) => workspace.id === workspaceId)
      ?.folders.find((entry) => entry.id === id);
    return getFolderType(folder?.folderType);
  }, [state, workspaceId, id, listType]);
  const isFolderFilesLoading =
    listType === 'folder' &&
    (!!folderFilesLoading[id] ||
      (folderId === id && !folderFilesLoaded[id] && folderFiles.length === 0));

  return (
    <>
    <AccordionItem
      value={id}
      className={listStyles}
      onClick={(e) => {
        e.stopPropagation();
        navigatatePage(id, listType);
      }}
    >
      <AccordionTrigger
        id={listType}
        className="p-0 text-sm hover:no-underline [&>svg]:text-muted-foreground/50"
        disabled={listType === 'file'}
      >
        <div className={groupIdentifies}>
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            <div className="relative flex h-6 w-6 shrink-0 items-center justify-center text-[14px]">
              <EmojiPicker getValue={onChangeEmoji}>{iconId}</EmojiPicker>
            </div>
            <input
              type="text"
              value={listType === 'folder' ? folderTitle : fileTitle}
              className={clsx(
                'w-full min-w-0 cursor-pointer overflow-hidden bg-transparent text-ellipsis text-[13px] text-muted-foreground outline-none transition-colors group-hover/folder:text-ink group-hover/file:text-ink',
                {
                  'cursor-text rounded-md bg-surface px-1.5 py-0.5 text-ink ring-1 ring-line':
                    isEditing,
                }
              )}
              readOnly={!isEditing}
              onDoubleClick={handleDoubleClick}
              onBlur={handleBlur}
              onChange={
                listType === 'folder' ? folderTitleChange : fileTitleChange
              }
            />
          </div>
          <div className={hoverStyles}>
            {listType === 'folder' && !isEditing && onRequestCreateSubfolder && (
              <TooltipComponent message="New subfolder">
                <button
                  type="button"
                  aria-label={`Create a subfolder in ${
                    folderTitle || 'folder'
                  }`}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onRequestCreateSubfolder(id);
                  }}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
                >
                  <FolderPlus size={14} />
                </button>
              </TooltipComponent>
            )}
            <TooltipComponent
              message={isFolder ? 'Move folder to Trash' : 'Move file to Trash'}
            >
              <button
                type="button"
                aria-label={
                  isFolder
                    ? `Move ${folderTitle || 'folder'} to Trash`
                    : `Move ${fileTitle || 'file'} to Trash`
                }
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setConfirmTrashOpen(true);
                }}
                className="inline-flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash size={14} />
              </button>
            </TooltipComponent>
            {listType === 'folder' && !isEditing && (
              <TooltipComponent message={folderTypeDef.newEntryLabel}>
                <button
                  type="button"
                  aria-label={`Add a ${folderTypeDef.entryNoun} to ${
                    folderTitle || 'folder'
                  }`}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    void addNewFile();
                  }}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
                >
                  <PlusIcon size={14} />
                </button>
              </TooltipComponent>
            )}
          </div>
        </div>
      </AccordionTrigger>
      {isFolder && (
        <AccordionContent className="pb-1 pt-0">
          {nestedContent}
          {isFolderFilesLoading ? (
            <FolderFilesSkeleton />
          ) : folderFiles.length > 0 ? (
            folderFiles.map((file) => {
              const customFileId = `${id}folder${file.id}`;
              return (
                <Dropdown
                  key={file.id}
                  title={file.title}
                  listType="file"
                  id={customFileId}
                  iconId={file.iconId}
                />
              );
            })
          ) : !hasChildFolders ? (
            <p className="ml-5 rounded-lg px-1.5 py-1 text-[11.5px] leading-snug text-muted-foreground/70">
              No {folderTypeDef.entryNounPlural} yet. Hover this folder and
              press + to add one.
            </p>
          ) : null}
        </AccordionContent>
      )}
    </AccordionItem>
    <ConfirmDialog
      open={confirmTrashOpen}
      onOpenChange={setConfirmTrashOpen}
      destructive
      title={
        isFolder
          ? `Move “${folderTitle || 'folder'}” to Trash?`
          : `Move “${fileTitle || 'file'}” to Trash?`
      }
      description={
        isFolder
          ? 'This folder, its subfolders and the files inside them will be moved to Trash. You can restore them later.'
          : 'This file will be moved to Trash. You can restore it later.'
      }
      confirmLabel="Move to Trash"
      cancelLabel="Cancel"
      onConfirm={moveToTrash}
    />
    </>
  );
};

export default Dropdown;

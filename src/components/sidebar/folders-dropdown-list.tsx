'use client';
import { useAppState } from '@/lib/providers/state-provider';
import { Folder } from '@/lib/supabase/supabase.types';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import TooltipComponent from '../global/tooltip-component';
import { PlusIcon } from 'lucide-react';
import { Accordion } from '../ui/accordion';
import Dropdown from './Dropdown';
import useSupabaseRealtime from '@/lib/hooks/useSupabaseRealtime';
import FolderCreateDialog from '../folders/folder-create-dialog';
import {
  buildFolderTree,
  FolderTreeNode,
  getFolderAncestors,
  getVisibleFolders,
} from '@/lib/folder-tree';

interface FoldersDropdownListProps {
  workspaceFolders: Folder[];
  workspaceId: string;
}

const FoldersDropdownList: React.FC<FoldersDropdownListProps> = ({
  workspaceFolders,
  workspaceId,
}) => {
  useSupabaseRealtime();
  const { state, dispatch, folderId } = useAppState();
  const [folders, setFolders] = useState(workspaceFolders);
  const [openFolders, setOpenFolders] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [createParentId, setCreateParentId] = useState<string | null>(null);

  const openFolder = useCallback((id: string) => {
    setOpenFolders((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const expandPathTo = useCallback(
    (id: string) => {
      const ancestorIds = getFolderAncestors(id, folders).map(
        (folder) => folder.id
      );
      const wanted = [...ancestorIds, id];
      setOpenFolders((prev) => {
        const missing = wanted.filter((entry) => !prev.includes(entry));
        return missing.length ? [...prev, ...missing] : prev;
      });
    },
    [folders]
  );

  useEffect(() => {
    if (folderId) expandPathTo(folderId);
  }, [folderId, expandPathTo]);

  // Sync server folders into app state, preserving already-loaded files.
  useEffect(() => {
    if (workspaceFolders.length > 0) {
      dispatch({
        type: 'SET_FOLDERS',
        payload: {
          workspaceId,
          folders: workspaceFolders.map((folder) => ({
            ...folder,
            files:
              state.workspaces
                .find((workspace) => workspace.id === workspaceId)
                ?.folders.find((f) => f.id === folder.id)?.files || [],
          })),
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceFolders, workspaceId]);

  useEffect(() => {
    setFolders(
      state.workspaces.find((workspace) => workspace.id === workspaceId)
        ?.folders || []
    );
  }, [state, workspaceId]);

  const activeFolders = useMemo(() => getVisibleFolders(folders), [folders]);
  const folderTree = useMemo(
    () => buildFolderTree(activeFolders),
    [activeFolders]
  );

  const openCreateDialog = (parentId: string | null = null) => {
    setCreateParentId(parentId);
    setCreateOpen(true);
  };

  const handleCreated = (newFolder: Folder) => {
    setFolders((previous) => {
      const byId = new Map(previous.map((folder) => [folder.id, folder]));
      byId.set(newFolder.id, newFolder);
      return Array.from(byId.values());
    });
    expandPathTo(newFolder.id);
  };

  const renderFolder = (node: FolderTreeNode<Folder>): React.ReactNode => {
    const childIds = new Set(
      node.children.map((child) => child.folder.id)
    );
    const nestedContent = node.children.length ? (
      <div
        className="ml-3 border-l border-line/60 pl-1.5"
        onClick={(event) => event.stopPropagation()}
      >
        <Accordion
          type="multiple"
          value={openFolders.filter((id) => childIds.has(id))}
          onValueChange={(next) =>
            setOpenFolders((previous) => [
              ...previous.filter((id) => !childIds.has(id)),
              ...next,
            ])
          }
          className="space-y-0.5"
        >
          {node.children.map(renderFolder)}
        </Accordion>
      </div>
    ) : null;

    return (
      <Dropdown
        key={node.folder.id}
        title={node.folder.title}
        listType="folder"
        id={node.folder.id}
        iconId={node.folder.iconId}
        onRequestOpenFolder={openFolder}
        onRequestCreateSubfolder={(parentId) => openCreateDialog(parentId)}
        hasChildFolders={node.children.length > 0}
        nestedContent={nestedContent}
      />
    );
  };

  const rootIds = useMemo(
    () => new Set(folderTree.map((node) => node.folder.id)),
    [folderTree]
  );

  return (
    <>
      <div className="group/title mb-1 flex h-8 w-full items-center justify-between px-0.5 text-muted-foreground">
        <span className="section-label px-0">Folders</span>
        <TooltipComponent message="Create Folder">
          <button
            type="button"
            onClick={() => openCreateDialog(null)}
            aria-label="Create folder"
            className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <PlusIcon size={14} />
          </button>
        </TooltipComponent>
      </div>
      <Accordion
        type="multiple"
        value={openFolders.filter((id) => rootIds.has(id))}
        onValueChange={(next) =>
          setOpenFolders((previous) => [
            ...previous.filter((id) => !rootIds.has(id)),
            ...next,
          ])
        }
        className="space-y-0.5 pb-4"
      >
        {folderTree.map(renderFolder)}
      </Accordion>

      <FolderCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        workspaceId={workspaceId}
        folders={folders}
        defaultParentId={createParentId}
        defaultType={null}
        onCreated={handleCreated}
      />
    </>
  );
};

export default FoldersDropdownList;

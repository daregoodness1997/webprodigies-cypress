'use client';
import { useAppState } from '@/lib/providers/state-provider';
import { Folder } from '@/lib/supabase/supabase.types';
import React, { useEffect, useState } from 'react';
import TooltipComponent from '../global/tooltip-component';
import { PlusIcon } from 'lucide-react';
import { useSupabaseUser } from '@/lib/providers/supabase-user-provider';
import { v4 } from 'uuid';
import { createFolder } from '@/lib/supabase/queries';
import { useToast } from '../ui/use-toast';
import { Accordion } from '../ui/accordion';
import Dropdown from './Dropdown';
import useSupabaseRealtime from '@/lib/hooks/useSupabaseRealtime';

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
  const { toast } = useToast();
  const [folders, setFolders] = useState(workspaceFolders);
  const [openFolders, setOpenFolders] = useState<string[]>(
    folderId ? [folderId] : []
  );

  const openFolder = (id: string) => {
    setOpenFolders((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  useEffect(() => {
    if (folderId) openFolder(folderId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folderId]);

  //effec set nitial satte server app state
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
  }, [workspaceFolders, workspaceId]);
  //state

  useEffect(() => {
    setFolders(
      state.workspaces.find((workspace) => workspace.id === workspaceId)
        ?.folders || []
    );
  }, [state]);

  //add folder
  const addFolderHandler = async () => {
    const newFolder: Folder = {
      data: null,
      id: v4(),
      createdAt: new Date().toISOString(),
      title: 'Untitled',
      iconId: '📄',
      inTrash: null,
      workspaceId,
      bannerUrl: '',
    };
    dispatch({
      type: 'ADD_FOLDER',
      payload: { workspaceId, folder: { ...newFolder, files: [] } },
    });
    openFolder(newFolder.id);
    const { data, error } = await createFolder(newFolder);
    if (error) {
      toast({
        title: 'Error',
        variant: 'destructive',
        description: 'Could not create the folder',
      });
    } else {
      toast({
        title: 'Success',
        description: 'Created folder.',
      });
    }
  };

  return (
    <>
      <div className="group/title mb-1 flex h-8 w-full items-center justify-between px-0.5 text-muted-foreground">
        <span className="section-label px-0">Folders</span>
        <TooltipComponent message="Create Folder">
          <button
            type="button"
            onClick={addFolderHandler}
            aria-label="Create folder"
            className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <PlusIcon size={14} />
          </button>
        </TooltipComponent>
      </div>
      <Accordion
        type="multiple"
        value={openFolders}
        onValueChange={setOpenFolders}
        className="space-y-0.5 pb-4"
      >
        {folders
          .filter((folder) => !folder.inTrash)
          .map((folder) => (
            <Dropdown
              key={folder.id}
              title={folder.title}
              listType="folder"
              id={folder.id}
              iconId={folder.iconId}
              onRequestOpenFolder={openFolder}
            />
          ))}
      </Accordion>
    </>
  );
};

export default FoldersDropdownList;

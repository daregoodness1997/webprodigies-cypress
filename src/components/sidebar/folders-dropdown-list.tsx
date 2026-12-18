'use client';
import { useAppState } from '@/lib/providers/state-provider';
import { Folder } from '@/lib/supabase/supabase.types';
import React, { useEffect, useState } from 'react';
import TooltipComponent from '../global/tooltip-component';
import { Loader2, PlusIcon } from 'lucide-react';
import { useSupabaseUser } from '@/lib/providers/supabase-user-provider';
import { v4 } from 'uuid';
import { createFolder } from '@/lib/supabase/queries';
import { useToast } from '../ui/use-toast';
import { Accordion } from '../ui/accordion';
import Dropdown from './Dropdown';
import useSupabaseRealtime from '@/lib/hooks/useSupabaseRealtime';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Button } from '../ui/button';
import FolderTypePicker from '../folders/folder-type-picker';
import { FolderType, getFolderType } from '@/lib/folder-types';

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
  const [createOpen, setCreateOpen] = useState(false);
  const [newFolderTitle, setNewFolderTitle] = useState('');
  const [newFolderType, setNewFolderType] = useState<FolderType>('general');
  const [creatingFolder, setCreatingFolder] = useState(false);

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

  const openCreateDialog = () => {
    setNewFolderTitle('');
    setNewFolderType('general');
    setCreateOpen(true);
  };

  //add folder
  const addFolderHandler = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (creatingFolder) return;
    setCreatingFolder(true);

    const definition = getFolderType(newFolderType);
    const newFolder: Folder = {
      data: null,
      id: v4(),
      createdAt: new Date().toISOString(),
      title: newFolderTitle.trim() || 'Untitled',
      iconId: definition.icon,
      inTrash: null,
      workspaceId,
      bannerUrl: '',
      folderType: newFolderType,
    };
    dispatch({
      type: 'ADD_FOLDER',
      payload: { workspaceId, folder: { ...newFolder, files: [] } },
    });
    openFolder(newFolder.id);
    const { error } = await createFolder(newFolder);
    setCreatingFolder(false);
    if (error) {
      toast({
        title: 'Error',
        variant: 'destructive',
        description: 'Could not create the folder',
      });
    } else {
      setCreateOpen(false);
      toast({
        title: 'Success',
        description: `${definition.label} folder created.`,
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
            onClick={openCreateDialog}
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <form onSubmit={addFolderHandler} className="space-y-4">
            <DialogHeader>
              <DialogTitle>New folder</DialogTitle>
              <DialogDescription>
                Pick a type so files created inside this folder start with the
                right BlockNote template.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1.5">
              <Label
                htmlFor="new-folder-title"
                className="text-xs font-medium text-muted-foreground"
              >
                Folder name
              </Label>
              <Input
                id="new-folder-title"
                name="folder-title"
                value={newFolderTitle}
                autoFocus
                placeholder="Untitled"
                onChange={(event) => setNewFolderTitle(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                Folder type
              </Label>
              <FolderTypePicker
                value={newFolderType}
                onChange={setNewFolderType}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={creatingFolder}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creatingFolder}
                className="bg-brand text-white hover:bg-brand-deep"
              >
                {creatingFolder ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PlusIcon className="h-4 w-4" />
                )}
                Create folder
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default FoldersDropdownList;

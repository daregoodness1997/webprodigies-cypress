'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { v4 } from 'uuid';
import { FolderPlus, Loader2 } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useAppState } from '@/lib/providers/state-provider';
import { createFolder } from '@/lib/supabase/queries';
import { Folder } from '@/lib/supabase/supabase.types';
import {
  FolderType,
  getFolderType,
  isFolderType,
} from '@/lib/folder-types';
import {
  buildFolderTree,
  flattenFolderTree,
  getFolderAncestors,
  getVisibleFolders,
} from '@/lib/folder-tree';
import FolderTypePicker from '@/components/folders/folder-type-picker';

interface FolderCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  folders: Folder[];
  defaultParentId?: string | null;
  defaultType?: FolderType | null;
  onCreated?: (folder: Folder) => void;
}

const FolderCreateDialog: React.FC<FolderCreateDialogProps> = ({
  open,
  onOpenChange,
  workspaceId,
  folders,
  defaultParentId,
  defaultType,
  onCreated,
}) => {
  const { dispatch } = useAppState();
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [folderType, setFolderType] = useState<FolderType>('general');
  const [parentId, setParentId] = useState('');
  const [creating, setCreating] = useState(false);

  const visibleFolders = useMemo(
    () => getVisibleFolders(folders),
    [folders]
  );
  const folderOptions = useMemo(
    () => flattenFolderTree(buildFolderTree(visibleFolders)),
    [visibleFolders]
  );

  useEffect(() => {
    if (!open) return;
    const visibleIds = new Set(visibleFolders.map((folder) => folder.id));
    const requestedParent =
      defaultParentId && visibleIds.has(defaultParentId)
        ? defaultParentId
        : '';
    const parent = visibleFolders.find(
      (folder) => folder.id === requestedParent
    );
    const parentType = parent?.folderType;
    const initialType = isFolderType(defaultType)
      ? defaultType
      : isFolderType(parentType)
        ? parentType
        : 'general';
    setTitle('');
    setParentId(requestedParent);
    setFolderType(initialType);
    setCreating(false);
    // Reset only when the dialog opens for a specific target.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultParentId, defaultType]);

  const selectedParent = visibleFolders.find(
    (folder) => folder.id === parentId
  );
  const parentAncestors = selectedParent
    ? getFolderAncestors(selectedParent.id, folders)
    : [];

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (creating) return;
    setCreating(true);

    const definition = getFolderType(folderType);
    const newFolder: Folder = {
      data: null,
      id: v4(),
      createdAt: new Date().toISOString(),
      title: title.trim() || 'Untitled',
      iconId: definition.icon,
      inTrash: null,
      workspaceId,
      bannerUrl: '',
      folderType,
      parentFolderId: parentId || null,
    };

    dispatch({
      type: 'ADD_FOLDER',
      payload: { workspaceId, folder: { ...newFolder, files: [] } },
    });

    const { error } = await createFolder(newFolder);
    setCreating(false);

    if (error) {
      dispatch({
        type: 'DELETE_FOLDER',
        payload: { workspaceId, folderId: newFolder.id },
      });
      toast({
        title: 'Could not create the folder',
        description: 'Nothing was saved. Please try again.',
        variant: 'destructive',
      });
      return;
    }

    onCreated?.(newFolder);
    onOpenChange(false);
    toast({
      title: selectedParent ? 'Subfolder created' : 'Folder created',
      description: selectedParent
        ? `“${newFolder.title}” was added inside “${selectedParent.title}”.`
        : `${definition.label} folder created.`,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>
              {selectedParent ? 'New subfolder' : 'New folder'}
            </DialogTitle>
            <DialogDescription>
              Pick a location and type. Files created inside a typed folder
              start with the matching BlockNote template.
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
              value={title}
              autoFocus
              placeholder="Untitled"
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="new-folder-parent"
              className="text-xs font-medium text-muted-foreground"
            >
              Location
            </Label>
            <select
              id="new-folder-parent"
              value={parentId}
              onChange={(event) => setParentId(event.target.value)}
              className="flex h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13px] text-ink outline-none transition-colors focus:border-brand/50 focus:ring-2 focus:ring-brand/15"
            >
              <option value="">Workspace root (top level)</option>
              {folderOptions.map(({ folder, depth }) => (
                <option key={folder.id} value={folder.id}>
                  {`${'\u00A0\u00A0'.repeat(depth)}${depth ? '↳ ' : ''}${
                    folder.iconId || '📁'
                  } ${folder.title || 'Untitled'}`}
                </option>
              ))}
            </select>
            {selectedParent ? (
              <p className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                {parentAncestors.map((ancestor) => (
                  <React.Fragment key={ancestor.id}>
                    <span>{ancestor.title || 'Untitled'}</span>
                    <span className="text-muted-foreground/50">/</span>
                  </React.Fragment>
                ))}
                <span className="font-medium text-ink">
                  {selectedParent.title || 'Untitled'}
                </span>
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Top-level folders appear directly under the workspace.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              Folder type
            </Label>
            <FolderTypePicker value={folderType} onChange={setFolderType} />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={creating}
              className="bg-brand text-white hover:bg-brand-deep"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FolderPlus className="h-4 w-4" />
              )}
              {selectedParent ? 'Create subfolder' : 'Create folder'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default FolderCreateDialog;

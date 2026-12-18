'use client';
import { useSupabaseUser } from '@/lib/providers/supabase-user-provider';
import { User, workspace } from '@/lib/supabase/supabase.types';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SelectGroup } from '@radix-ui/react-select';
import { Lock, Plus, Share } from 'lucide-react';
import { Button } from '../ui/button';
import { v4 } from 'uuid';
import { addCollaborators, createWorkspace } from '@/lib/supabase/queries';
import CollaboratorSearch from './collaborator-search';
import { ScrollArea } from '../ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { useToast } from '../ui/use-toast';

const WorkspaceCreator = () => {
  const { user } = useSupabaseUser();
  const { toast } = useToast();
  const router = useRouter();
  const [permissions, setPermissions] = useState('private');
  const [title, setTitle] = useState('');
  const [collaborators, setCollaborators] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const addCollaborator = (user: User) => {
    setCollaborators([...collaborators, user]);
  };

  const removeCollaborator = (user: User) => {
    setCollaborators(collaborators.filter((c) => c.id !== user.id));
  };

  const createItem = async () => {
    setIsLoading(true);
    const uuid = v4();
    if (user?.id) {
      const newWorkspace: workspace = {
        data: null,
        createdAt: new Date().toISOString(),
        iconId: '💼',
        id: uuid,
        inTrash: '',
        title,
        workspaceOwner: user.id,
        logo: null,
        bannerUrl: '',
      };
      if (permissions === 'private') {
        toast({ title: 'Success', description: 'Created the workspace' });
        await createWorkspace(newWorkspace);
        router.refresh();
      }
      if (permissions === 'shared') {
        toast({ title: 'Success', description: 'Created the workspace' });
        await createWorkspace(newWorkspace);
        await addCollaborators(collaborators, uuid);
        router.refresh();
      }
    }
    setIsLoading(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-1.5">
        <Label
          htmlFor="name"
          className="text-xs font-medium text-muted-foreground"
        >
          Name
        </Label>
        <Input
          id="name"
          name="name"
          value={title}
          placeholder="Workspace Name"
          onChange={(e) => {
            setTitle(e.target.value);
          }}
        />
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor="permissions"
          className="text-xs font-medium text-muted-foreground"
        >
          Permission
        </Label>
        <Select
          onValueChange={(val) => {
            setPermissions(val);
          }}
          defaultValue={permissions}
        >
          <SelectTrigger
            id="permissions"
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="private">
                <div className="flex items-start gap-2.5 py-0.5">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                  <article className="flex flex-col text-left">
                    <span className="text-[13px] font-medium text-ink">
                      Private
                    </span>
                    <p className="text-[12px] leading-snug text-muted-foreground">
                      Your workspace is private to you. You can choose to share
                      it later.
                    </p>
                  </article>
                </div>
              </SelectItem>
              <SelectItem value="shared">
                <div className="flex items-start gap-2.5 py-0.5">
                  <Share className="mt-0.5 h-4 w-4 shrink-0" />
                  <article className="flex flex-col text-left">
                    <span className="text-[13px] font-medium text-ink">
                      Shared
                    </span>
                    <span className="text-[12px] leading-snug text-muted-foreground">
                      You can invite collaborators.
                    </span>
                  </article>
                </div>
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {permissions === 'shared' && (
        <div className="space-y-2">
          <CollaboratorSearch
            existingCollaborators={collaborators}
            getCollaborator={(user) => {
              addCollaborator(user);
            }}
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-center"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Collaborators
            </Button>
          </CollaboratorSearch>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Collaborators {collaborators.length || ''}
            </span>
            <ScrollArea className="h-[120px] w-full rounded-xl border border-line bg-surface-muted/50">
              {collaborators.length ? (
                collaborators.map((c) => (
                  <div
                    className="flex items-center justify-between gap-2 border-b border-line/60 px-3 py-2 last:border-b-0"
                    key={c.id}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar className="h-7 w-7">
                        <AvatarImage src="/avatars/7.png" />
                        <AvatarFallback className="text-[10px]">
                          {c.email?.slice(0, 2).toUpperCase() || 'PJ'}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate text-[12.5px] text-muted-foreground">
                        {c.email}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 shrink-0 px-2 text-xs text-muted-foreground hover:text-destructive"
                      onClick={() => removeCollaborator(c)}
                    >
                      Remove
                    </Button>
                  </div>
                ))
              ) : (
                <div className="flex h-full items-center justify-center px-3">
                  <span className="text-xs text-muted-foreground">
                    You have no collaborators
                  </span>
                </div>
              )}
            </ScrollArea>
          </div>
        </div>
      )}

      <Button
        type="button"
        disabled={
          !title ||
          (permissions === 'shared' && collaborators.length === 0) ||
          isLoading
        }
        className="w-full"
        onClick={createItem}
      >
        Create workspace
      </Button>
    </div>
  );
};

export default WorkspaceCreator;

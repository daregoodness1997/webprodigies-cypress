'use client';
import React, { useEffect, useRef, useState } from 'react';
import { useToast } from '../ui/use-toast';
import { useAppState } from '@/lib/providers/state-provider';
import { User, workspace } from '@/lib/supabase/supabase.types';
import { useSupabaseUser } from '@/lib/providers/supabase-user-provider';
import { useRouter } from 'next/navigation';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import {
  Briefcase,
  Lock,
  LogOut,
  Plus,
  Share,
  User as UserIcon,
} from 'lucide-react';
import { Separator } from '../ui/separator';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import {
  addCollaborators,
  deleteWorkspace,
  getCollaborators,
  removeCollaborators,
  updateWorkspace,
} from '@/lib/supabase/queries';
import { v4 } from 'uuid';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import ConfirmDialog from '@/components/ui/confirm-dialog';

import CollaboratorSearch from '../global/collaborator-search';
import { Button } from '../ui/button';
import { ScrollArea } from '../ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Alert, AlertDescription } from '../ui/alert';
import CypressProfileIcon from '../icons/cypressProfileIcon';
import LogoutButton from '../global/logout-button';

const SettingsForm = () => {
  const { toast } = useToast();
  const { user } = useSupabaseUser();
  const router = useRouter();
  const supabase = createClientComponentClient();
  const { state, workspaceId, dispatch } = useAppState();
  const [permissions, setPermissions] = useState('private');
  const [collaborators, setCollaborators] = useState<User[] | []>([]);
  const [openAlertMessage, setOpenAlertMessage] = useState(false);
  const [openDeleteWorkspace, setOpenDeleteWorkspace] = useState(false);
  const [collaboratorToRemove, setCollaboratorToRemove] = useState<User | null>(
    null
  );
  const [workspaceDetails, setWorkspaceDetails] = useState<workspace>();
  const titleTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const [uploadingProfilePic] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  //addcollborators
  const addCollaborator = async (profile: User) => {
    if (!workspaceId) return;
    await addCollaborators([profile], workspaceId);
    setCollaborators([...collaborators, profile]);
  };

  //remove collaborators
  const removeCollaborator = async (user: User) => {
    if (!workspaceId) return;
    if (collaborators.length === 1) {
      setPermissions('private');
    }
    await removeCollaborators([user], workspaceId);
    setCollaborators(
      collaborators.filter((collaborator) => collaborator.id !== user.id)
    );
    router.refresh();
  };

  //on change
  const workspaceNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!workspaceId || !e.target.value) return;
    dispatch({
      type: 'UPDATE_WORKSPACE',
      payload: { workspace: { title: e.target.value }, workspaceId },
    });
    if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
    titleTimerRef.current = setTimeout(async () => {
      // await updateWorkspace({ title: e.target.value }, workspaceId);
    }, 500);
  };

  const onChangeWorkspaceLogo = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!workspaceId) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const uuid = v4();
    setUploadingLogo(true);
    const { data, error } = await supabase.storage
      .from('workspace-logos')
      .upload(`workspaceLogo.${uuid}`, file, {
        cacheControl: '3600',
        upsert: true,
      });

    if (!error) {
      dispatch({
        type: 'UPDATE_WORKSPACE',
        payload: { workspace: { logo: data.path }, workspaceId },
      });
      await updateWorkspace({ logo: data.path }, workspaceId);
      setUploadingLogo(false);
    }
  };

  const onClickAlertConfirm = async () => {
    if (!workspaceId) return;
    if (collaborators.length > 0) {
      await removeCollaborators(collaborators, workspaceId);
    }
    setCollaborators([]);
    setPermissions('private');
    router.refresh();
  };

  const deleteWorkspaceHandler = async () => {
    if (!workspaceId) return;
    const { error } = await deleteWorkspace(workspaceId);
    if (error) {
      toast({
        title: 'Could not delete workspace',
        description: 'Nothing was removed. Please try again.',
        variant: 'destructive',
      });
      throw new Error('Could not delete workspace');
    }
    toast({ title: 'Workspace deleted' });
    dispatch({ type: 'DELETE_WORKSPACE', payload: workspaceId });
    router.replace('/dashboard');
  };

  const onPermissionsChange = (val: string) => {
    if (val === 'private') {
      setOpenAlertMessage(true);
    } else setPermissions(val);
  };

  useEffect(() => {
    const showingWorkspace = state.workspaces.find(
      (workspace) => workspace.id === workspaceId
    );
    if (showingWorkspace) setWorkspaceDetails(showingWorkspace);
  }, [workspaceId, state]);

  useEffect(() => {
    if (!workspaceId) return;
    const fetchCollaborators = async () => {
      const response = await getCollaborators(workspaceId);
      if (response.length) {
        setPermissions('shared');
        setCollaborators(response);
      }
    };
    fetchCollaborators();
  }, [workspaceId]);

  return (
    <div className="flex flex-col gap-4">
      <section className="space-y-4">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink/[0.04] text-muted-foreground">
            <Briefcase size={15} />
          </span>
          Workspace
        </p>
        <Separator />

        <div className="flex flex-col gap-3.5">
          <div className="space-y-1.5">
            <Label
              htmlFor="workspaceName"
              className="text-xs font-medium text-muted-foreground"
            >
              Name
            </Label>
            <Input
              id="workspaceName"
              name="workspaceName"
              value={workspaceDetails ? workspaceDetails.title : ''}
              placeholder="Workspace Name"
              onChange={workspaceNameChange}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="workspaceLogo"
              className="text-xs font-medium text-muted-foreground"
            >
              Workspace Logo
            </Label>
            <Input
              id="workspaceLogo"
              name="workspaceLogo"
              type="file"
              accept="image/*"
              placeholder="Workspace Logo"
              onChange={onChangeWorkspaceLogo}
              disabled={uploadingLogo}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="permissions"
              className="text-xs font-medium text-muted-foreground"
            >
              Permissions
            </Label>
            <Select
              onValueChange={onPermissionsChange}
              value={permissions}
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
                          Your workspace is private to you. You can choose to
                          share it later.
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
                          onClick={() => setCollaboratorToRemove(c)}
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
        </div>
      </section>

      <Alert
        variant="destructive"
        className="bg-destructive/[0.04]"
      >
        <AlertDescription className="text-xs leading-relaxed">
          Warning! deleting your workspace will permanently delete all data
          related to this workspace.
        </AlertDescription>
        <Button
          type="submit"
          size="sm"
          variant="destructive"
          className="mt-3"
          onClick={() => setOpenDeleteWorkspace(true)}
        >
          Delete Workspace
        </Button>
      </Alert>

      <section className="space-y-4">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink/[0.04] text-muted-foreground">
            <UserIcon size={15} />
          </span>
          Profile
        </p>
        <Separator />

        <div className="flex items-center gap-4">
          <Avatar className="h-11 w-11 shrink-0">
            <AvatarImage src={''} />
            <AvatarFallback>
              <CypressProfileIcon />
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <small className="truncate text-xs text-muted-foreground">
              {user ? user.email : ''}
            </small>
            <Label
              htmlFor="profilePicture"
              className="text-xs font-medium text-muted-foreground"
            >
              Profile Picture
            </Label>
            <Input
              id="profilePicture"
              name="profilePicture"
              type="file"
              accept="image/*"
              placeholder="Profile Picture"
              // onChange={onChangeProfilePicture}
              disabled={uploadingProfilePic}
            />
          </div>
        </div>

        <LogoutButton className="h-auto w-full justify-start gap-2 rounded-xl border border-line px-3 py-2 text-[13px] font-medium text-muted-foreground hover:text-destructive">
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </LogoutButton>
      </section>

      <ConfirmDialog
        open={openAlertMessage}
        onOpenChange={setOpenAlertMessage}
        destructive
        title="Make this workspace private?"
        description="Changing a shared workspace to a private workspace removes all collaborators and their access permanently."
        confirmLabel="Remove collaborators"
        onConfirm={onClickAlertConfirm}
      />

      <ConfirmDialog
        open={openDeleteWorkspace}
        onOpenChange={setOpenDeleteWorkspace}
        destructive
        title="Delete this workspace permanently?"
        description="This action cannot be undone. The workspace, every folder, every file, and all collaborators will be permanently deleted."
        confirmLabel="Delete workspace"
        onConfirm={deleteWorkspaceHandler}
      />

      <ConfirmDialog
        open={!!collaboratorToRemove}
        onOpenChange={(open) => {
          if (!open) setCollaboratorToRemove(null);
        }}
        destructive
        title={`Remove ${collaboratorToRemove?.email || 'collaborator'}?`}
        description="They will lose access to this workspace immediately. Their account and other workspaces are not affected."
        confirmLabel="Remove collaborator"
        onConfirm={async () => {
          if (!collaboratorToRemove) return;
          await removeCollaborator(collaboratorToRemove);
          setCollaboratorToRemove(null);
        }}
      />
    </div>
  );
};

export default SettingsForm;

'use client';
import LumenOneMark from '../brand/lumen-logo';
import { AuthUser } from '@supabase/supabase-js';
import React, { useState } from 'react';
import { FieldValues, SubmitHandler, useForm } from 'react-hook-form';
import { v4 } from 'uuid';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card';
import EmojiPicker from '../global/emoji-picker';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import { Subscription, workspace } from '@/lib/supabase/supabase.types';
import { Button } from '../ui/button';
import Loader from '../global/Loader';
import { createWorkspace } from '@/lib/supabase/queries';
import { useToast } from '../ui/use-toast';
import { useRouter } from 'next/navigation';
import { useAppState } from '@/lib/providers/state-provider';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { CreateWorkspaceFormSchema } from '@/lib/types';
import { z } from 'zod';
import ModeToggle from '../global/mode-toggle';

interface DashboardSetupProps {
  user: AuthUser;
}

const DashboardSetup: React.FC<DashboardSetupProps> = ({
  user,
}) => {
  const { toast } = useToast();
  const router = useRouter();
  const { dispatch } = useAppState();
  const [selectedEmoji, setSelectedEmoji] = useState('💼');
  const supabase = createClientComponentClient();
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting: isLoading, errors },
  } = useForm<z.infer<typeof CreateWorkspaceFormSchema>>({
    mode: 'onChange',
    defaultValues: {
      logo: '',
      workspaceName: '',
    },
  });

  const onSubmit: SubmitHandler<
    z.infer<typeof CreateWorkspaceFormSchema>
  > = async (value) => {
    const file = value.logo?.[0];
    let filePath = null;
    const workspaceUUID = v4();
    console.log(file);

    if (file) {
      try {
        const { data, error } = await supabase.storage
          .from('workspace-logos')
          .upload(`workspaceLogo.${workspaceUUID}`, file, {
            cacheControl: '3600',
            upsert: true,
          });
        if (error) throw new Error('');
        filePath = data.path;
      } catch (error) {
        console.log('Error', error);
        toast({
          variant: 'destructive',
          title: 'Error! Could not upload your workspace logo',
        });
      }
    }
    try {
      const newWorkspace: workspace = {
        data: null,
        createdAt: new Date().toISOString(),
        iconId: selectedEmoji,
        id: workspaceUUID,
        inTrash: '',
        title: value.workspaceName,
        workspaceOwner: user.id,
        logo: filePath || null,
        bannerUrl: '',
      };
      const { data, error: createError } = await createWorkspace(newWorkspace);
      if (createError) {
        throw new Error();
      }
      dispatch({
        type: 'ADD_WORKSPACE',
        payload: { ...newWorkspace, folders: [] },
      });

      toast({
        title: 'Workspace Created',
        description: `${newWorkspace.title} has been created successfully.`,
      });

      router.replace(`/dashboard/${newWorkspace.id}`);
    } catch (error) {
      console.log(error, 'Error');
      toast({
        variant: 'destructive',
        title: 'Could not create your workspace',
        description:
          "Oops! Something went wrong, and we couldn't create your workspace. Try again or come back later.",
      });
    } finally {
      reset();
    }
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-canvas p-4 text-ink sm:p-6">
      <ModeToggle
        variant="outline"
        className="fixed right-4 top-4 z-50 bg-surface shadow-pill"
      />
      <Card className="w-full max-w-[560px] overflow-hidden">
        <CardHeader className="space-y-3 p-6 pb-4 sm:p-8 sm:pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-white shadow-sm">
              <LumenOneMark className="h-4 w-4" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-ink">
              LumenOne
            </span>
          </div>
          <div className="space-y-1.5 pt-2">
            <CardTitle>Create your first workspace</CardTitle>
            <CardDescription>
              Let&apos;s create a private workspace to get you started. You can
              add collaborators later from the workspace settings tab.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-6 pt-2 sm:p-8 sm:pt-2">
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface-muted text-3xl shadow-pill">
                  <EmojiPicker
                    getValue={(emoji) => setSelectedEmoji(emoji)}
                  >
                    <span>{selectedEmoji}</span>
                  </EmojiPicker>
                </div>
                <div className="min-w-0 flex-1">
                  <Label
                    htmlFor="workspaceName"
                    className="mb-1.5 block text-xs font-medium text-muted-foreground"
                  >
                    Name
                  </Label>
                  <Input
                    id="workspaceName"
                    type="text"
                    placeholder="Workspace Name"
                    disabled={isLoading}
                    {...register('workspaceName', {
                      required: 'Workspace name is required',
                    })}
                  />
                  <small className="mt-1 block text-xs text-destructive">
                    {errors?.workspaceName?.message?.toString()}
                  </small>
                </div>
              </div>
              <div>
                <Label
                  htmlFor="logo"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Workspace Logo
                </Label>
                <Input
                  id="logo"
                  type="file"
                  accept="image/*"
                  placeholder="Workspace Name"
                  {...register('logo', {
                    required: false,
                  })}
                />
                <small className="mt-1 block text-xs text-destructive">
                  {errors?.logo?.message?.toString()}
                </small>
              </div>
              <div className="flex justify-end pt-1">
                <Button
                  disabled={isLoading}
                  type="submit"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  {!isLoading ? 'Create Workspace' : <Loader />}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default DashboardSetup;

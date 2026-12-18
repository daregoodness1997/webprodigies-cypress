import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import React from 'react';

import { cookies } from 'next/headers';
import {
  getCollaboratingWorkspaces,
  getFolders,
  getPrivateWorkspaces,
  getSharedWorkspaces,
} from '@/lib/supabase/queries';
import { redirect } from 'next/navigation';
import DesktopSidebar from './desktop-sidebar';
import MobileSidebar from './mobile-sidebar';
import { SidebarData, SidebarProfile } from './sidebar-types';
import db from '@/lib/supabase/db';

interface SidebarProps {
  params: { workspaceId: string };
  className?: string;
}

const Sidebar: React.FC<SidebarProps> = async ({ params }) => {
  const supabase = createServerComponentClient({ cookies });
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: workspaceFolderData, error: foldersError } = await getFolders(
    params.workspaceId
  );

  if (foldersError) redirect('/dashboard');

  const [privateWorkspaces, collaboratingWorkspaces, sharedWorkspaces] =
    await Promise.all([
      getPrivateWorkspaces(user.id),
      getCollaboratingWorkspaces(user.id),
      getSharedWorkspaces(user.id),
    ]);

  const response = await db.query.users.findFirst({
    where: (u, { eq }) => eq(u.id, user.id),
  });

  let avatarUrl = '';
  if (response?.avatarUrl) {
    avatarUrl =
      supabase.storage
        .from('avatars')
        .getPublicUrl(response.avatarUrl)?.data.publicUrl || '';
  }

  const profile: SidebarProfile = {
    email: response?.email || user.email || null,
    fullName: response?.fullName || null,
    avatarUrl,
  };

  const data: SidebarData = {
    workspaceId: params.workspaceId,
    privateWorkspaces: privateWorkspaces || [],
    sharedWorkspaces: sharedWorkspaces || [],
    collaboratingWorkspaces: collaboratingWorkspaces || [],
    workspaceFolders: (workspaceFolderData || []) as SidebarData['workspaceFolders'],
    profile,
  };

  return (
    <>
      <DesktopSidebar data={data} />
      <MobileSidebar data={data} />
    </>
  );
};

export default Sidebar;

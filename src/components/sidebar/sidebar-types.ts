import { Folder, workspace } from '@/lib/supabase/supabase.types';

export interface SidebarProfile {
  email: string | null;
  avatarUrl: string;
  fullName?: string | null;
}

export interface SidebarData {
  workspaceId: string;
  privateWorkspaces: workspace[];
  sharedWorkspaces: workspace[];
  collaboratingWorkspaces: workspace[];
  workspaceFolders: Folder[];
  profile: SidebarProfile;
}

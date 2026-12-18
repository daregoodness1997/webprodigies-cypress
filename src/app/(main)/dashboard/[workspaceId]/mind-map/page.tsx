export const dynamic = 'force-dynamic';

import React from 'react';
import { redirect } from 'next/navigation';

import MindMap from '@/components/mind-map/mind-map';
import {
  getFolders,
  getWorkspaceDetails,
  getWorkspaceFiles,
} from '@/lib/supabase/queries';
import { getWorkspaceReferences } from '@/lib/supabase/references';
import { getItemLinks } from '@/lib/supabase/links';
import {
  File as WorkspaceFile,
  Folder,
} from '@/lib/supabase/supabase.types';

interface MindMapPageProps {
  params: { workspaceId: string };
}

const MindMapPage: React.FC<MindMapPageProps> = async ({ params }) => {
  const [
    workspaceResult,
    foldersResult,
    filesResult,
    referencesResult,
    linksResult,
  ] = await Promise.all([
    getWorkspaceDetails(params.workspaceId),
    getFolders(params.workspaceId),
    getWorkspaceFiles(params.workspaceId),
    getWorkspaceReferences(params.workspaceId),
    getItemLinks(params.workspaceId),
  ]);

  const workspace = workspaceResult.data?.[0];
  if (!workspace) redirect('/dashboard');

  return (
    <MindMap
      workspaceId={params.workspaceId}
      workspaceTitle={workspace.title}
      folders={(foldersResult.data || []) as Folder[]}
      files={(filesResult.data || []) as WorkspaceFile[]}
      references={referencesResult.data || []}
      links={linksResult.data || []}
    />
  );
};

export default MindMapPage;

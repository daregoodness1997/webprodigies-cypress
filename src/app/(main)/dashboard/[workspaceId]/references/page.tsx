export const dynamic = 'force-dynamic';

import React from 'react';
import { redirect } from 'next/navigation';

import ReferenceManager from '@/components/references/reference-manager';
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

interface ReferencesPageProps {
  params: { workspaceId: string };
}

const ReferencesPage: React.FC<ReferencesPageProps> = async ({ params }) => {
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

  const folders = ((foldersResult.data || []) as Folder[]).filter(
    (folder) => !folder.inTrash
  );
  const files = ((filesResult.data || []) as WorkspaceFile[]).filter(
    (file) => !file.inTrash
  );

  return (
    <ReferenceManager
      workspaceId={params.workspaceId}
      initialReferences={referencesResult.data || []}
      folders={folders}
      files={files}
      initialLinks={linksResult.data || []}
      setupError={referencesResult.error || linksResult.error || null}
    />
  );
};

export default ReferencesPage;

export const dynamic = 'force-dynamic';

import React from 'react';
import FolderOverview from '@/components/folder-overview/folder-overview';
import { getFiles, getFolderDetails } from '@/lib/supabase/queries';
import { getFolderUploads } from '@/lib/supabase/uploads';
import { File } from '@/lib/supabase/supabase.types';
import { redirect } from 'next/navigation';

const Folder = async ({
  params,
}: {
  params: { workspaceId: string; folderId: string };
}) => {
  const { data, error } = await getFolderDetails(params.folderId);
  if (error || !data.length) redirect('/dashboard');

  const folder = data[0];
  if (folder.workspaceId !== params.workspaceId) {
    redirect(`/dashboard/${folder.workspaceId}/${folder.id}`);
  }

  const [filesResult, uploadsResult] = await Promise.all([
    getFiles(params.folderId),
    getFolderUploads(params.folderId),
  ]);

  const files = ((filesResult.data || []) as File[]).filter(
    (file) => !file.inTrash
  );

  return (
    <div className="relative">
      <FolderOverview
        workspaceId={params.workspaceId}
        folder={folder}
        initialFiles={files}
        initialUploads={uploadsResult.data || []}
      />
    </div>
  );
};

export default Folder;

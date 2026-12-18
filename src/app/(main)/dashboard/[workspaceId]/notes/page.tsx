export const dynamic = 'force-dynamic';

import BlockNoteEditor from '@/components/blocknote-editor/blocknote-editor';
import { getWorkspaceDetails } from '@/lib/supabase/queries';
import { redirect } from 'next/navigation';
import React from 'react';

const WorkspaceNotes = async ({
  params,
}: {
  params: { workspaceId: string };
}) => {
  const { data, error } = await getWorkspaceDetails(params.workspaceId);
  if (error || !data.length) redirect('/dashboard');

  return (
    <div className="relative">
      <BlockNoteEditor
        dirType="workspace"
        fileId={params.workspaceId}
        dirDetails={data[0] || {}}
      />
    </div>
  );
};

export default WorkspaceNotes;

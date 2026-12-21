import React from 'react';
import { notFound, redirect } from 'next/navigation';

import DocumentReader from '@/components/reader/document-reader';
import { getFolderDetails } from '@/lib/supabase/queries';
import { getFolderUploadDetails } from '@/lib/supabase/uploads';
import { getUploadAnnotations } from '@/lib/supabase/annotations';
import { getReadingProgress } from '@/lib/supabase/reading-progress';

export const dynamic = 'force-dynamic';

const UploadReaderPage = async ({
  params,
}: {
  params: { workspaceId: string; folderId: string; uploadId: string };
}) => {
  const uploadsResult = await getFolderUploadDetails(params.uploadId);
  const upload = uploadsResult.data?.[0];
  if (!upload) notFound();

  if (
    upload.workspaceId !== params.workspaceId ||
    upload.folderId !== params.folderId
  ) {
    redirect(
      `/dashboard/${upload.workspaceId}/${upload.folderId}/uploads/${upload.id}`
    );
  }

  const [folderResult, annotationsResult, progressResult] = await Promise.all([
    getFolderDetails(params.folderId),
    getUploadAnnotations(params.uploadId),
    getReadingProgress(params.uploadId),
  ]);

  const folderTitle = folderResult.data?.[0]?.title || 'Folder';

  return (
    <DocumentReader
      workspaceId={params.workspaceId}
      folderId={params.folderId}
      folderTitle={folderTitle}
      upload={upload}
      initialAnnotations={annotationsResult.data || []}
      initialProgress={progressResult.data || null}
    />
  );
};

export default UploadReaderPage;

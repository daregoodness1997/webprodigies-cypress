import Sidebar from '@/components/sidebar/sidebar';
import WorkspaceTopBar from '@/components/layout/workspace-top-bar';
import WorkspaceAssistant from '@/components/layout/workspace-assistant';
import {
  getCollaborators,
  getFolders,
  getWorkspaceDetails,
  getWorkspaceFiles,
} from '@/lib/supabase/queries';
import React from 'react';

interface LayoutProps {
  children: React.ReactNode;
  params: { workspaceId: string };
}

const Layout: React.FC<LayoutProps> = async ({ children, params }) => {
  const [workspaceResult, foldersResult, filesResult, collaboratorsResult] =
    await Promise.allSettled([
      getWorkspaceDetails(params.workspaceId),
      getFolders(params.workspaceId),
      getWorkspaceFiles(params.workspaceId),
      getCollaborators(params.workspaceId),
    ]);

  const workspaceDetails =
    workspaceResult.status === 'fulfilled'
      ? workspaceResult.value.data?.[0]
      : undefined;
  const folders =
    foldersResult.status === 'fulfilled' ? foldersResult.value.data || [] : [];
  const files =
    filesResult.status === 'fulfilled' ? filesResult.value.data || [] : [];
  const collaborators =
    collaboratorsResult.status === 'fulfilled'
      ? collaboratorsResult.value || []
      : [];

  return (
    <main className="flex h-screen w-full gap-2.5 overflow-hidden bg-canvas p-2.5 text-ink sm:gap-3 sm:p-3.5">
      <Sidebar params={params} />
      <div className="flex min-w-0 flex-1 gap-3">
        <section className="surface-card flex min-w-0 flex-1 flex-col overflow-hidden">
          <WorkspaceTopBar
            workspaceId={params.workspaceId}
            workspaceTitle={workspaceDetails?.title}
            workspaceIcon={workspaceDetails?.iconId}
            folders={folders}
            files={files}
          />
          <div className="min-h-0 flex-1 overflow-y-auto pb-20 sm:pb-0">
            {children}
          </div>
        </section>
        <WorkspaceAssistant
          workspaceId={params.workspaceId}
          workspaceDetails={workspaceDetails}
          folders={folders}
          files={files}
          collaborators={collaborators}
        />
      </div>
    </main>
  );
};

export default Layout;

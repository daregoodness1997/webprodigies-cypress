import React from 'react';
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';

import { cookies } from 'next/headers';
import db from '@/lib/supabase/db';
import { redirect } from 'next/navigation';
import DashboardSetup from '@/components/dashboard-setup/dashboard-setup';

const DashboardPage = async () => {
  const supabase = createServerComponentClient({ cookies });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  let workspace;
  try {
    workspace = await db.query.workspaces.findFirst({
      where: (workspace, { eq }) => eq(workspace.workspaceOwner, user.id),
    });
  } catch (error) {
    console.log('Could not load workspace', error);
    return (
      <div className="flex min-h-screen w-full flex-col items-center justify-center gap-3 bg-canvas px-6 text-center">
        <p className="text-[15px] font-semibold text-ink">
          We couldn&apos;t load your workspace
        </p>
        <p className="max-w-[320px] text-[13px] text-muted-foreground">
          The database took too long to respond. Please refresh the page and
          try again.
        </p>
      </div>
    );
  }

  if (!workspace)
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-canvas">
        <DashboardSetup user={user} />
      </div>
    );

  redirect(`/dashboard/${workspace.id}`);
};

export default DashboardPage;

export const dynamic = 'force-dynamic';

import React from 'react';
import { redirect } from 'next/navigation';

import GoalsPlanner from '@/components/goals/goals-planner';
import { getWorkspaceDetails } from '@/lib/supabase/queries';
import { getChecklistItems, getGoals } from '@/lib/supabase/goals';

interface GoalsPageProps {
  params: { workspaceId: string };
}

const GoalsPage: React.FC<GoalsPageProps> = async ({ params }) => {
  const [workspaceResult, goalsResult, checklistResult] = await Promise.all([
    getWorkspaceDetails(params.workspaceId),
    getGoals(params.workspaceId),
    getChecklistItems(params.workspaceId),
  ]);

  const workspace = workspaceResult.data?.[0];
  if (!workspace) redirect('/dashboard');

  const setupError = goalsResult.error || checklistResult.error || null;

  return (
    <GoalsPlanner
      workspaceId={params.workspaceId}
      workspaceTitle={workspace.title}
      initialGoals={goalsResult.data || []}
      initialChecklist={checklistResult.data || []}
      setupError={setupError}
    />
  );
};

export default GoalsPage;

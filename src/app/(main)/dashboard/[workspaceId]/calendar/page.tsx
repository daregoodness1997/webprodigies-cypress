export const dynamic = 'force-dynamic';

import React from 'react';
import { redirect } from 'next/navigation';

import CalendarWorkspace from '@/components/calendar/calendar-workspace';
import { getWorkspaceDetails } from '@/lib/supabase/queries';
import { getChecklistItems, getGoals } from '@/lib/supabase/goals';
import { getDayThemes } from '@/lib/supabase/day-themes';

interface CalendarPageProps {
  params: { workspaceId: string };
}

const CalendarPage: React.FC<CalendarPageProps> = async ({ params }) => {
  const [workspaceResult, themesResult, checklistResult, goalsResult] =
    await Promise.all([
      getWorkspaceDetails(params.workspaceId),
      getDayThemes(params.workspaceId),
      getChecklistItems(params.workspaceId),
      getGoals(params.workspaceId),
    ]);

  const workspace = workspaceResult.data?.[0];
  if (!workspace) redirect('/dashboard');

  const setupError =
    themesResult.error || checklistResult.error || goalsResult.error || null;

  return (
    <CalendarWorkspace
      workspaceId={params.workspaceId}
      workspaceTitle={workspace.title}
      initialThemes={themesResult.data?.themes || []}
      initialChecklist={checklistResult.data || []}
      initialGoals={goalsResult.data || []}
      initialSeeded={themesResult.data?.seeded || false}
      setupError={setupError}
    />
  );
};

export default CalendarPage;

'use client';
import { workspace } from '@/lib/supabase/supabase.types';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import Image from 'next/image';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';

interface SelectedWorkspaceProps {
  workspace: workspace;
  onClick?: (option: workspace) => void;
  compact?: boolean;
}

const SelectedWorkspace: React.FC<SelectedWorkspaceProps> = ({
  workspace,
  onClick,
  compact = false,
}) => {
  const supabase = createClientComponentClient();
  const [workspaceLogo, setWorkspaceLogo] = useState('/lumenone-logo.svg');
  useEffect(() => {
    if (workspace.logo) {
      const path = supabase.storage
        .from('workspace-logos')
        .getPublicUrl(workspace.logo)?.data.publicUrl;
      setWorkspaceLogo(path);
    }
  }, [workspace]);
  return (
    <Link
      href={`/dashboard/${workspace.id}`}
      onClick={() => {
        if (onClick) onClick(workspace);
      }}
      title={workspace.title}
      className={`flex w-full items-center rounded-xl transition-colors hover:bg-ink/5 ${
        compact ? 'justify-center p-1.5' : 'gap-2.5 px-2 py-2'
      }`}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface text-sm">
        {workspace.logo ? (
          <Image
            src={workspaceLogo}
            alt={`${workspace.title} logo`}
            width={24}
            height={24}
            className="h-6 w-6 object-cover"
          />
        ) : (
          <span>{workspace.iconId || '💼'}</span>
        )}
      </span>
      {!compact && (
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
          {workspace.title}
        </span>
      )}
    </Link>
  );
};

export default SelectedWorkspace;

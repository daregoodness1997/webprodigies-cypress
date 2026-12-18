'use client';

import React, { useState } from 'react';
import SidebarContent from './sidebar-content';
import { SidebarData } from './sidebar-types';
import { cn } from '@/lib/utils';

interface DesktopSidebarProps {
  data: SidebarData;
}

const DesktopSidebar: React.FC<DesktopSidebarProps> = ({ data }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <aside
      className={cn(
        'hidden shrink-0 select-none flex-col py-1.5 transition-all duration-200 ease-in-out md:flex',
        sidebarOpen ? 'w-[228px] px-3' : 'w-[64px] px-2'
      )}
    >
      <SidebarContent
        {...data}
        collapsed={!sidebarOpen}
        showCollapse
        onToggleCollapse={() => setSidebarOpen((open) => !open)}
      />
    </aside>
  );
};

export default DesktopSidebar;

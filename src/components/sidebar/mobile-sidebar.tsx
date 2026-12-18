'use client';
import { Home, Menu, Settings as SettingsIcon, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '../ui/sheet';
import SidebarContent from './sidebar-content';
import { SidebarData } from './sidebar-types';
import Settings from '../settings/settings';
import Trash from '../trash/trash';
import ModeToggle from '../global/mode-toggle';

interface MobileSidebarProps {
  data: SidebarData;
}

const mobileItemClass =
  'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink';

const MobileSidebar: React.FC<MobileSidebarProps> = ({ data }) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setSheetOpen(false);
  }, [pathname]);

  return (
    <>
      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
      >
        <SheetContent
          side="left"
          className="w-[280px] border-r border-line bg-canvas p-0"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Workspaces, folders, settings, and trash
          </SheetDescription>
          <div className="h-full overflow-hidden p-3">
            <SidebarContent
              {...data}
              collapsed={false}
              showCollapse={false}
            />
          </div>
        </SheetContent>
      </Sheet>

      <nav className="fixed bottom-3 left-3 right-3 z-40 flex items-stretch gap-1 rounded-2xl border border-line bg-surface/95 p-1.5 shadow-float backdrop-blur-lg sm:hidden">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className={mobileItemClass}
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
          <span>Menu</span>
        </button>
        <Link
          href={`/dashboard/${data.workspaceId}`}
          className={mobileItemClass}
        >
          <Home className="h-4 w-4" />
          <span>Workspace</span>
        </Link>
        <Settings className={mobileItemClass}>
          <SettingsIcon className="h-4 w-4" />
          <span>Settings</span>
        </Settings>
        <Trash className={mobileItemClass}>
          <Trash2 className="h-4 w-4" />
          <span>Trash</span>
        </Trash>
        <div className={mobileItemClass}>
          <ModeToggle className="h-4 w-4 min-h-0 p-0" />
          <span>Theme</span>
        </div>
      </nav>
    </>
  );
};

export default MobileSidebar;

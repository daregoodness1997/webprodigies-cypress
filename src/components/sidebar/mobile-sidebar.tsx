'use client';
import { Menu } from 'lucide-react';
import React, { useState } from 'react';
import CypressPageIcon from '../icons/cypressPageIcon';
import clsx from 'clsx';
import ModeToggle from '../global/mode-toggle';

interface MobileSidebarProps {
  children: React.ReactNode;
}

export const nativeNavigations = [
  {
    title: 'Sidebar',
    id: 'sidebar',
    customIcon: Menu,
  },
  {
    title: 'Pages',
    id: 'pages',
    customIcon: CypressPageIcon,
  },
] as const;

const MobileSidebar: React.FC<MobileSidebarProps> = ({ children }) => {
  const [selectedNav, setSelectedNav] = useState('');
  return (
    <>
      {selectedNav === 'sidebar' && <>{children}</>}
      <nav
        className="bg-background/90
      border-t
      border-border
      backdrop-blur-lg
      sm:hidden 
      fixed 
      z-50 
      bottom-0 
      right-0 
      left-0
      "
      >
        <ul
          className="flex 
        justify-between 
        items-center 
        p-4"
        >
          {nativeNavigations.map((item) => (
            <li
              className="flex
              items-center
              flex-col
              justify-center
            "
              key={item.id}
              onClick={() => {
                setSelectedNav(item.id);
              }}
            >
              <item.customIcon></item.customIcon>
              <small
                className={clsx('', {
                  'text-muted-foreground': selectedNav !== item.id,
                })}
              >
                {item.title}
              </small>
            </li>
          ))}
          <li
            className="flex
              items-center
              flex-col
              justify-center"
          >
            <ModeToggle className="h-8 w-8" />
            <small className="text-muted-foreground">Theme</small>
          </li>
        </ul>
      </nav>
    </>
  );
};

export default MobileSidebar;

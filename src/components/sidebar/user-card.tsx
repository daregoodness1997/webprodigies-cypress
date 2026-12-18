'use client';
import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { ChevronDown, LogOut } from 'lucide-react';
import LogoutButton from '../global/logout-button';
import ModeToggle from '../global/mode-toggle';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../ui/popover';
import { Separator } from '../ui/separator';
import { SidebarProfile } from './sidebar-types';

interface UserCardProps {
  profile: SidebarProfile;
  collapsed?: boolean;
}

const UserCard: React.FC<UserCardProps> = ({ profile, collapsed = false }) => {
  const label = profile.fullName || 'Personal workspace';
  const initials = (profile.fullName || profile.email || 'CP')
    .slice(0, 2)
    .toUpperCase();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={profile.email || 'Account'}
          className={`flex w-full items-center rounded-xl text-left transition-colors hover:bg-ink/5 ${
            collapsed ? 'justify-center px-1 py-1.5' : 'gap-2.5 px-2 py-2'
          }`}
        >
          <Avatar className="h-8 w-8 shrink-0 ring-2 ring-surface">
            <AvatarImage src={profile.avatarUrl} alt={label} />
            <AvatarFallback className="bg-gradient-to-br from-slate-700 to-slate-900 text-[11px] font-semibold text-white">
              {initials}
            </AvatarFallback>
          </Avatar>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold leading-tight text-ink">
                  {label}
                </span>
                <span className="mt-0.5 block truncate text-[11px] leading-tight text-muted-foreground">
                  {profile.email}
                </span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        side={collapsed ? 'right' : 'top'}
        align="start"
        className="w-64 p-2"
      >
        <div className="px-2 py-1.5">
          <p className="text-[13px] font-semibold text-ink">{label}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {profile.email}
          </p>
        </div>
        <Separator className="my-1" />
        <div className="space-y-0.5">
          <ModeToggle
            showLabel
            className="h-9 w-full justify-start gap-2 px-2 text-muted-foreground"
          />
          <LogoutButton className="h-9 w-full justify-start gap-2 px-2 text-muted-foreground hover:text-destructive">
            <LogOut className="h-4 w-4" />
            <span className="text-[13px] font-normal">Sign out</span>
          </LogoutButton>
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default UserCard;

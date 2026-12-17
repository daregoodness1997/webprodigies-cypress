'use client';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import React from 'react';
import { Theme } from 'emoji-picker-react';

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

interface EmojiPickerProps {
  children: React.ReactNode;
  getValue?: (emoji: string) => void;
}

const EmojiPicker: React.FC<EmojiPickerProps> = ({ children, getValue }) => {
  const route = useRouter();
  const { resolvedTheme } = useTheme();
  const Picker = dynamic(() => import('emoji-picker-react'));
  const onClick = (selectedEmoji: any) => {
    if (getValue) getValue(selectedEmoji.emoji);
  };
  return (
    <div className="flex items-center">
      <Popover>
        <PopoverTrigger className="cursor-pointer">{children}</PopoverTrigger>
        <PopoverContent
          className="p-0
          border-none
        "
        >
          <Picker
            onEmojiClick={onClick}
            theme={resolvedTheme === 'dark' ? Theme.DARK : Theme.LIGHT}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default EmojiPicker;

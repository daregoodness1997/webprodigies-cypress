'use client';
import { useTheme } from 'next-themes';
import React, { useEffect, useState } from 'react';
import { Button, type ButtonProps } from '../ui/button';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ModeToggleProps {
  className?: string;
  showLabel?: boolean;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
}

const ModeToggle: React.FC<ModeToggleProps> = ({
  className,
  showLabel = false,
  variant = 'ghost',
  size = 'icon',
}) => {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? resolvedTheme === 'dark' : true;
  const nextTheme = isDark ? 'light' : 'dark';

  return (
    <Button
      type="button"
      variant={variant}
      size={showLabel ? 'sm' : size}
      className={cn(
        'gap-2 text-muted-foreground hover:text-foreground',
        className
      )}
      aria-label={`Switch to ${nextTheme} theme`}
      title={`Switch to ${nextTheme} theme`}
      onClick={() => setTheme(nextTheme)}
    >
      <span className="relative flex h-[1.2rem] w-[1.2rem] items-center justify-center">
        <Sun
          className={cn(
            'h-[1.2rem] w-[1.2rem] transition-all',
            isDark ? '-rotate-90 scale-0' : 'rotate-0 scale-100'
          )}
        />
        <Moon
          className={cn(
            'absolute h-[1.2rem] w-[1.2rem] transition-all',
            isDark ? 'rotate-0 scale-100' : 'rotate-90 scale-0'
          )}
        />
      </span>
      {showLabel && (
        <span className="text-sm font-normal">
          {isDark ? 'Dark mode' : 'Light mode'}
        </span>
      )}
    </Button>
  );
};

export default ModeToggle;

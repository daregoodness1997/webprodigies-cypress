import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';
import Image from 'next/image';
import { twMerge } from 'tailwind-merge';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-[13px] font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-ink text-canvas shadow-pill hover:bg-ink/90',
        destructive:
          'bg-destructive text-destructive-foreground shadow-pill hover:bg-destructive/90',
        outline:
          'border border-line bg-surface text-ink hover:border-ink/20 hover:bg-ink/5',
        secondary:
          'border border-line/70 bg-ink/[0.04] text-ink hover:bg-ink/[0.07]',
        ghost: 'text-muted-foreground hover:bg-ink/5 hover:text-ink',
        link: 'h-auto p-0 text-brand-deep underline-offset-4 hover:underline',
        'btn-primary':
          'bg-ink text-canvas shadow-pill hover:bg-ink/90',
        'btn-secondary':
          'border border-line bg-surface text-ink hover:bg-ink/5',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-11 rounded-xl px-6',
        icon: 'h-9 w-9 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  icon?: any;
  logoStyles?: string;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      icon,
      logoStyles,
      size,
      children,
      asChild = false,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button';
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        ></Slot>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      >
        {icon && (
          <Image
            src={icon}
            alt="icon"
            className={twMerge('mr-2', logoStyles)}
            width={30}
          />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };

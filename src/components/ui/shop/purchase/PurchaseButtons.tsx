'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export const PrimaryButton = React.forwardRef<
  HTMLButtonElement,
  {
    onClick: () => void;
    busy?: boolean;
    disabled?: boolean;
    className?: string;
    children: React.ReactNode;
  }
>(function PrimaryButton({ onClick, busy, disabled, className, children }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      disabled={busy || disabled}
      className={cn(
        'flex h-[54px] w-full min-w-0 touch-manipulation items-center justify-center gap-2.5 rounded-2xl bg-[#447d3f] px-3 text-[17px] font-black tracking-tight text-white shadow-[0_4px_0_#294e24] transition-[transform,box-shadow,filter] duration-150 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:translate-y-[3px] active:shadow-[0_1px_0_#294e24] disabled:pointer-events-none disabled:opacity-75 motion-reduce:transition-none short:h-12 narrow:gap-1.5 narrow:px-2 narrow:text-[15px]',
        className,
      )}
    >
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : children}
    </button>
  );
});

export function SecondaryButton({
  onClick,
  disabled,
  className,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'relative flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-card text-[15px] font-black text-foreground shadow-[0_3px_0_0_rgba(15,23,42,0.08)] ring-1 ring-border/70 transition-[transform,box-shadow] duration-150 ease-out active:translate-y-[3px] active:shadow-none disabled:pointer-events-none disabled:opacity-60 short:h-11 short:text-[14px]',
        className,
      )}
    >
      {children}
    </button>
  );
}

"use client"

import * as React from "react"
import { Moon, Sun } from "lucide-react"
import { cn } from "@/lib/utils"

/** Visual switch for rows that already own the button and checked state. */
export function SwitchThumb({ checked, theme = false }: { checked: boolean; theme?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex h-7 w-12 shrink-0 items-center rounded-full p-[3px] shadow-inner transition-colors motion-reduce:transition-none',
        checked ? 'bg-primary' : 'bg-foreground/45 dark:bg-input',
        theme && !checked && 'bg-amber-100 ring-1 ring-inset ring-amber-500',
      )}
    >
      <span className={cn(
        'grid size-[22px] place-items-center rounded-full bg-background shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none',
        checked && 'translate-x-5',
      )}>
        {theme && (checked
          ? <Moon size={15} className="fill-indigo-400 text-indigo-600 dark:fill-indigo-200 dark:text-indigo-200" />
          : <Sun size={15} strokeWidth={2.5} className="fill-amber-300 text-amber-600" />)}
      </span>
    </span>
  );
}

const Switch = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { checked?: boolean; onCheckedChange?: (checked: boolean) => void }
>(({ className, checked, onCheckedChange, ...props }, ref) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    data-state={checked ? "checked" : "unchecked"}
    onClick={() => onCheckedChange?.(!checked)}
    className={cn(
      "peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-foreground/45 dark:data-[state=unchecked]:bg-input",
      className
    )}
    ref={ref}
    {...props}
  >
    <span
      data-state={checked ? "checked" : "unchecked"}
      className={cn(
        "pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0"
      )}
    />
  </button>
))
Switch.displayName = "Switch"

export { Switch }

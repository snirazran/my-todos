import type { ReactNode } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';

type ActivityRowProps = {
  art: ReactNode;
  title: string;
  detail: ReactNode;
  action: ReactNode;
  dismissLabel: string;
  onDismiss: () => void;
} & ({ href: string; onOpen?: never } | { onOpen: () => void; href?: never });

export function ActivityRow({
  art, title, detail, action, dismissLabel, onDismiss, href, onOpen,
}: ActivityRowProps) {
  const content = (
    <>
      <span aria-hidden className="grid size-11 shrink-0 place-items-center narrow:size-9">{art}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-5 tracking-tight narrow:text-sm">{title}</span>
        <span className="mt-0.5 block text-balance text-xs font-medium leading-4 text-foreground/65">{detail}</span>
      </span>
      <span className="
        inline-flex min-h-8 w-[88px] shrink-0 items-center justify-center gap-1 rounded-xl py-1.5 text-[13px] font-bold narrow:w-[76px] narrow:text-xs
        bg-[#e2f2d7] text-[#34622e] shadow-[0_2px_0_#c1dbaf] dark:bg-[#28472d] dark:text-[#c5ebae] dark:shadow-[0_2px_0_#172f1b]
        group-data-[cleared=true]/activities:bg-primary group-data-[cleared=true]/activities:text-primary-foreground
        group-active/row:translate-y-0.5 group-active/row:shadow-none
      ">
        {action}
      </span>
    </>
  );
  const row = 'group/row flex min-h-[68px] min-w-0 flex-1 items-center gap-3 rounded-2xl py-2.5 pl-4 text-left focus-visible:outline-offset-[-3px] [@media(hover:hover)]:hover:bg-primary/5 narrow:gap-2 narrow:pl-2.5';
  return (
    <div className="flex items-center">
      {href ? (
        <Link className={row} href={href} prefetch={false}>{content}</Link>
      ) : (
        <button className={row} type="button" onClick={onOpen}>{content}</button>
      )}
      <button type="button" aria-label={dismissLabel} title={dismissLabel} onClick={onDismiss}
        className="grid size-11 shrink-0 place-items-center rounded-full text-foreground/55 hover:bg-foreground/5 hover:text-foreground focus-visible:outline-offset-[-3px] active:bg-foreground/10">
        <X size={16} strokeWidth={2.5} aria-hidden />
      </button>
    </div>
  );
}

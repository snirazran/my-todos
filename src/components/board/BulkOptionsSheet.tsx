'use client';

import { Bookmark, Check, ChevronRight, CopyPlus, Layers, Trash2 } from 'lucide-react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { SHEET_TITLE, Squircle } from '@/components/ui/quick-add/kit';
import type { TaskSection } from '@/hooks/useTaskData';

const row = 'flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-[15px] font-bold active:bg-muted [@media(hover:hover)]:hover:bg-muted';

export default function BulkOptionsSheet({
  panel, count, savable, sections, currentSection, onClose, onAction, onSection,
}: {
  panel: 'more' | 'section' | null;
  count: number;
  savable: number;
  sections: TaskSection[];
  currentSection: string | null | undefined;
  onClose: () => void;
  onAction: (action: 'duplicate' | 'section' | 'delete' | 'backlog') => void;
  onSection: (id: string | null) => void;
}) {
  return (
    <BaseSheet open={!!panel} onOpenChange={(v) => !v && onClose()} zIndex={1500}
      className="max-h-[88dvh] sm:max-w-[420px]">
      {({ bindScroll }) => (
        <div ref={bindScroll} className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-1 sm:pt-4">
          <h3 className={`${SHEET_TITLE} mb-3 text-center`}>
            {panel === 'section' ? 'Move to section' : `${count} selected`}
          </h3>
          {panel === 'section' ? (
            <>
              {[{ id: null, name: 'No section' }, ...sections].map(({ id, name }) => (
                <button key={id ?? 'none'} type="button" className={row}
                  disabled={id === currentSection} onClick={() => onSection(id)}>
                  <span className="flex-1 break-words">{name}</span>
                  {id === currentSection && <Check className="size-5 text-primary" aria-label="Current section" />}
                </button>
              ))}
            </>
          ) : (
            <>
              <button type="button" className={row} onClick={() => onAction('duplicate')}>
                <Squircle tint="sky"><CopyPlus size={18} /></Squircle>
                Duplicate to date
                <ChevronRight className="ml-auto size-4 text-muted-foreground" />
              </button>
              {sections.length > 0 && (
                <button type="button" className={row} onClick={() => onAction('section')}>
                  <Squircle tint="violet"><Layers size={18} /></Squircle>
                  Move to section
                  <ChevronRight className="ml-auto size-4 text-muted-foreground" />
                </button>
              )}
              <button type="button" className={row} disabled={!savable} onClick={() => onAction('backlog')}>
                <Squircle tint="green"><Bookmark size={18} /></Squircle>
                <span className={!savable ? 'text-muted-foreground' : ''}>
                  Save for later
                  {savable < count && (
                    <span className="block text-xs font-medium text-muted-foreground">
                      {savable ? `Only ${savable} of ${count} can be saved` : 'Available for one-off tasks only'}
                    </span>
                  )}
                </span>
              </button>
              <div className="mx-3 my-2 border-t border-border/70" />
              <button type="button" className={`${row} text-rose-600 dark:text-rose-400`} onClick={() => onAction('delete')}>
                <Squircle tint="rose"><Trash2 size={18} /></Squircle>
                Delete
              </button>
            </>
          )}
        </div>
      )}
    </BaseSheet>
  );
}

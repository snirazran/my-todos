'use client';

import { X } from 'lucide-react';
import { PondButton } from '@/components/admin/kit';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { GiftArt } from './GiftArt';
import { GiftGrid } from './GiftGrid';
import { FrogPreview } from './GiftPreview';
import type { GiftItem, GiftLine, Player } from './grants';

export function GiftSheet({
  kind, open, onClose, items, loaded, byId, lines, focus, player, onToggle,
}: {
  kind: GiftItem['kind'];
  open: boolean;
  onClose: () => void;
  items: GiftItem[];
  loaded: boolean;
  byId: Record<string, GiftItem>;
  lines: GiftLine[];
  focus: GiftItem | null;
  player: Player | null;
  onToggle: (item: GiftItem) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="top-0 flex h-dvh w-full max-w-none translate-y-0 flex-col rounded-none border-0 bg-background px-4 pb-0 pt-[calc(8px+env(safe-area-inset-top))] sm:p-4 sm:pb-0"
      >
        <div className="flex shrink-0 items-center justify-between pb-1">
          <DialogTitle className="font-black">{kind === 'furniture' ? 'Choose furniture' : 'Choose cosmetics'}</DialogTitle>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid size-11 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="size-5" />
          </button>
        </div>
        <GiftGrid
          key={kind}
          kind={kind}
          items={items}
          loaded={loaded}
          picked={new Set(lines.map((line) => line.item.id))}
          player={player}
          onToggle={onToggle}
          className="flex-1"
        />
        <div className="-mx-4 flex shrink-0 items-center gap-3 border-t border-border bg-card px-4 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5">
          {focus?.kind === 'furniture'
            ? <GiftArt item={focus} className="size-[76px]" />
            : <FrogPreview player={player} byId={byId} lines={lines} focus={focus} size={76} />}
          <p className="min-w-0 flex-1 text-[13px] font-bold leading-snug text-foreground">
            {lines.length === 0 ? (
              <span className="text-muted-foreground">{kind === 'furniture' ? 'Tap what you want to give.' : 'Tap an item to try it on the frog.'}</span>
            ) : (
              <span className="line-clamp-2">{lines.map((line) => line.item.name).join(', ')}</span>
            )}
          </p>
          <PondButton onClick={onClose} disabled={lines.length === 0} className="shrink-0">
            {lines.length > 1 ? `Use ${lines.length} items` : 'Use item'}
          </PondButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

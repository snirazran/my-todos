'use client';

import { Crown, ImageIcon, Shirt, Sofa, Undo2 } from 'lucide-react';
import { AdminCard, IconTile, PondButton } from '@/components/admin/kit';
import { FlyMark } from '@/components/ui/FlyAmount';
import { cn } from '@/lib/utils';
import { GiftArt } from './GiftArt';
import { flyCount, plusDays, type GiftItem, type GrantRow, type Player } from './grants';

function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString();
}

export function GrantHistory({ rows, player, byId, reverting, onRevert }: {
  rows: GrantRow[] | null;
  player: Player | null;
  byId: Record<string, GiftItem>;
  reverting: string | null;
  onRevert: (id: string) => void;
}) {
  return (
    <AdminCard title={player ? `Given to ${player.name}` : 'Recently given'}>
      {rows === null ? (
        <div className="space-y-3">{[0, 1, 2].map((key) => <div key={key} className="h-12 animate-pulse rounded-xl bg-muted/60" />)}</div>
      ) : rows.length === 0 ? (
        <p className="text-[13px] font-semibold text-muted-foreground">Nothing given yet.</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {rows.map((row) => {
            const item = row.itemId ? byId[row.itemId] : undefined;
            const what = row.kind === 'flies'
              ? flyCount(row.amount)
              : row.kind === 'premium'
                ? plusDays(row.amount)
                : `${item?.name ?? row.itemName ?? row.itemId}${row.amount > 1 ? ` ×${row.amount}` : ''}`;
            return (
              <li key={row._id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className={cn('shrink-0', row.status !== 'applied' && 'opacity-50')}>
                  {item ? (
                    <GiftArt item={item} className="size-12 rounded-xl" />
                  ) : (
                    <IconTile tone="stone" className="size-12 rounded-xl shadow-none">
                      {row.kind === 'flies' ? <FlyMark size={28} /> : row.kind === 'premium' ? <Crown /> : row.kind === 'background' ? <ImageIcon /> : row.kind === 'furniture' ? <Sofa /> : <Shirt />}
                    </IconTile>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn('text-[13.5px] font-black leading-snug', row.status !== 'applied' && 'text-muted-foreground')}>
                    {what}
                    {!player && <span className="font-bold text-muted-foreground"> to <bdi>{row.userName ?? row.userId}</bdi></span>}
                    {row.status === 'reverted' && <span className="ml-2 text-[12px] font-bold text-muted-foreground">Taken back</span>}
                    {row.status === 'failed' && <span className="ml-2 text-[12px] font-bold text-red-600 dark:text-red-400">Failed</span>}
                  </p>
                  <p className="line-clamp-2 break-words text-[12.5px] font-medium leading-snug text-muted-foreground">
                    <bdi>{row.reason}</bdi> · {row.adminEmail.split('@')[0]} · {timeAgo(row.createdAt)}
                    {row.revertedByEmail ? ` · undone by ${row.revertedByEmail.split('@')[0]}` : ''}
                    {row.error ? ` · ${row.error}` : ''}
                  </p>
                </div>
                {row.status === 'applied' && (
                  <PondButton variant="ghost" size="sm" className="shrink-0 hover:bg-red-500/10 hover:text-red-600" disabled={reverting !== null} loading={reverting === row._id} onClick={() => onRevert(row._id)}>
                    {reverting !== row._id && <Undo2 className="size-4" />}
                    Take back
                  </PondButton>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </AdminCard>
  );
}

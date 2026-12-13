'use client';

import { preload } from 'react-dom';
import { cn } from '@/lib/utils';

const POND_MOBILE = '/leap/leap-pond-bg-mobile.webp';
const POND_WEB = '/leap/leap-pond-bg-web.webp';
const WEB_MEDIA = '(min-width: 768px)';

export function usePreloadLeapPond() {
  preload(POND_MOBILE, { as: 'image', fetchPriority: 'high', media: '(max-width: 767px)' });
  preload(POND_WEB, { as: 'image', fetchPriority: 'high', media: WEB_MEDIA });
}

export function LeapPondArt({ className, shade = 'top' }: { className?: string; shade?: 'top' | 'bottom' | 'deep' }) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 bg-[#4f9e8c]', className)}>
      <picture>
        <source media={WEB_MEDIA} srcSet={POND_WEB} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={POND_MOBILE}
          alt=""
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      </picture>
      <div
        className={cn(
          'absolute inset-0',
          shade === 'deep'
            ? 'bg-[linear-gradient(to_bottom,rgba(8,44,40,0.42)_0%,rgba(8,44,40,0.5)_45%,rgba(8,44,40,0.62)_100%)] dark:bg-[rgba(3,22,32,0.72)]'
            : shade === 'top'
            ? 'bg-[linear-gradient(to_bottom,rgba(8,44,40,0.4)_0%,rgba(8,44,40,0.26)_55%,rgba(8,44,40,0.08)_100%)] dark:bg-[linear-gradient(to_bottom,rgba(3,22,32,0.7)_0%,rgba(3,22,32,0.55)_100%)]'
            : 'bg-[linear-gradient(to_top,rgba(8,44,40,0.36)_0%,rgba(8,44,40,0.08)_60%,rgba(8,44,40,0)_100%)] dark:bg-[rgba(3,22,32,0.55)]',
        )}
      />
    </div>
  );
}

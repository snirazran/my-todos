'use client';

import { BaseSheet, type BaseSheetRenderProps } from '@/components/ui/BaseSheet';
import IntegrationsPanel from '@/components/ui/CalendarSyncSection';
import AiConnectionsSection from '@/components/ui/AiConnectionsSection';

export type Integration = 'calendar' | 'apple' | 'google' | 'claude';

export default function IntegrationSheet({ target, close }: { target: Integration; close: () => void }) {
  return (
    <BaseSheet open onOpenChange={(open) => { if (!open) close(); }} closeAriaLabel="Close integration setup">
      {({ bindScroll }: BaseSheetRenderProps) => (
        <div ref={bindScroll} className="max-h-[80dvh] overflow-y-auto px-5 pb-8 pt-2">
          <h2 className="mb-4 text-lg font-black">{target === 'claude' ? 'Connect Claude' : 'Connect a calendar'}</h2>
          {target === 'claude' ? <AiConnectionsSection /> : <IntegrationsPanel focus={target} />}
        </div>
      )}
    </BaseSheet>
  );
}

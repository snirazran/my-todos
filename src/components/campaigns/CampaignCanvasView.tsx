'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { BundleOffer } from './BundleOffer';
import { cn } from '@/lib/utils';
import { CampaignRiveArt, type RiveContents, type RiveSignal } from './CampaignRiveArt';
import { fillRiveInputs, useTokenFill } from './CampaignTokens';
import {
  isClickableElement,
  type CampaignElement,
  type CampaignPayload,
  type TimerFormat,
} from '@/lib/campaigns/types';

export type ElementActivation = {
  element: CampaignElement;
};


function formatRemaining(ms: number, format: TimerFormat) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  if (format === 'dhm') {
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    return `${hours}h ${minutes}m`;
  }
  if (format === 'ms') return `${pad(minutes + hours * 60 + days * 1440)}:${pad(seconds)}`;
  return `${pad(hours + days * 24)}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * The popup as its designer drew it: one piece of artwork with elements placed
 * on top, every position and size expressed as a percentage of the artwork box.
 *
 * The box carries `container-type: size`, so `cqw` units let type and spacing
 * scale with the art instead of the viewport — the popup is the same
 * composition on a small phone and a desktop.
 */
export function CampaignCanvasView({
  campaign,
  onActivate,
  onDismiss,
  onSignal,
  onRiveContents,
  selectedId,
  onSelectElement,
  editing = false,
}: {
  campaign: CampaignPayload;
  /** A button or hit area was pressed. */
  onActivate: (element: CampaignElement) => void;
  onDismiss: () => void;
  onSignal?: (signal: RiveSignal) => void;
  onRiveContents?: (contents: RiveContents) => void;
  selectedId?: string | null;
  onSelectElement?: (id: string) => void;
  editing?: boolean;
}) {
  const { canvas } = campaign;
  const elements = useMemo(
    () => [...canvas.elements].sort((a, b) => a.z - b.z),
    [canvas.elements],
  );

  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  if (campaign.offer.layout && !campaign.offer.customArtwork) {
    const timer = elements.find((item) => item.type === 'timer');
    return <BundleOffer campaign={campaign} onActivate={onActivate} onDismiss={onDismiss}
      clock={timer && <TimerText campaign={campaign} element={timer} template="Ends in {time}" style={{}}
        editing={editing || !!campaign.testPreview || !!onSelectElement} onExpire={() => onDismiss()} />} />;
  }

  return (
    <div
      // The artwork is the popup, so it also clips it: nothing can paint
      // outside the design, whatever the stored coordinates say.
      className="relative w-full overflow-hidden"
      style={{
        maxWidth: canvas.maxWidth,
        borderRadius: canvas.corner != null ? canvas.corner + '%' : undefined,
        background: canvas.fill || undefined,
        aspectRatio: String(canvas.aspect || 0.75),
        containerType: 'size',
      }}
    >
      {campaign.imageUrl && canvas.imageFit !== 'hidden' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={campaign.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full"
          style={{ objectFit: canvas.imageFit || 'contain' }}
          draggable={false}
        />
      ) : (
        !canvas.fill && <div className="absolute inset-0 bg-popover" style={{ borderRadius: canvas.corner == null ? 24 : 0 }} />
      )}

      {elements.map((element) => {
        if (hiddenIds.includes(element.id)) return null;
        return (
          <ElementView
            key={element.id}
            campaign={campaign}
            element={element}
            editing={editing}
            selected={selectedId === element.id}
            onSelect={onSelectElement}
            onActivate={onActivate}
            onDismiss={onDismiss}
            onSignal={onSignal}
            onRiveContents={onRiveContents}
            onExpire={(mode) => {
              if (mode === 'hide') setHiddenIds((ids) => [...ids, element.id]);
              if (mode === 'close') onDismiss();
            }}
          />
        );
      })}
    </div>
  );
}

function ElementView({
  campaign,
  element,
  editing,
  selected,
  onSelect,
  onActivate,
  onDismiss,
  onSignal,
  onRiveContents,
  onExpire,
}: {
  campaign: CampaignPayload;
  element: CampaignElement;
  editing: boolean;
  selected: boolean;
  onSelect?: (id: string) => void;
  onActivate: (element: CampaignElement) => void;
  onDismiss: () => void;
  onSignal?: (signal: RiveSignal) => void;
  onRiveContents?: (contents: RiveContents) => void;
  onExpire: (mode: 'hide' | 'close') => void;
}) {
  const box: React.CSSProperties = {
    position: 'absolute',
    left: `${element.x}%`,
    top: `${element.y}%`,
    width: `${element.w}%`,
    height: `${element.h}%`,
    transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
    opacity: (element.opacity ?? 100) / 100,
    zIndex: element.z + 1,
  };

  const textStyle: React.CSSProperties = {
    fontSize: `${element.fontSize ?? 6}cqw`,
    fontWeight: element.fontWeight ?? 900,
    fontFamily: element.fontFamily === 'brand' ? undefined : element.fontFamily,
    color: element.color || '#ffffff',
    lineHeight: element.lineHeight ?? 1.15,
    letterSpacing: `${element.letterSpacing ?? 0}em`,
    textTransform: element.uppercase ? 'uppercase' : undefined,
    fontStyle: element.italic ? 'italic' : undefined,
    textAlign: element.align ?? 'center',
  };

  const surface: React.CSSProperties = {
    background: element.background || undefined,
    borderRadius: `${element.radius ?? 0}cqw`,
    boxShadow: element.shadow ? '0 6px 18px rgba(0,0,0,0.28)' : undefined,
    border:
      element.borderWidth && element.borderColor
        ? `${element.borderWidth}px solid ${element.borderColor}`
        : undefined,
  };

  const justify =
    element.align === 'left'
      ? 'flex-start'
      : element.align === 'right'
        ? 'flex-end'
        : 'center';

  const clickable = isClickableElement(element.type);
  const fill = useTokenFill(campaign, element.action ? element : null);

  const select = (event: React.MouseEvent) => {
    if (!editing || !onSelect) return false;
    event.preventDefault();
    event.stopPropagation();
    onSelect(element.id);
    return true;
  };

  const activate = (event: React.MouseEvent) => {
    if (select(event)) return;
    if (element.type === 'close') {
      onActivate(element);
      onDismiss();
      return;
    }
    onActivate(element);
  };

  const content = () => {
    switch (element.type) {
      case 'image': {
        const asset = campaign.assets.find((a) => a.id === element.assetId);
        if (!asset) return editing ? <Missing label="No image picked" /> : null;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={asset.url}
            alt=""
            draggable={false}
            className="h-full w-full"
            style={{ objectFit: element.fit ?? 'contain' }}
          />
        );
      }
      case 'rive': {
        // A file already shipping in public/ wins over an upload, so a campaign
        // can reuse the app's own frog without carrying a copy of it.
        const asset = campaign.assets.find((a) => a.id === element.assetId);
        const url = element.libraryPath || asset?.url || '';
        if (!url) return editing ? <Missing label="No animation picked" /> : null;
        return (
          <CampaignRiveArt
            url={url}
            artboard={element.artboard}
            stateMachine={element.stateMachine}
            fit={element.fit ?? 'contain'}
            buttons={campaign.rive.buttons}
            inputs={fillRiveInputs(element.inputs, fill)}
            tickers={element.tickers}
            onSignal={onSignal}
            onContents={onRiveContents}
            className="h-full w-full"
          />
        );
      }
      case 'timer':
        return (
          <TimerText
            campaign={campaign}
            element={element}
            template={fill(element.text || '{time}')}
            style={textStyle}
            editing={editing || !!onSelect}
            onExpire={onExpire}
          />
        );
      case 'discount':
        return <DiscountText element={element} text={fill(element.text)} style={textStyle} />;
      case 'close':
        return element.text ? (
          <span style={textStyle}>{fill(element.text)}</span>
        ) : (
          <X style={{ width: '60%', height: '60%', color: element.color || '#fff' }} />
        );
      default:
        return <span style={textStyle}>{fill(element.text) ||
          ((editing || onSelect) && element.action === 'buy_product' ? element.label : '')}</span>;
    }
  };

  return (
    <div
      style={{ ...box, ...surface }}
      onClick={clickable || editing ? activate : undefined}
      role={clickable && !editing ? 'button' : undefined}
      tabIndex={clickable && !editing ? 0 : undefined}
      onKeyDown={clickable && !editing ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (!e.repeat) e.currentTarget.click();
        }
      } : undefined}
      aria-label={clickable && !editing ? [element.label, fill(element.text)].filter(Boolean).join(' ') : undefined}
      className={cn(
        'flex items-center overflow-hidden',
        clickable && !editing && 'cursor-pointer transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:scale-[0.97]',
        editing && 'cursor-move',
        editing && selected && 'outline outline-2 outline-offset-2 outline-primary',
        editing && !selected && 'hover:outline hover:outline-1 hover:outline-primary/50',
      )}
    >
      <div className="flex h-full w-full items-center" style={{ justifyContent: justify }}>
        {content()}
      </div>
    </div>
  );
}

/** Only ever seen in the editor: a placed element whose file is still missing. */
function Missing({ label }: { label: string }) {
  return (
    <span className="flex h-full w-full items-center justify-center rounded-lg border border-dashed border-white/40 bg-black/25 px-1 text-center text-[10px] font-black uppercase tracking-wide text-white/70">
      {label}
    </span>
  );
}

function DiscountText({
  element,
  text,
  style,
}: {
  element: CampaignElement;
  text: string;
  style: React.CSSProperties;
}) {
  const discountStyle = element.discountStyle ?? 'strike';
  return (
    <span className="relative inline-block" style={style}>
      {text}
      {discountStyle === 'strike' ? (
        <span
          className="pointer-events-none absolute left-0 top-1/2 h-[0.09em] w-full -translate-y-1/2"
          style={{ background: element.color || '#fff' }}
        />
      ) : null}
      {discountStyle === 'slash' ? (
        <span
          className="pointer-events-none absolute left-0 top-1/2 h-[0.09em] w-[112%] origin-center -translate-x-[6%] -translate-y-1/2 rotate-[-14deg]"
          style={{ background: element.color || '#fff' }}
        />
      ) : null}
    </span>
  );
}

function TimerText({
  campaign,
  element,
  template,
  style,
  editing,
  onExpire,
}: {
  campaign: CampaignPayload;
  element: CampaignElement;
  template: string;
  style: React.CSSProperties;
  editing: boolean;
  onExpire: (mode: 'hide' | 'close') => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  // The editor renders the same countdown, but starting the real clock there
  // would burn the admin's own offer window before the campaign ever ships.
  const [previewStart] = useState(() => Date.now());

  const endsAt = useMemo(() => {
    if (element.timerMode === 'schedule') {
      return campaign.endAt ? new Date(campaign.endAt).getTime() : 0;
    }
    if (typeof window === 'undefined') return 0;
    const firstShown = campaign.firstShownAt ? new Date(campaign.firstShownAt).getTime() : 0;
    // Use this mount until the server has recorded the first impression.
    // Shared browsers must never reuse another account's timer.
    const started = editing || campaign.testPreview || !firstShown ? previewStart : firstShown;
    return started + (element.timerMinutes ?? 30) * 60_000;
  }, [
    campaign.endAt,
    campaign.firstShownAt,
    campaign.testPreview,
    editing,
    element.timerMinutes,
    element.timerMode,
    previewStart,
  ]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remaining = endsAt ? endsAt - now : 0;

  useEffect(() => {
    // Hiding or closing on expiry belongs to the live popup; in the editor it
    // would make the element the admin is styling vanish under them.
    if (editing || !endsAt || remaining > 0) return;
    const expiry = element.timerExpiry ?? 'freeze';
    if (expiry !== 'freeze') onExpire(expiry);
  }, [editing, endsAt, remaining, element.timerExpiry, onExpire]);

  // A schedule timer with no end date has nothing to count to; showing a live
  // 00:00:00 on a real popup would read as an expired offer.
  if (element.timerMode === 'schedule' && !endsAt) {
    return <span style={style}>{editing ? 'Set an end date' : ''}</span>;
  }

  const time = formatRemaining(Math.max(0, remaining), element.timerFormat ?? 'hms');

  return <span style={style}>{template.replace('{time}', time)}</span>;
}

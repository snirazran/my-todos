'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { GoldenCompanion } from '@/components/ui/companion/GoldenCompanion';
import { WardrobePageContent, type WardrobeSection } from '@/components/ui/skins/WardrobePanel';
import { useInventory } from '@/hooks/useInventory';
import { useWardrobeBadges } from '@/hooks/useWardrobeBadges';
import { GiftModeProvider } from '@/components/ui/friends/GiftMode';
import { useRoomConcept } from '@/hooks/useRoomConcept';
import { DEFAULT_BACKGROUND_IMAGES, useBackgrounds } from '@/hooks/useBackgrounds';
import { departmentFrom, placeHref, type Department } from '@/lib/places';
import { useWardrobeTryOn, WARDROBE_EQUIPPED_EVENT } from '@/lib/wardrobeTryOnStore';
import { pickEmote } from '@/lib/frogEmotes';
import { byId as staticById, type WardrobeSlot } from '@/lib/skins/catalog';
import { BackgroundCrossfade } from '@/components/ui/BackgroundCrossfade';
import { RoomLampButton, RoomScene } from '@/components/room/RoomScene';
import { SHEET_LINE, SHEET_LINE_STYLE } from '@/components/room/RoomPoster';
import { cn } from '@/lib/utils';
import { useRoomMetrics } from '@/hooks/useRoom';
import { useAuth } from '@/components/auth/AuthContext';
import { useFurniture, useFurnitureArrivals } from '@/hooks/useFurniture';
import { useNotification } from '@/components/providers/NotificationProvider';
import type { FurnitureItem, FurnitureSpot } from '@/lib/room/furniture';
import {
  DepartmentHeader,
  DepartmentSwitch,
  FurnitureClosetFilters,
  FurnitureClosetGrid,
  FurniturePurchaseSheet,
  FurnitureShopShelves,
  furnitureSellerOffer,
  type FurnitureFilter,
} from '@/components/room/FurnitureDepartment';
import {
  PurchaseBurst,
  usePurchaseCelebration,
} from '@/components/ui/skins/PurchaseBurst';

const WIDE_HEADER_HEIGHT = 64;
const STICKY_HEADROOM_PHONE = 80;
const STICKY_HEADROOM_WIDE = 60;
const ROOM_REVEAL_MS = 2400;
const HIGH_SPOTS: ReadonlySet<FurnitureSpot> = new Set<FurnitureSpot>(['wallpaper', 'window', 'wall-decor', 'lamp']);

export function WardrobeStagePage({ section }: { section: WardrobeSection }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const frogRef = useRef<FrogHandle>(null);
  const frogBoxRef = useRef<HTMLDivElement>(null);
  const { data } = useInventory(true);
  const { data: bgData } = useBackgrounds(true);
  const roomConcept = useRoomConcept();
  const room = useRoomMetrics();
  const roomStage = roomConcept && section === 'wardrobe';
  const [showingRoom, setShowingRoom] = useState(0);
  useEffect(() => {
    if (!showingRoom) return;
    const hide = () => setShowingRoom(0);
    const timer = window.setTimeout(hide, ROOM_REVEAL_MS);
    window.addEventListener('touchmove', hide, { passive: true });
    window.addEventListener('wheel', hide, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('touchmove', hide);
      window.removeEventListener('wheel', hide);
    };
  }, [showingRoom]);
  const stageStickyTop = showingRoom
    ? 0
    : room.wide
    ? WIDE_HEADER_HEIGHT + STICKY_HEADROOM_WIDE - room.frogArtTop
    : `calc(env(safe-area-inset-top) + ${STICKY_HEADROOM_PHONE - room.frogArtTop}px)`;
  const requestedTab = searchParams.get('tab');
  const defaultTab = section === 'shop' ? 'shop' : requestedTab === 'trade' ? 'trade' : 'inventory';
  const focusItemId = searchParams.get('item') || null;
  const focusItemKind =
    searchParams.get('kind') === 'background' ? 'background' : 'item';

  const previewIndices = useMemo(() => {
    const catalogById = Object.fromEntries(
      (data?.catalog ?? []).map((item) => [item.id, item]),
    );
    const equipped = data?.wardrobe?.equipped ?? {};

    const getIndex = (slot: WardrobeSlot) => {
      const itemId = equipped[slot];
      if (!itemId) return 0;
      return (catalogById[itemId] ?? staticById[itemId])?.riveIndex ?? 0;
    };

    return {
      skin: getIndex('skin'),
      hat: getIndex('hat'),
      body: getIndex('body'),
      hand_item: getIndex('hand_item'),
    };
  }, [data?.catalog, data?.wardrobe?.equipped]);

  const tryOn = useWardrobeTryOn((s) => s.tryOn);
  const setTryOn = useWardrobeTryOn((s) => s.setTryOn);
  useEffect(() => () => setTryOn(null), [setTryOn]);

  const stageIndices = useMemo(
    () =>
      tryOn?.kind === 'item'
        ? { ...previewIndices, [tryOn.slot]: tryOn.riveIndex }
        : previewIndices,
    [previewIndices, tryOn],
  );

  const equippedBgImages = useMemo(() => {
    const bgItem = (bgData?.catalog ?? []).find((b) => b.id === bgData?.equipped);
    return bgItem?.images ?? DEFAULT_BACKGROUND_IMAGES;
  }, [bgData?.equipped, bgData?.catalog]);
  const stageImages = tryOn?.kind === 'bg' ? tryOn.images : equippedBgImages;
  const stageBackgroundId =
    tryOn?.kind === 'bg' ? tryOn.id : (bgData?.equipped ?? 'default-bg');

  const purchaseBurst = usePurchaseCelebration();

  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [department, setDepartment] = useState<Department>(() => departmentFrom(searchParams));
  useEffect(() => {
    setDepartment(departmentFrom(searchParams));
  }, [searchParams]);
  const furnitureMode = roomConcept && department === 'furniture';
  const furniture = useFurniture(furnitureMode);
  const arrivals = useFurnitureArrivals(
    furniture,
    furnitureMode && section === 'wardrobe' && requestedTab !== 'trade',
  );
  const { clothesBadge, furnitureBadge } = useWardrobeBadges();
  const [furnitureFilter, setFurnitureFilter] = useState<FurnitureFilter>('all');
  const [furnitureTarget, setFurnitureTarget] = useState<FurnitureItem | null>(null);
  const balance = data?.wardrobe?.flies;

  const changeDepartment = (next: Department) => {
    setDepartment(next);
    setFurnitureTarget(null);
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'furniture') params.set('dept', 'furniture');
    else params.delete('dept');
    params.delete('item');
    params.delete('kind');
    const query = params.toString();
    router.replace(`${section === 'shop' ? '/shop' : '/wardrobe'}${query ? `?${query}` : ''}`, { scroll: false });
  };

  const departmentSlots = {
    offer: section === 'shop' && furnitureMode ? furnitureSellerOffer(furniture, setFurnitureTarget) : undefined,
    switch: <DepartmentSwitch value={department} onChange={changeDepartment} />,
    header: (
      <DepartmentHeader
        value={department}
        place={section === 'shop' ? 'shop' : 'closet'}
        waiting={section === 'shop' ? 0 : furnitureMode ? clothesBadge : furnitureBadge}
        onChange={changeDepartment}
      />
    ),
    shop:
      section === 'shop' && furnitureMode ? (
        <FurnitureShopShelves
          furniture={furniture}
          balance={balance}
          onOpen={setFurnitureTarget}
          onNotice={(message) => showNotification(message)}
        />
      ) : undefined,
    closet:
      section === 'wardrobe' && furnitureMode
        ? {
            filters: (
              <FurnitureClosetFilters
                furniture={furniture}
                arrivals={arrivals}
                active={furnitureFilter}
                onChange={setFurnitureFilter}
              />
            ),
            body: (
              <FurnitureClosetGrid
                furniture={furniture}
                arrivals={arrivals}
                filter={furnitureFilter}
                onVisitShop={() => router.push(placeHref('shop', 'furniture'))}
                onPlaced={(item) => {
                  if (HIGH_SPOTS.has(item.spot)) setShowingRoom((count) => count + 1);
                }}
              />
            ),
          }
        : null,
    retryTrade: furnitureMode && !furniture.data && furniture.error
      ? () => { void furniture.refresh(); }
      : undefined,
    trade:
      section === 'wardrobe' && furnitureMode && furniture.data
        ? {
            furniture: furniture.catalog,
            inventory: furniture.counts,
            isPlaced: (id: string) => {
              const piece = furniture.catalog.find((entry) => entry.id === id);
              return !!piece && furniture.isPlaced(piece);
            },
          }
        : null,
  };

  const tryOnKey = !tryOn
    ? null
    : tryOn.kind === 'item'
      ? `${tryOn.slot}:${tryOn.riveIndex}`
      : tryOn.id;
  useEffect(() => {
    if (tryOnKey) frogRef.current?.fireEmote(pickEmote('tryOn'), { soft: true });
  }, [tryOnKey]);

  useEffect(() => {
    const onEquipped = () => frogRef.current?.fireEmote(pickEmote('equip'));
    window.addEventListener(WARDROBE_EQUIPPED_EVENT, onEquipped);
    return () => window.removeEventListener(WARDROBE_EQUIPPED_EVENT, onEquipped);
  }, []);

  const stage = roomStage ? (
    <div className="relative shrink-0">
      <div
        data-fly-hero
        className="relative pointer-events-none h-[calc(var(--sheet-line)-60px)] md:h-[calc(var(--sheet-line)-136px)]"
      >
        <div
          ref={frogBoxRef}
          className="absolute isolate pointer-events-none"
          style={{
            top: room.frogTop,
            left: `calc(50% - ${room.frogWidth / 2}px)`,
          }}
        >
          {purchaseBurst && (
            <PurchaseBurst
              key={purchaseBurst.key}
              rarity={purchaseBurst.rarity}
              className="top-[59%]"
            />
          )}
          <div data-fly-hero-frog data-room-frog>
            <div className={purchaseBurst ? 'purchase-hop' : undefined}>
              <Frog
                ref={frogRef}
                indices={stageIndices}
                paused={false}
                stage
                fidget
                width={room.frogWidth}
                height={room.frogHeight}
                visualOffsetY={0}
              />
            </div>
          </div>
          <GoldenCompanion frogRef={frogRef} />
        </div>
        <RoomLampButton metrics={room} className="pointer-events-auto z-10" />
      </div>
    </div>
  ) : (
    <div className="relative shrink-0">
      <div
        data-fly-hero
        className={`relative flex items-end justify-center pointer-events-none md:h-[calc(302px+env(safe-area-inset-top))] ${
          section === 'wardrobe'
            ? 'h-[calc(252px+env(safe-area-inset-top))]'
            : 'h-[calc(204px+env(safe-area-inset-top))]'
        }`}
      >
        <div
          ref={frogBoxRef}
          className="relative isolate translate-y-[73px] pointer-events-none md:translate-y-[5.21rem]"
        >
          {purchaseBurst && (
            <PurchaseBurst
              key={purchaseBurst.key}
              rarity={purchaseBurst.rarity}
              className="top-[76%]"
            />
          )}
          <div data-fly-hero-frog>
            <div className={purchaseBurst ? 'purchase-hop' : undefined}>
              <Frog
                ref={frogRef}
                indices={stageIndices}
                paused={false}
                stage
                fidget
              />
            </div>
          </div>
          <GoldenCompanion frogRef={frogRef} />
        </div>
      </div>
    </div>
  );

  const stageBackground = roomStage ? (
    <RoomScene
      metrics={room}
      className="absolute inset-x-0 top-0"
      style={{ height: room.sheetTop + 40 }}
    />
  ) : (
    <div className="absolute inset-x-0 top-0 h-[calc(440px+env(safe-area-inset-top))] md:h-[600px]">
      <BackgroundCrossfade id={stageBackgroundId} images={stageImages} />
    </div>
  );

  return (
    <main style={SHEET_LINE_STYLE} className={cn('relative min-h-[100dvh] md:min-h-[calc(100vh-4rem)] flex flex-col overflow-x-clip', SHEET_LINE)}>
      <div className="relative z-10 flex flex-1 flex-col w-full min-h-[100dvh] md:min-h-[calc(100vh-4rem)] mx-auto px-4 md:px-6 max-w-3xl">
        <section data-fly-sheet className="relative z-10 flex flex-col flex-1 px-4 -mx-4 md:-mx-6 md:px-6">
          <GiftModeProvider to={section === 'shop' ? searchParams.get('giftTo') : null}>
          <WardrobePageContent
            section={section}
            defaultTab={defaultTab}
            focusItemId={focusItemId}
            focusItemKind={focusItemKind}
            stage={section === 'shop' ? undefined : stage}
            stageBackground={stageBackground}
            stageStickyTop={roomStage ? stageStickyTop : undefined}
            department={roomConcept ? departmentSlots : undefined}
            onClose={() => router.push('/')}
          />
          <FurniturePurchaseSheet
            furniture={furniture}
            item={furnitureTarget}
            balance={balance ?? 0}
            isGuest={!user}
            frogIndices={previewIndices}
            onSelect={setFurnitureTarget}
            onClose={() => setFurnitureTarget(null)}
          />
          </GiftModeProvider>
        </section>
      </div>
    </main>
  );
}

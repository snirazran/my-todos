const GIFT_RIVE_FALLBACKS: Record<string, number> = {
  gift_box_1: 0,
  gift_box_rare: 1,
  gift_box_legendary: 2,
};

export function giftRiveIndexFor(catalog: Record<string, unknown>, giftId: string | undefined) {
  const item = giftId ? (catalog[giftId] as { riveIndex?: unknown } | undefined) : undefined;
  return typeof item?.riveIndex === 'number' ? item.riveIndex : (GIFT_RIVE_FALLBACKS[giftId ?? ''] ?? 0);
}

import rawCatalog from '../../../public/room/catalog.json';

export const ROOM_ASSET_BASE = '/room';
export const ROOM_ASSET_VERSION = '61214001';

export const ROOM_SPOTS = [
  'wallpaper',
  'window',
  'wall-decor',
  'door',
  'dresser',
  'lamp',
  'floor-item',
  'bed',
] as const;

export type RoomSpot = (typeof ROOM_SPOTS)[number];
export type RoomBasic = 'floor' | 'doormat';

export type RoomItemChoice = { theme: string; colour?: string };
export type RoomBasicChoice = { colour: string };

export type RoomLook = Record<RoomSpot, RoomItemChoice> &
  Record<RoomBasic, RoomBasicChoice>;

type CatalogItem = {
  viewModelProperty: string;
  image: string;
  colours?: Record<string, string>;
};

type CatalogTheme = {
  id: string;
  name: string;
  free: boolean;
  items: Record<string, CatalogItem>;
};

type CatalogBasic = {
  viewModelProperty: string;
  colours: Record<string, string>;
};

type Catalog = {
  themes: CatalogTheme[];
  basics: Record<RoomBasic, CatalogBasic>;
  palettes: { items: Record<string, string>; floors: Record<string, string> };
};

export const ROOM_CATALOG = rawCatalog as unknown as Catalog;

export const ROOM_DEFAULT_COLOUR = 'default';

export const themeById = (id: string) =>
  ROOM_CATALOG.themes.find((theme) => theme.id === id) ?? null;

export const ROOM_DEFAULT_THEME =
  (ROOM_CATALOG.themes.find((theme) => theme.free) ?? ROOM_CATALOG.themes[0]).id;

export const DEFAULT_ROOM_LOOK: RoomLook = {
  wallpaper: { theme: ROOM_DEFAULT_THEME },
  window: { theme: ROOM_DEFAULT_THEME },
  'wall-decor': { theme: ROOM_DEFAULT_THEME },
  door: { theme: ROOM_DEFAULT_THEME },
  dresser: { theme: ROOM_DEFAULT_THEME },
  lamp: { theme: ROOM_DEFAULT_THEME },
  'floor-item': { theme: ROOM_DEFAULT_THEME },
  bed: { theme: ROOM_DEFAULT_THEME },
  floor: { colour: ROOM_DEFAULT_COLOUR },
  doormat: { colour: ROOM_DEFAULT_COLOUR },
};

export const roomAssetUrl = (path: string) =>
  `${ROOM_ASSET_BASE}/${path}?v=${ROOM_ASSET_VERSION}`;

export function normalizeRoomLook(input: unknown): RoomLook {
  const source = (input && typeof input === 'object' ? input : {}) as Record<
    string,
    { theme?: unknown; colour?: unknown } | undefined
  >;
  const look = { ...DEFAULT_ROOM_LOOK };

  ROOM_SPOTS.forEach((spot) => {
    const choice = source[spot];
    const theme = typeof choice?.theme === 'string' ? themeById(choice.theme) : null;
    const item = theme?.items[spot];
    if (!theme || !item) return;
    const colour =
      typeof choice?.colour === 'string' &&
      choice.colour !== ROOM_DEFAULT_COLOUR &&
      item.colours?.[choice.colour]
        ? choice.colour
        : undefined;
    look[spot] = colour ? { theme: theme.id, colour } : { theme: theme.id };
  });

  (['floor', 'doormat'] as const).forEach((basic) => {
    const colour = source[basic]?.colour;
    if (typeof colour === 'string' && ROOM_CATALOG.basics[basic].colours[colour]) {
      look[basic] = { colour };
    }
  });

  return look;
}

export function isDefaultRoomLook(look: RoomLook) {
  return (
    ROOM_SPOTS.every(
      (spot) => look[spot].theme === ROOM_DEFAULT_THEME && !look[spot].colour,
    ) &&
    look.floor.colour === ROOM_DEFAULT_COLOUR &&
    look.doormat.colour === ROOM_DEFAULT_COLOUR
  );
}

const RIVE_ROOM_THEMES: ReadonlySet<string> = new Set([
  'rainy-day',
  'seashell-cove',
  'wizard-school',
  'stargazer',
  'neonpunk',
]);

export function roomBaseTheme(look: RoomLook) {
  const counts: Record<string, number> = {};
  let best = RIVE_ROOM_THEMES.has(look.wallpaper.theme)
    ? look.wallpaper.theme
    : ROOM_DEFAULT_THEME;
  ROOM_SPOTS.forEach((spot) => {
    const theme = look[spot].theme;
    if (!RIVE_ROOM_THEMES.has(theme)) return;
    counts[theme] = (counts[theme] ?? 0) + 1;
    if (counts[theme] > (counts[best] ?? 0)) best = theme;
  });
  return themeById(best) ?? themeById(ROOM_DEFAULT_THEME)!;
}

export function roomInstanceName(themeName: string, instanceNames: string[]) {
  return (
    instanceNames.find((name) => name === themeName) ??
    instanceNames.find((name) => name.indexOf(themeName) === 0) ??
    null
  );
}

export type RoomImageSource = {
  property: string;
  url: string;
  embedded: boolean;
};

export function roomImageSources(
  look: RoomLook,
  baseThemeId: string,
): RoomImageSource[] {
  const sources: RoomImageSource[] = [];

  const pushItem = (themeId: string, itemId: string, colour?: string) => {
    const item = (themeById(themeId) ?? themeById(ROOM_DEFAULT_THEME)!).items[itemId];
    if (!item) return;
    const coloured = colour ? item.colours?.[colour] : undefined;
    sources.push({
      property: item.viewModelProperty,
      url: roomAssetUrl(coloured ?? item.image),
      embedded: !coloured && themeId === baseThemeId,
    });
  };

  ROOM_SPOTS.forEach((spot) => {
    pushItem(look[spot].theme, spot, look[spot].colour);
  });
  pushItem(look.window.theme, 'window-sky-day');
  pushItem(look.window.theme, 'window-sky-night');

  (['floor', 'doormat'] as const).forEach((basic) => {
    const entry = ROOM_CATALOG.basics[basic];
    const colour = entry.colours[look[basic].colour]
      ? look[basic].colour
      : ROOM_DEFAULT_COLOUR;
    sources.push({
      property: entry.viewModelProperty,
      url: roomAssetUrl(entry.colours[colour]),
      embedded: colour === ROOM_DEFAULT_COLOUR,
    });
  });

  return sources;
}

export function roomWallpaperUrl(look: RoomLook) {
  const theme = themeById(look.wallpaper.theme) ?? themeById(ROOM_DEFAULT_THEME)!;
  return roomAssetUrl(theme.items.wallpaper.image);
}

export function roomFloorUrl(look: RoomLook) {
  const colours = ROOM_CATALOG.basics.floor.colours;
  return roomAssetUrl(colours[look.floor.colour] ?? colours[ROOM_DEFAULT_COLOUR]);
}

export function roomPosterUrl(look: RoomLook, night: boolean) {
  if (!isDefaultRoomLook(look)) return null;
  return roomAssetUrl(
    `posters/${ROOM_DEFAULT_THEME}${night ? '-night' : ''}.webp`,
  );
}

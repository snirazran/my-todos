export const ROOM_WIDTH = 2400;
export const ROOM_HEIGHT = 1600;

export const ROOM_FROG_CENTER_X = 1203;
export const ROOM_FROG_ART_BOTTOM = 899;
export const TRAIN_FROG_ART_BOTTOM = 979;
export const ROOM_FROG_ART_WIDTH = 334;

export const ROOM_LAMP_BOX = { left: 1060, top: 210, width: 280, height: 200 };

export const ROOM_PHONE_SPAN = 1050;

export const ROOM_FLOOR_TOP = 720;
export const ROOM_FLOOR_HEIGHT = 880;
export const ROOM_FLOOR_EDGE_TOP = 960;
export const ROOM_FLOOR_IMAGE_WIDTH = 2400;
export const ROOM_WALLPAPER_TILE_WIDTH = 1021.5;
export const ROOM_WALLPAPER_TILE_HEIGHT = 1024;
export const ROOM_NIGHT_TINTS = {
  lampOn: { wall: 'rgb(184 192 223)', floor: 'rgb(255 255 255)' },
  lampOff: { wall: 'rgb(106 120 163)', floor: 'rgb(151 163 200)' },
} as const;

const FROG_ARTBOARD_WIDTH = 128;
const FROG_ARTBOARD_HEIGHT = 144;
const FROG_ART_WIDTH = 93;
const FROG_ART_TOP = 66.4;
const FROG_ART_BOTTOM = 117.75;
const FROG_BASE_WIDTH = 240;

const WIDE_MIN_WIDTH = 768;
const WIDE_SCALE = 0.46;
const WIDE_HEADER_HEIGHT = 64;
const PHONE_MIN_WIDTH = 320;
const BUBBLE_GAP = 6;

const ROOM_BED_BOTTOM = 1050;
const ROOM_ENERGY_BAR_HEIGHT = 36;
const ROOM_ENERGY_BAR_GAP = 8;
const ENERGY_BAR_ROOM = ROOM_ENERGY_BAR_HEIGHT + ROOM_ENERGY_BAR_GAP + 2;

const WIDE_CROP = 70;

export const SHEET_LINE_GAP = 8;

export type RoomMetrics = {
  wide: boolean;
  sides: boolean;
  scale: number;
  top: number;
  sheetTop: number;
  frogWidth: number;
  frogHeight: number;
  frogTop: number;
  frogArtTop: number;
  frogScale: number;
  bubbleTop: number;
};

export function roomFrogBox(
  scale: number,
  top: number,
  artBottom: number = ROOM_FROG_ART_BOTTOM,
) {
  const frogWidth = Math.round(
    (FROG_ARTBOARD_WIDTH * ROOM_FROG_ART_WIDTH * scale) / FROG_ART_WIDTH,
  );
  const frogHeight = Math.round(
    (frogWidth * FROG_ARTBOARD_HEIGHT) / FROG_ARTBOARD_WIDTH,
  );
  const frogTop =
    top +
    artBottom * scale -
    (FROG_ART_BOTTOM / FROG_ARTBOARD_HEIGHT) * frogHeight;
  return {
    frogWidth,
    frogHeight,
    frogTop: Math.round(frogTop),
    frogArtTop: Math.round(
      frogTop + (FROG_ART_TOP / FROG_ARTBOARD_HEIGHT) * frogHeight,
    ),
  };
}

export function withFrogArtBottom(metrics: RoomMetrics, artBottom: number): RoomMetrics {
  return { ...metrics, ...roomFrogBox(metrics.scale, metrics.top, artBottom) };
}

export function roomMetrics(viewportWidth: number): RoomMetrics {
  const wide = viewportWidth >= WIDE_MIN_WIDTH;
  const scale = wide
    ? WIDE_SCALE
    : Math.max(PHONE_MIN_WIDTH, viewportWidth) / ROOM_PHONE_SPAN;
  const top = wide ? WIDE_HEADER_HEIGHT - WIDE_CROP * scale : 0;
  const { frogWidth, frogHeight, frogTop, frogArtTop } = roomFrogBox(scale, top);

  return {
    wide,
    sides: viewportWidth > ROOM_WIDTH * scale,
    scale,
    top,
    sheetTop: Math.round(top + ROOM_BED_BOTTOM * scale + ENERGY_BAR_ROOM),
    frogWidth,
    frogHeight,
    frogTop,
    frogArtTop,
    frogScale: frogWidth / FROG_BASE_WIDTH,
    bubbleTop: Math.round(
      (FROG_ART_TOP / FROG_ARTBOARD_HEIGHT) * frogHeight - BUBBLE_GAP,
    ),
  };
}

export function roomWideMetrics(): RoomMetrics {
  return { ...roomMetrics(WIDE_MIN_WIDTH), sides: true };
}

export function roomPhoneCss() {
  const length = (units: number) =>
    `calc(max(${PHONE_MIN_WIDTH}px, 100vw) * ${units / ROOM_PHONE_SPAN})`;
  return {
    length,
    top: 0,
    sheetTop: `calc(${length(ROOM_BED_BOTTOM)} + ${ENERGY_BAR_ROOM}px)`,
    frogWidth: length((FROG_ARTBOARD_WIDTH * ROOM_FROG_ART_WIDTH) / FROG_ART_WIDTH),
  };
}

const BANNER_CROP_TOP = 140;
const BANNER_SHEET_Y = ROOM_BED_BOTTOM + 36;
const BANNER_MAX_SCALE = 0.42;
const BANNER_CENTER_X = 1310;
const BANNER_GUEST = { centerX: 1668, artBottom: 948, size: 0.72 };

export function roomBannerMetrics(width: number, sheetOverlap: number) {
  const scale = Math.min(Math.max(PHONE_MIN_WIDTH, width) / ROOM_PHONE_SPAN, BANNER_MAX_SCALE);
  const top = -BANNER_CROP_TOP * scale;
  const frog = roomFrogBox(scale, top);
  const height = Math.round((BANNER_SHEET_Y - BANNER_CROP_TOP) * scale + sheetOverlap);
  const metrics: RoomMetrics = {
    wide: false,
    sides: false,
    scale,
    top,
    sheetTop: height - sheetOverlap,
    ...frog,
    frogScale: frog.frogWidth / FROG_BASE_WIDTH,
    bubbleTop: 0,
  };
  const guestCenter = width / 2 + (BANNER_GUEST.centerX - BANNER_CENTER_X) * scale;
  const guestWidth = Math.round(frog.frogWidth * BANNER_GUEST.size);
  const guestHeight = Math.round(frog.frogHeight * BANNER_GUEST.size);
  const guest = {
    left: Math.round(guestCenter - guestWidth / 2),
    top: Math.round(
      top + BANNER_GUEST.artBottom * scale - (FROG_ART_BOTTOM / FROG_ARTBOARD_HEIGHT) * guestHeight,
    ),
    width: guestWidth,
    height: guestHeight,
    floor: Math.round((FROG_ART_BOTTOM / FROG_ARTBOARD_HEIGHT) * guestHeight),
  };
  const frogCenter = width / 2 + (ROOM_FROG_CENTER_X - BANNER_CENTER_X) * scale;
  return {
    metrics,
    height,
    centerX: BANNER_CENTER_X,
    frogLeft: Math.round(frogCenter - frog.frogWidth / 2),
    guest,
  };
}

export function roomSafeTop({ wide, top }: Pick<RoomMetrics, 'wide' | 'top'>) {
  return wide
    ? 'env(safe-area-inset-top)'
    : `min(env(safe-area-inset-top), ${Math.max(0, -top)}px)`;
}

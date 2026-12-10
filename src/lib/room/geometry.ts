export const ROOM_WIDTH = 2400;
export const ROOM_HEIGHT = 1600;

export const ROOM_FROG_CENTER_X = 1203;
export const ROOM_FROG_ART_BOTTOM = 979;
export const ROOM_FROG_ART_WIDTH = 334;

export const ROOM_LAMP_BOX = { left: 1060, top: 200, width: 280, height: 220 };

export const ROOM_SHEET_Y = 1204;
export const ROOM_PHONE_SPAN = 1050;

export const ROOM_FLOOR_TOP = 720;
export const ROOM_FLOOR_HEIGHT = 880;
export const ROOM_FLOOR_IMAGE_WIDTH = 2400;
export const ROOM_WALLPAPER_TILE_WIDTH = 1021.5;
export const ROOM_WALLPAPER_TILE_HEIGHT = 1024;
export const ROOM_NIGHT_TINT = 'rgb(110 121 149)';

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

export type RoomPlacement = 'home' | 'closet';

type RoomFraming = { crop: number; sheetY: number };

const FRAMING: Record<RoomPlacement, { phone: RoomFraming; wide: RoomFraming }> = {
  home: {
    phone: { crop: 0, sheetY: ROOM_SHEET_Y },
    wide: { crop: 150, sheetY: ROOM_SHEET_Y },
  },
  closet: {
    phone: { crop: 190, sheetY: ROOM_SHEET_Y },
    wide: { crop: 230, sheetY: 1340 },
  },
};

export type RoomMetrics = {
  placement: RoomPlacement;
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

export function roomFrogBox(scale: number, top: number) {
  const frogWidth = Math.round(
    (FROG_ARTBOARD_WIDTH * ROOM_FROG_ART_WIDTH * scale) / FROG_ART_WIDTH,
  );
  const frogHeight = Math.round(
    (frogWidth * FROG_ARTBOARD_HEIGHT) / FROG_ARTBOARD_WIDTH,
  );
  const frogTop =
    top +
    ROOM_FROG_ART_BOTTOM * scale -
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

export function roomMetrics(
  viewportWidth: number,
  placement: RoomPlacement,
): RoomMetrics {
  const wide = viewportWidth >= WIDE_MIN_WIDTH;
  const scale = wide
    ? WIDE_SCALE
    : Math.max(PHONE_MIN_WIDTH, viewportWidth) / ROOM_PHONE_SPAN;
  const { crop, sheetY } = wide ? FRAMING[placement].wide : FRAMING[placement].phone;
  const top = (wide ? WIDE_HEADER_HEIGHT : 0) - crop * scale;
  const { frogWidth, frogHeight, frogTop, frogArtTop } = roomFrogBox(scale, top);

  return {
    placement,
    wide,
    sides: viewportWidth > ROOM_WIDTH * scale,
    scale,
    top,
    sheetTop: Math.round(top + sheetY * scale),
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

export function roomWideMetrics(placement: RoomPlacement): RoomMetrics {
  return { ...roomMetrics(WIDE_MIN_WIDTH, placement), sides: true };
}

export function roomPhoneCss(placement: RoomPlacement) {
  const { crop, sheetY } = FRAMING[placement].phone;
  const length = (units: number) =>
    `calc(max(${PHONE_MIN_WIDTH}px, 100vw) * ${units / ROOM_PHONE_SPAN})`;
  return {
    length,
    top: length(-crop),
    sheetTop: length(sheetY - crop),
  };
}

const BANNER_CROP_TOP = 220;
const BANNER_SHEET_Y = 1060;
const BANNER_MAX_SCALE = 0.42;

export function roomBannerMetrics(width: number, sheetOverlap: number) {
  const scale = Math.min(Math.max(PHONE_MIN_WIDTH, width) / ROOM_PHONE_SPAN, BANNER_MAX_SCALE);
  const top = -BANNER_CROP_TOP * scale;
  const frog = roomFrogBox(scale, top);
  const height = Math.round((BANNER_SHEET_Y - BANNER_CROP_TOP) * scale + sheetOverlap);
  const metrics: RoomMetrics = {
    placement: 'closet',
    wide: false,
    sides: false,
    scale,
    top,
    sheetTop: height - sheetOverlap,
    ...frog,
    frogScale: frog.frogWidth / FROG_BASE_WIDTH,
    bubbleTop: 0,
  };
  return { metrics, height, frogLeft: Math.round(width / 2 - frog.frogWidth / 2) };
}

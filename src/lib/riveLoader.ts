import { EventType, RiveFile, RuntimeLoader } from '@rive-app/react-canvas-lite';
import { beginFrogFile, frogAssetLoader, frogFileParsed, warmLastOutfit } from './frogArt';
import { FROG_RIVE_ASSET_URL } from './frogRiveUrl';
import { roomBaseTheme } from './room/catalog';
import { beginRoomFile, ensureRoomTheme, roomAssetLoader } from './room/roomArt';
import { hydrateRoomLook, useRoomStore } from './room/roomStore';
import { RIVE_WASM_VERSION } from './riveWasmVersion';

if (typeof window !== 'undefined') {
  RuntimeLoader.setWasmUrl(`/rive.wasm?v=${RIVE_WASM_VERSION}`);
  RuntimeLoader.setWasmFallbackUrl(`/rive_fallback.wasm?v=${RIVE_WASM_VERSION}`);
}

export const warmRiveRuntime = () => {
  if (typeof window === 'undefined') return;
  RuntimeLoader.awaitInstance().catch(() => {});
};

export const urlCache = new Map<string, string>();

// Bump when fly_idle.riv is re-exported. Rive assets are converted to Blob
// URLs and retained in memory, so a content version prevents an older export
// from surviving browser/CDN caches.
export const FLY_RIVE_ASSET_URL = '/fly_idle.riv?v=60715002';
// One export holds every fly pack, as artboards Bundle4 … Bundle9. The lower
// artboards are loose-fly art the shop does not use.
export const STORE_BUNDLE_RIVE_URL = '/store_bundle.riv?v=61227001';
const STORE_BUNDLE_ARTBOARD_OFFSET = 3;
export const storeBundleArtboard = (bundle: number) =>
  `Bundle${bundle + STORE_BUNDLE_ARTBOARD_OFFSET}`;

let storeBundleFile: RiveFile | null = null;
let storeBundleLoad: Promise<RiveFile | null> | null = null;
let storeBundleBytes: Promise<ArrayBuffer> | null = null;

/** Network half of the fly-pack load. Safe to fire while a sheet is animating:
 *  it only fills the HTTP cache, none of it runs on the main thread. */
export const prefetchStoreBundleBytes = (): Promise<ArrayBuffer> => {
  storeBundleBytes ??= fetch(STORE_BUNDLE_RIVE_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`Failed to load ${STORE_BUNDLE_RIVE_URL}`);
      return res.arrayBuffer();
    })
    .catch((err) => {
      storeBundleBytes = null;
      throw err;
    });
  return storeBundleBytes;
};

/**
 * The fly-pack artwork, parsed exactly once for the whole app.
 *
 * Handing each card a `src` makes every card decode the same multi-hundred-KB
 * export (images and all) on its own, six times over, right as the shop sheet
 * is animating in — which is what the sheet's opening stutter was. One shared
 * RiveFile means one parse; the cards only pay for their own artboard. Parsing
 * does block the main thread, so callers should hold this until the sheet has
 * finished animating and prefetch the bytes in the meantime.
 *
 * The extra getInstance() below is a permanent reference: RiveFile releases
 * itself once its ref count hits zero, so without it the file would be freed
 * the moment the sheet closes and re-parsed on the next open.
 */
export const preloadStoreBundleFile = (): Promise<RiveFile | null> => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (storeBundleFile) return Promise.resolve(storeBundleFile);
  storeBundleLoad ??= prefetchStoreBundleBytes()
    .then(
      (buffer) =>
        new Promise<RiveFile | null>((resolve) => {
          const file = new RiveFile({ buffer });
          file.on(EventType.Load, () => {
            file.getInstance();
            storeBundleFile = file;
            resolve(file);
          });
          file.on(EventType.LoadError, () => {
            storeBundleLoad = null;
            resolve(null);
          });
          void file.init();
        }),
    )
    .catch((err) => {
      console.error(err);
      storeBundleLoad = null;
      return null;
    });
  return storeBundleLoad;
};

export const getStoreBundleFile = () => storeBundleFile;

let frogFile: RiveFile | null = null;
let frogFileLoad: Promise<RiveFile | null> | null = null;

export const preloadFrogFile = (): Promise<RiveFile | null> => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (frogFile) return Promise.resolve(frogFile);
  if (!frogFileLoad) warmLastOutfit();
  frogFileLoad ??= preloadRiveAsset(FROG_RIVE_ASSET_URL)
    .then((url) => {
      beginFrogFile();
      const file = new RiveFile({ src: url, assetLoader: frogAssetLoader });
      return file.init().then(() => {
        file.getInstance();
        frogFileParsed();
        frogFile = file;
        return file;
      });
    })
    .catch((err) => {
      console.error(err);
      frogFileLoad = null;
      return null;
    });
  return frogFileLoad;
};

export const getFrogFile = () => frogFile;

export const GIFT_RIVE_ASSET_URL = '/idle_gift.riv?v=61227001';

let giftFile: RiveFile | null = null;
let giftFileLoad: Promise<RiveFile | null> | null = null;

export const preloadGiftFile = (): Promise<RiveFile | null> => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (giftFile) return Promise.resolve(giftFile);
  giftFileLoad ??= preloadRiveAsset(GIFT_RIVE_ASSET_URL)
    .then((url) => {
      const file = new RiveFile({ src: url });
      return file.init().then(() => {
        file.getInstance();
        giftFile = file;
        return file;
      });
    })
    .catch((err) => {
      console.error(err);
      giftFileLoad = null;
      return null;
    });
  return giftFileLoad;
};

export const getGiftFile = () => giftFile;

export const MERCHANT_RIVE_ASSET_URL = '/merchant_frog_idle.riv?v=61225001';

let merchantFile: RiveFile | null = null;
let merchantFileLoad: Promise<RiveFile | null> | null = null;

export const preloadMerchantFile = (): Promise<RiveFile | null> => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (merchantFile) return Promise.resolve(merchantFile);
  merchantFileLoad ??= preloadRiveAsset(MERCHANT_RIVE_ASSET_URL)
    .then((url) => {
      const file = new RiveFile({ src: url });
      return file.init().then(() => {
        file.getInstance();
        merchantFile = file;
        return file;
      });
    })
    .catch((err) => {
      console.error(err);
      merchantFileLoad = null;
      return null;
    });
  return merchantFileLoad;
};

export const getMerchantFile = () => merchantFile;

export const ROOM_RIVE_ASSET_URL = '/room/frogress_room.riv?v=70102001';

let roomFile: RiveFile | null = null;
let roomFileLoad: Promise<RiveFile | null> | null = null;

export const preloadRoomFile = (): Promise<RiveFile | null> => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (roomFile) return Promise.resolve(roomFile);
  roomFileLoad ??= preloadRiveAsset(ROOM_RIVE_ASSET_URL)
    .then((url) => {
      beginRoomFile();
      const file = new RiveFile({ src: url, assetLoader: roomAssetLoader });
      return file.init().then(async () => {
        file.getInstance();
        hydrateRoomLook();
        await ensureRoomTheme(roomBaseTheme(useRoomStore.getState().look).id);
        roomFile = file;
        return file;
      });
    })
    .catch((err) => {
      console.error(err);
      roomFileLoad = null;
      return null;
    });
  return roomFileLoad;
};

export const getRoomFile = () => roomFile;

export const TRAIN_JOURNEY_RIVE_URL = '/journeys/train.riv?v=61206001';

let trainJourneyFile: RiveFile | null = null;
let trainJourneyFileLoad: Promise<RiveFile | null> | null = null;

const TRAIN_SEAM_MASK_URL = '/journeys/train-seam-mask.png?v=61206002';

let trainSeamMask: Promise<HTMLImageElement | null> | null = null;

export const loadTrainSeamMask = (): Promise<HTMLImageElement | null> => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  trainSeamMask ??= new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      trainSeamMask = null;
      resolve(null);
    };
    image.src = TRAIN_SEAM_MASK_URL;
  });
  return trainSeamMask;
};

export const preloadTrainJourneyFile = (): Promise<RiveFile | null> => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  void loadTrainSeamMask();
  if (trainJourneyFile) return Promise.resolve(trainJourneyFile);
  trainJourneyFileLoad ??= preloadRiveAsset(TRAIN_JOURNEY_RIVE_URL)
    .then((url) => {
      const file = new RiveFile({ src: url });
      return file.init().then(() => {
        file.getInstance();
        trainJourneyFile = file;
        return file;
      });
    })
    .catch((err) => {
      console.error(err);
      trainJourneyFileLoad = null;
      return null;
    });
  return trainJourneyFileLoad;
};

export const getTrainJourneyFile = () => trainJourneyFile;

export const riveDevicePixelRatio = (cap = 2) => {
  if (typeof window === 'undefined') return 1;
  return Math.min(window.devicePixelRatio || 1, cap);
};
const promiseCache = new Map<string, Promise<string>>();

export const getRiveBlobUrl = (assetPath: string): string | undefined => {
  if (typeof window === 'undefined') return undefined;
  return urlCache.get(assetPath);
};

export const preloadRiveAsset = (assetPath: string): Promise<string> => {
  if (typeof window === 'undefined') return Promise.resolve(assetPath);
  if (urlCache.has(assetPath)) return Promise.resolve(urlCache.get(assetPath)!);
  if (promiseCache.has(assetPath)) return promiseCache.get(assetPath)!;

  const p = fetch(assetPath)
    .then((res) => {
      if (!res.ok) throw new Error(`Failed to load ${assetPath}`);
      return res.blob();
    })
    .then((blob) => {
      const url = URL.createObjectURL(blob);
      urlCache.set(assetPath, url);
      return url;
    })
    .catch((err) => {
      console.error(err);
      // A transient fetch failure must not prevent later preload attempts.
      promiseCache.delete(assetPath);
      return assetPath;
    });

  promiseCache.set(assetPath, p);
  return p;
};

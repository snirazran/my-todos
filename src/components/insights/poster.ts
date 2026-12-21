import { Capacitor, registerPlugin } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { count, duration, period } from '@/lib/insights/patterns';

import { scenery } from './scenery';
import type { RecapArt } from '@/lib/insights/rotation';

type PosterStats = {
  from: string; to: string; completed: number; activeDays: number; focusSeconds: number; name: string; punchline: string;
};
const cache = registerPlugin<{ save(options: { png: string }): Promise<{ uri: string }> }>('RecapCache');

// Render a public-only composition. Never screenshot the personal review.
export async function poster(stats: PosterStats, square: boolean, art: RecapArt) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = 1080;
  const h = canvas.height = square ? 1080 : 1920;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Canvas unavailable');
  const frog = new Image();
  frog.src = art.src;
  const layers = scenery(art);
  const back = new Image(), front = new Image();
  back.src = layers.back;
  front.src = layers.front;
  const type = getComputedStyle(document.body);
  const display = type.getPropertyValue('--font-display').trim() || 'sans-serif';
  const sans = type.getPropertyValue('--font-sans').trim() || 'sans-serif';
  await Promise.all([frog.decode(), back.decode(), front.decode(), document.fonts.load('400 100px ' + display), document.fonts.load('700 44px ' + sans)]);
  const { ink, accent } = art;
  const gradient = c.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, art.top);
  gradient.addColorStop(1, art.bottom);
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  const mid = square ? 551 : 956;
  const band = square ? 442 : 722;
  c.drawImage(back, 0, mid - band / 2, w, band);
  const size = square ? 560 : 904;
  const scale = Math.min(size / frog.naturalWidth, size * .725 / frog.naturalHeight);
  const fw = frog.naturalWidth * scale, fh = frog.naturalHeight * scale;
  c.drawImage(frog, (w - fw) / 2, mid - fh / 2, fw, fh);
  c.drawImage(front, 0, mid - band / 2, w, band);

  // A seven-stamp signature represents the total, without revealing which
  // days the person was active. Leave the story footer clear for social UI.
  for (let i = 0; i < 7; i++) {
    c.save();
    c.translate(540 + (i - 3) * (square ? 64 : 78), square ? 1014 : 1660);
    c.scale(square ? 1 : 1.4, square ? 1 : 1.4);
    c.fillStyle = accent;
    if (i < stats.activeDays) {
      c.fill(new Path2D('M0 -23 Q4 -5 22 0 Q4 5 0 23 Q-4 5 -22 0 Q-4 -5 0 -23'));
    } else {
      c.globalAlpha = .42;
      c.beginPath();
      c.arc(0, 0, 7, 0, 2 * Math.PI);
      c.fill();
    }
    c.restore();
  }
  function text(value: string, y: number, px: number, color: string = ink, bold = false) {
    c!.font = bold ? '700 ' + px + 'px ' + sans : '400 ' + px + 'px ' + display;
    c!.fillStyle = color;
    c!.textAlign = 'center';
    c!.fillText(value, w / 2, y, 944);
  }
  text('Frogress   /   ' + period(stats.from, stats.to), square ? 86 : 206, 44, ink, true);
  text(stats.name, square ? 234 : 420, square ? 137 : 168, accent);
  text(stats.punchline, square ? 305 : 538, square ? 52 : 64, ink, true);
  text(stats.completed ? count(stats.completed, 'task') + ' done' : duration(stats.focusSeconds) + ' in focus',
    square ? 875 : 1460, square ? 102 : 125);
  const detail = [count(stats.activeDays, 'active day')];
  if (stats.focusSeconds && stats.completed) detail.push(duration(stats.focusSeconds) + ' of focus');
  text(detail.join('   ·   '), square ? 948 : 1554, 49, accent, true);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG unavailable')), 'image/png'),
  );
  return new File([blob], 'Frogress-' + stats.from + '.png', { type: 'image/png' });
}

function nativeCache() {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('RecapCache');
}

export function canShare(file: File) {
  return nativeCache() || !!(typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }));
}

export async function sharePoster(file: File) {
  if (nativeCache()) {
    const png = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    const { uri } = await cache.save({ png });
    await Share.share({ files: [uri], dialogTitle: 'Share your week' });
  } else {
    await navigator.share({ files: [file] });
  }
}

import { ImageResponse } from 'next/og';

export const alt = 'Thorn Hop, the daily frog game';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function FlyCatchOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 76px',
          color: 'white',
          background:
            'radial-gradient(circle at 82% 18%, rgba(167,243,106,.28), transparent 28%), linear-gradient(135deg, #153f27, #07170f 58%, #041009)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ color: '#a7f36a', fontSize: 34, fontWeight: 900, letterSpacing: 3 }}>
            FROGRESS
          </div>
          <div style={{ display: 'flex', border: '2px solid rgba(167,243,106,.35)', borderRadius: 999, padding: '12px 22px', fontSize: 22, fontWeight: 800 }}>
            NEW THORNS EVERY DAY
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 104, lineHeight: 0.92, fontWeight: 1000, letterSpacing: -5 }}>
            THORN HOP
          </div>
          <div style={{ marginTop: 24, color: '#dfffd0', fontSize: 42, fontWeight: 800 }}>
            Hop from tree to tree. Don’t touch the thorns.
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 25, fontWeight: 700, color: 'rgba(255,255,255,.72)' }}>
          <span style={{ color: '#67e8f9' }}>TREE +1</span>
          <span>·</span>
          <span style={{ color: '#fda4af' }}>FLY +1</span>
          <span>·</span>
          <span style={{ color: '#fde047' }}>GOLD FLY +3</span>
          <span>·</span>
          <span style={{ color: '#a7f36a' }}>CAN YOU TOP THE BOARD?</span>
        </div>
      </div>
    ),
    size,
  );
}

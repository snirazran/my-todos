import { dailyStickers } from '@/lib/friends/gifts';

export const dynamic = 'force-dynamic';

// This read-only selection is shared by everyone. Sending goes through the
// authenticated gift route which independently checks today's set and Plus.
export function GET() {
  return Response.json(dailyStickers(), { headers: { 'Cache-Control': 'no-store' } });
}

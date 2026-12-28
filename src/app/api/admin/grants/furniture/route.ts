import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { isTradeableFurniture } from '@/lib/room/furniture';
import { getFurnitureCatalog } from '@/lib/room/furnitureServer';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    const catalog = await getFurnitureCatalog();
    return NextResponse.json(
      { items: catalog.filter(isTradeableFurniture) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Request failed';
    return NextResponse.json(
      { error: message },
      { status: message.startsWith('Forbidden') ? 403 : 401 },
    );
  }
}

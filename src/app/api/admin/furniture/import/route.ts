import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUserId } from '@/lib/adminAuth';
import connectMongo from '@/lib/mongoose';
import FurnitureItemModel from '@/lib/models/FurnitureItem';
import UserModel from '@/lib/models/User';
import { csvToFurniture, furnitureToCsv } from '@/lib/room/furnitureCsv';
import { getFurnitureCatalog, invalidateFurnitureCache } from '@/lib/room/furnitureServer';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

const authError = (error: unknown) => {
  const message = error instanceof Error ? error.message : '';
  return message.includes('Unauthorized') || message.includes('Forbidden') || message.includes('Unauthenticated');
};

export async function GET() {
  try {
    await requireAdminUserId();
    const items = await getFurnitureCatalog();
    return new NextResponse(furnitureToCsv(items), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="CSV Furniture Frogress.csv"',
      },
    });
  } catch (error) {
    if (authError(error)) return json({ error: 'Unauthorized' }, 401);
    return json({ error: 'Export failed' }, 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdminUserId();
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) return json({ error: 'Missing CSV file' }, 400);

    const items = csvToFurniture(await file.text());

    await connectMongo();
    const existing = await FurnitureItemModel.find({}).select('id').lean();
    const keep = new Set(items.map((item) => item.id));
    const removedIds = existing.map((doc) => doc.id).filter((id) => !keep.has(id));

    await FurnitureItemModel.deleteMany({});
    await FurnitureItemModel.insertMany(items, { ordered: true });
    if (removedIds.length > 0) {
      await UserModel.updateMany(
        { 'room.owned': { $in: removedIds } },
        { $pull: { 'room.owned': { $in: removedIds } } },
      );
      await UserModel.updateMany(
        { 'room.unseen': { $in: removedIds } },
        { $pull: { 'room.unseen': { $in: removedIds } } },
      );
      const unset: Record<string, ''> = {};
      removedIds.forEach((id) => {
        unset[`room.inventory.${id}`] = '';
      });
      await UserModel.updateMany(
        { $or: removedIds.map((id) => ({ [`room.inventory.${id}`]: { $exists: true } })) },
        { $unset: unset },
      );
    }
    invalidateFurnitureCache();

    return json({
      ok: true,
      imported: items.length,
      removed: removedIds.length,
      everyday: items.filter((item) => item.collection === 'everyday').length,
      special: items.filter((item) => item.collection === 'special').length,
      free: items.filter((item) => item.priceFlies <= 0).length,
    });
  } catch (error) {
    if (authError(error)) return json({ error: 'Unauthorized' }, 401);
    return json({ error: error instanceof Error ? error.message : 'Import failed' }, 400);
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import { furnitureCounts } from '@/lib/room/furniture';
import type { UserRoom } from '@/lib/room/furnitureServer';

export const dynamic = 'force-dynamic';

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Row = {
  _id: unknown;
  name?: string;
  email?: string;
  friendCode?: string;
  isGuest?: boolean;
  createdAt?: Date;
  premiumUntil?: Date;
  room?: UserRoom;
  wardrobe?: {
    flies?: number;
    equipped?: Record<string, string | null>;
    inventory?: Record<string, number>;
  };
};

const FIELDS = 'name email friendCode isGuest createdAt premiumUntil wardrobe.flies';

function toPlayer(user: Row, now: number) {
  return {
    id: String(user._id),
    name: user.name ?? 'Unnamed',
    email: user.email ?? null,
    friendCode: user.friendCode ?? null,
    isGuest: !!user.isGuest,
    createdAt: user.createdAt ?? null,
    premiumUntil: user.premiumUntil ?? null,
    isPremium: user.premiumUntil
      ? new Date(user.premiumUntil).getTime() > now
      : false,
    flies: user.wardrobe?.flies ?? 0,
  };
}

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const id = req.nextUrl.searchParams.get('id')?.trim();
    if (id) {
      await connectMongo();
      const user = await UserModel.findById(id)
        .select(`${FIELDS} wardrobe.equipped wardrobe.inventory room.inventory room.owned room.look`)
        .lean<Row | null>();
      if (!user) {
        return NextResponse.json({ error: 'Player not found' }, { status: 404 });
      }
      return NextResponse.json(
        {
          user: {
            ...toPlayer(user, Date.now()),
            equipped: user.wardrobe?.equipped ?? {},
            inventory: user.wardrobe?.inventory ?? {},
            furniture: furnitureCounts(user.room),
            roomLook: user.room?.look ?? null,
          },
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const query = (req.nextUrl.searchParams.get('q') ?? '').trim();
    if (query.length < 2) {
      return NextResponse.json({ users: [] });
    }

    await connectMongo();
    const pattern = new RegExp(escapeRegex(query), 'i');
    const users = await UserModel.find({
      $or: [
        { _id: query },
        { name: pattern },
        { email: pattern },
        { friendCode: pattern },
      ],
    })
      .select(FIELDS)
      .sort({ createdAt: -1 })
      .limit(20)
      .lean<Row[]>();

    const now = Date.now();
    return NextResponse.json(
      { users: users.map((user) => toPlayer(user, now)) },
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

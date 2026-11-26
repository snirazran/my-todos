import { requireAuth } from '@/lib/auth';
import { isAdminEmail } from '@/lib/adminAuth';
import type { PrizePoolOptions } from '@/lib/skins/gifts';
import { ROOM_CONCEPT_FOR_EVERYONE } from './concept';

export const roomConceptFor = (email?: string | null) =>
  ROOM_CONCEPT_FOR_EVERYONE || isAdminEmail(email);

export const roomPrizeOptions = (concept: boolean): PrizePoolOptions =>
  concept ? { furniture: true, backgrounds: false } : {};

export async function roomConceptOfCaller() {
  try {
    const decoded = await requireAuth();
    return roomConceptFor(decoded.email);
  } catch {
    return ROOM_CONCEPT_FOR_EVERYONE;
  }
}

export class RoomConceptLockedError extends Error {}

export async function requireRoomConceptUserId() {
  const decoded = await requireAuth();
  if (!roomConceptFor(decoded.email)) throw new RoomConceptLockedError('Not available yet');
  return decoded.uid;
}

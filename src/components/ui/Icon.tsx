import type { FC, SVGProps } from 'react';

// Inline SVG icons (via @svgr/webpack). They ship inside the JS bundle, so
// there is no per-icon network request and no flash-in on first paint.
// Original multicolor artwork is preserved.
import AppleCalendar from '../../../public/icons/AppleCalendar.svg';
import AutoFill from '../../../public/icons/AutoFill.svg';
import BuddyUp from '../../../public/icons/BuddyUp.svg';
import Chat from '../../../public/icons/Chat.svg';
import Clock from '../../../public/icons/clock.svg';
import ClosetAlbum from '../../../public/icons/ClosetAlbum.svg';
import Furniture from '../../../public/icons/Furniture.svg';
import ClosetAll from '../../../public/icons/ClosetAll.svg';
import ClosetBackgrounds from '../../../public/icons/ClosetBackgrounds.svg';
import ClosetBody from '../../../public/icons/ClosetBody.svg';
import ClosetGifts from '../../../public/icons/ClosetGifts.svg';
import ClosetHats from '../../../public/icons/ClosetHats.svg';
import ClosetHeld from '../../../public/icons/ClosetHeld.svg';
import ClosetPacks from '../../../public/icons/ClosetPacks.svg';
import ClosetSaved from '../../../public/icons/ClosetSaved.svg';
import ClosetSavedEmpty from '../../../public/icons/ClosetSavedEmpty.svg';
import ClosetSkins from '../../../public/icons/ClosetSkins.svg';
import Community from '../../../public/icons/Community.svg';
import Compass from '../../../public/icons/Compass.svg';
import DarkMode from '../../../public/icons/DarkMode.svg';
import DateIcon from '../../../public/icons/Date.svg';
import DayOff from '../../../public/icons/DayOff.svg';
import Discount from '../../../public/icons/Discount.svg';
import Filter from '../../../public/icons/Filter.svg';
import FrogPlus from '../../../public/frogPlus.svg';
import GoogleCalendar from '../../../public/icons/GoogleCalendar.svg';
import Home from '../../../public/icons/Home.svg';
import InviteFriends from '../../../public/icons/InviteFriends.svg';
import Journal from '../../../public/icons/Journal.svg';
import Leap from '../../../public/leapicon.svg';
import LilyPad from '../../../public/icons/LilyPad.svg';
import MenuIcon from '../../../public/icons/Menu.svg';
import Patterns from '../../../public/icons/Patterns.svg';
import Planner from '../../../public/icons/Planner.svg';
import Puzzle from '../../../public/icons/Puzzle.svg';
import Quests from '../../../public/icons/Quests.svg';
import Repeat from '../../../public/icons/Repeat.svg';
import Saved from '../../../public/icons/saved.svg';
import SeasonPass from '../../../public/icons/SeasonPass.svg';
import Shuffle from '../../../public/icons/Shuffle.svg';
import Store from '../../../public/icons/Store.svg';
import Trade from '../../../public/icons/Trade.svg';
import Wardrobe from '../../../public/icons/Wardrobe.svg';
import X2 from '../../../public/icons/x2.svg';

const ICONS = {
  appleCalendar: AppleCalendar,
  autoFill: AutoFill,
  buddyUp: BuddyUp,
  chat: Chat,
  clock: Clock,
  closetAlbum: ClosetAlbum,
  closetRoom: Furniture,
  closetAll: ClosetAll,
  closetBackgrounds: ClosetBackgrounds,
  closetBody: ClosetBody,
  closetGifts: ClosetGifts,
  closetHats: ClosetHats,
  closetHeld: ClosetHeld,
  closetPacks: ClosetPacks,
  closetSaved: ClosetSaved,
  closetSavedEmpty: ClosetSavedEmpty,
  closetSkins: ClosetSkins,
  community: Community,
  compass: Compass,
  darkMode: DarkMode,
  date: DateIcon,
  dayOff: DayOff,
  discount: Discount,
  filter: Filter,
  frogPlus: FrogPlus,
  googleCalendar: GoogleCalendar,
  home: Home,
  inviteFriends: InviteFriends,
  journal: Journal,
  leap: Leap,
  lilyPad: LilyPad,
  menu: MenuIcon,
  patterns: Patterns,
  planner: Planner,
  puzzle: Puzzle,
  quests: Quests,
  repeat: Repeat,
  saved: Saved,
  seasonPass: SeasonPass,
  shuffle: Shuffle,
  store: Store,
  trade: Trade,
  wardrobe: Wardrobe,
  x2: X2,
} satisfies Record<string, FC<SVGProps<SVGSVGElement>>>;

export type IconName = keyof typeof ICONS;

type IconProps = SVGProps<SVGSVGElement> & {
  name: IconName;
  /** Convenience: sets width & height together. */
  size?: number | string;
  /** Accessible name. Omit for decorative icons (they get aria-hidden). */
  label?: string;
};

export function Icon({
  name,
  size,
  width,
  height,
  label,
  ...props
}: IconProps) {
  const Svg = ICONS[name];
  const a11y = label
    ? { role: 'img' as const, 'aria-label': label }
    : { 'aria-hidden': true as const };
  return (
    <Svg width={width ?? size} height={height ?? size} {...a11y} {...props} />
  );
}

import {
  BarChart3,
  Clapperboard,
  Coins,
  FlaskConical,
  Monitor,
  HandHeart,
  ListChecks,
  Medal,
  MessageCircleQuestionMark,
  MessageSquare,
  Paintbrush,
  Puzzle,
  Trophy,
  Wrench,
} from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { NAV_GROUPS } from './statistics/navigation';

type NavItem = {
  keywords?: string;
  href: string;
  label: string;
  icon: React.ReactNode;
};

export type NavGroup = { title: string | null; items: NavItem[] };

const appIcon = (name: React.ComponentProps<typeof Icon>['name']) => (
  <Icon name={name} className="h-[22px] w-[22px]" />
);

export const ADMIN_NAV: NavGroup[] = [
  {
    title: null,
    items: [
      { href: '/admin', label: 'Overview', icon: appIcon('home'), keywords: 'usage daily weekly monthly active users DAU WAU MAU overview dashboard פעילות שימוש סקירה מגמות' },
      { href: '/admin/statistics', label: 'Statistics', icon: <BarChart3 />, keywords: 'reports analytics stats דוחות סטטיסטיקה' },
    ],
  },
  {
    title: 'Players & social',
    items: [
      { href: '/admin/grants', label: 'Give rewards', icon: <HandHeart />, keywords: 'grant reward flies premium plus gifts player user פיצוי פרסים מתנות' },
      { href: '/admin/modifiers?view=social', label: 'Friends & buddies', icon: appIcon('community'), keywords: 'buddy pond bonus חברים' },
      { href: '/admin/invites', label: 'Invites', icon: appIcon('inviteFriends'), keywords: 'referrals invite link הזמנות' },
    ],
  },
  {
    title: 'Tasks & habits',
    items: [
      { href: '/admin/quests?tab=streaks', label: 'Daily streak', icon: appIcon('lilyPad'), keywords: 'shield lily pads bonus login רצף יומי הגנה' },
      { href: '/admin/modifiers?view=streak', label: 'Task streaks', icon: appIcon('repeat'), keywords: 'repeating tasks bonus streak milestones רצף משימות' },
      { href: '/admin/modifiers?view=checklist', label: 'Checklists', icon: <ListChecks />, keywords: 'subtask length markers bonus רשימות משימות' },
      { href: '/admin/quests?tab=leap', label: 'Leap', icon: appIcon('leap'), keywords: 'league weekly goals gifts ליגה יעדים' },
    ],
  },
  {
    title: 'Quests & seasons',
    items: [
      { href: '/admin/quests?tab=daily', label: 'Daily quests', icon: appIcon('quests'), keywords: 'lineup clean sweep golden rewards משימות יומיות קווסטים' },
      { href: '/admin/quests?tab=asks', label: 'Frog asks', icon: <MessageCircleQuestionMark />, keywords: 'questions journal checkin polls prompts שאלות יומן סקר' },
      { href: '/admin/quests?tab=milestones', label: 'Milestones', icon: <Medal />, keywords: 'lifetime goals achievements הישגים' },
      { href: '/admin/quests?tab=season', label: 'Season pass', icon: <Trophy />, keywords: 'monthly tiers rewards עונה פרסים' },
      { href: '/admin/quests?tab=puzzle', label: 'Puzzle event', icon: <Puzzle />, keywords: 'gala countdown pieces limited event prizes פאזל אירוע איבנט פרסים' },
    ],
  },
  {
    title: 'Onboarding & growth',
    items: [
      { href: '/admin/quests?tab=areas', label: 'Focus areas', icon: appIcon('compass'), keywords: 'starter plan starter tasks categories new players תחומי עניין התחלה' },
      { href: '/admin/quests?tab=web', label: 'Try it on the web', icon: <Monitor />, keywords: 'desktop new players computer מחשב' },
      { href: '/admin/popups', label: 'Popups & offers', icon: <MessageSquare />, keywords: 'campaigns paywall promotions sale קמפיינים מבצעים פופאפים הצעות' },
    ],
  },
  {
    title: 'Shop & collection',
    items: [
      { href: '/admin/modifiers?view=shop', label: 'Shop', icon: appIcon('store'), keywords: 'price plus discount sale refresh wishlist daily gift חנות מתנה יומית' },
      { href: '/admin/cosmetics', label: 'Cosmetics', icon: <Paintbrush />, keywords: 'outfit skins items wardrobe hats clothes closet בגדים פריטים' },
      { href: '/admin/backgrounds', label: 'Backgrounds', icon: appIcon('closetBackgrounds'), keywords: 'scenes wallpapers רקעים' },
      { href: '/admin/gifts', label: 'Gifts', icon: appIcon('closetPacks'), keywords: 'drop rates luck pity duplicates boxes מתנות סיכויים' },
      { href: '/admin/modifiers?view=trade', label: 'Trade-ups', icon: appIcon('trade'), keywords: 'wishlist rarity golden duplicates החלפות שדרוג' },
    ],
  },
  {
    title: 'Economy & Plus',
    items: [
      { href: '/admin/economy', label: 'Fly budget', icon: <Coins />, keywords: 'flies rewards limits jar safety ledger task income זבובים תקציב' },
      { href: '/admin/ads', label: 'Ads & Plus', icon: <Clapperboard />, keywords: 'rewarded videos premium limits subscription פרסומות מנוי פלוס' },
    ],
  },
  {
    title: 'Testing',
    items: [
      { href: '/admin/tools', label: 'My test account', icon: <Wrench />, keywords: 'reset debug test push notification flies adventure plus איפוס בדיקה התראות' },
      { href: '/admin/leap-lab', label: 'Leap Lab', icon: <FlaskConical />, keywords: 'simulate league debug בדיקות' },
    ],
  },
];

const DEFAULT_PARAMS: Record<string, Record<string, string>> = {
  '/admin/quests': { tab: 'daily' },
  '/admin/modifiers': { view: 'trade' },
};

export function isActive(href: string, pathname: string, params: URLSearchParams | null) {
  const [path, query] = href.split('?');
  if (path !== pathname) return false;
  if (!query) return true;
  const wanted = new URLSearchParams(query);
  let match = true;
  wanted.forEach((value, key) => {
    const current = params?.get(key) ?? DEFAULT_PARAMS[path]?.[key] ?? null;
    if (current !== value) match = false;
  });
  return match;
}

export function findAdminNavItem(pathname: string, params: URLSearchParams | null) {
  for (const group of ADMIN_NAV) {
    for (const item of group.items) {
      if (isActive(item.href, pathname, params)) return { group, item };
    }
  }
  return null;
}

const reportKeywords: Record<string, string> = {
  people: 'players users accounts profiles journey email שחקנים משתמשים',
  growth: 'retention active users signup engagement DAU WAU MAU חזרה שימור',
  acquisition: 'signup campaigns ads attribution cost הרשמות רכישה',
  money: 'revenue subscriptions purchases plus הכנסות מנויים',
  tracking: 'events analytics tracking אירועים',
  tasks: 'completed completion tasks משימות השלמות',
  reference: 'csv json download metric definitions יצוא ייצוא',
};

const reports: NavGroup = {
  title: 'Statistics',
  items: NAV_GROUPS.flatMap(group => group.items).filter(item => item.id !== 'summary').map(item => ({
    href: '/admin/statistics?view=' + item.id,
    label: item.label,
    icon: <BarChart3 />,
    keywords: reportKeywords[item.id],
  })),
};

export function searchSections(query: string) {
  if (!query.trim()) return ADMIN_NAV;
  const terms = query.toLowerCase().trim().split(/\s+/);
  return [...ADMIN_NAV, reports].map(group => ({
    ...group,
    items: group.items.filter(item => {
      const haystack = [group.title, item.label, item.keywords].join(' ').toLowerCase();
      return terms.every(term => haystack.includes(term));
    }),
  })).filter(group => group.items.length);
}

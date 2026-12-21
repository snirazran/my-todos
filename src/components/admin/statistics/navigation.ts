export const NAV_GROUPS: Array<{ title: string; items: Array<{ id: string; label: string }> }> = [
  { title: 'Overview', items: [{ id: 'summary', label: 'Summary' }] },
  {
    title: 'Users',
    items: [
      { id: 'acquisition', label: 'Acquisition' },
      { id: 'people', label: 'People' },
      { id: 'growth', label: 'Retention & growth' },
    ],
  },
  {
    title: 'Product',
    items: [
      { id: 'tasks', label: 'Tasks & planner' },
      { id: 'quests', label: 'Quests & Leaps' },
      { id: 'frog', label: 'Frog & streaks' },
      { id: 'wardrobe', label: 'Wardrobe & shop' },
      { id: 'social', label: 'Friends & buddies' },
      { id: 'economy', label: 'Fly economy' },
    ],
  },
  {
    title: 'Business',
    items: [{ id: 'money', label: 'Money' }],
  },
  {
    title: 'Data',
    items: [
      { id: 'tracking', label: 'Data health' },
      { id: 'reference', label: 'Export & dictionary' },
    ],
  },
];

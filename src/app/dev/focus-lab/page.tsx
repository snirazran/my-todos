'use client';
import { useEffect, useState } from 'react';
import FrogodoroSheet from '@/components/ui/FrogodoroSheet';
import { FocusWrapUp } from '@/components/ui/FocusWrapUp';
import { useFrogodoroStore } from '@/lib/frogodoroStore';

export default function Page() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  const [t, setT] = useState(0);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQ(params);
    setT(Number(params.get('t') ?? 0));
    (window as unknown as { __t: (v: number) => void }).__t = setT;
  }, []);
  if (!q) return null;
  const view = q.get('view');
  (window as unknown as { __s: unknown }).__s = useFrogodoroStore;
  if (view === 'wrap') return <FocusWrapUp open review={{ id: 'r1', subjectId: q.has('open') ? '' : 't0', subjectKind: q.has('open') ? 'open' : 'task', subjectLabel: q.has('open') ? '' : 'Write the essay', subjectTags: [], focusSeconds: Number(q.get('min') ?? 25) * 60, breakSeconds: 0, date: '2026-12-24' }} scene={{ later: q.has('later'), origin: { top: 0, right: 0, bottom: 0, left: 0 }, sessionFocusSeconds: 1500, bonusFly: q.has('bonus'), nextLocked: false }} onAcknowledge={() => {}} onOutcome={() => {}} />;
  if (view === 'now') return <FrogodoroSheet open onOpenChange={() => {}} onSubjectChange={() => {}} task={{ id: 't1', text: 'Write the essay', completed: false }} />;
  return null;
}

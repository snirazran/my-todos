'use client';
import { useEffect, useState } from 'react';
import FrogodoroSheet from '@/components/ui/FrogodoroSheet';
import { FocusWrapUp } from '@/components/ui/FocusWrapUp';
import { useFrogodoroStore } from '@/lib/frogodoroStore';
import { Dive } from './Dive';
import { Dive2 } from './Dive2';
import { PondCheck } from './PondCheck';
import { Dive4 } from './Dive4';
import { Dive3 } from './Dive3';
import { Picker } from './Picker';
import { Badges } from './Badges';
import { Hunt } from './Hunt';
import { Workshop } from './Workshop';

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
  return <div className="fixed inset-0 z-[99999] bg-white">{view === 'dive4' ? <Dive4 t={t} zone={Number(q.get('zone') ?? 0)} /> : view === 'dive3' ? <Dive3 t={t} zone={Number(q.get('zone') ?? 0)} /> : view === 'badges' ? <Badges /> : view === 'pick' ? <div className="h-full bg-[#7ba79b] pt-14"><Picker tab={q.has('areas') ? 'areas' : 'goals'} chosen={q.get('on') ?? ''} /></div> : view === 'pond' ? <PondCheck q={q} t={t} /> : view === 'dive2' ? <Dive2 t={t} badge={!q.has('plain')} /> : view === 'hunt' ? <Hunt step={t} /> : view === 'work' ? <Workshop step={t} /> : <Dive t={t} />}</div>;
}

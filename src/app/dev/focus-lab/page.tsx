'use client';
import { useEffect, useState } from 'react';
import FrogodoroSheet from '@/components/ui/FrogodoroSheet';
import { Dive } from './Dive';
import { Dive2 } from './Dive2';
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
  if (view === 'now') return <FrogodoroSheet open onOpenChange={() => {}} task={{ id: 't1', text: 'Write the essay', completed: false }} />;
  return <div className="fixed inset-0 z-[99999] bg-white">{view === 'dive2' ? <Dive2 t={t} badge={!q.has('plain')} /> : view === 'hunt' ? <Hunt step={t} /> : view === 'work' ? <Workshop step={t} /> : <Dive t={t} />}</div>;
}

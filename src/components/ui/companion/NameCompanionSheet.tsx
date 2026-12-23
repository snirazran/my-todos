'use client';

import { useState } from 'react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import Fly from '@/components/ui/fly';
import { saveCompanionName, useCompanion } from '@/hooks/useCompanion';
import { useKeyboardInset } from '@/components/ui/quick-add/useKeyboardInset';
import { COMPANION_NAME_MAX } from '@/lib/companion/name';
import { hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';

export function NameCompanionSheet({ open, onClose, onNamed }: {
  open: boolean;
  onClose: () => void;
  onNamed: (name: string) => void;
}) {
  const { inset } = useKeyboardInset(open);
  return (
    <BaseSheet open={open} onOpenChange={(next) => { if (!next) onClose(); }} bottomInset={inset}
      closeAriaLabel="Close naming" className="sm:max-w-sm">
      {({ entered }) => (
        <NameForm entered={entered} onNamed={(name) => { onNamed(name); onClose(); }} />
      )}
    </BaseSheet>
  );
}

function NameForm({ entered, onNamed }: { entered: boolean; onNamed: (name: string) => void }) {
  const { name, named, frogName } = useCompanion();
  const [value, setValue] = useState(named ? name : '');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const next = value.trim();

  const save = async () => {
    if (!next || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      await saveCompanionName(next);
      hapticSuccess();
      playSuccess();
      onNamed(next);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(event) => { event.preventDefault(); void save(); }}
      className="flex flex-col items-center px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-2 text-center"
    >
      <span aria-hidden className="grid size-32 place-items-center">
        {entered && <Fly premium size={128} interactive={false} alwaysPlay />}
      </span>
      <h2 className="mt-1 text-2xl font-black leading-tight tracking-tight">
        {named ? 'A new name?' : 'Name your golden fly'}
      </h2>
      <p className="mt-1.5 text-balance text-[15px] font-medium leading-snug text-muted-foreground">
        The only fly {frogName} will never eat.
      </p>
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        maxLength={COMPANION_NAME_MAX}
        placeholder={name}
        enterKeyHint="done"
        autoComplete="off"
        aria-label="Golden fly’s name"
        className="mt-5 h-14 w-full rounded-2xl border border-border bg-muted/40 px-4 text-center text-xl font-bold text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/50"
      />
      {failed && <p role="alert" className="mt-2 text-sm font-bold text-rose-700 dark:text-rose-400">Couldn’t save the name. Try again.</p>}
      <button
        type="submit"
        disabled={!next || saving}
        className="mt-3 h-14 w-full rounded-2xl bg-[#447d3f] text-[17px] font-bold text-white shadow-[0_4px_0_0_#2c511a] transition-transform active:translate-y-1 active:shadow-none disabled:pointer-events-none disabled:opacity-50"
      >
        {saving ? 'Saving…' : next ? `Hello, ${next}` : 'Save'}
      </button>
    </form>
  );
}

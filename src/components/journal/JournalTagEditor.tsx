'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useKeyboardInset } from '@/components/ui/quick-add/useKeyboardInset';
import { JOURNAL_TAG_MAX, normalizeJournalTag, tagNameTaken, validJournalTag, type JournalTagOptions } from '@/lib/journal';

export function JournalTagEditor({ original, options, selected, onClose, onChange }: {
  original: string;
  options: JournalTagOptions;
  selected: string[];
  onClose: () => void;
  onChange: (replacement: string | null, updated?: JournalTagOptions) => void;
}) {
  const [name, setName] = useState(original);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cancel = useRef<HTMLButtonElement>(null);
  const { height, offsetTop } = useKeyboardInset(true);
  const saved = options.custom.some(tag => tag.toLowerCase() === original.toLowerCase());
  const label = normalizeJournalTag(name);
  const duplicate = tagNameTaken([...options.custom, ...selected], original, label);
  const invalid = !validJournalTag(label) || duplicate || label === original;

  async function apply(replacement: string | null) {
    if (busy || (replacement !== null && invalid)) return;
    if (!saved) return onChange(replacement);
    setBusy(true);
    setError('');
    try {
      const result = await fetch('/api/quests/journal', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ original, replacement }),
      });
      if (result.status === 409) {
        setError('That tag already exists. Choose a different name.');
        return;
      }
      if (!result.ok) throw new Error();
      onChange(replacement, await result.json());
    } catch {
      setError('Couldn’t update your tag. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    if (busy) return;
    if (confirm) {
      setConfirm(false);
      setError('');
    } else onClose();
  }

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) dismiss(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[1390] bg-black/45" />
        <div className="pointer-events-none fixed inset-x-0 z-[1391] flex items-center justify-center p-4"
          style={{ top: offsetTop, height: height ?? '100dvh' }}>
          <Dialog.Content data-sentry-block
            onOpenAutoFocus={event => { event.preventDefault(); cancel.current?.focus(); }}
            onEscapeKeyDown={event => { event.preventDefault(); event.stopPropagation(); dismiss(); }}
            className="pointer-events-auto max-h-full w-full max-w-sm overflow-y-auto overscroll-contain rounded-3xl bg-card p-5 text-foreground shadow-xl">
            <Dialog.Title className="text-xl font-black tracking-tight [overflow-wrap:anywhere]">
              {confirm ? <>Delete “<bdi>{original}</bdi>”?</> : 'Edit tag'}
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm font-medium text-foreground/70">
              {confirm
                ? saved ? 'This removes the tag from all your journal entries. Your entries will stay.' : 'This removes the tag from this check-in.'
                : saved ? 'Renaming updates every entry that uses this tag.' : 'This tag will be saved with your check-in.'}
            </Dialog.Description>
            {!confirm && (
              <>
                <input dir="auto" aria-label="Tag name" value={name} disabled={busy} autoComplete="off"
                  onChange={event => { setName(event.target.value); setError(''); }}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) void apply(label);
                  }}
                  className="mt-4 h-12 w-full rounded-xl bg-muted px-3 text-base font-semibold outline-none focus:ring-2 focus:ring-primary" />
                {duplicate && <p role="status" className="mt-2 text-sm font-medium">That tag already exists.</p>}
                {label.length > JOURNAL_TAG_MAX && <p role="status" className="mt-2 text-sm font-medium">Use up to {JOURNAL_TAG_MAX} characters.</p>}
                <button type="button" disabled={busy} onClick={() => { setConfirm(true); setError(''); cancel.current?.focus(); }}
                  className="mt-2 flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-red-700 dark:text-red-300">
                  <Trash2 size={17} aria-hidden />Delete tag
                </button>
              </>
            )}
            {error && <p role="alert" className="mt-2 text-sm font-bold text-red-700 dark:text-red-300">{error}</p>}
            <div className="mt-4 flex gap-3 text-sm font-bold">
              <button type="button" ref={cancel} disabled={busy} onClick={dismiss}
                className="min-h-12 flex-1 rounded-2xl bg-muted hover:bg-accent">Cancel</button>
              {confirm ? (
                <button type="button" disabled={busy} onClick={() => void apply(null)}
                  className="min-h-12 flex-1 rounded-2xl bg-red-700 text-white hover:bg-red-800">
                  {busy ? 'Deleting…' : 'Delete tag'}
                </button>
              ) : (
                <button type="button" disabled={invalid || busy} onClick={() => void apply(label)}
                  className="min-h-12 flex-1 rounded-2xl bg-primary text-primary-foreground disabled:opacity-50">
                  {busy ? 'Saving…' : 'Save changes'}
                </button>
              )}
            </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

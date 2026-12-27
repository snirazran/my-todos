'use client';

import React, { useEffect, useRef, useState } from 'react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { TagsView } from './quick-add/TagsView';
import { useTagManager } from './quick-add/useTagManager';
import { PlusUpgradeModal } from '@/components/ui/deferredSheets';

interface Props {
  open: boolean;
  taskId: string | null;
  initialTags?: string[];
  onClose: () => void;
  onSave: (taskId: string, newTags: string[]) => Promise<void> | void;
  title?: string;
  description?: string;
  saveLabel?: string;
  /** Offer a one-tap chip to create/select a tag with this name. */
  suggestedTagName?: string;
}

export default function TagsPopup({
  open,
  taskId,
  initialTags,
  onClose,
  onSave,
  title = 'Tags',
  description,
  saveLabel = 'Done',
  suggestedTagName,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showPremiumLimit, setShowPremiumLimit] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const tagInputRef = useRef<HTMLInputElement>(null!);

  const tagManager = useTagManager({
    open,
    selectedTags,
    setSelectedTags,
    onPremiumLimit: () => setShowPremiumLimit(true),
  });

  // Cache last good props so the slide-down exit can still render content
  // after the parent clears taskId.
  const lastTitleRef = useRef(title);
  const lastDescriptionRef = useRef(description);
  const lastTaskIdRef = useRef(taskId);
  const lastSuggestedRef = useRef(suggestedTagName);
  useEffect(() => {
    if (open) {
      lastTitleRef.current = title;
      lastDescriptionRef.current = description;
      lastTaskIdRef.current = taskId;
      lastSuggestedRef.current = suggestedTagName;
    }
  }, [open, title, description, taskId, suggestedTagName]);
  const displayTitle = open ? title : lastTitleRef.current;
  const displayDescription = open ? description : lastDescriptionRef.current;
  const displaySuggested = open ? suggestedTagName : lastSuggestedRef.current;

  useEffect(() => {
    setMounted(true);
  }, []);

  const initialKey = (initialTags ?? []).join(',');
  useEffect(() => {
    if (!open) return;
    const initial = initialTags ?? [];
    setSelectedTags(initial);
    tagManager.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKey]);

  const handleDone = async (extraTagId?: string) => {
    // A tag created via the Done button arrives as extraTagId — merge it so the
    // save uses the new selection without waiting on the async state update.
    const merged =
      extraTagId && !selectedTags.includes(extraTagId)
        ? [...selectedTags, extraTagId]
        : selectedTags;
    const activeTaskId = taskId ?? lastTaskIdRef.current;
    if (!activeTaskId || isSaving) {
      onClose();
      return;
    }
    setIsSaving(true);
    try {
      await onSave(activeTaskId, merged);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  if (!mounted) return null;

  return (
    <>
      <BaseSheet
        open={open}
        onOpenChange={(v) => !v && onClose()}
        zIndex={1500}
        className="bg-background ring-1 ring-border/70 sm:max-w-[560px] max-h-[92vh]"
      >
        {({ bindScroll }) => (
          <div
            ref={bindScroll}
            className="mx-auto min-h-0 w-full flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-[calc(env(safe-area-inset-bottom)+32px)] pt-1 sm:pb-8"
          >
            {/* Header */}
            <div className="relative mb-5 flex h-9 items-center justify-center">
              <h2 className="text-[17px] font-black text-foreground">
                {displayTitle}
              </h2>
            </div>

            {displayDescription && (
              <p className="mb-3 text-center text-[13px] font-semibold text-muted-foreground">
                {displayDescription}
              </p>
            )}

            <TagsView
              tagManager={tagManager}
              selectedTagIds={selectedTags}
              setSelectedTagIds={setSelectedTags}
              onPremiumLimit={() => setShowPremiumLimit(true)}
              onDone={handleDone}
              tagInputRef={tagInputRef}
              doneLabel={isSaving ? 'Saving...' : saveLabel}
              suggestedTagName={displaySuggested}
            />
          </div>
        )}
      </BaseSheet>

      <PlusUpgradeModal
        open={showPremiumLimit}
        placement="focus_tag_limit"
        onClose={() => setShowPremiumLimit(false)}
      />
    </>
  );
}

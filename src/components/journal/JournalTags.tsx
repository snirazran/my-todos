import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from 'react';
import {
  BookOpen, BriefcaseBusiness, Check, ChevronRight, Coffee, HeartPulse, House, Leaf,
  Moon, Music, Pencil, Plus, Search, Smile, Sun, Tag, Users, X, type LucideIcon,
} from 'lucide-react';
import {
  JOURNAL_TAG_LIMIT, JOURNAL_TAG_MAX, JOURNAL_TAGS, TAG_GROUPS, normalizeJournalTag,
  uniqueJournalTags, validJournalTag, type JournalTag,
} from '@/lib/journal';
import { cn } from '@/lib/utils';
import { hapticSelect } from '@/lib/haptics';

const icons: Record<keyof typeof TAG_GROUPS, LucideIcon> = {
  Feelings: Smile, People: Users, 'Body & health': HeartPulse, 'Work & learning': BriefcaseBusiness,
  'Daily life': House, 'Things I did': Music, Surroundings: Sun,
};
const quickIcons = new Map<string, LucideIcon>(Object.entries({
  Sleep: Moon, Work: BriefcaseBusiness, Friends: Users, Family: House,
  Health: HeartPulse, School: BookOpen, 'Time alone': Coffee, Outdoors: Leaf,
}));
for (const name of Object.keys(TAG_GROUPS) as (keyof typeof TAG_GROUPS)[]) {
  for (const label of TAG_GROUPS[name]) {
    if (!quickIcons.has(label)) quickIcons.set(label, icons[name]);
  }
}
const builtIn = new Set<string>(JOURNAL_TAGS);

type TagProps = { tags: JournalTag[]; onChange: (tags: JournalTag[]) => void; onEdit: (tag: string) => void };

function TagButton({ label, onEdit, onClick, ...props }: ComponentPropsWithoutRef<'button'> & {
  label: string; onEdit: (tag: string) => void;
}) {
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  const held = useRef(false);
  function cancel() {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  }
  useEffect(() => cancel, []);
  if (builtIn.has(label)) return <button {...props} onClick={onClick} />;

  function edit() {
    cancel();
    held.current = true;
    hapticSelect();
    onEdit(label);
  }
  return (
    <button {...props}
      style={{ WebkitTouchCallout: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
      onPointerDown={event => {
        cancel();
        held.current = false;
        if (!event.isPrimary || event.button !== 0) return;
        press.current = { x: event.clientX, y: event.clientY, timer: window.setTimeout(edit, 500) };
      }}
      onPointerMove={event => {
        const start = press.current;
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) cancel();
      }}
      onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel} onBlur={cancel}
      onContextMenu={event => {
        event.preventDefault();
        if (!held.current) edit();
      }}
      onClick={event => {
        if (held.current && event.detail !== 0) {
          held.current = false;
          return;
        }
        onClick?.(event);
      }} />
  );
}

function Choices({ tags, onChange, onEdit, options, quick, managing }: TagProps & {
  options: readonly JournalTag[]; quick?: boolean; managing?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(tag => {
        const active = tags.includes(tag);
        const Icon = quick && (quickIcons.get(tag) ?? Tag);
        return (
          <TagButton type="button" key={tag} label={tag} onEdit={onEdit}
            aria-label={managing ? `Edit ${tag}` : undefined}
            aria-pressed={managing ? undefined : active}
            disabled={!managing && !active && tags.length >= JOURNAL_TAG_LIMIT}
            onClick={() => {
              if (managing) return onEdit(tag);
              hapticSelect();
              onChange(active ? tags.filter(item => item !== tag) : [...tags, tag]);
            }}
            className={cn('inline-flex max-w-full min-h-11 disabled:opacity-50 items-center gap-1.5 rounded-[14px] px-3 text-sm font-bold focus-visible:outline-primary motion-safe:transition-colors narrow:px-2.5 narrow:text-[13px]',
              active && !managing ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-primary/10')}>
            {managing ? <Pencil aria-hidden size={15} className="shrink-0 text-primary" /> :
              active ? <Check aria-hidden size={16} className="shrink-0" strokeWidth={3} /> :
              Icon && <Icon aria-hidden size={16} className="shrink-0 text-primary" strokeWidth={2.5} />}
            <bdi className="[overflow-wrap:anywhere]">{tag}</bdi>
          </TagButton>
        );
      })}
    </div>
  );
}

export function QuickTags({ onExpand, quick, ...props }: TagProps & {
  quick: JournalTag[];
  onExpand: (create: boolean) => void;
}) {
  const extras = props.tags.filter(tag => !quick.includes(tag));
  return (
    <section>
      <h3 className="mb-3 text-lg font-black tracking-tight">What’s affecting your mood?</h3>
      <Choices {...props} options={[...quick, ...extras]} quick />
      <div className="mt-1 flex items-center justify-between gap-2 text-sm font-bold text-primary">
        <button type="button" onClick={() => onExpand(false)}
          className="flex min-h-11 items-center gap-1 rounded-lg hover:underline focus-visible:outline-primary">
          See all tags <ChevronRight size={17} strokeWidth={3} aria-hidden />
        </button>
        <button type="button" onClick={() => onExpand(true)}
          className="flex min-h-11 items-center gap-1 rounded-lg hover:underline focus-visible:outline-primary">
          <Plus size={17} strokeWidth={3} aria-hidden /> Add tag
        </button>
      </div>
    </section>
  );
}

export function AllTags({ custom, tags, onChange, onEdit }: TagProps & { custom: JournalTag[] }) {
  const [query, setQuery] = useState('');
  const [managing, setManaging] = useState(false);
  const label = normalizeJournalTag(query);
  const term = label.toLowerCase();
  const personal = uniqueJournalTags([...tags.filter(tag => !builtIn.has(tag)), ...custom]);
  const match = [...personal, ...JOURNAL_TAGS].find(tag => tag.toLowerCase() === term);
  const atLimit = tags.length >= JOURNAL_TAG_LIMIT;
  const canAdd = !atLimit && validJournalTag(label) && !match;
  const groups = [
    { name: 'My tags', Icon: Tag, options: personal },
    ...(Object.keys(TAG_GROUPS) as (keyof typeof TAG_GROUPS)[]).map(name => ({
      name, Icon: icons[name], options: TAG_GROUPS[name],
    })),
  ].map(group => ({
    ...group, options: group.options.filter(tag => (group.name + ' ' + tag).toLowerCase().includes(term)),
  })).filter(group => group.options.length);

  function addTag() {
    if (atLimit || (!canAdd && !match)) return;
    const tag = match ?? label;
    if (!tags.includes(tag)) {
      hapticSelect();
      onChange([...tags, tag]);
    }
    setQuery('');
  }

  return (
    <>
      <div className="sticky top-0 z-10 bg-card pb-3 pt-1">
        <div className="flex items-center gap-2 rounded-2xl bg-muted pl-3 focus-within:ring-2 focus-within:ring-primary">
          <Search aria-hidden className="size-5 text-muted-foreground" />
          <input aria-label="Search or create a tag" placeholder="Search or create a tag" dir="auto"
            value={query} enterKeyHint="done" autoComplete="off"
            onKeyDown={event => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              addTag();
            }}
            onChange={event => {
              setQuery(event.target.value);
              event.target.closest('section')?.scrollTo(0, 0);
            }}
            className="h-12 min-w-0 flex-1 bg-transparent text-base font-medium outline-none placeholder:text-foreground/65" />
          {query && <button type="button" className="grid size-11 place-items-center" aria-label="Clear search" onClick={() => setQuery('')}><X size={18} /></button>}
        </div>
      </div>
      {canAdd && (
        <button type="button" onClick={addTag}
          className="mb-3 flex min-h-12 w-full items-center gap-2 rounded-2xl bg-primary/10 px-3 py-2 text-left text-sm font-bold text-primary hover:bg-primary/15 focus-visible:outline-primary">
          <Plus size={19} strokeWidth={3} aria-hidden className="shrink-0" />
          <span className="[overflow-wrap:anywhere]">Add “<bdi>{label}</bdi>”</span>
        </button>
      )}
      {atLimit || label.length > JOURNAL_TAG_MAX ? (
        <p role="status" className="mb-3 text-sm font-semibold text-foreground/70">
          {atLimit ? 'Remove a tag to add another.' : `Use up to ${JOURNAL_TAG_MAX} characters for a tag.`}
        </p>
      ) : null}
      {tags.length > 0 && (
        <div aria-label="Selected tags" role="group" className="mb-3 flex gap-1 overflow-x-auto">
          {tags.map(tag => (
            <TagButton type="button" key={tag} label={tag} onEdit={onEdit} aria-label={`Remove ${tag}`}
              onClick={() => onChange(tags.filter(item => item !== tag))}
              className="inline-flex min-h-11 max-w-full shrink-0 items-center gap-1 rounded-xl bg-primary/10 px-3 text-[13px] font-bold text-primary hover:bg-primary/20">
              <bdi className="truncate">{tag}</bdi> <X size={14} strokeWidth={3} className="shrink-0" />
            </TagButton>
          ))}
        </div>
      )}
      {groups.map(({ name, options, Icon }) => (
        <fieldset key={name} className="mb-6 min-w-0">
          <legend className="mb-3 flex w-full items-center gap-2 text-lg font-black tracking-tight">
            <Icon size={21} strokeWidth={2.5} aria-hidden className="text-primary" />
            <span>{name}</span>
            {name === 'My tags' && (
              <button type="button" aria-pressed={managing} onClick={() => setManaging(!managing)}
                className="ml-auto flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-bold text-primary hover:bg-muted">
                {managing ? <Check size={16} aria-hidden /> : <Pencil size={15} aria-hidden />}
                {managing ? 'Finish editing' : 'Edit tags'}
              </button>
            )}
          </legend>
          <Choices tags={tags} onChange={onChange} onEdit={onEdit} options={options} managing={managing && name === 'My tags'} />
        </fieldset>
      ))}
    </>
  );
}

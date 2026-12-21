'use client';

import { createContext, Suspense, useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowDownToLine, ArrowLeft, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react';
import { useSWRConfig } from 'swr';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';
import { ADMIN_NAV, findAdminNavItem, isActive, searchSections, type NavGroup } from './navigation';
import { JourneyDrawer } from './statistics/JourneyDrawer';
import { PlayerSearch } from './PlayerSearch';

const COLLAPSE_KEY = 'admin-sidebar-collapsed';

const PlayerContext = createContext<{ openPlayer: (id: string) => void; exclusionsVersion: number } | null>(null);

export function useAdminPlayers() {
  const players = useContext(PlayerContext);
  if (!players) throw new Error('Admin players require AdminShell');
  return players;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/admin';
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [panel, setPanel] = useState<'menu' | 'search' | null>(null);
  const [player, setPlayer] = useState<string | null>(null);
  const [exclusionsVersion, setExclusionsVersion] = useState(0);
  const { mutate } = useSWRConfig();
  const [collapsedPref, setCollapsedPref] = useState<boolean | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = window.localStorage.getItem(COLLAPSE_KEY);
      return stored === null ? null : stored === '1';
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('admin-root');
    return () => root.classList.remove('admin-root');
  }, []);

  useEffect(() => {
    const close = () => { setPanel(null); setPlayer(null); };
    window.addEventListener('popstate', close);
    return () => window.removeEventListener('popstate', close);
  }, []);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !player) {
        event.preventDefault();
        setPanel('search');
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [player]);

  const collapsed = collapsedPref ?? pathname.startsWith('/admin/statistics');
  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsedPref(next);
    try {
      window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
    } catch {
      /* storage unavailable */
    }
  };

  const sidebarWidth = isDesktop ? (collapsed ? 76 : 260) : 0;

  return (
    <div className="min-h-dvh bg-background text-foreground lg:flex" style={{ ['--admin-sidebar-w' as string]: sidebarWidth + 'px' }}>
      {isDesktop && (
        <aside className="sticky top-0 flex h-dvh shrink-0 flex-col border-r border-border bg-primary/5 motion-safe:transition-[width]" style={{ width: sidebarWidth }}>
          <Link href="/admin" className={cn('flex items-center gap-3 px-4 py-5', collapsed && 'justify-center px-0')} title="Admin overview">
            <span className="text-2xl" aria-hidden>🐸</span>
            {!collapsed && <span className="text-lg font-bold tracking-tight">Pond Control</span>}
          </Link>
          <button onClick={() => setPanel('search')} aria-label="Search admin" title="Search admin (Ctrl or ⌘ K)"
            className="mx-3 mb-3 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-muted-foreground hover:border-primary hover:text-foreground">
            <Search className="size-[18px] shrink-0" />
            {!collapsed && <><span className="mr-auto">Search admin</span><kbd className="font-sans text-xs">{/Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd></>}
          </button>
          <Suspense fallback={null}><Sections groups={ADMIN_NAV} collapsed={collapsed} /></Suspense>
          <div className={cn('flex items-center justify-between border-t border-border p-3', collapsed && 'flex-col')}>
            <BackLink collapsed={collapsed} />
            <button type="button" onClick={toggleCollapsed} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="grid size-11 place-items-center rounded-xl text-muted-foreground hover:bg-card hover:text-foreground">
              {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
            </button>
          </div>
        </aside>
      )}

      <div className="min-w-0 flex-1 overflow-x-clip">
        <div className="sticky top-0 z-40 flex items-center gap-2 border-b border-border bg-background px-3 pb-2 pt-[calc(8px+env(safe-area-inset-top))] lg:hidden">
          <button type="button" onClick={() => setPanel('menu')} aria-label="Open admin menu" className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted">
            <Menu className="size-5" />
          </button>
          <Suspense fallback={null}><MobileTitle /></Suspense>
          <button type="button" onClick={() => setPanel('search')} aria-label="Search admin" className="ml-auto grid size-11 shrink-0 place-items-center rounded-xl bg-muted">
            <Search className="size-5" />
          </button>
        </div>
        <PlayerContext.Provider value={{ openPlayer: setPlayer, exclusionsVersion }}>
          {children}
        </PlayerContext.Provider>
      </div>
      <Dialog open={panel !== null} onOpenChange={open => { if (!open) setPanel(null); }}>
        {panel && (
          <SearchPanel focusSearch={panel === 'search'} close={() => setPanel(null)} openPlayer={id => { setPanel(null); setPlayer(id); }} />
        )}
      </Dialog>
      {player && (
        <div className="fixed inset-0 z-[180] [&_aside]:pb-[env(safe-area-inset-bottom)] [&_aside]:pt-[env(safe-area-inset-top)]">
          <JourneyDrawer key={player} userId={player} onClose={() => setPlayer(null)} onExclusionChange={() => {
            setExclusionsVersion(version => version + 1);
            void mutate('/api/admin/overview');
          }} />
        </div>
      )}
    </div>
  );
}

function MobileTitle() {
  const pathname = usePathname() ?? '/admin';
  const params = useSearchParams();
  const found = findAdminNavItem(pathname, params);
  return <p className="truncate font-bold">{found?.item.label ?? 'Admin'}</p>;
}

function BackLink({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <Link href="/" aria-label="Back to the app" title="Back to the app" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-[13px] font-semibold text-muted-foreground hover:bg-card hover:text-foreground">
      <ArrowLeft className="size-4" />{!collapsed && 'Back to the app'}
    </Link>
  );
}

function pageTargets() {
  const targets = new Map<string, HTMLElement>();
  document.querySelectorAll<HTMLElement>('#main-scroll [data-admin-target]').forEach(node => {
    const label = node.textContent?.trim();
    if (!label || !node.getClientRects().length) return;
    const section = node.closest('section')?.querySelector('h2')?.textContent?.trim();
    const name = section && section !== label ? section + ' · ' + label : label;
    if (!targets.has(name)) targets.set(name, node);
  });
  return Array.from(targets);
}

function SearchPanel({ focusSearch, close, openPlayer }: { focusSearch: boolean; close: () => void; openPlayer: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [players, setPlayers] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const groups = searchSections(query);
  const [targets] = useState(pageTargets);
  const words = query.trim().toLowerCase().split(/\s+/);
  const matches = query.trim() ? targets.filter(([name]) => words.every(word => name.toLowerCase().includes(word))) : [];
  const [availableHeight, setAvailableHeight] = useState<number>();
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const resize = () => setAvailableHeight(viewport.height);
    resize();
    viewport.addEventListener('resize', resize);
    return () => viewport.removeEventListener('resize', resize);
  }, []);
  useEffect(() => {
    if (focusSearch) input.current?.focus();
  }, [focusSearch]);
  useEffect(() => {
    results.current?.querySelector('nav')?.scrollTo({ top: 0 });
  }, [query]);

  return (
    <DialogContent style={{ maxHeight: availableHeight }} aria-describedby={undefined} onOpenAutoFocus={event => {
      event.preventDefault();
      if (focusSearch) input.current?.focus();
      else results.current?.focus();
    }} className="top-0 flex h-dvh max-h-dvh w-full max-w-none translate-y-0 flex-col gap-3 rounded-none border-0 px-4 pb-[max(8px,env(safe-area-inset-bottom))] pt-[calc(8px+env(safe-area-inset-top))] sm:top-[8dvh] sm:h-[min(680px,84dvh)] sm:max-w-xl sm:rounded-2xl sm:p-5">
      <div className="flex items-center justify-between">
        <DialogTitle>Pond Control</DialogTitle>
        <button onClick={close} aria-label="Close admin menu" className="grid size-11 place-items-center rounded-xl hover:bg-muted"><X className="size-5" /></button>
      </div>
      <div role="group" aria-label="Search in" className="flex rounded-xl bg-muted p-1 text-sm font-semibold">
        {['Admin sections', 'Players'].map((label, i) => (
          <button key={label} aria-pressed={players === Boolean(i)} onClick={() => {
            if (players !== Boolean(i)) setQuery('');
            setPlayers(Boolean(i));
            input.current?.focus();
          }} className={cn('min-h-11 flex-1 rounded-lg', players === Boolean(i) ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground')}>{label}</button>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-2 rounded-xl border border-border px-3 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
        <Search className="size-[18px] shrink-0 text-muted-foreground" />
        <input type="search" dir="auto" ref={input} value={query} autoComplete="off" maxLength={120}
          aria-label={players ? 'Search players' : 'Search admin sections'}
          placeholder={players ? 'Name, email, friend code or ID' : 'Search settings and reports'}
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return;
            const first = results.current?.querySelector<HTMLElement>('a, button');
            if (event.key === 'ArrowDown') { event.preventDefault(); first?.focus(); }
            if (event.key === 'Enter' && query.trim()) { event.preventDefault(); first?.click(); }
          }} />
      </div>
      <div ref={results} tabIndex={-1} className="-mx-2 flex min-h-0 flex-1 flex-col outline-none" onKeyDown={event => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        const links = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a, button'));
        const index = links.indexOf(event.target as HTMLElement) + (event.key === 'ArrowUp' ? -1 : 1);
        if (index < 0) input.current?.focus();
        else links[index]?.focus();
      }}>
        {players ? <PlayerSearch query={query.trim()} open={openPlayer} /> : groups.length || matches.length ? (
          <Suspense fallback={null}>
            <Sections groups={groups} onSelect={close}>
              {matches.length > 0 && (
                <div className="mb-4">
                  <h2 className="mb-1 px-3 text-xs font-bold text-muted-foreground">On this page</h2>
                  {matches.map(([name, node]) => (
                    <button key={name} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold hover:bg-muted" onClick={() => {
                      close();
                      requestAnimationFrame(() => {
                        node.focus({ preventScroll: true });
                        node.scrollIntoView({ block: 'center' });
                      });
                    }}>
                      <ArrowDownToLine className="size-4 shrink-0 text-primary" />{name}
                    </button>
                  ))}
                </div>
              )}
            </Sections>
          </Suspense>
        ) : <p role="status" className="p-4 text-sm">No matching section. Try “streak” or “rewards”.</p>}
      </div>
      {!players && !query && <div className="border-t border-border"><BackLink /></div>}
    </DialogContent>
  );
}

function Sections({ groups, collapsed, onSelect, children }: { groups: NavGroup[]; collapsed?: boolean; onSelect?: () => void; children?: React.ReactNode }) {
  const pathname = usePathname() ?? '/admin';
  const params = useSearchParams();
  return (
    <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4 lg:px-3" aria-label="Admin sections">
      {children}
      {groups.map((group, i) => (
        <div key={group.title ?? 'home'} className={i > 0 ? 'mt-4' : undefined}>
          {group.title && (collapsed ? <div className="mx-3 mb-2 h-px bg-border" /> :
            <h2 className="mb-1 px-3 text-xs font-bold text-muted-foreground">{group.title}</h2>)}
          {group.items.map(item => {
            const active = isActive(item.href, pathname, params);
            return (
              <Link key={item.href} href={item.href} prefetch={false} onClick={onSelect}
                title={collapsed ? item.label : undefined} aria-label={item.label} aria-current={active ? 'page' : undefined}
                className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold focus-visible:outline-offset-[-2px] lg:min-h-10',
                  collapsed && 'justify-center px-0', active ? 'bg-primary/10 text-primary' : 'hover:bg-muted')}>
                <span className="grid size-[22px] shrink-0 place-items-center [&>svg]:size-[19px]">{item.icon}</span>
                {!collapsed && item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

import { useCallback, useEffect, useState, type MouseEvent } from 'react';
import { usePathname } from 'next/navigation';

export type Department = 'clothes' | 'furniture';

export type Place = 'shop' | 'closet';

export type PlaceTarget = { place: Place; anchor: HTMLElement };

export const PLACE_BY_HREF: Partial<Record<string, Place>> = {
  '/shop': 'shop',
  '/wardrobe': 'closet',
};

export const placeHref = (place: Place, department: Department) =>
  `${place === 'shop' ? '/shop' : '/wardrobe'}${department === 'furniture' ? '?dept=furniture' : ''}`;

export const departmentFrom = (params: URLSearchParams | null): Department =>
  params?.get('dept') === 'furniture' ? 'furniture' : 'clothes';

export function usePlacePicker() {
  const pathname = usePathname();
  const [target, setTarget] = useState<PlaceTarget | null>(null);
  const close = useCallback(() => setTarget(null), []);
  useEffect(() => setTarget(null), [pathname]);

  const ask = (event: MouseEvent<HTMLElement>, place: Place | undefined) => {
    if (!place || event.metaKey || event.ctrlKey || event.shiftKey) {
      setTarget(null);
      return false;
    }
    event.preventDefault();
    const anchor = event.currentTarget;
    setTarget((current) => (current?.place === place ? null : { place, anchor }));
    return true;
  };

  return { target, ask, close };
}

'use client';

import { Component, type RefObject } from 'react';
import {
  captureListFlip,
  hasPendingFreshTasks,
  playListMove,
  type FlipSnapshot,
} from '@/lib/taskEntrance';

export type ListPlace = { id: string; sectionId?: string | null; look?: string };

type Props = {
  root: RefObject<HTMLElement | null>;
  places: ListPlace[];
  paused?: () => boolean;
  dropped?: () => { id: string; top?: number } | null;
};

const signature = (places: ListPlace[]) =>
  places.map(({ id, sectionId, look }) => `${id}:${sectionId ?? ''}:${look ?? ''}`).join('|');

export class ListFlip extends Component<Props> {
  getSnapshotBeforeUpdate(prev: Props): FlipSnapshot | null {
    const { places, paused, root } = this.props;
    if (prev.places === places || signature(prev.places) === signature(places)) return null;
    if (!root.current || root.current.closest('[inert]') || paused?.() || hasPendingFreshTasks())
      return null;
    return captureListFlip(root.current);
  }

  componentDidUpdate(prev: Props, _state: unknown, snap: FlipSnapshot | null) {
    if (!snap || !this.props.root.current) return;
    const before = new Map(prev.places.map(({ id, sectionId }) => [id, sectionId ?? null]));
    const dropped = this.props.dropped?.() ?? null;
    const rehomed = this.props.places
      .filter(({ id, sectionId }) => before.has(id) && before.get(id) !== (sectionId ?? null))
      .map(({ id }) => id);
    playListMove(this.props.root.current, snap, new Set(rehomed), dropped);
  }

  render() {
    return null;
  }
}

'use client';

import { useLayoutEffect, useRef } from 'react';

const PHONE_SIZE = 768;
const TABLET_SIZE = 1536;
const DESKTOP_SIZE = 3072;

function sharpSize(node: HTMLCanvasElement) {
  const mouse = window.matchMedia('(pointer: fine)').matches;
  if (!mouse && Math.min(window.innerWidth, window.innerHeight) < 600) return PHONE_SIZE;
  const wanted = Math.ceil(node.offsetWidth * window.devicePixelRatio);
  return Math.max(PHONE_SIZE, Math.min(mouse ? DESKTOP_SIZE : TABLET_SIZE, wanted));
}

export function SunRays({ color, beams, width, fade, className }: {
  color: string;
  beams: number;
  width: number;
  fade: [number, number];
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [from, to] = fade;
  useLayoutEffect(() => {
    const node = canvas.current;
    const context = node?.getContext('2d');
    if (!node || !context) return;
    const size = sharpSize(node);
    node.width = size;
    node.height = size;
    const middle = size / 2;
    const step = (Math.PI * 2) / beams;
    context.fillStyle = color;
    context.beginPath();
    for (let at = 0; at < beams; at += 1) {
      context.moveTo(middle, middle);
      context.arc(middle, middle, size, at * step, at * step + (width * Math.PI) / 180);
      context.closePath();
    }
    context.fill();
    const veil = context.createRadialGradient(middle, middle, middle * from, middle, middle, middle * to);
    veil.addColorStop(0, '#000');
    veil.addColorStop(1, 'transparent');
    context.globalCompositeOperation = 'destination-in';
    context.fillStyle = veil;
    context.fillRect(0, 0, size, size);
    return () => {
      node.width = 0;
      node.height = 0;
    };
  }, [color, beams, width, from, to]);
  return <canvas ref={canvas} aria-hidden className={className} />;
}

'use client';

import { useLayoutEffect, useRef } from 'react';

const SIZE = 768;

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
    node.width = SIZE;
    node.height = SIZE;
    const middle = SIZE / 2;
    const step = (Math.PI * 2) / beams;
    context.fillStyle = color;
    context.beginPath();
    for (let at = 0; at < beams; at += 1) {
      context.moveTo(middle, middle);
      context.arc(middle, middle, SIZE, at * step, at * step + (width * Math.PI) / 180);
      context.closePath();
    }
    context.fill();
    const veil = context.createRadialGradient(middle, middle, 0, middle, middle, middle);
    veil.addColorStop(from, '#000');
    veil.addColorStop(to, 'transparent');
    context.globalCompositeOperation = 'destination-in';
    context.fillStyle = veil;
    context.fillRect(0, 0, SIZE, SIZE);
    return () => {
      node.width = 0;
      node.height = 0;
    };
  }, [color, beams, width, from, to]);
  return <canvas ref={canvas} aria-hidden className={className} />;
}

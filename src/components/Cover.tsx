// A cover for a journey or milestone: a picture, or a short silent clip that loops.
// Covers are decoration, so they carry no text alternative; titles sit beside them.
import { useReducedMotion } from 'motion/react';
import { imageUrl, isClip } from '../media.ts';

export function Cover({ k, lazy = false }: { k: string | undefined | null; lazy?: boolean }) {
  const still = useReducedMotion();
  const url = imageUrl(k);
  if (!url) return null;
  if (isClip(k)) return <video src={url} muted loop playsInline autoPlay={!still} preload="metadata" aria-hidden="true" tabIndex={-1} />;
  return <img src={url} alt="" loading={lazy ? 'lazy' : undefined} />;
}

// Small motion helpers. Everything here is decoration: content is readable and usable without it,
// and each helper does nothing when the visitor has asked for reduced motion.
import { useEffect, useRef, useState } from 'react';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = () => typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;

// Marks every [data-reveal] element under the root as "in" the first time it scrolls into view.
// Elements added later (after data loads, or on a route change) are picked up too.
export function useReveal(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const show = (t: Element) => t.classList.add('is-in');
    if (reduced() || typeof IntersectionObserver !== 'function') {
      el.querySelectorAll('[data-reveal]').forEach(show);
      const mo = new MutationObserver(() => el.querySelectorAll('[data-reveal]:not(.is-in)').forEach(show));
      mo.observe(el, { childList: true, subtree: true });
      return () => mo.disconnect();
    }
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    const scan = () => el.querySelectorAll('[data-reveal]:not(.is-in)').forEach(t => io.observe(t));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(el, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [root]);
}

// Tilts an element a few degrees toward the pointer. The transform is written straight to the
// element, and a CSS transition smooths it, so nothing re-renders.
export function useTilt<T extends HTMLElement>(max = 5) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !finePointer()) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(1100px) rotateY(${(x * max).toFixed(2)}deg) rotateX(${(-y * max).toFixed(2)}deg)`;
    };
    const leave = () => { el.style.transform = ''; };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [max]);
  return ref;
}

// Lets a card's highlight follow the pointer. Used as onPointerMove on the card itself.
export function spotlight(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
}

// Counts up to a number the first time it is seen. Screen readers get the final value only.
export function CountUp({ to, ms = 900 }: { to: number; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(to);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || typeof IntersectionObserver !== 'function') return;
    let frame = 0;
    setN(0);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / ms);
        setN(Math.round(to * (1 - Math.pow(1 - t, 4))));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(frame); };
  }, [to, ms]);
  return <span ref={ref}><span aria-hidden="true">{n}</span><span className="sr-only">{to}</span></span>;
}

// A ring that fills to a fraction. The words beside it carry the same information.
export function Ring({ value, total, size = 72 }: { value: number; total: number; size?: number }) {
  const r = 15.5, c = 2 * Math.PI * r;
  const [shown, setShown] = useState(reduced() ? value : 0);
  useEffect(() => { const id = requestAnimationFrame(() => setShown(value)); return () => cancelAnimationFrame(id); }, [value]);
  return (
    <span className="ring" style={{ width: size, height: size }} role="img" aria-label={`${value} of ${total} steps complete`}>
      <svg viewBox="0 0 36 36">
        <circle className="ring-track" cx="18" cy="18" r={r} />
        <circle className="ring-fill" cx="18" cy="18" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - (total ? shown / total : 0))} />
      </svg>
      <b aria-hidden="true">{value}<small>/{total}</small></b>
    </span>
  );
}

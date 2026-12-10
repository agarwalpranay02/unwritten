'use client';
import { useEffect, useRef } from 'react';

/** The unwritten rules of many trades, written faintly across the hero. */
const INK = [
  'Never mark down rice in the week before Diwali.',
  'If the supplier takes it back, send it back after ninety days.',
  'Refund anything under forty dollars without asking for a photo.',
  'Rain takes twenty covers off a Friday.',
  'A third claim this year goes to the lead.',
  'Short a cook and over a hundred covers: cut the menu.',
  'Thin margin, slow stock, no returns: clear it.',
  'Concert nearby means prep heavy, whatever the bookings say.',
  'Wrong item sent? Replace it before they ask.',
  'Expiring within a month: return if you can, clear if you can’t.',
  'Loyal for two years and changed their mind: store credit.',
  'Fat margin buys you time. Discount, don’t dump.',
  'When cash is tight, slow stock becomes cash.',
  'No photo on a big order: escalate before promising.',
];

/** A highlighter follows the pointer and marks the rules hidden in the page. */
export function HighlightHero({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let user = false;
    let t0 = performance.now();
    const set = (x: number, y: number) => {
      el.style.setProperty('--lx', `${x}px`);
      el.style.setProperty('--ly', `${y}px`);
    };
    // Until the visitor moves the pointer (and on touch screens), the highlighter drifts by itself.
    const sweep = (now: number) => {
      if (user) return;
      const r = el.getBoundingClientRect();
      const t = (now - t0) / 1000;
      set(r.width * (0.7 + 0.2 * Math.sin(t * 0.42)), r.height * (0.48 + 0.28 * Math.sin(t * 0.66 + 1)));
      raf = requestAnimationFrame(sweep);
    };
    if (reduce) {
      const r = el.getBoundingClientRect();
      set(r.width * 0.76, r.height * 0.42);
    } else raf = requestAnimationFrame(sweep);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      user = true;
      cancelAnimationFrame(raf);
      const r = el.getBoundingClientRect();
      set(e.clientX - r.left, e.clientY - r.top);
    };
    const onLeave = () => {
      if (reduce) return;
      user = false;
      t0 = performance.now();
      raf = requestAnimationFrame(sweep);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  const lines = Array.from({ length: 22 }, (_, row) => Array.from({ length: 4 }, (_, k) => INK[(row * 3 + k * 5) % INK.length]));
  const ink = (lit: boolean) => (
    <div className={`hero-ink${lit ? ' lit' : ''}`} aria-hidden>
      {lines.map((row, i) => (
        <div key={i} style={{ marginLeft: `${-((i * 137) % 400)}px` }}>
          {row.map((t, k) => (
            <span key={k} className={(i + k) % 7 === 3 ? 'alt' : undefined}>
              {t}
            </span>
          ))}
        </div>
      ))}
    </div>
  );

  return (
    <div className="hero" ref={ref}>
      {ink(false)}
      {ink(true)}
      <svg className="highlighter" width="64" height="64" viewBox="0 0 64 64" aria-hidden>
        <g transform="rotate(35 32 32)">
          <rect x="25" y="2" width="14" height="34" rx="4" fill="#26231F" />
          <rect x="25" y="28" width="14" height="10" fill="#F6DC84" stroke="#26231F" strokeWidth="1.5" />
          <path d="M26 38 L38 38 L36 50 L28 46 Z" fill="#F6DC84" stroke="#26231F" strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      </svg>
      {children}
    </div>
  );
}

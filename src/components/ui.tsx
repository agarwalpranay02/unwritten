'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Schema } from '@/engine/types';

export const TONES = ['var(--a0)', 'var(--a1)', 'var(--a2)', 'var(--a3)', 'var(--a4)', 'var(--a5)'];
export const TONE_HEX = ['#8D7FCB', '#3BA17B', '#B28400', '#668BD1', '#CD6C5D', '#A179BE'];
export const PASTELS = ['var(--p0)', 'var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)', 'var(--p5)'];

export function toneOf(schema: Schema, actionKey: string): string {
  const a = schema.actions.find((x) => x.key === actionKey);
  return TONES[(a?.tone ?? 0) % TONES.length];
}
export function fillOf(schema: Schema, actionKey: string): string {
  const a = schema.actions.find((x) => x.key === actionKey);
  return PASTELS[(a?.tone ?? 0) % PASTELS.length];
}
export function toneHex(schema: Schema, actionKey: string): string {
  const a = schema.actions.find((x) => x.key === actionKey);
  return TONE_HEX[(a?.tone ?? 0) % TONE_HEX.length];
}
export function actionLabel(schema: Schema, key: string): string {
  return schema.actions.find((a) => a.key === key)?.label ?? key;
}

export function ActionChip({ schema, action }: { schema: Schema; action: string }) {
  return (
    <span className="chip" style={{ background: fillOf(schema, action) }}>
      <i className="swatch" style={{ background: toneOf(schema, action) }} aria-hidden />
      {actionLabel(schema, action)}
    </span>
  );
}

export function useToast(): [string | null, (msg: string) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return [msg, show];
}

export function Toast({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      {msg}
    </div>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button, input, select, textarea')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [onClose]);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function pct(x: number, digits = 0): string {
  return `${(x * 100).toFixed(digits)}%`;
}

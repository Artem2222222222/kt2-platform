import type { ReactNode } from 'react';

import { cx } from '../lib/cx';

export type BadgeTone = 'neutral' | 'success' | 'danger' | 'info';

export interface BadgeProps {
  tone?: BadgeTone;
  title?: string;
  children: ReactNode;
}

/** Статус объекта: текст всегда дублирует цвет, чтобы цвет не был единственным сигналом. */
export function Badge({ tone = 'neutral', title, children }: BadgeProps) {
  return (
    <span className={cx('badge', `badge--${tone}`)} title={title}>
      {children}
    </span>
  );
}

export interface StatusBadgeProps {
  label: string;
  tone: BadgeTone;
}

export function StatusBadge({ label, tone }: StatusBadgeProps) {
  return <Badge tone={tone}>{label}</Badge>;
}
